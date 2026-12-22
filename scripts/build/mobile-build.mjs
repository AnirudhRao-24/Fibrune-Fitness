import fs from "node:fs";
import { createHash } from "node:crypto";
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
const files = [
  "./",
  "./index.html",
  "./icon-192.png",
  "./icon-512.png",
  "./app.webmanifest",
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
self.addEventListener("activate",e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith(prefix)&&k!==version)await caches.delete(k)
 await self.clients.claim()
})()))
self.addEventListener("fetch",e=>{
 if(!e.request.url.startsWith(scope)||e.request.method!=="GET")return
 // This cache contains only static build files. Module requests can vary by Origin.
 e.respondWith(caches.open(version).then(async c=>await c.match(e.request,{ignoreSearch:true,ignoreVary:true})||fetch(e.request)))
})`,
);
const page = fs
  .readFileSync(root + "index.html", "utf8")
  .replace(
    "</head>",
    '<link rel="manifest" href="./app.webmanifest"><link rel="apple-touch-icon" href="./icon-192.png"><script>if(!window.FibruneAndroid&&"serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}))</script></head>',
  );
fs.writeFileSync(root + "index.html", page);
