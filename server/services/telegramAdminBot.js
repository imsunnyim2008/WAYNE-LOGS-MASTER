"use strict";
const mongoose=require("mongoose");
const crypto=require("crypto");
const Product=require("../models/Product");
const MENU={keyboard:[[{text:"📦 Products"},{text:"🗃️ Inventory"}]],resize_keyboard:true,is_persistent:true};
// Accept only explicitly labelled, non-secret product metadata.
function formatProductMetadata(text){
  const records=String(text||"").trim().split(/\r?\n\s*\r?\n/);
  if(!records.length||records.length>10)throw Error("Send up to ten records separated by blank lines.");
  return records.map(record=>{
    const fields={};
    for(const line of record.split(/\r?\n/)){
      const m=/^\s*(SKU|PRICE|QUANTITY)\s*:\s*(.*?)\s*$/i.exec(line);
      if(!m)throw Error("Use only SKU, PRICE and QUANTITY fields.");
      const key=m[1].toUpperCase();if(Object.hasOwn(fields,key))throw Error("Duplicate field.");fields[key]=m[2];
    }
    if(!/^[A-Z][A-Z0-9-]{1,31}$/i.test(fields.SKU||"")||!/^(?:0|[1-9]\d{0,7})(?:\.\d{1,2})?$/.test(fields.PRICE||"")||!/^(?:0|[1-9]\d{0,5})$/.test(fields.QUANTITY||""))throw Error("Enter a valid SKU, price in naira and whole-number quantity.");
    return {sku:fields.SKU.toUpperCase(),price:Number(fields.PRICE),quantity:Number(fields.QUANTITY)};
  });
}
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
  const formatting=new Map();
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
  async function resetMenu(id){await call("sendMessage",{chat_id:id,text:"Previous keyboard removed.",reply_markup:{remove_keyboard:true}});await send(id,"WAYNE LOGS ADMIN\n\n📦 Products\n🗃️ Inventory",true);console.log("Telegram admin bot: two-button keyboard refreshed")}
  async function handle(update){
    const m=update.message,id=privateSender(m);if(!id||typeof m.text!=="string")return;
    const cmd=m.text.trim().split(/\s+/)[0].split("@")[0].toLowerCase();
    if(cmd==="/id"){await send(id,"Your Telegram user ID: "+id+"\nShare only this ID with your site administrator.",admins.has(id));return}
    if(!admins.has(id)){if(cmd==="/start"||cmd==="/help")await send(id,"Private WAYNE LOGS admin bot. Access is not enabled for this Telegram account. Send /id to view your Telegram ID.");return}
    const action=m.text.trim().toLowerCase();
    if(cmd==="/start"||cmd==="/help"){formatting.delete(id);await resetMenu(id);return}
    if(cmd==="/cancel"){formatting.delete(id);await send(id,"Cancelled.",true);return}
    if(cmd==="/format"){formatting.set(id,Date.now()+300000);await send(id,"PRODUCT METADATA PREVIEW\n\nPaste only these three labelled fields, one per line:\nSKU: ITEM-001\nPRICE: 2500\nQUANTITY: 3\n\nFor multiple records, separate them with blank lines. This creates a preview, not a stock update. /cancel to exit.",true);return}
    if(cmd==="/products"||action==="📦 products"||action==="products"){
      if(mongoose.connection.readyState!==1){await send(id,"Database temporarily unavailable.",true);return}
      const rows=await Product.aggregate([{$group:{_id:"$status",count:{$sum:1}}}]).option({maxTimeMS:5000});
      formatting.delete(id);
      const counts=Object.fromEntries(rows.map(r=>[r._id,r.count]));
      const products=await Product.find().select("name price status").sort({name:1}).limit(20).maxTimeMS(5000).lean();
      const list=products.map((p,i)=>(i+1)+". "+String(p.name||"Product").slice(0,65)+" — ₦"+Number(p.price||0).toLocaleString("en-NG")+" · "+p.status).join("\n");
      await send(id,"📦 PRODUCTS\n\nTotal catalogue entries: "+rows.reduce((sum,r)=>sum+r.count,0)+"\nActive: "+(counts.active||0)+"\nInactive: "+(counts.inactive||0)+"\n\n"+(list||"No products.")+"\n\nShowing up to 20 products. /format — preview non-sensitive product metadata.",true);return
    }
    if(cmd==="/inventory"||action==="🗃️ inventory"||action==="inventory"){
      if(mongoose.connection.readyState!==1){await send(id,"Database temporarily unavailable.",true);return}
      const rows=await Product.aggregate([{$group:{_id:null,units:{$sum:"$stock"},out:{$sum:{$cond:[{$lte:["$stock",0]},1,0]}},inStock:{$sum:{$cond:[{$gt:["$stock",0]},1,0]}}}}]).option({maxTimeMS:5000});
      formatting.delete(id);
      const r=rows[0]||{};
      const products=await Product.find().select("name stock").sort({name:1}).limit(20).maxTimeMS(5000).lean();
      const list=products.map((p,i)=>(i+1)+". "+String(p.name||"Product").slice(0,65)+" — "+Number(p.stock||0)+" available").join("\n");
      await send(id,"🗃️ INVENTORY\n\nRecorded available units: "+(r.units||0)+"\nProducts in stock: "+(r.inStock||0)+"\nProducts out of stock: "+(r.out||0)+"\n\n"+(list||"No products.")+"\n\nShowing up to 20 products. /format — preview non-sensitive product metadata.",true);return
    }
    if((formatting.get(id)||0)>Date.now()){try{const rows=formatProductMetadata(m.text);if(new Set(rows.map(r=>r.sku)).size!==rows.length)throw Error("Duplicate SKU in this batch.");await send(id,rows.map(r=>"SKU: "+r.sku+"\nPRICE: ₦"+r.price.toFixed(2)+"\nQUANTITY: "+r.quantity).join("\n\n")+"\n\nPreview only. No records uploaded.",true);formatting.delete(id)}catch(e){await send(id,e.message+" /cancel to exit.",true)}return}
    formatting.delete(id);await send(id,"Choose Products or Inventory. /format previews non-sensitive product metadata.",true);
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
      await call("setWebhook",{url:webhook,secret_token:secret,allowed_updates:["message"],max_connections:1,drop_pending_updates:false});
      if(stopped)return;
      console.log("Telegram admin bot: webhook active; "+(admins.size?"admin allowlist configured":"awaiting admin allowlist"));
      for(const id of admins){try{await resetMenu(id)}catch(e){console.warn("Telegram admin bot: menu refresh failed"+(e.status?" ("+e.status+")":""))}}
    }catch(e){if(stopped)return;failures++;console.warn("Telegram admin bot: webhook registration failed"+(e.status?" ("+e.status+")":""));timer=setTimeout(register,Math.max(Math.min(60000,1000*2**Math.min(failures,6)),(e.retryAfter||0)*1000));timer.unref?.()}
  }
  timer=setTimeout(register,1500);timer.unref?.();
  return ()=>{stopped=true;clearTimeout(timer);for(const controller of controllers)controller.abort()};
}
module.exports={start,allowedIds,privateSender,formatProductMetadata};
