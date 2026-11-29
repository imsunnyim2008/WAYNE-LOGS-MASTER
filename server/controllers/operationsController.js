"use strict";
const User=require("../models/User"),Wallet=require("../models/WalletTransaction"),Ticket=require("../models/SupportTicket"),Audit=require("../models/AuditLog");
const {searchQuery,walletReceipt,riskSummary}=require("../services/opsReview");
exports.owner=(req,res,next)=>req.user?.role==="admin"?next():res.status(403).json({message:"Owner access required."});
exports.search=async(req,res)=>{
 let q;const kind=req.query.kind;
 try{q=searchQuery(kind,req.query.value)}catch(e){return res.status(400).json({message:e.message})}
 try{
 let row;
 if(kind==="customer")row=await User.findOne(q).select("firstName lastName email isActive createdAt").lean();
 if(kind==="payment")row=await Wallet.findOne(q).select("reference type status provider amountKobo currency createdAt").lean();
 if(kind==="support")row=await Ticket.findOne(q).select("subject status createdAt lastReplyAt").lean();
 res.json({result:row||null});
 }catch{res.status(503).json({message:"Search temporarily unavailable."})}
};
exports.review=async(req,res)=>{
 try{
 const since=new Date(Date.now()-86400000),stale=new Date(Date.now()-1800000);
 const [staff,failedLogins,staleDeposits,negativeWallets]=await Promise.all([
 Audit.aggregate([{$match:{createdAt:{$gte:since}}},{$group:{_id:"$admin",events:{$sum:1}}},{$sort:{events:-1}},{$limit:50},{$lookup:{from:"users",localField:"_id",foreignField:"_id",as:"actor"}},{$project:{_id:0,events:1,actor:{$arrayElemAt:["$actor",0]}}},{$project:{events:1,actor:{firstName:1,lastName:1,role:1}}}]),
 Audit.countDocuments({createdAt:{$gte:since},action:{$in:["auth.failed","auth.2fa_failed"]}}),
 Wallet.countDocuments({type:"deposit",status:"pending",createdAt:{$lte:stale}}),
 User.countDocuments({walletBalanceKobo:{$lt:0}})
 ]);
 res.json({staff:staff.map(x=>({name:[x.actor?.firstName,x.actor?.lastName].filter(Boolean).join(" ")||"Former staff",role:x.actor?.role||"unknown",events:x.events})),flags:riskSummary({failedLogins,staleDeposits,negativeWallets})});
 }catch{res.status(503).json({message:"Review data unavailable."})}
};
exports.receipt=async(req,res)=>{
 const ref=req.query.reference;
 if(typeof ref!=="string"||!/^[A-Za-z0-9_-]{6,100}$/.test(ref))return res.status(400).json({message:"Enter a valid payment reference."});
 try{const t=await Wallet.findOne({user:req.user._id,reference:ref,type:"deposit",status:"completed"}).select("reference type status amountKobo currency provider verifiedAt updatedAt").lean();const receipt=walletReceipt(t);if(!receipt)return res.status(404).json({message:"Completed wallet funding receipt not found."});res.json({receipt});}catch{res.status(503).json({message:"Receipt unavailable."})}
};