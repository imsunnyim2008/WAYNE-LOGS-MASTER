"use strict";
const mongoose=require("mongoose");
const schema=new mongoose.Schema({_id:{type:String,required:true},user:{type:mongoose.Schema.Types.ObjectId,required:true,index:true},version:{type:Number,required:true},device:{type:String,maxlength:120,default:"Browser"},expiresAt:{type:Date,required:true},revokedAt:{type:Date,default:null}},{timestamps:true});
schema.index({expiresAt:1},{expireAfterSeconds:0});schema.index({user:1,version:1,createdAt:-1});
module.exports=mongoose.model("CustomerSession",schema);