import { Flame, ScanBarcode, Star, Trash2, Utensils } from "lucide-react";
import { useState } from "react";
import type { Workspace } from "../../app/useWorkspace";
import { Dropdown } from "../../components/Dropdown";
import { useActionDialog } from "../../components/ActionDialog";
import { fmt, macro } from "../../components/fields";
import { total } from "../../domain/engine";
import { day, logTime } from "../../domain/tracking";
import { FoodSearch } from "./FoodSearch";

const categories = ["Breakfast", "Lunch", "Dinner", "Snack"];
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
  save,
  meals,
  pantry,
  intake,
  target,
  remove,
  editMealDraft,
  pending,
}: Workspace) {
  const { ask } = useActionDialog();
  const [historyDate, setHistoryDate] = useState(day(time));
  const [message, setMessage] = useState("");
  const draft = d.mealDraft;
  const favoriteMeals = d.favoriteMeals ?? [];
  const visibleMeals = meals.filter((entry) => day(entry.at) === historyDate);
  const frequency = new Map<string, number>();
  for (const entry of meals) {
    for (const name of new Set(entry.items.map((item) => item.food.name))) {
      frequency.set(name, (frequency.get(name) ?? 0) + 1);
    }
  }
  const recent = [...frequency.keys()]
    .sort((a, b) => frequency.get(b)! - frequency.get(a)!)
    .slice(0, 12);
  const invalid =
    pending || !items.length || items.some((item) => item.qty <= 0);
  const nutrients = [["protein", "Protein"], ["carbs", "Carbs"], ["fat", "Fat"]] as const;
  const grams = nutrients.reduce((sum, [key]) => sum + intake[key], 0);

  function logMeal() {
    const date = draft?.date ?? day(time);
    const at = logTime(date, draft?.editingAt);
    if (at === undefined) {
      setMessage("Choose a valid meal date.");
      return;
    }
    const entry = {
      name: meal.trim() || draft?.category || items[0].food.name,
      items,
      at,
      category: draft?.category,
    };
    const updated =
      draft?.editingAt === undefined
        ? [...meals, entry]
        : meals.map((m) => (m.at === draft.editingAt ? entry : m));
    void save(
      { meals: updated.sort((a, b) => a.at - b.at), mealDraft: undefined },
      draft?.editingAt === undefined ? "Meal logged" : "Meal updated",
    );
    setHistoryDate(date);
    setMessage("");
  }

  return (
    <div className="dashboard mealBoard">
      <article className="fuelBand" aria-label="Today's nutrition">
        {([["kcal", "Calories"], ["protein", "Protein"], ["carbs", "Carbohydrates"], ["fat", "Fats"]] as const).map(([key, label]) => (
          <div key={key}>
            <small>{label}</small>
            <strong>{Math.round(intake[key]).toLocaleString()}<span>{key === "kcal" ? " kcal" : " g"}</span></strong>
            {target[key] > 0 && <><progress aria-label={label + " target"} value={Math.min(intake[key], target[key])} max={target[key]} /><small>Target {fmt(target[key])} {key === "kcal" ? "kcal" : "g"}</small></>}
          </div>
        ))}
      </article>
      <article className="workPanel">
        <h2>
          <Utensils />
          {draft?.editingAt === undefined ? "Meal builder" : "Edit meal"}
          <button className="link" onClick={() => open("Custom food")}>
            + Custom food
          </button>
        </h2>
        <input
          aria-label="Meal name"
          value={meal}
          onChange={(event) => title(event.target.value)}
          placeholder="Meal name (optional)"
          maxLength={160}
        />
        <div className="row">
          <label>
            Meal type
            <Dropdown
              value={draft?.category ?? ""}
              onChange={(event) =>
                editMealDraft({ category: event.target.value || undefined })
              }
            >
              <option value="">Any meal</option>
              {categories.map((category) => (
                <option key={category}>{category}</option>
              ))}
            </Dropdown>
          </label>
          <label>
            Meal date
            <input
              type="date"
              max={day(time)}
              value={draft?.date ?? day(time)}
              onChange={(event) => editMealDraft({ date: event.target.value })}
            />
          </label>
        </div>
        <div className="row">
          <button onClick={() => open("Scan barcode")}>
            <ScanBarcode /> Scan barcode
          </button>
          <button
            disabled={!items.length || items.some((item) => !(item.qty > 0))}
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
          recent={recent}
          pantry={pantry}
          items={items}
          plate={plate}
          key={meals.length + "-" + d.extra.length}
        />
        {items.length > 0 &&
          items.every((item) => item.qty > 0) &&
          macro(total(items))}
        <div className="row">
          <button
            disabled={invalid}
            onClick={() =>
              void save(
                {
                  plates: [
                    ...d.plates,
                    {
                      name: meal.trim() || items[0].food.name,
                      items,
                      at: Date.now(),
                      category: draft?.category,
                    },
                  ],
                },
                "Saved to meals",
              )
            }
          >
            Save as template
          </button>
          <button className="primary" disabled={invalid} onClick={logMeal}>
            {draft?.editingAt === undefined ? "Log meal" : "Update meal"}
          </button>
          {draft && (
            <button
              className="link"
              onClick={() => void save({ mealDraft: undefined })}
            >
              Discard draft
            </button>
          )}
        </div>
        {message && <p role="alert">{message}</p>}
        <h3>Saved meals</h3>
        {!d.plates.length && <p>Save an ingredient list to reuse it here.</p>}
        {d.plates.length > 0 && (
          <input
            type="search"
            placeholder="Search saved meals or ingredients"
            value={mealSearch}
            onChange={(event) => searchMeals(event.target.value)}
          />
        )}
        {[...d.plates]
          .sort(
            (a, b) =>
              Number(favoriteMeals.includes(b.at)) -
              Number(favoriteMeals.includes(a.at)),
          )
          .filter((m) =>
            (m.name + " " + m.items.map((i) => i.food.name).join(" "))
              .toLowerCase()
              .includes(mealSearch.trim().toLowerCase()),
          )
          .map((m) => (
            <div className="row" key={m.at}>
              <button
                onClick={() =>
                  editMealDraft({
                    items: [...items, ...m.items],
                    name: m.name,
                    category: m.category,
                  })
                }
              >
                + {m.name}
              </button>
              <button
                aria-label={"Favorite " + m.name}
                aria-pressed={favoriteMeals.includes(m.at)}
                onClick={() =>
                  void save({
                    favoriteMeals: favoriteMeals.includes(m.at)
                      ? favoriteMeals.filter((at) => at !== m.at)
                      : [...favoriteMeals, m.at],
                  })
                }
              >
                <Star
                  fill={favoriteMeals.includes(m.at) ? "currentColor" : "none"}
                />
              </button>
            </div>
          ))}
      </article>
      <aside>
        <article className="nutrientMix">
          <h2><Flame /> Macro split <small>By grams</small></h2>
          <div className="macroSplit" aria-hidden="true">
            {grams > 0 && nutrients.map(([key]) => <i key={key} data-macro={key} style={{ flexGrow: intake[key] / grams }} />)}
          </div>
          {grams > 0 ? <div className="macroLegend">
            {nutrients.map(([key, label]) => <div key={key}><i data-macro={key} />{label}<strong>{Math.round(intake[key] / grams * 100)}%</strong></div>)}
          </div> : <p>Log a meal to see your macro split.</p>}
          <small>Fiber · {fmt(intake.fiber)} g</small>
        </article>
        <article>
          <h2>Meal history</h2>
          <label>
            History date{" "}
            <input
              type="date"
              value={historyDate}
              max={day(time)}
              onChange={(event) => setHistoryDate(event.target.value)}
            />
          </label>
          {!visibleMeals.length && <p>No meals logged on this date.</p>}
          {visibleMeals.map((m) => (
            <details key={m.at}>
              <summary>
                {m.category ? m.category + " · " : ""}
                {m.name} · {fmt(total(m.items).kcal)} kcal
              </summary>
              <button
                onClick={async () => {
                  if (
                    items.length &&
                    draft?.editingAt !== m.at &&
                    !await ask({ title: "Replace your meal draft?", label: "Replace draft" })
                  )
                    return;
                  editMealDraft({
                    items: m.items,
                    name: m.name,
                    category: m.category,
                    date: day(m.at),
                    editingAt: m.at,
                  });
                  window.scrollTo({ top: 0, behavior: "instant" });
                }}
              >
                Edit meal
              </button>
              <button onClick={() => remove(m)} aria-label="Remove meal">
                <Trash2 /> Remove meal
              </button>
              {m.items.map((item, i) => (
                <p key={i}>
                  {item.food.name} · {item.qty}{" "}
                  {item.unit === "units"
                    ? item.food.portion || "units"
                    : item.unit}
                </p>
              ))}
            </details>
          ))}
        </article>
      </aside>
    </div>
  );
}
