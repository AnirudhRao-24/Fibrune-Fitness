import { useEffect, useMemo, useRef, useState } from "react";
import packed from "../../../.generated/flat.dat?raw";

import { muscles, type State } from "../../domain/engine";
import { backMuscles, muscleLabel, type MuscleSelection } from "./regions";
// Orthographic front and rear projections. Cache one visible group ID,
// side and lighting value per pixel for lightweight redraws and picking.
const w = 600,
  h = 500;
function project() {
  const raw = atob(packed),
    id = new Int8Array(w * h).fill(-2),
    side = new Int8Array(w * h),
    shade = new Float32Array(w * h);
  let j = 0;
  for (let i = 0; i < raw.length; i += 2) {
    const key = raw.charCodeAt(i),
      value = raw.charCodeAt(i + 1);
    if (key === 255) {
      j += value;
      continue;
    }
    id[j] = Math.floor(key / 3) - 1;
    side[j] = (key % 3) - 1;
    shade[j] = value / 220;
    j++;
  }
  return { id, side, shade };
}
let cache: ReturnType<typeof project> | undefined;
export function Map2D({
  state,
  weights,
  heat = true,
  selection,
  onPick,
}: {
  state: State;
  weights?: Record<string, number>;
  heat?: boolean;
  selection?: MuscleSelection;
  onPick?: (selection: MuscleSelection) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null),
    [pick, set] = useState("");
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    const img = ctx.createImageData(w, h);
    const { id, shade, side } = (cache ??= project());
    const colors = muscles.map((m, i) =>
      [-1, 0, 1].map((sign) => {
        const score =
          state[i]?.sides?.[sign === 1 ? "Left" : sign === -1 ? "Right" : ""] ||
          state[i];
        if (selection?.region === m) return [193, 251, 88];
        if (weights && weights[m])
          return weights[m] === 1 ? [193, 251, 88] : [121, 197, 255];
        if (!weights && heat && score?.last)
          return score.pct >= 95
            ? [153, 222, 169]
            : score.pct >= 65
              ? [255, 195, 104]
              : [245, 109, 86];
        return [97, 111, 101];
      }),
    );
    for (let i = 0; i < id.length; i++) {
      if (id[i] === -2) continue;
      const color = colors[id[i]]?.[side[i] + 1] || [122, 133, 124];
      for (let j = 0; j < 3; j++) img.data[4 * i + j] = color[j] * shade[i];
      img.data[4 * i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }, [state, weights, heat, selection?.region]);

  function hit(event: React.MouseEvent<HTMLCanvasElement>) {
    if (!cache) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.floor(((event.clientX - rect.left) * w) / rect.width);
    const y = Math.floor(((event.clientY - rect.top) * h) / rect.height);
    if (x < 0 || x >= w || y < 0 || y >= h) return;
    const pixel = y * w + x;
    const i = cache.id[pixel];
    const region = muscles[i];
    if (!region) return;
    const side =
      cache.side[pixel] === 1
        ? "Left"
        : cache.side[pixel] === -1
          ? "Right"
          : "";
    return { region, side, score: state[i]?.sides?.[side] || state[i] };
  }

  function showLabel(event: React.MouseEvent<HTMLCanvasElement>) {
    const match = hit(event);
    if (!match) {
      set("");
      return;
    }
    const name = muscleLabel(match.region);
    set(
      match.score?.last
        ? name + " · " + match.score.pct + "% estimated recovery"
        : name,
    );
  }
  const transform = useMemo(() => {
    if (!selection) return "none";
    const map = (cache ??= project());
    const i = muscles.indexOf(selection.region);
    const rear = backMuscles.has(selection.region);
    let left = w,
      right = 0,
      top = h,
      bottom = 0;
    for (let pixel = 0; pixel < map.id.length; pixel++) {
      if (map.id[pixel] !== i) continue;
      const x = pixel % w,
        y = Math.floor(pixel / w);
      if (x >= w / 2 !== rear) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
    if (left <= right) {
      const zoom = Math.min(
        3.4,
        w / (right - left + 120),
        h / (bottom - top + 110),
      );
      return `translate(${(0.5 - (left + right) / (2 * w)) * zoom * 100}%, ${(0.5 - (top + bottom) / (2 * h)) * zoom * 100}%) scale(${zoom})`;
    }
    return "none";
  }, [selection]);
  return (
    <div className="mapStudy">
      <canvas
        width={w}
        height={h}
        ref={ref}
        style={onPick ? { transform } : undefined}
        role="img"
        aria-label="Front and back muscle map"
        onPointerMove={showLabel}
        onPointerLeave={() => set("")}
        onClick={(event) => {
          showLabel(event);
          const match = hit(event);
          if (match) onPick?.({ region: match.region, side: match.side });
        }}
      />
      <div>
        <strong>
          {pick || (onPick ? "2D body map" : "Explore muscle groups")}
        </strong>
        {(weights || (heat && !onPick)) && (
          <small>
            {weights
              ? "Lime · primary\nBlue · assisting"
              : "Green · 95%+\nAmber · 65–94%\nCoral · below 65%"}
          </small>
        )}
      </div>
    </div>
  );
}
