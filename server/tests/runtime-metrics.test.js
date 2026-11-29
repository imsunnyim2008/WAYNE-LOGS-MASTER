"use strict";
const assert=require("node:assert/strict"),{EventEmitter}=require("node:events"),{createMetrics}=require("../services/runtimeMetrics");
let time=0;const m=createMetrics({now:()=>time,capacity:2});
function hit(ms,status,abort=false){const r=new EventEmitter();r.statusCode=status;r.writableFinished=!abort;m.middleware({},r,()=>{});time+=ms;r.emit(abort?"close":"finish");r.emit("close")}
hit(10,200);hit(20,503);hit(30,200);hit(1,200,true);
const s=m.snapshot();assert.equal(s.requests,4);assert.equal(s.completed,3);assert.equal(s.serverErrors,1);assert.equal(s.aborted,1);assert.equal(s.averageMs,20);assert.equal(s.p95Ms,30);console.log("Runtime metrics tests passed");