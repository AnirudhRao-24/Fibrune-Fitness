import { useState } from "react";
import type { Data } from "../../app/data";
import type { Exercise, SetLog, Workout } from "../../domain/engine";
import { day, logTime } from "../../domain/tracking";
import { setIssue } from "../../domain/workoutSets";
import { SetFeedback, SetInputs } from "./SetEntry";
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
  return (
    <form
      noValidate
      onSubmit={async (event) => {
        event.preventDefault();
        const at = logTime(date, workout.at);
        if (at === undefined) {
          report("Choose a valid workout date.");
          return;
        }
        for (const set of sets) {
          if (workout.sets.includes(set)) continue;
          const issue = setIssue(set, library.find((exercise) => exercise.name === set.name), units);
          if (issue) {
            report(`${set.name} · ${issue}`);
            return;
          }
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
        const exercise = library.find((entry) => entry.name === set.name);
        const unchanged = workout.sets.includes(set);
        return (
          <div key={index} className="setCorrection">
            <strong>{set.name}</strong>
            <SidePicker s={set} update={patch} />
            <div className="fields">
              <SetInputs set={set} exercise={exercise} units={units} update={patch} unchanged={unchanged} />
            </div>
            {!unchanged && <SetFeedback set={set} exercise={exercise} units={units} />}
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
