"use strict";const mongoose=require("mongoose");
const schema=new mongoose.Schema({_id:String,kind:{type:String,enum:["registration","login"],required:true},challenge:{type:String,required:true},user:mongoose.Schema.Types.ObjectId,version:Number,expiresAt:{type:Date,required:true}});
schema.index({expiresAt:1},{expireAfterSeconds:0});module.exports=mongoose.model("PasskeyChallenge",schema);