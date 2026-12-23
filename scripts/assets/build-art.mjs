import { brotliDecompressSync } from "node:zlib";
import fs from "node:fs";
import { describe } from "../../src/features/body/regions.ts";
import { muscles } from "../../src/domain/engine.ts";
import { MeshoptSimplifier as opt } from "meshoptimizer";
fs.mkdirSync(".generated", { recursive: true });
// Keep the binary payload compressed in Git. Build the viewer's text format locally.
const source = brotliDecompressSync(fs.readFileSync("assets/anatomy/anatomy.br"));
const boundary = source.indexOf(10) + 1;
if (!boundary) throw new Error("Missing anatomy header");
const packed = source.toString("utf8", 0, boundary) + source.toString("base64", boundary);
fs.writeFileSync(".generated/anatomy.dat", packed);
const projection = 760;
function makeArt() {
  const cut = packed.indexOf("\n");
  const meta = JSON.parse(packed.slice(0, cut));
  const raw = atob(packed.slice(cut + 1)),
    bytes = new Uint8Array(raw.length);
  for (let i = 0; i < bytes.length; i++) bytes[i] = raw.charCodeAt(i);
  const size = 1080,
    depth = new Float32Array(size * size).fill(-Infinity),
    light = new Float32Array(size * size);
  let offset = 0;
  // Project the same anatomy geometry as a halftone upper-body study.
  for (const [, n, count] of meta) {
    const xyz = new Int16Array(bytes.buffer, offset, n * 3),
      norm = new Int8Array(bytes.buffer, offset + n * 6, n * 3);
    offset += n * 12 + count * 2;
    for (let i = 0; i < xyz.length; i += 3) {
      const x = xyz[i],
        y = xyz[i + 1],
        z = xyz[i + 2];
      const u = Math.round(
          size * 0.5 + ((0.83 * x - 0.557 * z) * projection) / 23000,
        ),
        v = Math.round(60 + ((30900 - y) * projection) / 23000);
      if (u < 0 || v < 0 || u >= size || v >= size) continue;
      const d = 0.557 * x + 0.83 * z;
      const amount = Math.max(
        0,
        (-0.33 * norm[i] + 0.62 * norm[i + 1] + 0.7 * norm[i + 2]) / 127,
      );
      for (let a = -4; a <= 4; a++)
        for (let b = -4; b <= 4; b++) {
          if (a * a + b * b > 17) continue;
          const k = (v + a) * size + u + b;
          if (depth[k] < d) {
            depth[k] = d;
            light[k] = amount;
          }
        }
    }
  }

  // Keep the model-space depth. The banners can turn and scatter this study
  // on Canvas without opening a second WebGL context on a phone.
  const points = [];
  for (let y = 30; y < 965; y += 7) {
    for (let x = 52 + (y % 2) * 3; x < size - 52; x += 7) {
      const k = y * size + x;
      if (!Number.isFinite(depth[k])) continue;
      points.push(x - size / 2, y - 445, Math.round(depth[k] * projection / 23000),
        Math.round(light[k] * 255));
    }
  }
  fs.writeFileSync(".generated/portrait.dat",
    Buffer.from(Int16Array.from(points).buffer).toString("base64"));
}
makeArt();
const w = 600,
  h = 500;
