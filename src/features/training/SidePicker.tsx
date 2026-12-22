import { Dropdown } from "../../components/Dropdown";
import { type SetLog } from "../../domain/engine";

export function SidePicker({
  s,
  update,
}: {
  s: SetLog;
  update: (patch: Partial<SetLog>) => void;
}) {
  return (
    <Dropdown
      className="sidePick"
      aria-label={"Side for " + s.name}
      disabled={s.done}
      value={s.side || "Both"}
      onChange={(e) => update({ side: e.target.value as SetLog["side"] })}
    >
      <option value="Both">Both sides</option>
      <option>Left</option>
      <option>Right</option>
    </Dropdown>
  );
}
