import { build } from "vite";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

function packageBuild(script, ...args) {
  const file = fileURLToPath(new URL(script, import.meta.url));
  execFileSync(process.execPath, [file, ...args], { stdio: "inherit" });
}

// Both standalone builds share a temporary Vite directory. Package each
// before running the next build so its assets are still available.
await build({ mode: "pocket" });
packageBuild("bundle.mjs", "pocket");
await build({ mode: "production" });
packageBuild("bundle.mjs");
await build({ mode: "mobile" });
packageBuild("mobile-build.mjs");
