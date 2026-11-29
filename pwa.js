"use strict";
(function(){
 if(!("serviceWorker" in navigator)||!window.isSecureContext)return;
 if(!["waynelogs.com","www.waynelogs.com","localhost"].includes(location.hostname))return;
 const init=()=>navigator.serviceWorker.register("/sw.js",{scope:"/"}).catch(()=>{});
 if(document.readyState==="complete")init();else addEventListener("load",init,{once:true});
 let installEvent;
 addEventListener("beforeinstallprompt",event=>{event.preventDefault();installEvent=event;const b=document.getElementById("wayneInstall");if(b)b.hidden=false;});
 addEventListener("appinstalled",()=>{installEvent=null;const b=document.getElementById("wayneInstall");if(b)b.hidden=true;});
 const setup=()=>{const b=document.getElementById("wayneInstall");if(b){b.hidden=!installEvent;b.onclick=async()=>{if(!installEvent)return;const e=installEvent;installEvent=null;b.hidden=true;try{await e.prompt();await e.userChoice}catch{}}}};
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",setup,{once:true});else setup();
})();