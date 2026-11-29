"use strict";
const crypto=require("node:crypto"),jwt=require("jsonwebtoken"),Session=require("../models/CustomerSession");
const validId=s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s);
function deviceName(req){const ua=String(req?.get?.("user-agent")||"");const os=/iPhone|iPad/i.test(ua)?"iOS":/Android/i.test(ua)?"Android":/Windows/i.test(ua)?"Windows":/Macintosh/i.test(ua)?"macOS":/Linux/i.test(ua)?"Linux":"Other";const browser=/Edg\//.test(ua)?"Edge":/Chrome|CriOS/.test(ua)?"Chrome":/Firefox|FxiOS/.test(ua)?"Firefox":/Safari/.test(ua)?"Safari":"Browser";return browser+" · "+os;}
async function issue(u,req){
 const claims={id:u._id,role:u.role,sv:Number(u.sessionVersion||0)};
 if(u.role!=="user")return jwt.sign(claims,process.env.JWT_SECRET,{expiresIn:"2h"});
 const id=crypto.randomBytes(32).toString("hex");
 await Session.create({_id:id,user:u._id,version:claims.sv,device:deviceName(req),expiresAt:new Date(Date.now()+7*86400000)});
 return jwt.sign({...claims,sid:id},process.env.JWT_SECRET,{expiresIn:"7d"});
}
async function active(decoded,user){
 if(decoded.sid===undefined)return true; // legacy tokens remain valid until expiry or global logout
 if(user.role!=="user"||!validId(decoded.sid))return false;
 return !!await Session.exists({_id:decoded.sid,user:user._id,version:Number(user.sessionVersion||0),revokedAt:null,expiresAt:{$gt:new Date()}});
}
module.exports={issue,active,validId,deviceName};