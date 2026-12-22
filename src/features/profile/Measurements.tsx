import { Dropdown } from "../../components/Dropdown";
import type { Profile } from "../../domain/engine";

type Measurements = Pick<Profile, "height" | "weight" | "units">;
const round = (value: number) => Number(value.toFixed(3));

export function MeasurementFields({
  profile,
  patch,
  required = false,
}: {
  profile: Measurements;
  patch: (values: Partial<Measurements>) => void;
  required?: boolean;
}) {
  const imperial = profile.units === "Imperial";
  const fields = [
    {
      key: "height",
      label: imperial ? "Height (in)" : "Height (cm)",
      min: 100,
      max: 250,
      factor: imperial ? 1 / 2.54 : 1,
    },
    {
      key: "weight",
      label: imperial ? "Weight (lb)" : "Weight (kg)",
      min: 30,
      max: 350,
      factor: imperial ? 2.20462 : 1,
    },
  ] as const;

  return (
    <>
      <label>
        Units
        <Dropdown
          value={profile.units}
          onChange={(event) => patch({ units: event.target.value })}
        >
          <option value="Metric">Metric (cm, kg)</option>
          <option value="Imperial">Imperial (in, lb)</option>
        </Dropdown>
      </label>
      {fields.map(({ key, label, min, max, factor }) => (
        <label key={key}>
          {label}
          <input
            key={profile.units}
            type="number"
            inputMode="decimal"
            step="any"
            min={round(min * factor)}
            max={round(max * factor)}
            defaultValue={profile[key] ? round(profile[key] * factor) : ""}
            required={required}
            onChange={(event) =>
              patch({ [key]: Number(event.target.value) / factor })
            }
          />
        </label>
      ))}
    </>
  );
}
