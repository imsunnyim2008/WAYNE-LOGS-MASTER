"use strict";
const assert=require("node:assert/strict"),{classify,inspect}=require("../services/paymentDiagnostics");
const t={provider:"paystack",type:"deposit",status:"pending",reference:"fake-ref",amountKobo:12345,currency:"NGN"};
const v={successful:true,reference:"fake-ref",amountKobo:12345,currency:"NGN"};
assert.equal(classify(t,v),"confirmed_requires_review");
assert.equal(classify(t,{...v,amountKobo:1}),"mismatch");
assert.equal(classify(t,{...v,reference:"wrong"}),"mismatch");
assert.equal(classify(t,{...v,currency:"USD"}),"mismatch");
assert.equal(classify(t,{...v,successful:false}),"not_confirmed");
assert.equal(classify(t,null),"not_confirmed");
(async()=>{
 let calls=0;const r=await inspect([t,{...t,status:"completed"},{...t,provider:"manual_bank"},{...t,reference:"other"}],async ref=>{calls++;if(ref==="other")throw Error("offline");return v});
 assert.equal(calls,2);assert.equal(r.confirmedRequiresReview,1);assert.equal(r.unavailable,1);assert.equal(r.review.length,1);
 console.log("Payment diagnostics tests passed");
})().catch(e=>{console.error(e);process.exitCode=1});
