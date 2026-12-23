import fs from "node:fs";
import { createHash } from "node:crypto";
import { applyBrowserPolicy } from "./security-policy.mjs";
const root = "dist/mobile/";
for (const f of ["icon-192.png", "icon-512.png"])
  fs.copyFileSync("assets/branding/" + f, root + f);
const manifest = {
  name: "Fibrune",
  short_name: "Fibrune",
  display: "standalone",
  scope: "./",
  start_url: "./",
  theme_color: "#111410",
  background_color: "#111410",
  icons: [192, 512].map((n) => ({
    src: "./icon-" + n + ".png",
    sizes: n + "x" + n,
    type: "image/png",
  })),
};
fs.writeFileSync(root + "app.webmanifest", JSON.stringify(manifest));
fs.writeFileSync(
  root + "register-sw.js",
  'if(location.hostname!=="appassets.androidplatform.net"&&"serviceWorker"in navigator)navigator.serviceWorker.register("./sw.js").catch(()=>{});',
);
const page = fs.readFileSync(root + "index.html", "utf8").replace(
  "</head>",
  '<link rel="manifest" href="./app.webmanifest"><link rel="apple-touch-icon" href="./icon-192.png"><script defer src="./register-sw.js"></script></head>',
);
fs.writeFileSync(root + "index.html", applyBrowserPolicy(page, "mobile"));
const files = [
  "./",
  "./index.html",
  "./icon-192.png",
  "./icon-512.png",
  "./app.webmanifest",
  "./register-sw.js",
  ...fs.readdirSync(root + "assets").map((n) => "./assets/" + n),
];
const prefix = "fibrune-web-";
const key =
  prefix +
  createHash("sha256")
    .update(
      files
        .slice(1)
        .map((f) => fs.readFileSync(root + f))
        .join(""),
    )
    .digest("hex")
    .slice(0, 16);
fs.writeFileSync(
  root + "sw.js",
  `const scope=self.registration.scope
const prefix=scope+"${prefix}",version=scope+"${key}"
self.addEventListener("install",e=>e.waitUntil(caches.open(version).then(c=>c.addAll(${JSON.stringify(files)}))))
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
const staticUrls=new Set(${JSON.stringify(files)}.map(file=>new URL(file,scope).href))`,
);
