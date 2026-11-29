"use strict";
const mongoose=require("mongoose");
const crypto=require("crypto");
const Product=require("../models/Product");
const MENU={keyboard:[[{text:"📦 Products"},{text:"🗃️ Inventory"}]],resize_keyboard:true,is_persistent:true};
function allowedIds(value){return new Set(String(value||"").split(",").map(x=>x.trim()).filter(x=>/^[1-9][0-9]{0,15}$/.test(x)))}
function privateSender(message){if(message?.chat?.type!=="private"||message?.from?.is_bot||!message.from?.id||String(message.chat.id)!==String(message.from.id))return null;return String(message.from.id)}
function start({app,token=process.env.TELEGRAM_ADMIN_BOT_TOKEN,adminIds=process.env.TELEGRAM_ADMIN_IDS,fetcher=global.fetch}={}){
  if(!token){console.log("Telegram admin bot: disabled (no token)");return ()=>{}}
  if(!/^\d+:[A-Za-z0-9_-]+$/.test(token)){console.warn("Telegram admin bot: invalid token format");return ()=>{}}
  const admins=allowedIds(adminIds);
  if(!app||typeof app.post!=="function")throw new Error("Telegram webhook requires an Express app");
  const secret=crypto.createHmac("sha256",token).update("wayne-admin-webhook-v1").digest("hex");
  const webhook="https://wayne-logs-master-api.onrender.com/api/telegram/admin-hook";
  let stopped=false,timer,failures=0;
  const controllers=new Set();
  async function call(method,body){
    const controller=new AbortController();controllers.add(controller);const deadline=setTimeout(()=>controller.abort(),12000);deadline.unref?.();
    try{
      const r=await fetcher("https://api.telegram.org/bot"+token+"/"+method,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal:controller.signal});
      const data=await r.json();
      if(!r.ok||!data.ok){const e=new Error("Telegram API error");e.status=Number(data.error_code||r.status);e.retryAfter=Number(data.parameters?.retry_after||0);throw e}
      return data.result;
    }finally{clearTimeout(deadline);controllers.delete(controller)}
  }
  async function send(id,text,keyboard){await call("sendMessage",{chat_id:id,text,...(keyboard?{reply_markup:MENU}:{reply_markup:{remove_keyboard:true}})})}
  async function handle(update){
    const m=update.message,id=privateSender(m);if(!id||typeof m.text!=="string")return;
    const cmd=m.text.trim().split(/\s+/)[0].split("@")[0].toLowerCase();
    if(cmd==="/id"){await send(id,"Your Telegram user ID: "+id+"\nShare only this ID with your site administrator.",admins.has(id));return}
    if(!admins.has(id)){if(cmd==="/start"||cmd==="/help")await send(id,"Private WAYNE LOGS admin bot. Access is not enabled for this Telegram account. Send /id to view your Telegram ID.");return}
    const action=m.text.trim().toLowerCase();
    if(cmd==="/start"||cmd==="/help"){await send(id,"WAYNE LOGS ADMIN\n\n📦 Products — catalogue overview\n🗃️ Inventory — stock overview\n\nSelect a panel below.",true);return}
    if(cmd==="/products"||action==="📦 products"||action==="products"){
      if(mongoose.connection.readyState!==1){await send(id,"Database temporarily unavailable.",true);return}
      const rows=await Product.aggregate([{$group:{_id:"$status",count:{$sum:1}}}]).option({maxTimeMS:5000});
      const counts=Object.fromEntries(rows.map(r=>[r._id,r.count]));
      await send(id,"📦 PRODUCTS\n\nTotal catalogue entries: "+rows.reduce((sum,r)=>sum+r.count,0)+"\nActive: "+(counts.active||0)+"\nInactive: "+(counts.inactive||0)+"\n\nRead-only overview.",true);return
    }
    if(cmd==="/inventory"||action==="🗃️ inventory"||action==="inventory"){
      if(mongoose.connection.readyState!==1){await send(id,"Database temporarily unavailable.",true);return}
      const rows=await Product.aggregate([{$group:{_id:null,units:{$sum:"$stock"},out:{$sum:{$cond:[{$lte:["$stock",0]},1,0]}},inStock:{$sum:{$cond:[{$gt:["$stock",0]},1,0]}}}}]).option({maxTimeMS:5000});
      const r=rows[0]||{};
      await send(id,"🗃️ INVENTORY\n\nRecorded available units: "+(r.units||0)+"\nProducts in stock: "+(r.inStock||0)+"\nProducts out of stock: "+(r.out||0)+"\n\nRead-only overview. No private delivery records displayed.",true);return
    }
    await send(id,"Choose a menu button. Do not paste private credentials here.",true);
  }
  app.post("/api/telegram/admin-hook",async(req,res)=>{
    const header=req.get("X-Telegram-Bot-Api-Secret-Token")||"";
    const a=Buffer.from(header),b=Buffer.from(secret);
    if(a.length!==b.length||!crypto.timingSafeEqual(a,b))return res.sendStatus(403);
    if(stopped)return res.sendStatus(503);
    if(!Number.isSafeInteger(req.body?.update_id))return res.sendStatus(400);
    try{await handle(req.body);return res.sendStatus(200)}
    catch(e){console.warn("Telegram admin bot: command failed"+(e.status?" ("+e.status+")":""));return res.sendStatus(503)}
  });
  async function register(){
    if(stopped)return;
    try{
      const info=await call("getWebhookInfo",{});
      if(stopped)return;
      await call("setWebhook",{url:webhook,secret_token:secret,allowed_updates:["message"],max_connections:1,drop_pending_updates:false});
      if(stopped)return;
      console.log("Telegram admin bot: webhook active; "+(admins.size?"admin allowlist configured":"awaiting admin allowlist"));
      if(info.url!==webhook){
        for(const id of admins){try{await send(id,"WAYNE LOGS ADMIN\n\nMenu updated. Select Products or Inventory below.",true)}catch(e){console.warn("Telegram admin bot: menu refresh failed"+(e.status?" ("+e.status+")":""))}}
      }
    }catch(e){if(stopped)return;failures++;console.warn("Telegram admin bot: webhook registration failed"+(e.status?" ("+e.status+")":""));timer=setTimeout(register,Math.max(Math.min(60000,1000*2**Math.min(failures,6)),(e.retryAfter||0)*1000));timer.unref?.()}
  }
  timer=setTimeout(register,1500);timer.unref?.();
  return ()=>{stopped=true;clearTimeout(timer);for(const controller of controllers)controller.abort()};
}
module.exports={start,allowedIds,privateSender};
