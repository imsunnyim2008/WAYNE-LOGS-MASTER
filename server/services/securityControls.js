"use strict";
// Incident mode blocks outgoing/administrative money mutations only.
// Incoming provider webhooks and verification stay available to credit legitimate deposits.
function isLockedMutation(method,path){
 if(!["POST","PATCH","PUT","DELETE"].includes(method))return false;
 return path==="/api/wallet/transfers"||path==="/api/wallet/admin/credit"||path==="/api/wallet/admin/clear"||path==="/api/wallet/admin/transfer-pin"||path==="/api/orders"||/^\/api\/orders\/[^/]+\/wallet\/pay$/.test(path)||/^\/api\/orders\/admin\/[^/]+\/(refund|status)$/.test(path)||/^\/api\/wallet\/admin\/transactions\/[^/]+\/review$/.test(path);
}
function moneyLockdown(req,res,next){
 if(process.env.EMERGENCY_MONEY_LOCKDOWN==="true"&&isLockedMutation(req.method,req.path.replace(/\/+$/,"").toLowerCase()))return res.status(503).json({message:"This operation is temporarily paused for security review."});
 next();
}
function createAlertGate({now=Date.now,cooldownMs=3600000,max=5000}={}){
 const sent=new Map();
 return key=>{const t=now();if((sent.get(key)||0)>t)return false;for(const [id,until] of sent)if(until<=t)sent.delete(id);if(sent.size>=max)return false;sent.set(key,t+cooldownMs);return true};
}
module.exports={isLockedMutation,moneyLockdown,createAlertGate};