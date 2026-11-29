"use strict";
const mongoose=require("mongoose");
const Product=require("../models/Product");
const MENU={keyboard:[[{text:"📦 Products"},{text:"🗃️ Inventory"}]],resize_keyboard:true,is_persistent:true};
function allowedIds(value){return new Set(String(value||"").split(",").map(x=>x.trim()).filter(x=>/^[1-9][0-9]{0,15}$/.test(x)))}
function privateSender(message){if(message?.chat?.type!=="private"||message?.from?.is_bot||!message.from?.id||String(message.chat.id)!==String(message.from.id))return null;return String(message.from.id)}
function start({token=process.env.TELEGRAM_ADMIN_BOT_TOKEN,adminIds=process.env.TELEGRAM_ADMIN_IDS,fetcher=global.fetch}={}){
  if(!token){console.log("Telegram admin bot: disabled (no token)");return ()=>{}}
  if(!/^\d+:[A-Za-z0-9_-]+$/.test(token)){console.warn("Telegram admin bot: invalid token format");return ()=>{}}
  const admins=allowedIds(adminIds);
  let stopped=false,offset=0,timer,controller,failures=0,initialized=false;
  async function call(method,body){
    controller=new AbortController();const deadline=setTimeout(()=>controller?.abort(),method==="getUpdates"?32000:12000);deadline.unref?.();
    try{
      const r=await fetcher("https://api.telegram.org/bot"+token+"/"+method,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal:controller.signal});
      const data=await r.json();
      if(!r.ok||!data.ok){const e=new Error("Telegram API error");e.status=Number(data.error_code||r.status);e.retryAfter=Number(data.parameters?.retry_after||0);throw e}
      return data.result;
    }finally{clearTimeout(deadline);controller=null}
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
  function schedule(ms){if(stopped)return;timer=setTimeout(poll,ms);timer.unref?.()}
  async function poll(){
    if(stopped)return;
    try{
      if(!initialized){
        const profile=await call("getMe",{});if(stopped)return;
        console.log("Telegram admin bot: connected @"+String(profile.username||"bot").replace(/[^A-Za-z0-9_]/g,""));
        console.log("Telegram admin bot: "+(admins.size?"admin allowlist configured":"awaiting admin allowlist; /id only"));
        initialized=true;
      }
      const updates=await call("getUpdates",{offset,timeout:25,limit:20,allowed_updates:["message"]});
      if(stopped)return;
      for(const update of updates||[]){
        if(stopped)return;
        offset=Math.max(offset,Number(update.update_id)+1);
        try{await handle(update)}catch(e){console.warn("Telegram admin bot: command failed"+(e.status?" ("+e.status+")":""));if(e.retryAfter)throw e}
      }
      failures=0;schedule(250);
    }catch(e){
      if(stopped)return;
      failures++;const delay=Math.min(60000,1000*2**Math.min(failures,6));
      console.warn("Telegram admin bot: polling unavailable"+(e.status?" ("+e.status+")":""));
      schedule(Math.max(delay,(e.retryAfter||0)*1000));
    }
  }
  schedule(1000);
  return ()=>{stopped=true;clearTimeout(timer);controller?.abort()};
}
module.exports={start,allowedIds,privateSender};
