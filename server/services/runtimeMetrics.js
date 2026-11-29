"use strict";
function createMetrics({now=()=>Number(process.hrtime.bigint()/1000000n),capacity=256}={}){
 const samples=[];let requests=0,completed=0,serverErrors=0,aborted=0,totalMs=0;
 function middleware(req,res,next){
  const started=now();requests++;let done=false;
  function finish(closed){if(done)return;done=true;if(closed&&!res.writableFinished){aborted++;return}const duration=Math.max(0,now()-started);completed++;totalMs+=duration;if(res.statusCode>=500)serverErrors++;samples.push(duration);if(samples.length>capacity)samples.shift();}
  res.once("finish",()=>finish(false));res.once("close",()=>finish(true));next();
 }
 function snapshot(){const sorted=[...samples].sort((a,b)=>a-b);return{requests,completed,serverErrors,aborted,averageMs:completed?Math.round(totalMs/completed):0,p95Ms:sorted.length?sorted[Math.ceil(sorted.length*.95)-1]:0,uptimeSeconds:Math.floor(process.uptime())};}
 return{middleware,snapshot};
}
module.exports={createMetrics};