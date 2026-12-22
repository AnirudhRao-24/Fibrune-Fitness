import { useState } from "react";
import type { Data } from "../../app/data";
import { num } from "../../components/fields";
import type { Exercise, SetLog, Workout } from "../../domain/engine";
import { day, logTime } from "../../domain/tracking";
import { weightFactor, weightUnit } from "../../shared/format";
import { SidePicker } from "./SidePicker";

type Props = {
  workout: Workout;
  log: Workout[];
  feedback: Data["feedback"];
  units: string;
  library: Exercise[];
  close: () => void;
  save: (patch: Partial<Data>, message: string) => Promise<boolean>;
};

export function validSets(sets: SetLog[]) {
  return (
    sets.length > 0 &&
    sets.every(
      (set) =>
        [set.kg, set.reps, set.rpe].every(Number.isFinite) &&
        set.kg >= 0 &&
        set.reps >= 1 &&
        set.reps <= 1000 &&
        set.rpe >= 1 &&
        set.rpe <= 10,
    )
  );
}

export function WorkoutCorrection({
  workout,
  log,
  feedback,
  units,
  library,
  close,
  save,
}: Props) {
  const [sets, edit] = useState(workout.sets);
  const [date, chooseDate] = useState(day(workout.at));
  const [message, report] = useState("");
  const [pending, wait] = useState(false);
  const factor = weightFactor(units);
  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        const at = logTime(date, workout.at);
        if (at === undefined || !validSets(sets)) {
          report("Check the date, reps, load and effort before saving.");
          return;
        }
        wait(true);
        const updated = { ...workout, at, sets };
        const changed =
          at !== workout.at ||
          JSON.stringify(sets) !== JSON.stringify(workout.sets);
        const saved = await save(
          {
            log: log
              .map((entry) => (entry === workout ? updated : entry))
              .sort((a, b) => a.at - b.at),
            feedback: changed
              ? feedback?.filter((entry) => entry.at !== workout.at)
              : feedback,
          },
          "Workout updated",
        );
        if (saved) close();
        else wait(false);
      }}
    >
      <label>
        Workout date{" "}
        <input
          required
          type="date"
          max={day()}
          value={date}
          onChange={(event) => chooseDate(event.target.value)}
        />
      </label>
      {sets.map((set, index) => {
        const patch = (next: Partial<SetLog>) =>
          edit((previous) =>
            previous.map((item, i) =>
              i === index ? { ...item, ...next } : item,
            ),
          );
        const reps =
          library.find((exercise) => exercise.name === set.name)?.pattern ===
          "cardio"
            ? "Minutes"
            : "Reps";
        return (
          <div key={index} className="setCorrection">
            <strong>{set.name}</strong>
            <SidePicker s={set} update={patch} />
            <div className="fields">
              <label>
                {reps}
                {num(set.reps, (value) => patch({ reps: value }), 1, 1000)}
              </label>
              <label>
                {weightUnit(units)}
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={Number((set.kg * factor).toFixed(2))}
                  onChange={(event) =>
                    patch({ kg: Number(event.target.value) / factor })
                  }
                />
              </label>
              <label>
                RPE{num(set.rpe, (value) => patch({ rpe: value }), 1, 10)}
              </label>
            </div>
            <div className="row">
              <button
                type="button"
                onClick={() =>
                  edit([
                    ...sets.slice(0, index),
                    { ...set },
                    ...sets.slice(index),
                  ])
                }
              >
                Duplicate set
              </button>
              <button
                type="button"
                disabled={sets.length === 1}
                onClick={() => edit(sets.filter((_, i) => i !== index))}
              >
                Remove set
              </button>
            </div>
          </div>
        );
      })}
      {message && <p role="alert">{message}</p>}
      <div className="row">
        <button type="button" onClick={close}>
          Cancel
        </button>
        <button className="primary" disabled={pending}>
          Save workout
        </button>
      </div>
    </form>
  );
}
