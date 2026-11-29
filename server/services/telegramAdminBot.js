"use strict";
const mongoose=require("mongoose");
const SupportTicket=require("../models/SupportTicket");
const Order=require("../models/Order");
const SiteSetting=require("../models/SiteSetting");
const MENU={keyboard:[[{text:"System status"},{text:"Support overview"}],[{text:"Sales report"},{text:"Order overview"}],[{text:"Store status"},{text:"Admin dashboard"}],[{text:"Help"}]],resize_keyboard:true,is_persistent:true};
const money=n=>"₦"+Number(n||0).toLocaleString("en-NG",{minimumFractionDigits:2,maximumFractionDigits:2});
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
    if(cmd==="/start"||cmd==="/help"||action==="help"){await send(id,"WAYNE LOGS ADMIN\n\nSystem status: check the website database.\nSupport overview: see ticket counts.\nSales report: totals of recorded paid orders.\nOrder overview: counts by order status.\nStore status: check store and checkout availability.\n\nAdmin dashboard: https://waynelogs.com/admin.html\n\nNever send passwords, payment details or verification codes to this bot.",true);return}
    if(cmd==="/status"||action==="system status"){await send(id,"WAYNE LOGS API: online\nDatabase: "+(mongoose.connection.readyState===1?"connected":"unavailable"),true);return}
    if(cmd==="/support"||action==="support overview"){
      if(mongoose.connection.readyState!==1){await send(id,"Database temporarily unavailable.",true);return}
      const rows=await SupportTicket.aggregate([{$group:{_id:"$status",count:{$sum:1}}}]).option({maxTimeMS:5000});
      const counts=Object.fromEntries(rows.map(r=>[r._id,r.count]));
      await send(id,"Support overview\nOpen: "+(counts.open||0)+"\nIn progress: "+(counts.in_progress||0)+"\nResolved: "+(counts.resolved||0),true);return
    }
    if(cmd==="/dashboard"||action==="admin dashboard"){await send(id,"Secure website admin dashboard:\nhttps://waynelogs.com/admin.html\nSign in on the website to manage your account.",true);return}
    if(["/sales","/orders","/store"].includes(cmd)||["sales report","order overview","store status"].includes(action)){
      if(mongoose.connection.readyState!==1){await send(id,"Database temporarily unavailable.",true);return}
      try{
        if(cmd==="/sales"||action==="sales report"){
          const now=new Date(),today=new Date(now.getTime()+3600000);today.setUTCHours(0,0,0,0);const start=new Date(today.getTime()-3600000);
          const rows=await Order.aggregate([{$match:{paymentStatus:"paid",status:{$nin:["cancelled","refunded"]}}},{$group:{_id:null,total:{$sum:"$totalAmount"},count:{$sum:1},today:{$sum:{$cond:[{$gte:["$createdAt",start]},"$totalAmount",0]}},todayCount:{$sum:{$cond:[{$gte:["$createdAt",start]},1,0]}}}}]).option({maxTimeMS:5000});
          const r=rows[0]||{};
          await send(id,"SALES REPORT\nPaid order value (all time): "+money(r.total)+"\nPaid orders: "+(r.count||0)+"\nPaid order value for orders created today (WAT): "+money(r.today)+"\nOrders: "+(r.todayCount||0)+"\n\nBased on existing order records, excluding cancelled/refunded orders. Not a bank settlement or profit report.",true);return;
        }
        if(cmd==="/orders"||action==="order overview"){
          const rows=await Order.aggregate([{$group:{_id:"$status",count:{$sum:1}}}]).option({maxTimeMS:5000});
          const counts=Object.fromEntries(rows.map(r=>[r._id,r.count]));
          await send(id,"ORDER OVERVIEW\nPending: "+(counts.pending||0)+"\nProcessing: "+(counts.processing||0)+"\nCompleted: "+(counts.completed||0)+"\nCancelled: "+(counts.cancelled||0)+"\nRefunded: "+(counts.refunded||0),true);return;
        }
        const s=await SiteSetting.findOne({key:"main"}).select("storeOpen purchasesEnabled announcementEnabled").maxTimeMS(5000).lean();
        await send(id,s?"STORE STATUS\nStore: "+(s.storeOpen?"Open":"Closed")+"\nPurchases: "+(s.purchasesEnabled?"Enabled":"Disabled")+"\nAnnouncement: "+(s.announcementEnabled?"Enabled":"Disabled")+"\n\nManage settings securely on the website.":"Store settings not configured.",true);return;
      }catch(e){await send(id,"Could not load this report. Please try again.",true);return}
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
