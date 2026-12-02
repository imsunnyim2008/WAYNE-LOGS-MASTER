"use strict";
const assert=require("node:assert/strict"),{spawn}=require("node:child_process"),crypto=require("node:crypto"),mongoose=require("mongoose"),bcrypt=require("bcryptjs");
const uri="mongodb://127.0.0.1:27017/wayne_isolated_api?replicaSet=rs0",port=5719,base="http://127.0.0.1:"+port;
async function req(path,method="GET",token,body){return fetch(base+path,{method,headers:{...(token?{Authorization:"Bearer "+token}:{}),...(body?{"Content-Type":"application/json"}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(5000)})}
async function main(){
 if(process.env.CI!=="true"||process.env.WAYNE_RUN_DISPOSABLE_DB_TESTS!=="1")throw Error("Disposable CI only");
 await mongoose.connect(uri);const User=require("../models/User");const password="Fake-"+crypto.randomBytes(12).toString("hex")+"A1";
 await User.create({firstName:"Synthetic",lastName:"Tester",email:"staging@example.invalid",phone:"0000000000",password:await bcrypt.hash(password,12),role:"user",emailVerified:true,isActive:true});
 await mongoose.disconnect();
 const child=spawn(process.execPath,["server.js"],{env:{PATH:process.env.PATH,HOME:process.env.HOME,NODE_ENV:"test",PORT:String(port),MONGO_URI:uri,JWT_SECRET:crypto.randomBytes(32).toString("hex"),INVENTORY_ENCRYPTION_KEY:crypto.randomBytes(32).toString("hex"),FRONTEND_URL:base,BACKEND_URL:base},stdio:"inherit"});
 try{let ready=false;for(let i=0;i<35;i++){try{if((await req("/health/ready")).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,1000))}assert(ready,"isolated server readiness");
 const a=await req("/api/auth/login","POST",null,{email:"staging@example.invalid",password});assert.equal(a.status,200);const first=(await a.json()).token;
 const b=await req("/api/auth/login","POST",null,{email:"staging@example.invalid",password});assert.equal(b.status,200);const second=(await b.json()).token;
 const devices=await req("/api/auth/devices","GET",first);assert.equal(devices.status,200);const list=(await devices.json()).sessions;assert.equal(list.length,2);const other=list.find(x=>!x.current);
 assert.equal((await req("/api/auth/devices/"+other.id,"DELETE",first)).status,200);
 assert.equal((await req("/api/auth/me","GET",second)).status,401);assert.equal((await req("/api/auth/me","GET",first)).status,200);
 assert.equal((await req("/api/admin-config/operations-risk","GET",first)).status,403);
 assert.equal((await req("/api/auth/passkeys/login-options","POST",null,{})).status,503);
 assert.equal((await req("/api/auth/logout-all","POST",first)).status,200);assert.equal((await req("/api/auth/me","GET",first)).status,401);
 console.log("Isolated API and session checks passed");
 }finally{child.kill("SIGTERM");await mongoose.disconnect().catch(()=>{});}
}main().catch(e=>{console.error(e);process.exitCode=1});