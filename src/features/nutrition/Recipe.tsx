import { useState } from "react";
import { useActionDialog } from "../../components/ActionDialog";
import { type Data } from "../../app/data";
import { total, type Food, type Item } from "../../domain/engine";
import { recipe } from "../../domain/tracking";
import { maxNameLength } from "../../storage/journalInput";

type Save = (v: Partial<Data>) => void;
export function Recipe({
  d,
  save,
  items,
  add,
}: {
  d: Data;
  save: Save;
  items: Item[];
  add: (f: Food) => void;
}) {
  const { ask } = useActionDialog();
  const [yieldG, set] = useState(""),
    [serves, count] = useState("4");
  const t = total(items);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const name = String(new FormData(e.currentTarget).get("name")).trim();
        if (!name || name.length > maxNameLength - " · whole batch".length ||
            d.extra.some((f) => f.name === name))
          return void ask({ title: "Choose a unique recipe name" });
        const result = recipe(name, items, +yieldG, +serves);
        save({
          extra: [...d.extra, result],
          plates: [
            ...d.plates,
            { name: name + " · whole batch", items, at: Date.now() },
          ],
        });
        add(result);
      }}
    >
      <p>
        {items.length} ingredients · {Math.round(t.kcal)} kcal in the batch.
        Weigh the entire cooked dish without the container.
      </p>
      <label>
        Recipe name
        <input name="name" required placeholder="e.g. Home-style dal" maxLength={maxNameLength - " · whole batch".length} />
      </label>
      <div className="grid">
        <label>
          Cooked yield (g)
          <input
            min={1}
            max={100_000}
            type="number"
            required
            value={yieldG}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <label>
          Servings
          <input
            type="number"
            required
            min={1}
            max={10_000}
            value={serves}
            onChange={(e) => count(e.target.value)}
          />
        </label>
      </div>
      {+yieldG > 0 && +serves > 0 && (
        <p>
          Each serving · {Math.round(+yieldG / +serves)} g ·{" "}
          {Math.round(t.kcal / +serves)} kcal ·{" "}
          {(t.protein / +serves).toFixed(1)} g protein
        </p>
      )}
      <button className="primary">Save recipe and use one serving</button>
    </form>
  );
}
