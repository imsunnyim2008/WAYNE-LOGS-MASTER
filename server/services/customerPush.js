"use strict";
const crypto=require("node:crypto"),Subscription=require("../models/PushSubscription"),Session=require("../models/CustomerSession"),User=require("../models/User");
const configured=()=>process.env.WEB_PUSH_ENABLED==="true"&&!!process.env.WEB_PUSH_PUBLIC_KEY&&!!process.env.WEB_PUSH_PRIVATE_KEY;
function validate(raw){
 if(typeof raw?.endpoint!=="string"||raw.endpoint.length>2048)throw Error("Invalid push endpoint.");
 const u=new URL(raw.endpoint),host=u.hostname;
 const allowed=host==="fcm.googleapis.com"||host==="updates.push.services.mozilla.com"||host==="web.push.apple.com"||host.endsWith(".push.apple.com");
 if(!allowed||u.protocol!=="https:"||u.username||u.password||u.port||u.hash)throw Error("Unsupported push provider.");
 const keys=raw.keys||{};
 if(typeof keys.p256dh!=="string"||!/^[A-Za-z0-9_-]{87}$/.test(keys.p256dh)||typeof keys.auth!=="string"||!/^[A-Za-z0-9_-]{22}$/.test(keys.auth)||Buffer.from(keys.p256dh,"base64url")[0]!==4)throw Error("Invalid push keys.");
 return {id:crypto.createHash("sha256").update(u.href).digest("hex"),endpoint:u.href,p256dh:keys.p256dh,auth:keys.auth};
}
async function send(row){
 if(!configured())return false;
 try{validate({endpoint:row.endpoint,keys:{p256dh:row.p256dh,auth:row.auth}});
 const u=await User.findById(row.user).select("role isActive sessionVersion emailVerified");if(!u||u.role!=="user"||!u.isActive||u.emailVerified===false||!await Session.exists({_id:row.sessionId,user:row.user,version:Number(u.sessionVersion||0),revokedAt:null,expiresAt:{$gt:new Date()}}))return false;
 const webpush=require("web-push");await webpush.sendNotification({endpoint:row.endpoint,keys:{p256dh:row.p256dh,auth:row.auth}},JSON.stringify({title:"WAYNE LOGS",body:"Open your account to check your notifications."}),{TTL:120,timeout:5000,vapidDetails:{subject:"https://waynelogs.com",publicKey:process.env.WEB_PUSH_PUBLIC_KEY,privateKey:process.env.WEB_PUSH_PRIVATE_KEY}});return true;
 }catch(e){if([404,410].includes(e.statusCode))await Subscription.deleteOne({_id:row._id,user:row.user,sessionId:row.sessionId}).catch(()=>{});return false}
}
async function notify(user){if(!configured())return;const rows=await Subscription.find({user,expiresAt:{$gt:new Date()}}).select("+endpoint +p256dh +auth").limit(5).lean();await Promise.allSettled(rows.map(send))}
module.exports={configured,validate,send,notify};