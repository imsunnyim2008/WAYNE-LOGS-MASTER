"use strict";
const Wallet=require("../models/WalletTransaction"),Audit=require("../models/AuditLog"),User=require("../models/User");
let running=false,latest={status:"not_run",checkedAt:null,flags:[]};
function evaluate(counts){return [{name:"Repeated administrator login failures",count:counts.loginFailures,threshold:5},{name:"Accounts with repeated rejected or failed deposits",count:counts.repeatedFailures,threshold:1},{name:"Negative wallet balances",count:counts.negative,threshold:1},{name:"Repeated completed Paystack provider references",count:counts.duplicateReferences,threshold:1}].map(x=>({...x,review:x.count>=x.threshold}));}
async function scan(){if(running)return;running=true;try{const since=new Date(Date.now()-86400000);const [loginFailures,negative,repeated,duplicates]=await Promise.all([
 Audit.countDocuments({createdAt:{$gte:since},action:{$in:["auth.failed","auth.2fa_failed"]}}).maxTimeMS(8000),
 User.countDocuments({walletBalanceKobo:{$lt:0}}).maxTimeMS(8000),
 Wallet.aggregate([{$match:{type:"deposit",status:{$in:["failed","rejected"]},createdAt:{$gte:since}}},{$group:{_id:"$user",count:{$sum:1}}},{$match:{count:{$gte:5}}},{$count:"total"}]).option({maxTimeMS:8000}),
 Wallet.aggregate([{$match:{provider:"paystack",type:"deposit",status:"completed",createdAt:{$gte:since},providerReference:{$type:"string",$ne:""}}},{$group:{_id:"$providerReference",count:{$sum:1}}},{$match:{count:{$gt:1}}},{$count:"total"}]).option({maxTimeMS:8000})
 ]);latest={status:"ok",checkedAt:new Date().toISOString(),flags:evaluate({loginFailures,negative,repeatedFailures:repeated[0]?.total||0,duplicateReferences:duplicates[0]?.total||0})};
 }catch{latest={...latest,status:"unavailable"}}finally{running=false}}
function status(){return latest}
module.exports={evaluate,scan,status};