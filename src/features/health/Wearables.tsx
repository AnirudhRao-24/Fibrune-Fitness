import { Dropdown } from "../../components/Dropdown";
import { useState } from "react";
import { type PanelProps as Props } from "../../app/panelTypes";
import { Line } from "../../components/charts";
import { maxWearableCsvBytes, parseDaily } from "../../domain/planning";
import { type Entry } from "../../domain/tracking";

export function Wearables({ d, save }: Props) {
  const [preview, set] = useState<Entry[]>([]),
    [msg, note] = useState("");
  const entries = d.entries || [];
  const [metric, choose] = useState<"sleep" | "steps" | "bpm">("steps");
  const readings = entries
    .filter((x) => x[metric] != null)
    .sort((a, b) => a.day.localeCompare(b.day))
    .slice(-28);
  return (
    <>
      <h3>Import daily readings</h3>
      <p>
        Choose a wearable CSV with one row per date. Use YYYY-MM-DD and any of
        the columns below. Existing values in matching fields will be replaced
        when you confirm.
      </p>
      <a
        download="daily-readings.csv"
        href="data:text/csv,date,steps,sleep_hours,resting_hr%0A"
      >
        Download CSV headings
      </a>
      <input
        aria-label="Wearable CSV"
        type="file"
        accept=".csv,text/csv"
        onChange={async (e) => {
          set([]);
          note("");
          const f = e.target.files?.[0];
          if (f)
            try {
              if (f.size > maxWearableCsvBytes) throw Error("Choose a wearable CSV smaller than 1 MB.");
              set(parseDaily(await f.text()));
            } catch (err) {
              note((err as Error).message);
            }
        }}
      />
      {preview.length > 0 && (
        <>
          <p>
            {preview.length} days ·{" "}
            {preview.filter((x) => entries.some((y) => y.day === x.day)).length}{" "}
            existing dates
          </p>
          <div className="pickList">
            {preview.map((x) => (
              <p key={x.day}>
                {x.day} · {x.steps ?? "—"} steps · {x.sleep ?? "—"} h ·{" "}
                {x.bpm ?? "—"} bpm
              </p>
            ))}
          </div>
          <button
            className="primary"
            onClick={async () => {
              const map = new Map(entries.map((x) => [x.day, x]));
              preview.forEach((x) =>
                map.set(x.day, { ...map.get(x.day), ...x }),
              );
              const saved = await save({
                entries: [...map.values()].sort((a, b) =>
                  a.day.localeCompare(b.day),
                ),
              });
              if (saved) {
                set([]);
                note("Readings imported.");
              }
            }}
          >
            Import readings
          </button>
        </>
      )}
      <p role="status">{msg}</p>
      <Dropdown
        aria-label="Metric"
        value={metric}
        onChange={(e) => choose(e.target.value as typeof metric)}
      >
        <option value="steps">Steps</option>
        <option value="sleep">Sleep hours</option>
        <option value="bpm">Resting heart rate</option>
      </Dropdown>
      {!!readings.length && (
        <>
          <Line values={readings.map((x) => x[metric]!)} />
          <small>
            {readings[0].day} – {readings.at(-1)!.day}
          </small>
        </>
      )}
    </>
  );
}
