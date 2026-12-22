import { Dropdown } from "./Dropdown";
import { total } from "../domain/engine";

export const fmt = (n: number) => Math.round(n).toLocaleString("en-US"),
  date = (n: number) =>
    new Date(n).toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
export function select(
  values: string[],
  v: string,
  change: (v: string) => void,
) {
  return (
    <Dropdown value={v} onChange={(e) => change(e.target.value)}>
      {values.map((x) => (
        <option key={x}>{x}</option>
      ))}
    </Dropdown>
  );
}
export function num(
  value: number,
  set: (n: number) => void,
  min = 0,
  max = 10000,
) {
  return (
    <input
      type="number"
      min={min}
      max={max}
      step="any"
      required
      value={value || ""}
      placeholder="0"
      onChange={(e) => set(+e.target.value)}
    />
  );
}
export function macro(t: ReturnType<typeof total>) {
  return (
    <div className="macro">
      {Object.entries(t).map(([k, v]) => (
        <span key={k}>
          <b>
            {fmt(v)}
            {k != "kcal" ? " g" : ""}
          </b>
          {k}
        </span>
      ))}
    </div>
  );
}
