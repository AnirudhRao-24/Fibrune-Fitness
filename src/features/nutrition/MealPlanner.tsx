import { Dropdown } from "../../components/Dropdown";
import { useActionDialog } from "../../components/ActionDialog";
import { Plus, X } from "lucide-react";
import { useState } from "react";
import { type PanelProps as Props } from "../../app/panelTypes";
import { Bar } from "../../components/charts";
import { foods, targets, total } from "../../domain/engine";
import { round } from "../../shared/format";

export function MealPlanner({ d, meal }: Props) {
  const { ask } = useActionDialog();
  const [kind, choose] = useState("Vegetarian"),
    [budget, cap] = useState(""),
    [goal, target] = useState(""),
    [q, search] = useState(""),
    [basket, fill] = useState<{ name: string; g: number; price: number }[]>([]);
  const picks = [
    "Cooked white rice",
    "Dal tadka",
    "Dahi (plain curd)",
    "Chole (chana masala)",
    "Paneer",
    "Soya chunks (dry)",
    "Moong dal (cooked)",
    "Peanuts (roasted)",
    "Grilled chicken breast",
    "Whole egg",
    "Banana",
    "Rolled oats",
    "Whole milk",
    "Ragi flour",
    "Guava",
    "Mango",
    "Ghee",
    "Besan (gram flour)",
  ];
  const pantry = [...foods, ...d.extra];
  const names =
    kind === "All foods"
      ? picks
      : picks.filter(
          (n) =>
            !(
              /chicken|egg/i.test(n) ||
              (kind === "Plant-based" && /dahi|paneer|milk|ghee/i.test(n))
            ),
        );
  const results = q
    ? pantry
        .filter(
          (f) =>
            f.name.toLowerCase().includes(q.toLowerCase()) &&
            (kind === "All foods" || names.includes(f.name)),
        )
        .slice(0, 10)
    : names.map((n) => pantry.find((f) => f.name === n)!);
  const items = basket.map((x) => ({
    food: pantry.find((f) => f.name === x.name)!,
    qty: x.g,
    unit: "g" as const,
  }));
  const totals = total(items),
    price = basket.reduce((s, x) => s + (x.price * x.g) / 100, 0);
  const preset = targets(d.p);
  const match = () => {
    if (!+goal) return;
    const base =
      kind === "Plant-based"
        ? ["Cooked white rice", "Moong dal (cooked)", "Chole (chana masala)"]
        : kind === "Vegetarian"
          ? ["Cooked white rice", "Dal tadka", "Dahi (plain curd)"]
          : ["Cooked white rice", "Grilled chicken breast", "Dal tadka"];
    const calories = total(
      base.map((name) => ({
        food: pantry.find((x) => x.name === name)!,
        qty: 100,
        unit: "g",
      })),
    ).kcal;
    fill(
      base.map((name) => ({
        name,
        g: Math.max(1, Math.round((+goal * 100) / calories)),
        price: basket.find((x) => x.name === name)?.price || 0,
      })),
    );
  };
  return (
    <>
      <div className="sRow">
        <label>
          Meal kcal
          <input
            type="number"
            min="1"
            max="10000"
            placeholder="Target"
            value={goal}
            onChange={(e) => target(e.target.value)}
          />
        </label>
        <label>
          Budget ₹
          <input
            type="number"
            min="0"
            placeholder="Optional"
            value={budget}
            onChange={(e) => cap(e.target.value)}
          />
        </label>
      </div>
      {preset.kcal > 0 && (
        <small>
          Daily target · {Math.round(preset.kcal)} kcal ·{" "}
          {Math.round(preset.protein)} g protein
        </small>
      )}
      <div className="sRow">
        <Dropdown
          aria-label="Food preference"
          value={kind}
          onChange={async (e) => {
            const preference = e.target.value;
            if (
              !basket.length ||
              await ask({ title: "Change food preference?", message: "This clears the foods on your plate.", label: "Change preference" })
            ) {
              choose(preference);
              fill([]);
              search("");
            }
          }}
        >
          {["Vegetarian", "Plant-based", "All foods"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </Dropdown>
        <button
          disabled={!(+goal > 0 && +goal <= 10000)}
          onClick={async () => {
            if (
              !basket.length ||
              await ask({ title: "Replace this plate?", message: "The suggested meal will replace the foods on your plate.", label: "Replace plate" })
            )
              match();
          }}
        >
          Build plate
        </button>
      </div>
      <p>
        Choose a target to build a rice and dal plate, or add foods below. Enter
        local prices per 100 g for a cost check.
      </p>
      <h3>
        {Math.round(totals.kcal)} kcal · {round(totals.protein)} g protein
      </h3>
      <Bar value={+goal ? (totals.kcal * 100) / +goal : 0} />
      <small>
        {round(totals.carbs)} g carbs · {round(totals.fat)} g fat ·{" "}
        {basket.some((x) => !x.price)
          ? "Missing prices"
          : "₹" +
            round(price) +
            (budget && price > +budget ? " · over budget" : "")}
      </small>
      {+budget > 0 && basket.length > 0 && basket.every((x) => x.price > 0) && (
        <>
          <Bar value={(price * 100) / +budget} blue />
          {price > +budget &&
            (basket.every((x) => (x.g * +budget) / price >= 1) ? (
              <button
                onClick={() =>
                  fill(
                    basket.map((x) => ({
                      ...x,
                      g: Math.floor((x.g * +budget) / price),
                    })),
                  )
                }
              >
                Reduce portions to fit ₹{budget} · about{" "}
                {Math.round((totals.kcal * +budget) / price)} kcal
              </button>
            ) : (
              <small>Budget too small for these ingredients.</small>
            ))}
        </>
      )}
      {basket.map((x, i) => (
        <div className="movement sRow" key={x.name}>
          <span>{x.name}</span>
          {(["g", "price"] as const).map((k) => (
            <label key={k}>
              {k === "g" ? "Grams" : "₹/100g"}
              <input
                type="number"
                min="0"
                value={x[k] || ""}
                onChange={(e) =>
                  fill(
                    basket.map((a, j) =>
                      j === i
                        ? {
                            ...x,
                            [k]: Math.max(k === "g" ? 1 : 0, +e.target.value),
                          }
                        : a,
                    ),
                  )
                }
              />
            </label>
          ))}
          <button
            aria-label={"Remove " + x.name}
            onClick={() => fill(basket.filter((a) => a !== x))}
          >
            <X />
          </button>
        </div>
      ))}
      {!!items.length && (
        <button
          className="primary wide"
          onClick={() => meal(items, "Planned meal")}
        >
          Add to meal draft
        </button>
      )}
      <input
        type="search"
        value={q}
        placeholder={
          kind === "All foods" ? "Search all foods" : "Search curated foods"
        }
        onChange={(e) => search(e.target.value)}
      />
      <div className="pickList">
        {results.map((f) => (
          <button
            key={f.name}
            onClick={() => {
              fill(
                basket.some((x) => x.name === f.name)
                  ? basket.map((x) =>
                      x.name === f.name ? { ...x, g: x.g + 100 } : x,
                    )
                  : [...basket, { name: f.name, g: 100, price: 0 }],
              );
              search("");
            }}
          >
            {f.name}
            <small>{Math.round(f.kcal)} kcal / 100 g</small>
            <Plus />
          </button>
        ))}
        {!results.length && <p>Try All foods for the full catalogue.</p>}
      </div>
    </>
  );
}
