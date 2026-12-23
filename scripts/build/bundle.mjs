import fs from "node:fs";
import { applyBrowserPolicy } from "./security-policy.mjs";
const read = (f) => fs.readFileSync(".generated/bundle/" + f, "utf8");
const html = read("index.html")
  .replace(
    /<script[^>]+src="\/([^"]+)"[^>]*><\/script>/,
    (_, file) =>
      '<script type="module">' +
      read(file).replace(/<\/script/gi, "<\\/script") +
      "</script>",
  )
  .replace(
    /<link[^>]+href="\/([^"]+.css)"[^>]*>/,
    (_, file) => "<style>" + read(file) + "</style>",
  );
fs.mkdirSync("dist/desktop", { recursive: true });
if (process.argv[2] === "pocket") {
  fs.writeFileSync("dist/Fibrune-mobile.html", applyBrowserPolicy(html, "pocket"));
} else {
  const desktop = html.replace(
    "</head>",
    `<script>if(location.origin==="http://127.0.0.1:4178"){const m=document.createElement("link");m.rel="manifest";m.href="/app.webmanifest";document.head.append(m);navigator.serviceWorker?.register("/sw.js")}</script></head>`,
  );
  fs.writeFileSync("dist/desktop/Fibrune.html", applyBrowserPolicy(desktop, "production"));
  for (const file of ["offline.mjs", "sw.js", "Open-Fibrune.cmd"])
    fs.copyFileSync("desktop/" + file, "dist/desktop/" + file);
  for (const size of [192, 512])
    fs.copyFileSync(
      "assets/branding/icon-" + size + ".png",
      "dist/desktop/icon-" + size + ".png",
    );
  fs.copyFileSync("docs/user-guide.md", "dist/desktop/START-HERE.md");
  fs.copyFileSync("licenses/Attribution.txt", "dist/desktop/Attribution.txt");
}
