import { useMemo } from "react";
import type { Exercise, Profile, SetLog, Workout } from "../../domain/engine";
import { recommendSet, readSetInput, setFieldIssue, setInputs, setIssue, setLimits } from "../../domain/workoutSets";
import { formatMeasurement, weightFactor, weightUnit } from "../../shared/format";

type InputProps = {
  set: SetLog;
  exercise?: Exercise;
  units: string;
  update: (patch: Partial<SetLog>) => void;
  steppers?: boolean;
  unchanged?: boolean;
};

export function SetInputs({ set, exercise, units, update, steppers, unchanged }: InputProps) {
  return setInputs(set, exercise, units).map(({ field, label, value, min, max, step, decimals }) => {
    const issue = unchanged ? undefined : setFieldIssue(field, set[field], exercise, units, true);
    const input = (
      <input
        type="number"
        inputMode={decimals ? "decimal" : "numeric"}
        aria-label={steppers ? label : undefined}
        aria-invalid={issue ? true : undefined}
        disabled={steppers && set.done}
        min={min}
        max={max}
        step={decimals ? "any" : 1}
        value={value || ""}
        placeholder={field === "kg" ? "0" : "–"}
        onChange={(event) => {
          if (event.target.validity.badInput) return;
          update({ [field]: readSetInput(field, event.target.value, units) });
        }}
      />
    );
    if (!steppers) return <label key={field}>{label}{input}</label>;

    function adjust(delta: number) {
      const next = Number(Math.min(max, Math.max(field === "kg" ? 0 : min, value + delta)).toFixed(2));
      update({ [field]: readSetInput(field, String(next), units) });
    }
    return (
      <div className="sRow" key={field}>
        <strong>{label}</strong>
        <button type="button" disabled={set.done || value <= (field === "kg" ? 0 : min)}
          aria-label={"Decrease " + label} onClick={() => adjust(-step)}>−</button>
        {input}
        <button type="button" disabled={set.done || value >= max}
          aria-label={"Increase " + label} onClick={() => adjust(step)}>+</button>
      </div>
    );
  });
}

export function SetFeedback({ set, exercise, units }: Pick<InputProps, "set" | "exercise" | "units">) {
  const issue = setIssue(set, exercise, units, true);
  return issue ? <small className="setFeedback" role="status">{issue}</small> : null;
}

export function SetRecommendation({ exercise, profile, log, side, apply }: {
  exercise: Exercise;
  profile: Profile;
  log: Workout[];
  side?: SetLog["side"];
  apply?: (patch: Partial<SetLog>) => void;
}) {
  const tip = useMemo(() => recommendSet(exercise, profile, log, side), [exercise, profile, log, side]);
  const quantity = setLimits(exercise).quantity.toLowerCase();
  const amount = quantity === "minutes" ? "min" : tip.reps === 1 ? quantity.slice(0, -1) : quantity;
  const load = tip.kg === undefined
    ? ""
    : tip.kg === 0
      ? " · no added load"
      : ` · ${formatMeasurement(tip.kg * weightFactor(profile.units))} ${weightUnit(profile.units)}`;
  const patch = tip.kg === undefined ? { reps: tip.reps } : { reps: tip.reps, kg: tip.kg };
  return (
    <div className="setRecommendation">
      <div>
        <strong>Suggested · {formatMeasurement(tip.reps)} {amount}{load} · RPE {tip.effort}</strong>
        <small>{tip.reason}</small>
      </div>
      {apply && <button type="button" onClick={() => apply(patch)}>Use suggestion</button>}
    </div>
  );
}
