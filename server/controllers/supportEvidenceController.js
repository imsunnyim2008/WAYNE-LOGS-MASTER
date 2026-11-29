const mongoose=require("mongoose");
const SupportTicket=require("../models/SupportTicket");
const item=new mongoose.Schema({image:{type:String,required:true},createdAt:{type:Date,default:Date.now}});
const evidenceSchema=new mongoose.Schema({_id:{type:mongoose.Schema.Types.ObjectId,ref:"SupportTicket"},items:{type:[item],default:[]}},{versionKey:false});
const Evidence=mongoose.model("SupportEvidence",evidenceSchema);
const MAX_BYTES=1024*1024,MAX_ITEMS=6;
function validImage(value){
  if(typeof value!=="string"||value.length>Math.ceil(MAX_BYTES/3)*4||value.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(value))return false;
  const b=Buffer.from(value,"base64");
  return b.length>=4&&b.length<=MAX_BYTES&&b[0]===255&&b[1]===216&&b[2]===255&&b[b.length-2]===255&&b[b.length-1]===217;
}
async function ticketFor(req,res,admin){
  if(!mongoose.isValidObjectId(req.params.id)){res.status(400).json({message:"Invalid ticket."});return null;}
  const query={_id:req.params.id};if(!admin)query.user=req.user._id;
  const ticket=await SupportTicket.findOne(query).select("_id");
  if(!ticket)res.status(404).json({message:"Ticket not found."});
  return ticket;
}
function list(admin){return async(req,res)=>{try{
  const t=await ticketFor(req,res,admin);if(!t)return;
  const doc=await Evidence.findById(t._id).select("items._id items.createdAt").lean();
  res.json({success:true,items:doc?.items||[]});
}catch(e){res.status(500).json({message:"Could not load screenshots."});}}}
function view(admin){return async(req,res)=>{try{
  const t=await ticketFor(req,res,admin);if(!t)return;
  if(!mongoose.isValidObjectId(req.params.evidenceId))return res.status(400).json({message:"Invalid screenshot."});
  const doc=await Evidence.findOne({_id:t._id,"items._id":req.params.evidenceId},{"items.$":1}).lean();
  const image=doc?.items?.[0]?.image;
  if(!image)return res.status(404).json({message:"Screenshot not found."});
  res.json({success:true,image});
}catch(e){res.status(500).json({message:"Could not open screenshot."});}}}
exports.listCustomer=list(false);exports.listAdmin=list(true);
exports.viewCustomer=view(false);exports.viewAdmin=view(true);
exports.upload=async(req,res)=>{try{
  const t=await ticketFor(req,res,false);if(!t)return;
  const image=req.body?.image;
  if(!validImage(image))return res.status(400).json({message:"Use a valid JPEG screenshot under 1 MB."});
  try{await Evidence.updateOne({_id:t._id},{$setOnInsert:{items:[]}},{upsert:true});}catch(e){if(e.code!==11000)throw e;}
  const item={_id:new mongoose.Types.ObjectId(),image,createdAt:new Date()};
  const result=await Evidence.updateOne({_id:t._id,["items."+(MAX_ITEMS-1)]:{$exists:false}},{$push:{items:item}},{runValidators:true});
  if(!result.modifiedCount)return res.status(409).json({message:"This ticket already has six screenshots."});
  await SupportTicket.updateOne({_id:t._id,user:req.user._id},{$set:{lastReplyAt:new Date(),status:"open"}});
  res.status(201).json({success:true,item:{_id:item._id,createdAt:item.createdAt}});
}catch(e){res.status(500).json({message:"Could not upload screenshot."});}};
exports.validImage=validImage;
