import { useEffect, useRef, useState } from "react";

import * as T from "three";

import detailed from "@anatomy?raw";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import compact from "../../../.generated/compact.dat?raw";
import { color, outlook, type State } from "../../domain/engine";
import { Map2D } from "./Map2D";
import { describe } from "./regions.ts";

function load(packed: string) {
  const split = packed.indexOf("\n");
  const meta: [string, number, number][] = JSON.parse(packed.slice(0, split));
  const encoded = packed.slice(split + 1);
  const native = (Uint8Array as any).fromBase64;
  const bytes = native ? native.call(Uint8Array, encoded) : decode(encoded);
  function decode(src: string) {
    const raw = atob(src),
      out = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }
  let offset = 0;
  const material = new T.MeshPhongMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    specular: 0x1e1e1e,
    shininess: 26,
  });
  return meta.map(([id, n, count]) => {
    const geometry = new T.BufferGeometry(),
      len = 3 * n;
    const positions = new Int16Array(bytes.buffer, offset, len);
    geometry.setAttribute("position", new T.BufferAttribute(positions, 3));
    geometry.setAttribute(
      "normal",
      new T.BufferAttribute(
        new Int8Array(bytes.buffer, offset + 2 * len, len),
        3,
        true,
      ),
    );
    geometry.setAttribute(
      "color",
      new T.BufferAttribute(
        new Uint8Array(bytes.buffer, offset + 3 * len, len),
        3,
        true,
      ),
    );
    geometry.setIndex(
      new T.BufferAttribute(
        new Uint16Array(bytes.buffer, offset + 4 * len, count),
        1,
      ),
    );
    offset += 4 * len + 2 * count;
    const part = new T.Mesh(geometry, material);
    part.name = id;
    part.userData = describe(id);
    part.scale.setScalar(59 / 36000);
    return part;
  });
}

