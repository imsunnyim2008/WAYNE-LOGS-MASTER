"use strict";
require("dotenv").config();
const mongoose=require("mongoose"),WalletTransaction=require("../models/WalletTransaction");
const provider=require("../services/paymentProvider"),{inspect}=require("../services/paymentDiagnostics");
async function main(){
  if(!process.env.PAYMENT_REVIEW_MONGO_URI)throw new Error("Configure a read-only PAYMENT_REVIEW_MONGO_URI.");
  if(!/^sk_live_[A-Za-z0-9]+$/.test(process.env.PAYSTACK_SECRET_KEY||""))throw new Error("A live Paystack key is required for production diagnostics.");
  try{
    await mongoose.connect(process.env.PAYMENT_REVIEW_MONGO_URI,{serverSelectionTimeoutMS:10000,maxPoolSize:2,autoIndex:false,autoCreate:false});
    const age=new Date(Date.now()-30*60*1000);
    const pending=await WalletTransaction.find({provider:"paystack",type:"deposit",status:"pending",createdAt:{$lte:age}}).select("reference providerReference amountKobo currency status type provider").sort({createdAt:1}).limit(25).lean();
    const report=await inspect(pending,provider.verifyTopup);
    console.log(JSON.stringify(report,null,2));
    if(report.unavailable||report.mismatches||report.confirmedRequiresReview)process.exitCode=2;
  }finally{await mongoose.disconnect();}
}
main().catch(()=>{console.error("Payment diagnostics could not complete. Check read-only database and provider configuration.");process.exitCode=1;});
