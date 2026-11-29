"use strict";
function searchQuery(kind,value){
 const v=typeof value==="string"?value.trim():"";
 if(kind==="customer"&&v.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))return{role:"user",email:v.toLowerCase()};
 if(kind==="payment"&&/^[A-Za-z0-9_-]{6,100}$/.test(v))return{reference:v};
 if(kind==="support"&&/^[a-f0-9]{24}$/i.test(v))return{_id:v};
 throw Error("Enter an exact customer email, payment reference or support case ID.");
}
function walletReceipt(t){
 if(!t||t.type!=="deposit"||t.status!=="completed"||t.currency!=="NGN"||!Number.isSafeInteger(t.amountKobo)||t.amountKobo<=0)return null;
 return{reference:t.reference,amountKobo:t.amountKobo,currency:t.currency,provider:t.provider,completedAt:t.verifiedAt||t.updatedAt};
}
function riskSummary({failedLogins=0,staleDeposits=0,negativeWallets=0}={}){
 return [{label:"Failed staff/admin login events (24h)",count:failedLogins},{label:"Pending deposits older than 30 minutes",count:staleDeposits},{label:"Negative wallet balances",count:negativeWallets}];
}
module.exports={searchQuery,walletReceipt,riskSummary};