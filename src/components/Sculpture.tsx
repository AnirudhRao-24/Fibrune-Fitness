import { useEffect, useRef, type RefObject } from "react";
import { createPortal } from "react-dom";
import packed from "../../.generated/portrait.dat?raw";

let cloud: Int16Array | undefined;
function points() {
  return cloud ??= new Int16Array(
    Uint8Array.from(atob(packed), (value) => value.charCodeAt(0)).buffer,
  );
}

const colors = ["#728a54", "#92ae68", "#b8d67f", "#d2ef9b", "#eafab8", "#f6ffd7"];

export function Sculpture({ anchor, scene }: {
  anchor: RefObject<HTMLElement | null>;
  scene: "hero" | "entry";
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = ref.current;
    const host = anchor.current;
    if (!element || !host) return;
    const canvas = element;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const context = ctx;
    const inHero = scene === "hero";
    const pointerSurface = inHero ? host : window;
    const leaveSurface = inHero ? host : document.documentElement;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const compact = matchMedia("(pointer: coarse), (max-width: 650px)");
    const data = points();
    const projected = new Float32Array(data.length);
    let width = 0, height = 0, frame = 0, lastFrame = 0, visible = true;
    let centerX = 0, centerY = 0, scale = 1;
    let cursorX = 0, cursorY = 0, yaw = 0, pitch = 0, targetYaw = 0, targetPitch = 0;
    let energy = 0, targetEnergy = 0, burst = 0;

    function request() {
      if (!frame && visible && !document.hidden) frame = requestAnimationFrame(draw);
    }
    function draw(now: number) {
      frame = 0;
      if (!visible || !width || !height || document.hidden) return;
      const elapsed = lastFrame ? Math.min(now - lastFrame, 100) : 17;
      lastFrame = now;
      const speed = motion.matches ? 1 : 1 - Math.exp(-elapsed / 112);
      yaw += (targetYaw - yaw) * speed;
      pitch += (targetPitch - pitch) * speed;
      energy += (targetEnergy - energy) * speed;
      burst *= Math.exp(-elapsed / 125);
      const cos = Math.cos(yaw), sin = Math.sin(yaw);
      const onPhone = compact.matches;
      const stride = onPhone ? 8 : 4;
      const radius = Math.min(155, width * 0.29);
      const spread = Math.min(1, energy + burst * 0.2);
      context.clearRect(0, 0, width, height);
      for (let i = 0; i < data.length; i += stride) {
        const x = data[i] * cos + data[i + 2] * sin;
        const z = data[i + 2] * cos - data[i] * sin;
        const depth = 1 + z * 0.00048;
        let u = centerX + x * depth * scale;
        let v = centerY + (data[i + 1] + z * pitch) * depth * scale;
        const index = i / 4;
        const drifting = spread > 0.02 && index % 13 < 2;
        if (drifting) {
          // Scatter a fraction of the portrait across the drawing surface.
          const fieldX = ((index * 0.61803398875 + 0.5) % 1) * width;
          const fieldY = ((index * 0.75487766625 + 0.5) % 1) * height;
          u += (fieldX - u) * spread;
          v += (fieldY - v) * spread;
        }
        const distance = Math.hypot(u - cursorX, v - cursorY);
        const force = Math.max(0, 1 - distance / radius) ** 2 * (energy + burst) * 68;
        if (force) {
          u += force * ((u - cursorX) * 0.85 - (v - cursorY) * 0.4) / Math.max(18, distance);
          v += force * ((v - cursorY) * 0.85 + (u - cursorX) * 0.4) / Math.max(18, distance);
        }
        projected[i] = u;
        projected[i + 1] = v;
        const bottomFade = Math.min(1, Math.max(0, (520 - data[i + 1]) / 250));
        const edgeFade = inHero
          ? Math.min(1, Math.max(0, Math.min(u, v, width - u, height - v) / 22))
          : 1;
        const dotSize = (0.35 + data[i + 3] / 255) * scale * (onPhone ? 2 : 1.65) + force * 0.012;
        projected[i + 2] = edgeFade * (drifting
          ? dotSize * bottomFade * (1 - spread) + spread * (0.45 + data[i + 3] / 410)
          : dotSize * bottomFade);
        projected[i + 3] = Math.min(5, Math.floor(data[i + 3] / 44 + force / 40)) +
          (drifting ? colors.length : 0);
      }
      for (let band = 0; band < colors.length * 2; band++) {
        context.fillStyle = colors[band % colors.length];
        context.globalAlpha = band < colors.length ? 1 : 1 - 0.53 * spread;
        context.beginPath();
        for (let i = 0; i < projected.length; i += stride) {
          if (projected[i + 3] !== band || projected[i + 2] < 0.22) continue;
          const x = projected[i], y = projected[i + 1], r = projected[i + 2];
          if (r < 0.86) context.rect(x - r, y - r, r * 2, r * 2);
          else {
            context.moveTo(x + r, y);
            context.arc(x, y, r, 0, Math.PI * 2);
          }
        }
        context.fill();
      }
      context.globalAlpha = 1;
      if (Math.abs(yaw - targetYaw) + Math.abs(pitch - targetPitch) +
          Math.abs(energy - targetEnergy) + burst > 0.009) request();
      else lastFrame = 0;
    }
    function place() {
      if (inHero) {
        centerX = width * 0.74;
        centerY = height * 0.49;
        scale = Math.min(width / 950, height / 865);
        return;
      }
      const rect = anchor.current?.getBoundingClientRect();
      if (!rect) return;
      if (width <= 740) {
        centerX = rect.left + rect.width * 0.72;
        centerY = rect.top + rect.height * 0.91;
        scale = Math.min(width / 870, height / 1100, 0.55);
      } else {
        centerX = rect.left + rect.width * 0.63;
        centerY = height * 0.51 + rect.top;
        scale = Math.min(rect.width / 680, height / 720);
      }
    }
    function reposition() {
      place();
      request();
    }
    function resize() {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      if (!width || !height) return;
      const ratio = Math.min(devicePixelRatio || 1, compact.matches ? 1.25 : 1.6, Math.sqrt(3_000_000 / (width * height)));
      const pixelWidth = Math.round(width * ratio), pixelHeight = Math.round(height * ratio);
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
      context.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
      reposition();
    }
    function move(event: Event) {
      if (!(event instanceof PointerEvent) || motion.matches || !visible || !width || !height) return;
      const bounds = inHero ? canvas.getBoundingClientRect() : undefined;
      cursorX = event.clientX - (bounds?.left ?? 0);
      cursorY = event.clientY - (bounds?.top ?? 0);
      if (inHero && (cursorX < 0 || cursorX > width || cursorY < 0 || cursorY > height)) {
        release();
        return;
      }
      targetYaw = (cursorX / width - 0.5) * 0.5;
      targetPitch = (cursorY / height - 0.5) * 0.24;
      targetEnergy = 0.98;
      if (event.type === "pointerdown" && !(event.target instanceof Element && event.target.closest("input, button, a, select"))) burst = 1.4;
      request();
    }
    function endTouch(event: PointerEvent) {
      if (event.pointerType !== "mouse") release();
    }
    function release() {
      targetYaw = targetPitch = targetEnergy = 0;
      if (motion.matches) burst = 0;
      request();
    }
    const observer = new ResizeObserver(inHero ? resize : reposition);
    observer.observe(host);
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) reposition();
      else {
        cancelAnimationFrame(frame);
        frame = lastFrame = 0;
        yaw = pitch = energy = burst = 0;
        release();
        context.clearRect(0, 0, width, height);
      }
    });
    intersection.observe(host);
    window.addEventListener("resize", resize);
    if (!inHero) window.addEventListener("scroll", reposition, { passive: true });
    pointerSurface.addEventListener("pointermove", move, { passive: true });
    pointerSurface.addEventListener("pointerdown", move, { passive: true });
    window.addEventListener("pointerup", endTouch);
    window.addEventListener("pointercancel", release);
    window.addEventListener("blur", release);
    leaveSurface.addEventListener("pointerleave", release);
    document.addEventListener("visibilitychange", request);
    motion.addEventListener("change", release);
    resize();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      intersection.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", reposition);
      pointerSurface.removeEventListener("pointermove", move);
      pointerSurface.removeEventListener("pointerdown", move);
      window.removeEventListener("pointerup", endTouch);
      window.removeEventListener("pointercancel", release);
      window.removeEventListener("blur", release);
      leaveSurface.removeEventListener("pointerleave", release);
      document.removeEventListener("visibilitychange", request);
      motion.removeEventListener("change", release);
    };
  }, [anchor, scene]);
  const canvas = <canvas className="particleCanvas" aria-hidden="true" ref={ref} />;
  return scene === "hero" ? canvas : createPortal(canvas, document.body);
}
