import { Dropdown } from "../../components/Dropdown";
import { useState } from "react";
import { type PanelProps as Props } from "../../app/panelTypes";
import { Bar, Line } from "../../components/charts";
import { H, muscles } from "../../domain/engine";
import { effective, fit, forecast } from "../../domain/planning";
import { round } from "../../shared/format";
import { muscleLabel } from "../body/regions";

export function RecoveryHistory({ d, time, lib, save }: Props) {
  const [name, select] = useState(""),
    [pick, setPick] = useState(0);
  const log = effective(d.log, d.entries || [], d.p)
    .filter((w) => w.at <= time)
    .sort((a, b) => b.at - a.at);
  const trained = muscles.filter((m) =>
    log.some((w) =>
      w.sets.some((s) => lib.find((e) => e.name === s.name)?.weights[m]),
    ),
  );
  const m = name || trained[0];
  if (!m)
    return (
      <p>
        After logging a workout, record when a muscle group felt normal again.
        You can do this for each session.
      </p>
    );
  const sessions = log.filter((w) =>
    w.sets.some((s) => lib.find((e) => e.name === s.name)?.weights[m]),
  );
  const at = pick || sessions[0].at,
    limit = Math.min(
      time,
      sessions[sessions.findIndex((w) => w.at === at) - 1]?.at || time,
    );
  const rows = (d.feedback || []).filter((x) => log.some((w) => w.at === x.at)),
    samples = rows.filter((x) => x.name === m),
    result = fit(rows, m, d.rules[m]);
  const base =
    (forecast(log, lib, d.p, at, d.rules).find((s) => s.name === m)!.ready -
      at) /
    H;
  const remaining = rows.filter((x) => x.name !== m || x.at !== at);
  const current = samples.find((x) => x.at === at);
  return (
    <>
      <label>
        Muscle group
        <Dropdown
          value={m}
          onChange={(e) => {
            select(e.target.value);
            setPick(0);
          }}
        >
          {trained.map((x) => (
            <option key={x} value={x}>{muscleLabel(x)}</option>
          ))}
        </Dropdown>
      </label>
      <h3>
        {result.active ? "Personal timing active" : "Using personal baseline"} ·{" "}
        {result.n} reports
      </h3>
      <Bar value={(100 * result.n) / 8} />
      <p>
        The local model learns how long this group takes to feel normal. It
        needs eight reports at the same baseline and must beat the baseline on
        later reports. This measures your perception, not tissue recovery.
      </p>
      {result.n >= 8 && (
        <p>
          Average error on {result.n - 4} later reports · model{" "}
          {round(result.model)} h · baseline {round(result.baseline)} h. Applied
          factor {result.scale.toFixed(2)}×.
        </p>
      )}
      {samples.length > 1 && (
        <Line
          values={samples.sort((a, b) => a.at - b.at).map((x) => x.actual)}
          unit=" h"
        />
      )}
      <label>
        Workout
        <Dropdown value={at} onChange={(e) => setPick(+e.target.value)}>
          {sessions.map((w) => (
            <option key={w.at} value={w.at}>
              {new Date(w.at).toLocaleString()}{" "}
              {samples.some((x) => x.at === w.at) ? "· saved" : ""}
            </option>
          ))}
        </Dropdown>
      </label>
      {limit - at >= H && base > 0 ? (
        <form
          key={at + m}
          onSubmit={(e) => {
            e.preventDefault();
            const actual = Number(new FormData(e.currentTarget).get("actual"));
            save({
              feedback: [
                ...remaining,
                { name: m, actual, base, at, rule: d.rules[m] },
              ],
            });
          }}
        >
          <label>
            Hours until this group felt normal again
            <input
              required
              type="number"
              min={1}
              max={Math.min(240, Math.floor((limit - at) / H))}
              name="actual"
              defaultValue={current?.actual}
            />
          </label>
          <p>
            Only report if it felt normal before the next session. Leave blank
            if unsure.
          </p>
          <button className="primary">
            {current ? "Update report" : "Save report"}
          </button>
        </form>
      ) : (
        <p>
          Choose an earlier workout or check back after more time has passed.
        </p>
      )}
      {current && (
        <button onClick={() => save({ feedback: remaining })}>
          Remove report
        </button>
      )}
    </>
  );
}
