const scope=self.registration.scope
const prefix=scope+"fibrune-web-",version=scope+"fibrune-web-c394934daea9b249"
self.addEventListener("install",e=>e.waitUntil(caches.open(version).then(c=>c.addAll(["./","./index.html","./icon-192.png","./icon-512.png","./app.webmanifest","./register-sw.js","./assets/Anatomy-DvumivBm.js","./assets/barlow-condensed-latin-600-normal-BFJEwTuo.woff","./assets/barlow-condensed-latin-600-normal-DepVgxBB.woff2","./assets/icon-192-D7tqL4hZ.png","./assets/index-CtonfR0y.js","./assets/index-nw8SLS8T.css","./assets/inter-latin-wght-normal-B-_oQOMI.woff2"]))))
self.addEventListener("message",e=>{
 if(e.data?.type==="FIBRUNE_APPLY_UPDATE"&&e.source?.url?.startsWith(scope))e.waitUntil(self.skipWaiting())
})
self.addEventListener("activate",e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith(prefix)&&k!==version)await caches.delete(k)
 await self.clients.claim()
})()))
self.addEventListener("fetch",e=>{
 const url=new URL(e.request.url)
 url.search=""
 if(e.request.method!=="GET"||!staticUrls.has(url.href))return
 e.respondWith(caches.open(version).then(async c=>await c.match(e.request,{ignoreSearch:true,ignoreVary:true})||fetch(e.request)))
})
const staticUrls=new Set(["./","./index.html","./icon-192.png","./icon-512.png","./app.webmanifest","./register-sw.js","./assets/Anatomy-DvumivBm.js","./assets/barlow-condensed-latin-600-normal-BFJEwTuo.woff","./assets/barlow-condensed-latin-600-normal-DepVgxBB.woff2","./assets/icon-192-D7tqL4hZ.png","./assets/index-CtonfR0y.js","./assets/index-nw8SLS8T.css","./assets/inter-latin-wght-normal-B-_oQOMI.woff2"].map(file=>new URL(file,scope).href))