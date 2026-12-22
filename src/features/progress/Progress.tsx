import { useState } from "react";
import { day, volume, type Entry } from "../../domain/tracking";
import { labels, type JournalProps as Props } from "../journal/entries";

function Chart({ series }: { series: { day: string; value: number }[] }) {
  if (!series.length)
    return <p>Add a check-in or workout to see this trend.</p>;
  const values = series.map((s) => s.value),
    lo = Math.min(...values),
    hi = Math.max(...values);
  const x = (i: number) =>
      series.length === 1 ? 200 : 12 + (376 * i) / (series.length - 1),
    y = (v: number) => (hi === lo ? 60 : 104 - (88 * (v - lo)) / (hi - lo));
  return (
    <>
      <div className="metric">
        {+values.at(-1)!.toFixed(2)}{" "}
        <small>
          {series.length > 1
            ? "Change " + +(values.at(-1)! - values[0]).toFixed(2)
            : "First entry"}
        </small>
      </div>
      <svg
        className="trend"
        viewBox="0 0 400 120"
        role="img"
        aria-label="Logged values in chronological order"
      >
        {[16, 60, 104].map((n) => (
          <path
            key={n}
            stroke="#3a403a"
            strokeDasharray="3 4"
            d={"M0 " + n + "H400"}
          />
        ))}
        <polyline
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          points={values.map((v, i) => x(i) + "," + y(v)).join(" ")}
        />
        {series.map((s, i) => (
          <circle key={i} cx={x(i)} cy={y(s.value)} r="4" fill="currentColor">
            <title>
              {s.day} · {s.value}
            </title>
          </circle>
        ))}
      </svg>
      <small>
        {series[0].day} — {series.at(-1)!.day}
      </small>
    </>
  );
}
export function Progress({ d, time, lib, open }: Props) {
  const [metric, choose] = useState("weight"),
    names = [...new Set(d.log.flatMap((w) => w.sets.map((s) => s.name)))],
    [name, pick] = useState(names[0]);
  const counts = volume(d.log, lib, time),
    max = Math.max(...Object.values(counts), 1);
  const entries = d.entries || [];
  const sets = d.log
    .filter((w) => w.sets.some((s) => s.name === name))
    .map((w) => ({
      day: day(w.at),
      value: Math.max(
        ...w.sets.filter((s) => s.name === name).map((s) => s.kg),
      ),
    }));
  return (
    <div className="daily">
      <article>
        <h2>Body & wellness</h2>
        <select
          aria-label="Trend"
          value={metric}
          onChange={(e) => choose(e.target.value)}
        >
          {Object.entries(labels).map(([k, v]) => (
            <option value={k} key={k}>
              {v}
            </option>
          ))}
        </select>
        <Chart
          series={entries
            .filter((e) => e[metric as keyof Entry] != null)
            .map((e) => ({
              day: e.day,
              value: Number(e[metric as keyof Entry]),
            }))}
        />
      </article>
      <article>
        <h2>Top load per session · kg</h2>
        {name ? (
          <>
            <select
              aria-label="Exercise trend"
              value={name}
              onChange={(e) => pick(e.target.value)}
            >
              {names.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
            <Chart series={sets} />
            <p>Personal best · {Math.max(...sets.map((s) => s.value))} kg</p>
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
                    {a} {counts[a]} / {counts[b]} {b}
                  </strong>
                  <small>
                    {counts[a] + counts[b] === 0
                      ? "No sets"
                      : counts[a] === counts[b]
                        ? "Equal volume"
                        : Math.abs(counts[a] - counts[b]) +
                          " more for " +
                          (counts[a] > counts[b] ? a : b)}
                  </small>
                </div>
              ))}
            </div>
            <div className="bars">
              {Object.entries(counts)
                .sort((a, b) => b[1] - a[1])
                .map(([m, n]) => (
                  <button key={m} onClick={() => open(m)}>
                    {m}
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
              {e.day} · {e.weight ?? "—"} kg · {e.sleep ?? "—"} h sleep
            </summary>
            <p>
              {Object.entries(labels)
                .filter(([k]) => e[k as keyof Entry] != null)
                .map(([k, label]) => label + " " + e[k as keyof Entry])
                .join(" · ")}
            </p>
            <p>
              {e.region} {e.notes}
            </p>
          </details>
        ))}
      </article>
    </div>
  );
}
