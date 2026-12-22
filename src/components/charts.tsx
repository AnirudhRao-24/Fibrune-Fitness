import { round } from "../shared/format";

export function Bar({
  value,
  blue = false,
}: {
  value: number;
  blue?: boolean;
}) {
  return (
    <div className="sBar">
      <i
        style={{
          width: Math.min(100, Math.max(0, value)) + "%",
          background: blue ? "#96caff" : undefined,
        }}
      />
    </div>
  );
}
export function Line({
  values,
  unit = "",
}: {
  values: number[];
  unit?: string;
}) {
  if (!values.length) return null;
  const min = Math.min(...values),
    max = Math.max(...values),
    xy = values.map((v, i) => [
      8 + (324 * i) / Math.max(values.length - 1, 1),
      max === min ? 52 : 88 - ((v - min) * 72) / (max - min),
    ]);
  const path = xy.map(([x, y]) => x + "," + y).join(" ");
  return (
    <div className="spark">
      <svg
        viewBox="0 0 340 104"
        role="img"
        aria-label={values.map((v) => round(v) + unit).join(", ")}
      >
        {[16, 52, 88].map((y) => (
          <path
            key={y}
            d={"M0 " + y + "H340"}
            stroke="#384039"
            strokeDasharray="3 5"
          />
        ))}
        <polygon
          points={"8,104 " + path + " " + xy.at(-1)![0] + ",104"}
          fill="#c3fa5410"
        />
        <polyline
          fill="none"
          points={path}
          stroke="var(--lime)"
          strokeWidth="2.5"
          pathLength="1"
        />
        {xy.map(([x, y], i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={3.4}
            fill="#171e16"
            stroke="var(--lime)"
            strokeWidth="2"
          >
            <title>
              {round(values[i])}
              {unit}
            </title>
          </circle>
        ))}
      </svg>
      <div className="sRow">
        <small>
          Low {round(min)}
          {unit}
        </small>
        <small>
          High {round(max)}
          {unit}
        </small>
      </div>
    </div>
  );
}
