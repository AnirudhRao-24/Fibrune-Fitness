const scope=self.registration.scope
const prefix=scope+"fibrune-web-",version=scope+"fibrune-web-f60feaabae9e3ac0"
self.addEventListener("install",e=>e.waitUntil(caches.open(version).then(c=>c.addAll(["./","./index.html","./icon-192.png","./icon-512.png","./app.webmanifest","./assets/Anatomy-D2i_XDNp.js","./assets/barlow-condensed-latin-600-normal-BFJEwTuo.woff","./assets/barlow-condensed-latin-600-normal-DepVgxBB.woff2","./assets/icon-192-D7tqL4hZ.png","./assets/index-Bib1D3wv.js","./assets/index-uHsfxIQM.css","./assets/inter-latin-wght-normal-B-_oQOMI.woff2"]))))
self.addEventListener("activate",e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith(prefix)&&k!==version)await caches.delete(k)
 await self.clients.claim()
})()))
self.addEventListener("fetch",e=>{
 if(!e.request.url.startsWith(scope)||e.request.method!=="GET")return
 // This cache contains only static build files. Module requests can vary by Origin.
 e.respondWith(caches.open(version).then(async c=>await c.match(e.request,{ignoreSearch:true,ignoreVary:true})||fetch(e.request)))
})