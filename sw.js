"use strict";
// Network only: do not cache authenticated content or replay transactions.
self.addEventListener("install",()=>self.skipWaiting());
self.addEventListener("activate",event=>event.waitUntil(self.clients.claim()));
self.addEventListener("fetch",event=>{
 const r=event.request;
 if(r.method!=="GET"||r.mode!=="navigate"||new URL(r.url).origin!==self.location.origin)return;
 event.respondWith(fetch(r).catch(()=>new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Offline | WAYNE LOGS</title><main style="font:16px system-ui;padding:36px;max-width:480px;margin:auto"><h1>WAYNE LOGS</h1><h2>You are offline</h2><p>Reconnect to view your account or payments securely. Transactions cannot be submitted offline.</p><a href="/">Return home</a></main></html>',{status:503,headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}})));
});
self.addEventListener("push",event=>{event.waitUntil(self.registration.showNotification("WAYNE LOGS",{body:"Open your account to check your notifications.",icon:"/assets/wayne-app.svg",tag:"wayne-account-notice"}))});
self.addEventListener("notificationclick",event=>{event.notification.close();event.waitUntil(self.clients.openWindow("/notifications"))});