export function Anatomy({
  state,
  heat = false,
  focus,
  shown = Date.now(),

  pick,
}: {
  state: State;
  heat?: boolean;
  focus?: Record<string, number>;
  shown?: number;

  pick: (m: string) => void;
}) {
  const tip = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null),
    data = useRef({ state, pick, heat, focus }),
    [flat, fallback] = useState(false),
    [hover, label] = useState("");
  const detail = describe(hover),
    group = state.find((v) => v.name === detail.region),
    score = group?.sides?.[detail.side] || group;

  data.current = { state, pick, heat, focus };
  const request = useRef(() => {});
  useEffect(() => {
    request.current();
  }, [state, heat, focus]);

  useEffect(() => {
    if (flat) return;

    const mobileGPU = matchMedia(
      "(pointer:coarse), (max-width: 800px)",
    ).matches;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let renderer: T.WebGLRenderer;

    try {
      renderer = new T.WebGLRenderer({ alpha: true, antialias: !mobileGPU });
    } catch {
      fallback(true);

      return;
    }

    const el = host.current!,
      canvas = renderer.domElement,
      scene = new T.Scene(),
      cam = new T.OrthographicCamera(),
      ray = new T.Raycaster();

    el.append(canvas);

    cam.position.z = 180;

    cam.far = 400;

    scene.add(new T.HemisphereLight(0xffffff, 0x757983, 0.62));

    for (const [x, y, z, i] of [
      [-60, 89, 72, 1.72],

      [60, 42, -70, 3.65],

      [62, 12, 46, 0.46],
    ]) {
      let l = new T.DirectionalLight(0xffffff, i);

      l.position.set(x, y, z);

      scene.add(l);
    }

    let group = new T.Group(),
      parts = load(mobileGPU ? compact : detailed),
      frame = 0,
      over = "",
      drag: number | null = null,
      start = 0;
    // Draw once. Keep individual bounds and names for fast pointer picking.
    const surface = new T.Mesh(
      mergeGeometries(parts.map((p) => p.geometry)),
      parts[0].material,
    );
    surface.scale.copy(parts[0].scale);
    const colors = surface.geometry.getAttribute("color") as T.BufferAttribute;
    const original = colors.array.slice(),
      base = original.slice();
    const ranges = new Map<string, [number, number]>();
    let cursor = 0;
    for (const part of parts) {
      const end = cursor + part.geometry.getAttribute("position").count;
      ranges.set(part.name, [cursor, end]);
      cursor = end;
    }
    const inverse = new T.Matrix4();
    // Picking only needs the parent transform. Keep the hundreds of small meshes
    // outside the render tree and transform the ray once into model space.
    for (const part of parts) {
      part.updateMatrixWorld();
      part.geometry.computeBoundingBox();
      part.geometry.computeBoundingSphere();
    }
    group.add(surface);
    let highlighted = "";
    scene.add(group);
    let visible = true,
      disposed = false,
      lastFrame = 0,
      hoverEvent: PointerEvent | null = null;
    let ratio = 1,
      slowFrames = 0,
      adaptive = false;
    function schedule() {
      if (!disposed && visible && !document.hidden && !frame)
        frame = requestAnimationFrame(draw);
    }
    function invalidate() {
      schedule();
    }
    request.current = invalidate;
    function visibility() {
      if (!document.hidden) invalidate();
    }
    document.addEventListener("visibilitychange", visibility);
    const io = new IntersectionObserver((entries) => {
      visible = entries[0].isIntersecting;
      if (visible) invalidate();
    });
    io.observe(el);
    const lost = (e: Event) => {
      e.preventDefault();
      fallback(true);
    };
    canvas.addEventListener("webglcontextlost", lost);
    function resize() {
      const w = el.clientWidth,
        h = el.clientHeight;

      if (!w || !h) {
        over = "";
        label("");
        return;
      }
      // Symmetric overscan keeps raycasting and cursor-relative zoom centered
      // on the viewer while rendering beneath the adjacent interface.
      const mobile = matchMedia("(max-width: 800px)").matches;
      const padX = mobile ? 0 : Math.min(190, Math.round(w * 0.29)),
        padY = mobile ? Math.round(h * 0.16) : 0;
      const width = w + 2 * padX,
        height = h + 2 * padY;
      ratio = Math.min(
        devicePixelRatio || 1,
        mobileGPU ? 1.75 : 2,
        Math.sqrt((mobileGPU ? 1050000 : 3200000) / (width * height)),
      );
      renderer.setDrawingBufferSize(
        width,
        height,
        adaptive ? ratio * 0.72 : ratio,
      );
      canvas.style.width = width + "px";
      canvas.style.height = height + "px";
      schedule();
      canvas.style.left = -padX + "px";
      canvas.style.top = -padY + "px";

      cam.top =
        (Math.max(mobileGPU && h < 500 ? 69 : mobile ? 60 : 56, (31 * h) / w) *
          height) /
        h;

      cam.bottom = -cam.top;

      cam.right = (cam.top * width) / height;

      cam.left = -cam.right;

      cam.updateProjectionMatrix();
    }

    let ro = new ResizeObserver(resize);

    ro.observe(el);

    resize();

    function hit(e: PointerEvent) {
      let r = canvas.getBoundingClientRect();

      ray.setFromCamera(
        new T.Vector2(
          ((e.clientX - r.left) * 2) / r.width - 1,

          1 - ((e.clientY - r.top) * 2) / r.height,
        ),

        cam,
      );

      ray.ray.applyMatrix4(inverse.copy(group.matrixWorld).invert());
      let m = ray.intersectObjects(parts, false)[0]?.object.name;

      return m && m != "base" ? m : "";
    }

    let yaw = 0,
      pitch = 0,
      zoom = 1,
      x = 0,
      y = 0,
      button = 0,
      moved = false,
      lastY = 0,
      firstY = 0;

    const fingers = new Map<number, [number, number]>();

    let timer = 0;

    function clampView() {
      const span = 1 - 1 / zoom;

      x = T.MathUtils.clamp(x, -30 * span, 30 * span);

      y = T.MathUtils.clamp(y, -52 * span, 52 * span);
    }

    function magnify(scale: number, u: number, v: number) {
      const r = canvas.getBoundingClientRect(),
        next = T.MathUtils.clamp(zoom * scale, 1, 6);

      x +=
        ((2 * (u - r.left)) / r.width - 1) * cam.right * (1 / zoom - 1 / next);

      y += (1 - (2 * (v - r.top)) / r.height) * cam.top * (1 / zoom - 1 / next);

      zoom = next;
      clampView();
    }

    const reset = () => {
      window.clearTimeout(timer);
      yaw = pitch = x = y = 0;
      zoom = 1;
      over = "";
      label("");
      invalidate();
    };
    let tapTime = -Infinity,
      tapX = 0,
      tapY = 0;
    canvas.oncontextmenu = (e) => e.preventDefault();

    canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        schedule();

        magnify(
          Math.exp(-0.00155 * e.deltaY * (e.deltaMode === 1 ? 16 : 1)),
          e.clientX,
          e.clientY,
        );

        over = "";
        label("");
      },
      { passive: false },
    );

    canvas.ondblclick = reset;

    canvas.onpointerdown = (e) => {
      window.clearTimeout(timer);
      over = "";
      label("");
      hoverEvent = null;
      schedule();
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      canvas.setPointerCapture(e.pointerId);

      drag = start = e.clientX;
      lastY = firstY = e.clientY;

      moved = fingers.size > 1;
      button = e.button;

      canvas.style.cursor = "grabbing";
    };

    function positionTip(e: PointerEvent) {
      const rect = el.getBoundingClientRect(),
        t = tip.current!;
      const ux = e.clientX - rect.left,
        uy = e.clientY - rect.top;
      const width = Math.min(232, rect.width - 16);
      t.style.left =
        Math.max(
          8,
          Math.min(
            rect.width - width - 8,
            ux + width + 22 < rect.width ? ux + 18 : ux - width - 18,
          ),
        ) + "px";
      t.style.top =
        Math.max(
          0,
          Math.min(
            rect.height - 175,
            rect.width < 510 ? (uy > 190 ? uy - 186 : uy + 22) : uy - 50,
          ),
        ) + "px";
    }
    canvas.onpointermove = (e) => {
      schedule();
      if (drag !== null && fingers.has(e.pointerId)) {
        let dx = e.clientX - drag,
          dy = e.clientY - lastY;

        if (fingers.size === 2) {
          let [[a, b], [c, d]] = Array.from(fingers.values());

          let old = Math.hypot(c - a, d - b);

          fingers.set(e.pointerId, [e.clientX, e.clientY]);

          let [[i, j], [k, l]] = Array.from(fingers.values());

          magnify(
            Math.hypot(k - i, l - j) / Math.max(1, old),
            (i + k) / 2,
            (j + l) / 2,
          );

          dx = (i + k - a - c) / 2;
          dy = (j + l - b - d) / 2;
        } else fingers.set(e.pointerId, [e.clientX, e.clientY]);

        if (button || e.shiftKey || fingers.size === 2) {
          x -= (dx * 2 * cam.right) / canvas.clientWidth / zoom;

          y += (dy * 2 * cam.top) / canvas.clientHeight / zoom;

          clampView();
        } else {
          yaw += dx * 0.012;
          pitch = T.MathUtils.clamp(pitch + dy * 0.008, -1.35, 1.35);
        }

        moved ||= Math.hypot(start - e.clientX, firstY - e.clientY) > 4;

        drag = e.clientX;
        lastY = e.clientY;
        over = "";
      } else {
        if (e.pointerType !== "touch") hoverEvent = e;
        return;
      }

      label(over);
    };

    canvas.onpointerleave = () => {
      hoverEvent = null;
      schedule();
      over = "";
      label("");
    };

    canvas.onpointercancel = () => {
      hoverEvent = null;
      schedule();
      fingers.clear();
      drag = null;
    };

    canvas.onpointerup = (e) => {
      fingers.delete(e.pointerId);
      schedule();

      if (fingers.size) {
        [drag, lastY] = Array.from(fingers.values())[0];
        moved = true;
        return;
      }

      drag = null;
      canvas.style.cursor = "grab";

      if (!moved && !button) {
        if (e.pointerType === "touch") {
          if (
            e.timeStamp - tapTime < 300 &&
            Math.hypot(e.clientX - tapX, e.clientY - tapY) < 36
          ) {
            reset();
            tapTime = -Infinity;
            return;
          }
          tapTime = e.timeStamp;
          tapX = e.clientX;
          tapY = e.clientY;
        }
        const id = hit(e);

        const region = id && describe(id).region;
        if (region)
          timer = window.setTimeout(
            () => {
              over = "";
              label("");
              schedule();
              data.current.pick(region);
            },
            e.pointerType === "touch" ? 310 : 260,
          );
        else if (id) {
          positionTip(e);
          over = id;
          label(id);
        }
      }
    };

    let paintKey = "";
    function draw(t: number) {
      frame = 0;
      if (!visible || document.hidden || !el.clientWidth) return;
      if (hoverEvent) {
        const e = hoverEvent;
        hoverEvent = null;
        over = hit(e);
        positionTip(e);
        canvas.style.cursor = over ? "pointer" : "grab";
        label(over);
      }
      const dt = t - lastFrame;
      if (
        mobileGPU &&
        !adaptive &&
        drag !== null &&
        dt < 180 &&
        dt > 28 &&
        ++slowFrames >= 4
      ) {
        adaptive = true;
        resize();
      }
      lastFrame = t;
      const amount = reduce.matches
        ? 1
        : 1 -
          Math.exp(
            -Math.min(38, Math.max(7, dt)) * (drag === null ? 0.024 : 0.052),
          );
      function step(a: number, b: number) {
        if (Math.abs(a - b) < 0.0006) return b;
        schedule();
        return a + (b - a) * amount;
      }
      group.rotation.y = step(group.rotation.y, yaw);
      group.rotation.x = step(group.rotation.x, pitch);
      el.classList.toggle("zoomed", zoom > 1 || Math.abs(pitch) > 0.05);
      cam.zoom = step(cam.zoom, zoom);
      cam.position.x = step(cam.position.x, x);
      cam.position.y = step(cam.position.y, y);
      if (adaptive && drag === null && !frame) {
        adaptive = false;
        slowFrames = 0;
        resize();
      }
      cam.updateProjectionMatrix();

      const heatKey = data.current.focus
        ? JSON.stringify(data.current.focus)
        : data.current.heat
          ? data.current.state
              .map((s) =>
                s.last
                  ? [s.pct, s.sides?.Left.pct, s.sides?.Right.pct].join("/")
                  : "",
              )
              .join(",")
          : "off";
      if (paintKey !== heatKey) {
        paintKey = heatKey;
        colors.array.set(original);
        if (data.current.heat || data.current.focus)
          for (const part of parts) {
            const group = data.current.state.find(
              (s) => s.name === part.userData.region,
            );
            const region = group?.sides?.[describe(part.name).side] || group;
            if (!region || (!region.last && !data.current.focus)) continue;
            const [start, end] = ranges.get(part.name)!;
            const c = new T.Color(
              data.current.focus
                ? data.current.focus[region.name] === 1
                  ? "#bffa39"
                  : data.current.focus[region.name]
                    ? "#84c9ff"
                    : "#686e69"
                : region.pct >= 95
                  ? "#91b9a1"
                  : color(region.f),
            );
            for (let k = start; k < end; k++) colors.setXYZ(k, c.r, c.g, c.b);
          }
        base.set(colors.array);
        colors.addUpdateRange(0, colors.array.length);
        colors.needsUpdate = true;
        highlighted = "";
      }
      if (highlighted !== over) {
        if (highlighted) {
          const [start, end] = ranges.get(highlighted)!;
          colors.array.set(base.subarray(start * 3, end * 3), start * 3);
          colors.addUpdateRange(start * 3, (end - start) * 3);
        }
        if (over) {
          const [start, end] = ranges.get(over)!;
          const stat = data.current.state.find(
            (v) => v.name === describe(over).region,
          );
          const tint = new T.Color(
            !data.current.heat && stat && stat.f > 0.05
              ? color(stat.f)
              : "#c2fc36",
          );
          for (let k = start; k < end; k++)
            colors.setXYZ(k, tint.r, tint.g, tint.b);
          colors.addUpdateRange(start * 3, (end - start) * 3);
        }
        highlighted = over;
        colors.needsUpdate = true;
      }
      renderer.render(scene, cam);
    }

    schedule();

    return () => {
      window.clearTimeout(timer);

      cancelAnimationFrame(frame);

      disposed = true;
      request.current = () => {};
      io.disconnect();
      document.removeEventListener("visibilitychange", visibility);
      canvas.removeEventListener("webglcontextlost", lost);
      ro.disconnect();

      parts.forEach((m) => {
        m.geometry.dispose();
      });

      surface.geometry.dispose();
      surface.material.dispose();
      renderer.dispose();

      canvas.remove();
    };
  }, [flat]);

  const date = (t: number) =>
    new Date(t).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  return (
    <div className="stage">
      <div className="viewport" ref={host}>
        {flat && (
          <div className="flatView">
            <Map2D state={state} weights={focus || (!heat ? {} : undefined)} />
            <p>2D view · Select a group below</p>
          </div>
        )}
        <div role="tooltip" className="muscleTip" hidden={!hover} ref={tip}>
          <strong>{detail.name}</strong>
          <span>
            {[detail.side, detail.region || "No tracked recovery group"]
              .filter(Boolean)
              .join(" · ")}
          </span>
          {score && !score.last && <div>No training logged</div>}
          {!!score?.last && (
            <>
              <b>Group estimate · {score.pct}%</b>
              <div>
                Last trained · {score.last ? date(score.last) : "No sessions"}
              </div>
              <div>
                {score.ready > shown
                  ? "To 95% · " + outlook(score.ready, shown)
                  : "95% threshold reached"}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
