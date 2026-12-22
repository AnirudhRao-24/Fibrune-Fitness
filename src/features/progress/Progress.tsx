import { Dropdown } from "../../components/Dropdown";
import { useState } from "react";
import { day, volume, type Entry } from "../../domain/tracking";
import { entryFactor, entryLabel, labels, type JournalProps as Props } from "../journal/entries";
import { formatMeasurement, weightFactor, weightUnit } from "../../shared/format";
import { muscleLabel } from "../body/regions";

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
        {formatMeasurement(values.at(-1)!)}{" "}
        <small>
          {series.length > 1
            ? "Change " + formatMeasurement(values.at(-1)! - values[0])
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
              {s.day} · {formatMeasurement(s.value)}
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
    <div className="daily">
      <article>
        <h2>Body & wellness</h2>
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
        <Chart
          series={entries
            .filter((e) => e[metric as keyof Entry] != null)
            .map((e) => ({
              day: e.day,
              value: Number(e[metric as keyof Entry]) * entryFactor(metric, units),
            }))}
        />
      </article>
      <article>
        <h2>{weighted ? "Top load per session" : "Best set per session"}{name ? " · " + unit : ""}</h2>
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
            <Chart series={sets} />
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
