"use strict";const mongoose=require("mongoose");
const schema=new mongoose.Schema({_id:String,user:{type:mongoose.Schema.Types.ObjectId,required:true,index:true},version:{type:Number,required:true},publicKey:{type:String,required:true,select:false},counter:{type:Number,required:true,min:0},transports:[String]},{timestamps:true});
module.exports=mongoose.model("Passkey",schema);