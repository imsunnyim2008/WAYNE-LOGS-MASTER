"use strict";
// Diagnostics only: no database mutations or balance credits.
function classify(transaction, verification){
  if(!verification || verification.successful!==true)return "not_confirmed";
  if(verification.reference!==(transaction.providerReference||transaction.reference) ||
    !Number.isSafeInteger(transaction.amountKobo)||transaction.amountKobo<=0||
    verification.amountKobo!==transaction.amountKobo||
    String(verification.currency).toUpperCase()!=="NGN"||
    transaction.currency!=="NGN")return "mismatch";
  return "confirmed_requires_review";
}
async function inspect(transactions,verify){
  const report={checked:0,confirmedRequiresReview:0,mismatches:0,notConfirmed:0,unavailable:0,review:[]};
  for(const t of transactions){
    if(t.provider!=="paystack"||t.type!=="deposit"||t.status!=="pending")continue;
    report.checked++;
    try{
      const status=classify(t,await verify(t.providerReference||t.reference,"paystack"));
      if(status==="confirmed_requires_review")report.confirmedRequiresReview++;
      else if(status==="mismatch")report.mismatches++;
      else report.notConfirmed++;
      if(status!=="not_confirmed")report.review.push({reference:t.reference,amountKobo:t.amountKobo,status});
    }catch{report.unavailable++; }
  }
  return report;
}
module.exports={classify,inspect};
