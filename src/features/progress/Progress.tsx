import { Dropdown } from "../../components/Dropdown";
import { useId, useMemo, useState } from "react";
import { Activity, ChartNoAxesCombined } from "lucide-react";
import { day, volume, type Entry } from "../../domain/tracking";
import { entryFactor, entryLabel, labels, type JournalProps as Props } from "../journal/entries";
import { formatMeasurement, weightFactor, weightUnit } from "../../shared/format";
import { muscleLabel } from "../body/regions";

function Chart({ series }: { series: { day: string; value: number }[] }) {
  const id = useId();
  const [picked, select] = useState<number>();
  const plot = useMemo(() => {
    if (!series.length) return undefined;
    const values = series.map((entry) => entry.value);
    const lo = Math.min(...values), hi = Math.max(...values);
    const x = (i: number) => series.length === 1 ? 200 : 12 + (376 * i) / (series.length - 1);
    const y = (value: number) => hi === lo ? 60 : 101 - (82 * (value - lo)) / (hi - lo);
    const points = values.map((value, i) => x(i) + "," + y(value)).join(" ");
    return { values, x, y, points, polygon: x(0) + ",113 " + points + " " + x(values.length - 1) + ",113" };
  }, [series]);
  if (!plot)
    return (
      <div className="emptyTrend">
        <ChartNoAxesCombined aria-hidden="true" />
        <p>Add a check-in or workout to see this trend.</p>
      </div>
    );
  const { values, x, y, points, polygon } = plot;
  const index = Math.min(picked ?? values.length - 1, values.length - 1);
  const shown = series[index];
  return (
    <div className="trendPanel">
      <div className="trendReadout">
        <strong>{formatMeasurement(shown.value)}</strong>
        <small>
          {shown.day}
          <span>{series.length > 1 ? " · " + formatMeasurement(shown.value - values[0]) + " since first entry" : " · First entry"}</span>
        </small>
      </div>
      <svg
        className="trend"
        viewBox="0 0 400 120"
        preserveAspectRatio="none"
        role="img"
        aria-label="Logged values in chronological order"
        onPointerMove={(event) => {
          if (event.pointerType === "touch") return;
          const box = event.currentTarget.getBoundingClientRect();
          select(Math.max(0, Math.min(values.length - 1,
            Math.round((((event.clientX - box.left) * 400 / box.width) - 12) * (values.length - 1) / 376))));
        }}
      >
        <defs>
          <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="currentColor" stopOpacity=".24" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[16, 60, 104].map((n) => (
          <path
            key={n}
            stroke="var(--rule)"
            strokeDasharray="3 4"
            d={"M0 " + n + "H400"}
          />
        ))}
        <polygon points={polygon} fill={"url(#" + id + ")"} />
        <polyline
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
          strokeLinejoin="round"
          points={points}
        />
        <path d={"M" + x(index) + " 8V112"} stroke="currentColor" strokeOpacity=".47" strokeDasharray="3 4" />
        <circle cx={x(index)} cy={y(shown.value)} r="4.2" fill="currentColor" />
      </svg>
      {series.length > 1 && <input type="range" min={0} max={series.length - 1} value={index}
        aria-label="Browse logged dates" aria-valuetext={shown.day + ", " + formatMeasurement(shown.value)}
        onChange={(event) => select(Number(event.target.value))} />}
      <div className="trendDates"><span>{series[0].day}</span><span>{series.at(-1)!.day}</span></div>
    </div>
  );
}
export function Progress({ d, time, lib, viewMuscle }: Props) {
  const [metric, choose] = useState("weight"),
    names = [...new Set(d.log.flatMap((w) => w.sets.map((s) => s.name)))],
    [name, pick] = useState(names[0]);
  const counts = volume(d.log, lib, time),
    max = Math.max(...Object.values(counts), 1);
  const entries = d.entries || [];
  const units = d.p.units;
  const cardio = lib.find((exercise) => exercise.name === name)?.pattern === "cardio";
  const weighted = !cardio && d.log.some((workout) => workout.sets.some((set) => set.name === name && set.kg > 0));
  const unit = weighted ? weightUnit(units) : cardio ? "min" : "reps";
  const sets = d.log
    .filter((w) => w.sets.some((s) => s.name === name))
    .map((w) => ({
      day: day(w.at),
      value: Math.max(
        ...w.sets.filter((s) => s.name === name).map((s) => weighted ? s.kg * weightFactor(units) : s.reps),
      ),
    }));
  return (
    <div className="daily progressBoard">
      <article>
        <h2><Activity /> Body & wellness</h2>
        <Dropdown
          aria-label="Trend"
          value={metric}
          onChange={(e) => choose(e.target.value)}
        >
          {Object.keys(labels).map((k) => (
            <option value={k} key={k}>
              {entryLabel(k, units)}
            </option>
          ))}
        </Dropdown>
        <Chart key={metric}
          series={entries
            .filter((e) => e[metric as keyof Entry] != null)
            .map((e) => ({
              day: e.day,
              value: Number(e[metric as keyof Entry]) * entryFactor(metric, units),
            }))}
        />
      </article>
      <article>
        <h2><ChartNoAxesCombined />{weighted ? "Top load per session" : "Best set per session"}{name ? " · " + unit : ""}</h2>
        {name ? (
          <>
            <Dropdown
              aria-label="Exercise trend"
              value={name}
              onChange={(e) => pick(e.target.value)}
            >
              {names.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </Dropdown>
            <Chart key={name} series={sets} />
            <p>Personal best · {formatMeasurement(Math.max(...sets.map((s) => s.value)))} {unit}</p>
          </>
        ) : (
          <p>Finish a workout to start tracking strength.</p>
        )}
      </article>
      <article className="span">
        <h2>
          Training balance <small>7 days · primary sets</small>
        </h2>
        <p>
          Compare opposing groups by logged volume. Differences can reflect your
          split and do not diagnose a physical imbalance.
        </p>
        {!d.log.length ? (
          <p>Log a session to compare your weekly volume.</p>
        ) : (
          <>
            <div className="pairs">
              {[
                ["chest", "lats"],
                ["biceps", "triceps"],
                ["quadriceps", "hamstrings"],
                ["adductors", "abductors"],
                ["abdominals", "lower back"],
              ].map(([a, b]) => (
                <div key={a}>
                  <strong>
                    {muscleLabel(a)} {counts[a]} / {counts[b]} {muscleLabel(b)}
                  </strong>
                  <small>
                    {counts[a] + counts[b] === 0
                      ? "No sets"
                      : counts[a] === counts[b]
                        ? "Equal volume"
                        : Math.abs(counts[a] - counts[b]) +
                          " more for " +
                          muscleLabel(counts[a] > counts[b] ? a : b)}
                  </small>
                </div>
              ))}
            </div>
            <div className="bars">
              {Object.entries(counts)
                .sort((a, b) => b[1] - a[1])
                .map(([m, n]) => (
                  <button key={m} onClick={() => viewMuscle(m)}>
                    {muscleLabel(m)}
                    <progress value={n} max={max} />
                    {n}
                  </button>
                ))}
            </div>
          </>
        )}{" "}
      </article>
      <article className="span">
        <h2>Check-in history</h2>
        {!entries.length && <p>No entries yet.</p>}
        {[...entries].reverse().map((e) => (
          <details key={e.day}>
            <summary>
              {e.day} · {e.weight == null ? "—" : formatMeasurement(e.weight * weightFactor(units))} {weightUnit(units)} · {e.sleep ?? "—"} h sleep
            </summary>
            <p>
              {Object.entries(labels)
                .filter(([k]) => e[k as keyof Entry] != null)
                .map(([k]) => entryLabel(k, units) + " " + formatMeasurement(Number(e[k as keyof Entry]) * entryFactor(k, units)))
                .join(" · ")}
            </p>
            <p>
              {e.region && muscleLabel(e.region)} {e.notes}
            </p>
          </details>
        ))}
      </article>
    </div>
  );
}
