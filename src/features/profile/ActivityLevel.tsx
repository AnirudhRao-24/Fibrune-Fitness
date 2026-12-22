import { Dropdown } from "../../components/Dropdown";
const levels = [
  [1.2, "Mostly sitting"],
  [1.375, "Lightly active"],
  [1.55, "Moderately active"],
  [1.725, "Very active"],
  [1.9, "Extremely active"],
] as const;

export function ActivityLevel({
  value,
  onChange,
  required = false,
}: {
  value: number;
  onChange: (value: number) => void;
  required?: boolean;
}) {
  return (
    <label>
      Activity level
      <Dropdown
        value={value || ""}
        required={required}
        onChange={(event) => onChange(Number(event.target.value))}
      >
        <option value="">Choose your activity level</option>
        {levels.map(([factor, name]) => (
          <option key={factor} value={factor}>
            {name}
          </option>
        ))}
        {value > 0 && !levels.some(([factor]) => value === factor) && (
          <option value={value}>Custom ({value})</option>
        )}
      </Dropdown>
    </label>
  );
}
