import { Flame, ScanBarcode, Trash2, Utensils } from "lucide-react";
import { type Workspace } from "../../app/useWorkspace";
import { fmt, macro } from "../../components/fields";
import { day } from "../../domain/tracking";
import { FoodSearch } from "./FoodSearch";

import { hasTargets, total } from "../../domain/engine";

export function NutritionPage({
  mealSearch,
  searchMeals,
  d,
  time,
  open,
  items,
  plate,
  meal,
  title,
  tell,
  save,
  p,
  meals,
  pantry,
  today,
  intake,
  target,
  remove,
}: Workspace) {
  return (
    <div className="dashboard">
      <article>
        <h2>
          <Utensils />
          Meal builder
          <button className="link" onClick={() => open("Custom food")}>
            + Custom food
          </button>
        </h2>
        <input
          value={meal}
          onChange={(e) => title(e.target.value)}
          placeholder="Meal name (optional)"
        />
        <div className="row">
          <button onClick={() => open("Scan barcode")}>
            <ScanBarcode />
            Scan barcode
          </button>
          <button
            disabled={!items.length || items.some((i) => !(i.qty > 0))}
            onClick={() => open("Recipe calculator")}
          >
            Create recipe
          </button>
          {meals.some((m) => day(m.at) === day(time, -1)) && (
            <button
              onClick={() =>
                plate([
                  ...items,
                  ...meals
                    .filter((m) => day(m.at) === day(time, -1))
                    .flatMap((m) => m.items),
                ])
              }
            >
              Add yesterday’s foods
            </button>
          )}
        </div>
        <FoodSearch
          recent={Array.from(
            new Set(
              [...meals]
                .reverse()
                .flatMap((m) => m.items.map((it) => it.food.name)),
            ),
          ).slice(0, 8)}
          pantry={pantry}
          items={items}
          plate={plate}
          key={meals.length + "-" + d.extra.length}
        />
        {items.every((a) => a.qty > 0) && macro(total(items))}
        <div className="row">
          {["Save meal", "Log meal"].map((t, i) => (
            <button
              key={t}
              className={i ? "primary" : ""}
              disabled={!items.length || items.some((a) => a.qty <= 0)}
              onClick={() => {
                const m = {
                  name: meal.trim() || items[0].food.name,
                  items,
                  at: Date.now(),
                };
                save(
                  i ? { meals: [...meals, m] } : { plates: [...d.plates, m] },
                );
                if (i) {
                  plate([]);
                  title("");
                }
                tell(i ? "Meal logged" : "Meal saved");
              }}
            >
              {t}
            </button>
          ))}
        </div>
        <h3>Saved meals</h3>
        {!d.plates.length && <p>Save an ingredient list to reuse it here.</p>}
        {d.plates.length > 0 && (
          <input
            type="search"
            placeholder="Search saved meals or ingredients"
            value={mealSearch}
            onChange={(e) => searchMeals(e.target.value)}
          />
        )}
        {d.plates
          .filter((m) =>
            (m.name + " " + m.items.map((i) => i.food.name).join(" "))
              .toLowerCase()
              .includes(mealSearch.trim().toLowerCase()),
          )
          .map((m, i) => (
            <button
              key={i}
              onClick={() => {
                plate([...items, ...m.items]);
                title(m.name);
              }}
            >
              + {m.name}
            </button>
          ))}
      </article>
      <aside>
        <article>
          <h2>
            <Flame />
            {hasTargets(p) ? "Daily targets" : "Today’s intake"}
          </h2>
          {(["kcal", "protein", "carbs", "fat"] as const).map((k) => (
            <p key={k}>
              {k} · {fmt(intake[k])} {hasTargets(p) && <>/ {fmt(target[k])}</>}
              {target[k] > 0 && <progress max={target[k]} value={intake[k]} />}
            </p>
          ))}
          Fiber · {fmt(intake.fiber)} g
        </article>
        <article>
          <h2>Today’s meals</h2>
          {!today.length && <p>No meals logged today.</p>}
          {today.map((m, i) => (
            <details key={i}>
              <summary>
                {m.name} · {fmt(total(m.items).kcal)} kcal
              </summary>
              <button onClick={() => remove(m)} aria-label="Remove meal">
                <Trash2 />
                Remove meal
              </button>
              {m.items.map((it, j) => (
                <p key={j}>
                  {it.food.name} · {it.qty}{" "}
                  {it.unit === "units" ? it.food.portion || "units" : it.unit}
                </p>
              ))}
            </details>
          ))}
        </article>
      </aside>
    </div>
  );
}
