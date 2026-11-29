const SiteSetting=require("../models/SiteSetting");
const {validateWindow,visible}=require("../services/announcementWindow");
const defaults={announcementEnabled:false,announcementTitle:"Welcome to WAYNE LOGS",announcementMessage:"",telegramUrl:"",storeOpen:true,purchasesEnabled:true,currency:"NGN",lowStockThreshold:3,deliveryInstructions:"Delivered after successful wallet payment.",manualBankEnabled:true,onlinePaymentEnabled:false,minimumTopupKobo:10000,maximumTopupKobo:500000000,bankName:"",bankAccountName:"",bankAccountNumber:""};
async function get(){return await SiteSetting.findOne({key:"main"})||defaults}
exports.publicGet=async(req,res)=>{try{const s=await get();res.set("Cache-Control","public, max-age=10, stale-while-revalidate=20");res.json({success:true,settings:{announcementEnabled:visible(s),announcementTitle:s.announcementTitle||"",announcementMessage:s.announcementMessage||"",telegramUrl:s.telegramUrl||"",storeOpen:s.storeOpen!==false,purchasesEnabled:s.purchasesEnabled!==false,currency:s.currency||"NGN",lowStockThreshold:Number(s.lowStockThreshold??3),deliveryInstructions:s.deliveryInstructions||"",manualBankEnabled:s.manualBankEnabled!==false,onlinePaymentEnabled:s.onlinePaymentEnabled===true,minimumTopupKobo:Number(s.minimumTopupKobo||10000),maximumTopupKobo:Number(s.maximumTopupKobo||500000000),version:s.updatedAt?new Date(s.updatedAt).getTime():0}})}catch(e){res.status(500).json({message:"Could not load site settings."})}};
exports.adminGet=async(req,res)=>{try{res.json({success:true,settings:await get()})}catch(e){res.status(500).json({message:"Could not load site settings."})}};
exports.adminUpdate=async(req,res)=>{try{
  const title=String(req.body.announcementTitle||"").trim().slice(0,100),message=String(req.body.announcementMessage||"").trim().slice(0,600),telegramUrl=String(req.body.telegramUrl||"").trim().replace(/\/$/,"");
  if(telegramUrl&&!/^https:\/\/t\.me\/[A-Za-z0-9_]{5,32}$/.test(telegramUrl))return res.status(400).json({message:"Use a Telegram link like https://t.me/yourusername"});
  let windowUpdate={};
  if(Object.hasOwn(req.body,"announcementStartsAt")||Object.hasOwn(req.body,"announcementEndsAt")){
    if(!Object.hasOwn(req.body,"announcementStartsAt")||!Object.hasOwn(req.body,"announcementEndsAt"))return res.status(400).json({message:"Send both schedule fields, using null for an open boundary."});
    try{windowUpdate=validateWindow(req.body.announcementStartsAt,req.body.announcementEndsAt)}catch(e){return res.status(400).json({message:e.message})}
  }
  const settings=await SiteSetting.findOneAndUpdate({key:"main"},{$set:{...windowUpdate,announcementEnabled:req.body.announcementEnabled===true,announcementTitle:title||"Welcome to WAYNE LOGS",announcementMessage:message,telegramUrl}},{new:true,upsert:true,setDefaultsOnInsert:true,runValidators:true});
  res.json({success:true,settings});
}catch(e){res.status(500).json({message:"Could not save site settings."})}};

const {validateBanners,readBanners}=require("../services/homepageBanners");
const Product=require("../models/Product");
exports.publicBanners=async(req,res)=>{try{const s=await get();const rows=readBanners(s.homepageBanners).filter(x=>x.enabled);const ids=rows.map(x=>x.productId).filter(Boolean);const active=ids.length?await Product.find({_id:{$in:ids},status:"active"}).select("_id").lean():[];const available=new Set(active.map(x=>String(x._id)));res.set("Cache-Control","no-store");res.json({success:true,banners:rows.filter(x=>!x.productId||available.has(x.productId))})}catch(e){res.status(500).json({message:"Could not load banners."})}};
exports.adminBanners=async(req,res)=>{try{const s=await get();res.set("Cache-Control","no-store");res.json({success:true,banners:readBanners(s.homepageBanners)})}catch(e){res.status(500).json({message:"Could not load banners."})}};
exports.saveBanners=async(req,res)=>{let rows;try{rows=validateBanners(req.body?.banners)}catch(e){return res.status(400).json({message:e.message})}try{const ids=[...new Set(rows.filter(x=>x.enabled).map(x=>x.productId).filter(Boolean))];if(ids.length&&await Product.countDocuments({_id:{$in:ids},status:"active"})!==ids.length)return res.status(400).json({message:"Select an active product or disable banners linked to unavailable products."});const s=await SiteSetting.findOneAndUpdate({key:"main"},{$set:{homepageBanners:rows}},{new:true,upsert:true,setDefaultsOnInsert:true,runValidators:true});res.json({success:true,banners:readBanners(s.homepageBanners)})}catch(e){res.status(500).json({message:"Could not save banners."})}};