function project() {
  const cut = packed.indexOf("\n"),
    meta = JSON.parse(packed.slice(0, cut));
  const raw = atob(packed.slice(cut + 1)),
    buf = Uint8Array.from(raw, (c) => c.charCodeAt(0)).buffer;
  const z = new Float32Array(w * h).fill(-Infinity),
    shade = new Float32Array(w * h),
    id = new Int8Array(w * h).fill(-2),
    side = new Int8Array(w * h);
  let offset = 0;
  for (const [name, n, k] of meta) {
    const pos = new Int16Array(buf, offset, n * 3),
      norm = new Int8Array(buf, offset + 6 * n, n * 3),
      tri = new Uint16Array(buf, offset + 12 * n, k);
    offset += 12 * n + 2 * k;
    const region = describe(name),
      idx = muscles.indexOf(region.region || ""),
      sign = region.side === "Left" ? 1 : region.side === "Right" ? -1 : 0;
    for (const face of [1, -1]) {
      const center = face === 1 ? 150 : 450;
      for (let i = 0; i < k; i += 3) {
        const a = tri[i] * 3,
          b = tri[i + 1] * 3,
          c = tri[i + 2] * 3;
        const x = center + (face * pos[a]) / 130,
          y = 250 - pos[a + 1] / 130;
        const bx = (face * (pos[b] - pos[a])) / 130,
          by = (pos[a + 1] - pos[b + 1]) / 130,
          cx = (face * (pos[c] - pos[a])) / 130,
          cy = (pos[a + 1] - pos[c + 1]) / 130;
        const det = bx * cy - by * cx;
        if (!det) continue;
        const endX = Math.min(w - 1, x + Math.max(0, bx, cx)),
          endY = Math.min(h - 1, y + Math.max(0, by, cy));
        for (
          let v = Math.max(0, Math.ceil(y + Math.min(0, by, cy)));
          v <= endY;
          v++
        ) {
          for (
            let u = Math.max(0, Math.ceil(x + Math.min(0, bx, cx)));
            u <= endX;
            u++
          ) {
            const r = ((u - x) * cy - (v - y) * cx) / det,
              s = ((v - y) * bx - (u - x) * by) / det,
              t = 1 - r - s;
            if (r < 0 || s < 0 || t < 0) continue;
            const d = face * (pos[a + 2] * t + pos[b + 2] * r + pos[c + 2] * s),
              j = v * w + u;
            if (d <= z[j]) continue;
            z[j] = d;
            id[j] = idx;
            side[j] = sign;
            shade[j] =
              0.52 +
              0.5 *
                Math.max(
                  0,
                  (face *
                    (norm[a + 2] * t + norm[b + 2] * r + norm[c + 2] * s) +
                    0.4 *
                      (norm[a + 1] * t + norm[b + 1] * r + norm[c + 1] * s)) /
                    127,
                );
          }
        }
      }
    }
  }
  return { shade, id, side };
}

const { id, shade, side } = project();
const map = [];
let skipped = 0;
for (let i = 0; i < id.length; i++) {
  if (id[i] === -2) {
    if (++skipped === 255) {
      map.push(255, 255);
      skipped = 0;
    }
    continue;
  }
  if (skipped) {
    map.push(255, skipped);
    skipped = 0;
  }
  map.push(
    (id[i] + 1) * 3 + side[i] + 1,
    Math.min(254, Math.round(shade[i] * 220)),
  );
}
fs.writeFileSync(".generated/flat.dat", Buffer.from(map).toString("base64"));
const [meta, raw] = packed.split("\n"),
  bytes = Buffer.from(raw, "base64");
const chunks = [],
  next = [];
let off = bytes.byteOffset;
await opt.ready;
for (const [name, n, k] of JSON.parse(meta)) {
  const pos = new Int16Array(bytes.buffer, off, 3 * n),
    norm = new Int8Array(bytes.buffer, off + 6 * n, 3 * n),
    color = new Uint8Array(bytes.buffer, off + 9 * n, 3 * n),
    indices = Uint32Array.from(new Uint16Array(bytes.buffer, off + 12 * n, k));
  off += 12 * n + 2 * k;
  const [idx] = opt.simplify(
    indices,
    Float32Array.from(pos),
    3,
    Math.min(k, Math.max(96, Math.round((k * 0.24) / 3) * 3)),
    0.02,
    ["Permissive"],
  );
  const [remap, len] = opt.compactMesh(idx);
  next.push([name, len, idx.length]);
  for (const a of [pos, norm, color]) {
    const dest = new a.constructor(3 * len);
    for (let i = 0; i < n; i++)
      if (remap[i] < len) dest.set(a.subarray(i * 3, i * 3 + 3), remap[i] * 3);
    chunks.push(Buffer.from(dest.buffer));
  }
  chunks.push(Buffer.from(Uint16Array.from(idx).buffer));
}
console.log(
  "Mobile groups and triangles",
  next.length,
  next.reduce((n, x) => n + x[2], 0) / 3,
);
fs.writeFileSync(
  ".generated/compact.dat",
  JSON.stringify(next) + "\n" + Buffer.concat(chunks).toString("base64"),
);
