import { useEffect, useRef, useState } from "react";
import packed from "../../../.generated/flat.dat?raw";

import { muscles, type State } from "../../domain/engine";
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
}: {
  state: State;
  weights?: Record<string, number>;
}) {
  const ref = useRef<HTMLCanvasElement>(null),
    [pick, set] = useState("");
  useEffect(() => {
    const ctx = ref.current!.getContext("2d")!,
      img = ctx.createImageData(w, h);
    const { id, shade, side } = (cache ??= project());
    const colors = muscles.map((m, i) =>
      [-1, 0, 1].map((sign) => {
        const score =
          state[i]?.sides?.[sign === 1 ? "Left" : sign === -1 ? "Right" : ""] ||
          state[i];
        if (weights && weights[m])
          return weights[m] === 1 ? [193, 251, 88] : [121, 197, 255];
        if (!weights && score?.last)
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
  }, [state, weights]);
  function select(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!cache) return;
    const rect = e.currentTarget.getBoundingClientRect(),
      j =
        Math.floor(((e.clientY - rect.top) * h) / rect.height) * w +
        Math.floor(((e.clientX - rect.left) * w) / rect.width);
    const i = cache.id[j],
      side = cache.side[j] === 1 ? "Left" : cache.side[j] === -1 ? "Right" : "",
      score = state[i]?.sides?.[side] || state[i];
    if (score)
      set(
        side +
          " " +
          muscles[i] +
          " · " +
          (score.last ? score.pct + "% estimated" : "Untracked"),
      );
  }
  return (
    <div className="mapStudy">
      <canvas
        width={w}
        height={h}
        ref={ref}
        role="img"
        aria-label="Front and back muscle map"
        onPointerMove={select}
        onPointerDown={select}
      />
      <div>
        <strong>{pick || "Explore muscle groups"}</strong>
        <small>
          {weights
            ? "Lime · primary\nBlue · assisting"
            : "Green · 95%+\nAmber · 65–94%\nCoral · below 65%"}
        </small>
        <small>Tap or hover for details</small>
      </div>
    </div>
  );
}
