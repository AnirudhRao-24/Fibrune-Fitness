import { useState } from "react";
import { type PanelProps as Props } from "../../app/panelTypes";
import { day } from "../../domain/tracking";

export function CycleJournal({ d, save, time }: Props) {
  const [key, pick] = useState(day(time)),
    rows = d.cycles || {},
    entry = rows[key],
    starts = Object.keys(rows)
      .filter((k) => rows[k].start)
      .sort();
  const start = starts.filter((k) => k <= key).at(-1);
  const dates = Array.from({ length: 28 }, (_, i) => day(time, i - 27));
  return (
    <>
      <p>
        Optional period and symptom journal. Included in your local backup.
        Marks show the last four weeks.
      </p>
      <div className="cycleGrid">
        {dates.map((k) => (
          <button
            key={k}
            aria-label={k}
            aria-pressed={k === key}
            className={rows[k]?.start ? "start" : rows[k] ? "symptom" : ""}
            onClick={() => pick(k)}
          >
            {+k.slice(-2)}
          </button>
        ))}
      </div>
      <small>Coral · period start　 Blue · symptoms</small>
      <form
        key={key + !!entry}
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget),
            start = f.has("start"),
            symptoms = String(f.get("notes")).trim();
          if (start || symptoms)
            save({ cycles: { ...rows, [key]: { start, symptoms } } });
        }}
      >
        <input
          aria-label="Journal date"
          type="date"
          max={day(time)}
          value={key}
          onChange={(e) => e.target.value && pick(e.target.value)}
        />
        <label className="sRow">
          <input name="start" type="checkbox" defaultChecked={entry?.start} />
          Period started
        </label>
        <label>
          Symptoms and training notes
          <input name="notes" defaultValue={entry?.symptoms} maxLength={350} />
        </label>
        <button className="primary">
          {entry ? "Update entry" : "Save entry"}
        </button>
      </form>
      {start && (
        <p>
          Day {1 + (Date.parse(key) - Date.parse(start)) / 86400000} since the
          last recorded start ·{" "}
          {d.log
            .filter((w) => day(w.at) === key)
            .reduce((n, w) => n + w.sets.length, 0)}{" "}
          sets on this date
        </p>
      )}
      {entry && (
        <button
          onClick={() => {
            const next = { ...rows };
            delete next[key];
            save({ cycles: next });
            pick(day(time));
          }}
        >
          Delete entry
        </button>
      )}
      {Object.keys(rows)
        .sort()
        .reverse()
        .map((k) => (
          <button key={k} onClick={() => pick(k)}>
            {k} · {rows[k].start ? "Period start " : ""}
            {rows[k].symptoms}
          </button>
        ))}
    </>
  );
}
