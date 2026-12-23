import { useEffect, useRef, useState } from "react";

import * as T from "three";

import detailed from "@anatomy?raw";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import compact from "../../../.generated/compact.dat?raw";
import { color, type State } from "../../domain/engine";
import { assemblyOffset } from "./assembly";
import {
  backMuscles,
  describe,
  muscleLabel,
  type MuscleSelection,
} from "./regions.ts";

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
  selection,
  pick,
  spread = 0,
  resetVersion = 0,
  onUnavailable,
}: {
  state: State;
  heat?: boolean;
  focus?: Record<string, number>;

  selection?: MuscleSelection;
  pick: (selection?: MuscleSelection) => void;
  spread?: number;
  resetVersion?: number;
  onUnavailable: () => void;
}) {
  const tip = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null),
    data = useRef({ state, pick, heat, focus, spread }),
    [hover, label] = useState("");
  const score = state.find((v) => v.name === hover);

  data.current = { state, pick, heat, focus, spread };
  const request = useRef(() => {});
  const resetView = useRef(() => {});
  const unavailable = useRef(onUnavailable);
  unavailable.current = onUnavailable;
  const focusRegion = useRef((_selection?: MuscleSelection) => {});
  const selectionRef = useRef(selection);
  selectionRef.current = selection;
  useEffect(() => focusRegion.current(selection), [selection]);
  useEffect(() => {
    if (resetVersion) resetView.current();
  }, [resetVersion]);
  useEffect(() => {
    request.current();
  }, [state, heat, focus, spread]);

  useEffect(() => {
    const mobileGPU = matchMedia(
      "(pointer:coarse), (max-width: 800px)",
    ).matches;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let renderer: T.WebGLRenderer;

    try {
      renderer = new T.WebGLRenderer({ alpha: true, antialias: !mobileGPU });
    } catch {
      unavailable.current();

      return;
    }

    const el = host.current!,
      canvas = renderer.domElement,
      scene = new T.Scene(),
      cam = new T.OrthographicCamera(),
      ray = new T.Raycaster();

    canvas.tabIndex = 0;
    canvas.setAttribute("aria-label", "3D muscle model. Use the arrow keys to rotate, plus or minus to zoom, and Home to reset.");
    el.append(canvas);

    cam.position.z = 180;

    cam.far = 400;

    scene.add(new T.HemisphereLight(0xf6fbeb, 0x535665, 0.82));

    for (const [x, y, z, i, tint] of [
      [-60, 89, 72, 2.35, 0xfff3df],
      [60, 42, -70, 3.25, 0xe0fc9d],
      [62, 12, 46, 0.65, 0xadc4f7],
    ]) {
      let l = new T.DirectionalLight(tint, i);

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
      mergeGeometries(parts.map((p) => p.geometry))!,
      parts[0].material,
    );
    surface.scale.copy(parts[0].scale);
    surface.frustumCulled = false;
    const colors = surface.geometry.getAttribute("color") as T.BufferAttribute;
    // A neutral palette keeps attention on the selected group and recovery colors.
    const original = colors.array.slice();
    for (let i = 0; i < original.length; i += 3) {
      const gray =
        46 +
        0.69 *
          (original[i] * 0.21 +
            original[i + 1] * 0.72 +
            original[i + 2] * 0.07);
      original[i] = Math.min(255, gray * 1.06);
      original[i + 1] = gray;
      original[i + 2] = gray * 0.92;
    }
    const base = original.slice();
    const ranges = new Map<string, [number, number]>();
    const regionRanges = new Map<string, [number, number][]>();
    let cursor = 0;
    for (const part of parts) {
      const end = cursor + part.geometry.getAttribute("position").count;
      const range: [number, number] = [cursor, end];
      ranges.set(part.name, range);
      const region = part.userData.region;
      if (region) {
        const group = regionRanges.get(region);
        if (group) group.push(range);
        else regionRanges.set(region, [range]);
      }
      cursor = end;
    }
    const inverse = new T.Matrix4();
    const blocks = new Map<string, { box: T.Box3; shift: T.Vector3 }[]>();
    const shifts: T.Vector3[] = [];
    const translations = new Float32Array(surface.geometry.getAttribute("position").count * 3);
    const fibres = new Uint8Array(surface.geometry.getAttribute("position").count);
    const amountUniform = { value: 0 };
    let partCursor = 0;
    // Picking only needs the parent transform. Keep the hundreds of small meshes
    // outside the render tree and transform the ray once into model space.
    for (const part of parts) {
      part.updateMatrixWorld();
      part.geometry.computeBoundingBox();
      part.geometry.computeBoundingSphere();
      const { region, side } = part.userData;
      const box = part.geometry.boundingBox!.clone().applyMatrix4(part.matrixWorld);
      const shift = assemblyOffset(region, box.getCenter(new T.Vector3()), new T.Vector3());
      shifts.push(shift);
      const count = part.geometry.getAttribute("position").count;
      const [dx, dy, dz] = [shift.x, shift.y, shift.z].map((value) => value / surface.scale.x);
      for (let i = partCursor; i < partCursor + count; i++) {
        translations[i * 3] = dx;
        translations[i * 3 + 1] = dy;
        translations[i * 3 + 2] = dz;
        fibres[i] = region ? 1 : 0;
      }
      partCursor += count;
      if (region) {
        for (const key of side ? [region, region + side] : [region]) {
          if (!blocks.has(key)) blocks.set(key, []);
          blocks.get(key)!.push({ box, shift });
        }
      }
    }
    surface.geometry.setAttribute("assemblyShift", new T.BufferAttribute(translations, 3));
    surface.geometry.setAttribute("fibrousSurface", new T.BufferAttribute(fibres, 1));
    surface.material.onBeforeCompile = (shader) => {
      shader.uniforms.assembly = amountUniform;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec3 assemblyShift;\nattribute float fibrousSurface;\nuniform float assembly;\nvarying vec3 studyPosition;\nvarying float studyFibres;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nstudyPosition = position * 0.001638889;\nstudyFibres = fibrousSurface;\ntransformed += assemblyShift * assembly;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 studyPosition;\nvarying float studyFibres;")
        .replace("#include <color_fragment>", [
          "#include <color_fragment>",
          "float grainPhase = dot(studyPosition, vec3(4.6, 0.85, 3.0)) + sin(studyPosition.y * 0.43);",
          "float grain = sin(grainPhase) * (1.0 - smoothstep(0.35, 1.2, fwidth(grainPhase)));",
          "diffuseColor.rgb *= 1.0 + 0.075 * grain * studyFibres;",
        ].join("\n"));
    };
    const links = [...blocks.entries()].filter(([key]) => /Left$|Right$/.test(key)).map(([, parts]) => {
      const area = new T.Box3();
      for (const part of parts) area.union(part.box);
      const start = area.getCenter(new T.Vector3());
      return { start, shift: parts[0].shift };
    });
    const guidesGeo = new T.BufferGeometry();
    const guidesPositions = new T.BufferAttribute(new Float32Array(links.length * 6), 3);
    guidesGeo.setAttribute("position", guidesPositions);
    const guides = new T.LineSegments(guidesGeo,
      new T.LineBasicMaterial({ color: 0xc5e39f, transparent: true, opacity: 0, depthWrite: false }));
    guides.visible = false;
    guides.frustumCulled = false;
    group.add(surface, guides);
    let guideSpread = -1;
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
      unavailable.current();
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
      const padX = 0, padY = 0;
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
        (Math.max(mobile ? 67 : 68, (34 * h) / w) *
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

    let pickSpread = 0;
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
      if (pickSpread !== amountUniform.value) {
        pickSpread = amountUniform.value;
        for (const [index, part] of parts.entries()) {
          part.position.copy(shifts[index]).multiplyScalar(pickSpread);
          part.updateMatrixWorld();
        }
      }
      const part = ray.intersectObjects(parts, false)[0]?.object;
      return part?.userData.region
        ? (part.userData as MuscleSelection)
        : undefined;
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

    const selectedBounds = new T.Box3();
    const translated = new T.Box3();
    const shift = new T.Vector3();
    const centered = new T.Vector3();
    const size = new T.Vector3();
    const rotation = new T.Matrix4();
    focusRegion.current = (selected) => {
      over = "";
      hoverEvent = null;
      label("");
      const entries =
        selected &&
        (blocks.get(selected.region + (selected.side || "")) ||
          blocks.get(selected.region));
      if (!entries || !selected) {
        yaw = Math.round(yaw / (2 * Math.PI)) * 2 * Math.PI;
        pitch = x = y = 0;
        zoom = 1;
      } else {
        let facing = backMuscles.has(selected.region) ? Math.PI : 0;
        if (selected.region === "abductors" || selected.region === "adductors")
          facing = selected.side === "Right" ? -0.55 : 0.55;
        yaw = facing + Math.round((yaw - facing) / (2 * Math.PI)) * 2 * Math.PI;
        pitch = 0;
        selectedBounds.makeEmpty();
        for (const part of entries) {
          translated.copy(part.box).translate(shift.copy(part.shift).multiplyScalar(data.current.spread));
          selectedBounds.union(translated);
        }
        selectedBounds.applyMatrix4(rotation.makeRotationY(yaw));
        selectedBounds.getCenter(centered);
        selectedBounds.getSize(size);
        x = centered.x;
        y = centered.y;
        const width =
          (2 * cam.right * el.clientWidth) / Math.max(canvas.clientWidth, 1);
        const height =
          (2 * cam.top * el.clientHeight) / Math.max(canvas.clientHeight, 1);
        zoom = T.MathUtils.clamp(
          Math.min(width / (size.x + 13), height / (size.y + 18)),
          1.45,
          4.6,
        );
      }
      schedule();
    };
    if (selectionRef.current) focusRegion.current(selectionRef.current);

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
      if (selectionRef.current) data.current.pick(undefined);
      yaw = pitch = x = y = 0;
      zoom = 1;
      over = "";
      label("");
      invalidate();
    };
    resetView.current = reset;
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
    canvas.onkeydown = (event) => {
      if (event.key === "Home") reset();
      else if (event.key === "ArrowLeft") yaw -= 0.17;
      else if (event.key === "ArrowRight") yaw += 0.17;
      else if (event.key === "ArrowUp") pitch = T.MathUtils.clamp(pitch - 0.14, -1.35, 1.35);
      else if (event.key === "ArrowDown") pitch = T.MathUtils.clamp(pitch + 0.14, -1.35, 1.35);
      else if (event.key === "+" || event.key === "=" || event.key === "-") {
        const rect = canvas.getBoundingClientRect();
        magnify(event.key === "-" ? 0.84 : 1.19, rect.left + rect.width / 2, rect.top + rect.height / 2);
      } else return;
      event.preventDefault();
      over = "";
      label("");
      schedule();
    };

    canvas.onpointerdown = (e) => {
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
      const width = Math.min(172, rect.width - 16);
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
            rect.height - 72,
            rect.width < 510 ? (uy > 92 ? uy - 84 : uy + 22) : uy - 42,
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
        const region = hit(e);
        if (region) data.current.pick(region);
      }
    };

    let painted: typeof data.current | undefined;
    let paintedSelection = "";
    function draw(t: number) {
      frame = 0;
      if (!visible || document.hidden || !el.clientWidth) return;
      if (hoverEvent) {
        const e = hoverEvent;
        hoverEvent = null;
        over = hit(e)?.region || "";
        positionTip(e);
        canvas.style.cursor = over ? "pointer" : "grab";
        label(over);
      }
      const dt = t - lastFrame;
      if (
        mobileGPU &&
        !adaptive &&
        (drag !== null || Math.abs(cam.zoom - zoom) > 0.05) &&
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
            -Math.min(60, Math.max(7, dt)) * (drag === null ? 0.023 : 0.052),
          );
      function step(a: number, b: number) {
        if (Math.abs(a - b) < 0.0006) return b;
        schedule();
        return a + (b - a) * amount;
      }
      group.rotation.y = step(group.rotation.y, yaw);
      group.rotation.x = step(group.rotation.x, pitch);
      amountUniform.value = step(amountUniform.value, data.current.spread);
      if (amountUniform.value !== guideSpread) {
        guideSpread = amountUniform.value;
        guides.visible = guideSpread > 0.065;
        guides.material.opacity = guideSpread * 0.38;
        if (guides.visible) {
          for (const [i, link] of links.entries()) {
            const { start, shift } = link;
            guidesPositions.setXYZ(i * 2, start.x, start.y, start.z);
            guidesPositions.setXYZ(i * 2 + 1, start.x + shift.x * guideSpread, start.y + shift.y * guideSpread, start.z + shift.z * guideSpread);
          }
          guidesPositions.needsUpdate = true;
        }
      }
      const overview = Math.min(0.82, (cam.right * 0.92) / 69);
      const fit = selectionRef.current ? 1 : T.MathUtils.lerp(1, overview, amountUniform.value);
      cam.zoom = step(cam.zoom, zoom * fit);
      el.classList.toggle(
        "zoomed",
        cam.zoom > 1.01 || Math.abs(group.rotation.x) > 0.05,
      );
      cam.position.x = step(cam.position.x, x);
      cam.position.y = step(cam.position.y, y);
      if (adaptive && drag === null && !frame) {
        adaptive = false;
        slowFrames = 0;
        resize();
      }
      cam.updateProjectionMatrix();

      const { state, heat, focus } = data.current;
      const regionFocus = selectionRef.current?.region || "";
      if (
        painted?.state !== state ||
        painted.heat !== heat ||
        painted.focus !== focus ||
        paintedSelection !== regionFocus
      ) {
        painted = data.current;
        paintedSelection = regionFocus;
        colors.array.set(original);
        const groups = new Map(state.map((region) => [region.name, region]));
        if (heat || focus)
          for (const part of parts) {
            const group = groups.get(part.userData.region);
            const region = group?.sides?.[part.userData.side] || group;
            if (!region || (!region.last && !focus)) continue;
            const [start, end] = ranges.get(part.name)!;
            const c = new T.Color(
              focus
                ? focus[region.name] === 1
                  ? "#bffa39"
                  : focus[region.name]
                    ? "#84c9ff"
                    : "#686e69"
                : region.pct >= 95
                  ? "#91b9a1"
                  : color(region.f),
            );
            for (let k = start; k < end; k++) colors.setXYZ(k, c.r, c.g, c.b);
          }
        if (regionFocus) {
          const array = colors.array;
          for (const part of parts) {
            if (part.userData.region === regionFocus) continue;
            const range = ranges.get(part.name);
            if (!range) continue;
            for (let k = range[0] * 3; k < range[1] * 3; k++) array[k] *= 0.47;
          }
        }
        base.set(colors.array);
        colors.addUpdateRange(0, colors.array.length);
        colors.needsUpdate = true;
        highlighted = "";
      }
      const emphasis = over || selectionRef.current?.region || "";
      if (highlighted !== emphasis) {
        for (const [start, end] of regionRanges.get(highlighted) ?? []) {
          colors.array.set(base.subarray(start * 3, end * 3), start * 3);
          colors.addUpdateRange(start * 3, (end - start) * 3);
        }
        if (emphasis) {
          const tint = new T.Color("#c2fc36");
          for (const [start, end] of regionRanges.get(emphasis) ?? []) {
            for (let k = start; k < end; k++)
              colors.setXYZ(k, tint.r, tint.g, tint.b);
            colors.addUpdateRange(start * 3, (end - start) * 3);
          }
        }
        highlighted = emphasis;
        colors.needsUpdate = true;
      }
      renderer.render(scene, cam);
    }

    schedule();

    return () => {
      cancelAnimationFrame(frame);

      disposed = true;
      request.current = () => {};
      focusRegion.current = () => {};
      resetView.current = () => {};
      io.disconnect();
      document.removeEventListener("visibilitychange", visibility);
      canvas.removeEventListener("webglcontextlost", lost);
      ro.disconnect();

      parts.forEach((m) => {
        m.geometry.dispose();
      });

      surface.geometry.dispose();
      surface.material.dispose();
      guidesGeo.dispose();
      guides.material.dispose();
      renderer.dispose();

      canvas.remove();
    };
  }, []);

  return (
    <div className="stage">
      <div className="viewport" ref={host}>
        <div role="tooltip" className="muscleTip" hidden={!hover} ref={tip}>
          <strong>{muscleLabel(hover)}</strong>
          {focus
            ? focus[hover] > 0 && (
                <span>{focus[hover] === 1 ? "Primary" : "Assisting"}</span>
              )
            : !!score?.last && <span>{score.pct}% estimated recovery</span>}
        </div>
      </div>
    </div>
  );
}
