import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
const read = (name) => readFileSync(new URL(name, import.meta.url));
const html = read("Fibrune.html");
const version = createHash("sha256").update(html).digest("hex").slice(0, 16);
const routes = new Map([
  ["/", ["text/html; charset=utf-8", html]],
  ...[192, 512].map((n) => [
    "/icon-" + n + ".png",
    ["image/png", read("icon-" + n + ".png")],
  ]),
  [
    "/app.webmanifest",
    [
      "application/manifest+json",
      JSON.stringify({
        name: "Fibrune",
        short_name: "Fibrune",
        start_url: "/",
        scope: "/",
        display: "standalone",
        background_color: "#111410",
        theme_color: "#111410",
        icons: [192, 512].map((n) => ({
          src: "/icon-" + n + ".png",
          sizes: n + "x" + n,
          type: "image/png",
        })),
      }),
    ],
  ],
  [
    "/sw.js",
    ["text/javascript", read("sw.js").toString().replace("BUILD_ID", version)],
  ],
]);
createServer((req, res) => {
  const asset = routes.get(req.url);
  if (!asset || req.headers.host !== "127.0.0.1:4178") {
    res.writeHead(404);
    return res.end();
  }
  res.writeHead(200, {
    "Content-Type": asset[0],
    "Cache-Control": "no-cache",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(asset[1]);
}).listen(4178, "127.0.0.1", () =>
  console.log("Fibrune available at http://127.0.0.1:4178/"),
);
