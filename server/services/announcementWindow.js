"use strict";
function parse(value){
 if(value===null||value==="")return null;
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value))throw Error("Use a valid announcement date.");
 const d=new Date(value);
 if(!Number.isFinite(d.getTime())||d.toISOString()!==value)throw Error("Invalid announcement date.");
 return d;
}
function validateWindow(start,end){
 const a=parse(start),b=parse(end);
 if(a&&b&&a>=b)throw Error("The announcement end must be after the start.");
 return {announcementStartsAt:a,announcementEndsAt:b};
}
function visible(s,now=new Date()){
 if(s.announcementEnabled!==true)return false;
 const a=s.announcementStartsAt?new Date(s.announcementStartsAt):null,b=s.announcementEndsAt?new Date(s.announcementEndsAt):null;
 return (!a||a<=now)&&(!b||now<b);
}
module.exports={validateWindow,visible};