import { useEffect, useRef } from "react";
import packed from "../../.generated/dots.dat?raw";
// Keep the projection scale independent of the drawing area so moving particles
// and shoulders can pass beyond the original portrait on every side.
const artSize = 1080;
function makePortrait() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = artSize;
  const ctx = canvas.getContext("2d")!;
  const size = artSize,
    light = atob(packed);
  const compact = matchMedia("(max-width: 800px), (pointer:coarse)").matches;
  const stride = compact ? 6 : 4;
  const points: {
    x: number;
    y: number;
    r: number;
    alpha: number;
    dx: number;
    dy: number;
    vx: number;
    vy: number;
    seed: number;
  }[] = [];
  ctx.fillStyle = "#d4ff80";
  for (let y = 0; y < size; y += stride)
    for (let x = 0; x < size; x += stride) {
      const v = light.charCodeAt((y >> 2) * 270 + (x >> 2));
      if (!v) continue;
      const a = (v - 1) / 254,
        r = ((0.72 + 1.15 * a) * stride) / 4;
      const edge = Math.min(1, x / 160, (size - x) / 160, (size - y) / 320);
      ctx.globalAlpha = (0.26 + 0.74 * a) * edge * edge * (3 - 2 * edge);
      points.push({
        x,
        y,
        r,
        alpha: ctx.globalAlpha,
        dx: 0,
        dy: 0,
        vx: 0,
        vy: 0,
        seed: Math.sin(x * 0.35 + y * 0.29),
      });
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

  const buckets = Array.from({ length: 100 }, () => [] as typeof points);
  for (const p of points)
    buckets[Math.floor(p.x / 108) + 10 * Math.floor(p.y / 108)].push(p);
  return { still: canvas, buckets, stride };
}
let portrait: ReturnType<typeof makePortrait> | undefined;
export function Sculpture() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext("2d")!;
    const size = canvas.width;
    const { still, buckets, stride } = (portrait ??= makePortrait());
    ctx.drawImage(still, 0, 0);
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const panel = canvas.closest<HTMLElement>(".fresh, .entry")!;
    let px = -500,
      py = -500,
      last = 0,
      frame = 0,
      impulse = 0,
      inside = false;
    const active = new Set<(typeof buckets)[number][number]>();
    function draw(t: number) {
      frame = 0;
      const dt = Math.min(2, Math.max(0.32, (t - last) / 16.67));
      last = t;
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, size, size);
      ctx.drawImage(still, 0, 0);
      if (media.matches) {
        for (const p of active) p.dx = p.dy = p.vx = p.vy = 0;
        active.clear();
        return;
      }
      if (inside || impulse > 0.01) {
        const r = 112 + impulse * 48;
        for (
          let by = Math.max(0, Math.floor((py - r) / 108));
          by <= Math.min(9, Math.floor((py + r) / 108));
          by++
        )
          for (
            let bx = Math.max(0, Math.floor((px - r) / 108));
            bx <= Math.min(9, Math.floor((px + r) / 108));
            bx++
          )
            for (const p of buckets[by * 10 + bx])
              if ((p.x - px) ** 2 + (p.y - py) ** 2 < r * r) active.add(p);
      }
      let moving = false;
      for (const p of active) {
        const dx = p.x - px,
          dy = p.y - py,
          dist = Math.hypot(dx, dy) || 1;
        const strength = Math.max(0, 1 - dist / (112 + impulse * 48));
        const push = (inside ? 43 : 0) + impulse * 64;
        const scale = (strength * strength * push) / Math.max(17, dist);
        const tx = (dx - dy * 0.32 + p.seed * 14) * scale,
          ty = (dy + dx * 0.32 + p.seed * 8) * scale;
        p.vx = (p.vx + (tx - p.dx) * 0.095 * dt) * Math.pow(0.76, dt);
        p.vy = (p.vy + (ty - p.dy) * 0.095 * dt) * Math.pow(0.76, dt);
        p.dx += p.vx * dt;
        p.dy += p.vy * dt;
        moving ||= Math.abs(p.vx) + Math.abs(p.vy) > 0.018;
        if (
          Math.abs(p.dx) + Math.abs(p.dy) + Math.abs(p.vx) + Math.abs(p.vy) <
          0.045
        ) {
          p.dx = p.dy = p.vx = p.vy = 0;
          active.delete(p);
          continue;
        }
        ctx.clearRect(p.x - stride / 2, p.y - stride / 2, stride, stride);
      }
      ctx.fillStyle = "#e2ffa7";
      for (const p of active) {
        const glow = Math.min(1, (Math.abs(p.dx) + Math.abs(p.dy)) * 0.086);
        ctx.globalAlpha = Math.min(1, p.alpha + glow * 0.56);
        ctx.beginPath();
        ctx.arc(p.x + p.dx, p.y + p.dy, p.r + 0.43 * glow, 0, Math.PI * 2);
        ctx.fill();
      }
      if (inside || impulse > 0.01) {
        const glow = ctx.createRadialGradient(px, py, 0, px, py, 144);
        glow.addColorStop(0, "#cafa5a33");
        glow.addColorStop(1, "#bfea4500");
        ctx.globalAlpha = 1;
        ctx.fillStyle = glow;
        ctx.fillRect(px - 145, py - 145, 290, 290);
      }
      impulse *= Math.pow(0.9, dt);
      if (impulse > 0.01 || moving) frame = requestAnimationFrame(draw);
    }
    function start() {
      if (!frame) frame = requestAnimationFrame(draw);
    }
    function move(e: PointerEvent) {
      if (
        media.matches ||
        (e.target as Element)?.closest("input,button,a,select")
      )
        return;
      const r = canvas.getBoundingClientRect();
      if (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      ) {
        if (inside) leave();
        return;
      }
      px = ((e.clientX - r.left) * size) / r.width;
      py = ((e.clientY - r.top) * size) / r.height;
      inside = true;
      if (e.type === "pointerdown") impulse = 1;
      start();
    }
    function leave() {
      inside = false;
      impulse = 0;
      start();
    }
    function release(e: PointerEvent) {
      if (e.pointerType !== "mouse") leave();
    }
    panel.addEventListener("pointermove", move);
    panel.addEventListener("pointerdown", move);
    panel.addEventListener("pointerup", release);
    panel.addEventListener("pointerleave", leave);
    panel.addEventListener("pointercancel", leave);
    media.addEventListener("change", leave);
    return () => {
      cancelAnimationFrame(frame);
      for (const p of active) p.dx = p.dy = p.vx = p.vy = 0;
      panel.removeEventListener("pointermove", move);
      panel.removeEventListener("pointerdown", move);
      panel.removeEventListener("pointerup", release);
      panel.removeEventListener("pointerleave", leave);
      panel.removeEventListener("pointercancel", leave);
      media.removeEventListener("change", leave);
    };
  }, []);
  return <canvas width={artSize} height={artSize} aria-hidden ref={ref} />;
}
