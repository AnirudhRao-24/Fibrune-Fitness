import { Dropdown } from "../../components/Dropdown";
import { useState } from "react";
import { muscles } from "../../domain/engine";
import { day, type Entry } from "../../domain/tracking";
import { entryFactor, entryLabel, labels, storeEntry, type JournalProps as Props } from "./entries";
import { muscleLabel } from "../body/regions";

export function Checkin({ d, save, time, open }: Props) {
  const [date, set] = useState(day(time)),
    entry = d.entries?.find((e) => e.day === date);
  return (
    <form
      key={date}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const record: Entry = {
          day: date,
          bpm: entry?.bpm,
          notes: String(data.get("notes")),
          region: String(data.get("region")),
        };
        for (const k of Object.keys(labels))
          if (data.get(k) !== "")
            Object.assign(record, { [k]: Number(data.get(k)) / entryFactor(k, d.p.units) });
        save({ entries: storeEntry(d, record) });
        open("");
      }}
    >
      <label>
        Date
        <input
          type="date"
          required
          max={day(time)}
          value={date}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <p>
        Fill in what you measured. Sleep is used for workouts logged that day.
        Soreness and other notes are tracked separately.
      </p>
      <div className="grid">
        {Object.entries(labels).map(([k, v]) => (
          <label key={k}>
            {entryLabel(k, d.p.units)}
            <input
              type="number"
              step={
                ["steps", "quality", "energy", "soreness", "water"].includes(k)
                  ? 1
                  : 0.1
              }
              min={["weight", "energy", "quality"].includes(k) ? 1 : 0}
              max={
                k === "sleep"
                  ? 24
                  : v.endsWith("/ 5")
                    ? 5
                    : k === "bodyFat"
                      ? 100
                      : k === "steps"
                        ? 200000
                        : k === "water"
                          ? 30000
                        : 600 * entryFactor(k, d.p.units)
              }
              name={k}
              defaultValue={entry?.[k as keyof Entry] == null ? undefined :
                Number((Number(entry[k as keyof Entry]) * entryFactor(k, d.p.units)).toFixed(1))}
            />
          </label>
        ))}
      </div>
      <label>
        Sore area
        <Dropdown name="region" defaultValue={entry?.region}>
          <option>General</option>
          {muscles.map((m) => (
            <option key={m} value={m}>{muscleLabel(m)}</option>
          ))}
        </Dropdown>
      </label>
      <label>
        Notes
        <input
          name="notes"
          maxLength={400}
          defaultValue={entry?.notes}
          placeholder="Energy, soreness or limitations"
        />
      </label>
      <button className="primary">Save check-in</button>
    </form>
  );
}
