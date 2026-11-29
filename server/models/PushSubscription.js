"use strict";
const mongoose=require("mongoose");
const schema=new mongoose.Schema({_id:String,user:{type:mongoose.Schema.Types.ObjectId,required:true,index:true},sessionId:{type:String,required:true},endpoint:{type:String,required:true,select:false},p256dh:{type:String,required:true,select:false},auth:{type:String,required:true,select:false},expiresAt:{type:Date,required:true}},{timestamps:true});
schema.index({expiresAt:1},{expireAfterSeconds:0});module.exports=mongoose.model("PushSubscription",schema);