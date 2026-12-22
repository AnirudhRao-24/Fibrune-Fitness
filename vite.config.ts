import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";
export default defineConfig(({ mode }) => {
  const web = mode === "mobile";
  const compact = web || mode === "pocket";
  const mesh = compact
    ? "./.generated/compact.dat"
    : "./.generated/anatomy.dat";
  return {
    base: web ? "./" : "/",
    resolve: {
      alias: [
        {
          find: /^@anatomy\?raw$/,
          replacement:
            fileURLToPath(new URL(mesh, import.meta.url)).replaceAll(
              "\\",
              "/",
            ) + "?raw",
        },
      ],
    },
    build: {
      outDir: web ? "dist/mobile" : ".generated/bundle",
      assetsInlineLimit: web ? 4096 : 14000000,
      target: ["es2022", "safari15.4", "chrome96"],
      rolldownOptions: { output: { codeSplitting: web } },
    },
  };
});
