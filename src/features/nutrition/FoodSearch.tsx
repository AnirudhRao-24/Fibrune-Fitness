import { Dropdown } from "../../components/Dropdown";
import { ChevronDown, Plus, Search, Trash2, X } from "lucide-react";
import { useRef, useState } from "react";
import { total, type Food, type Item, type Unit } from "../../domain/engine";
import { defaultItem, searchFoods } from "../../domain/pantry";

function portion(it: Item) {
  const f = it.food;
  return it.unit === "units"
    ? "1 " + (f.portion || "unit") + " (" + f.grams.units + " g)"
    : it.qty + " " + it.unit;
}
export function FoodSearch({
  recent,
  pantry,
  items,
  plate,
}: {
  recent: string[];
  pantry: Food[];
  items: Item[];
  plate: (items: Item[]) => void;
}) {
  const [query, set] = useState(""),
    [group, filter] = useState("All"),
    [index, replace] = useState(-1),
    [limit, more] = useState(8);
  const input = useRef<HTMLInputElement>(null);
  const groups = [
    "All",
    ...Array.from(new Set(pantry.map((f) => f.group || "Everyday"))).sort(),
  ];
  const results = searchFoods(pantry, query, group);
  const top = recent;
  if (!query && group === "All")
    results.sort(
      (a, b) =>
        (top.indexOf(a.name) + 1 || 99) - (top.indexOf(b.name) + 1 || 99),
    );
  function reset() {
    replace(-1);
    set("");
    filter("All");
    more(8);
  }
  function add(f: Food) {
    const next = defaultItem(f);
    plate(
      index < 0
        ? [...items, next]
        : items.map((a, j) => (j === index ? next : a)),
    );
    reset();
  }
  return (
    <>
      {items.map((it, i) => {
        const patch = (v: Partial<Item>) =>
          plate(items.map((a, j) => (i === j ? { ...a, ...v } : a)));
        return (
          <div key={i} className="fields ingredient">
            <button
              className="swap"
              title="Replace food"
              onClick={() => {
                reset();
                replace(i);
                input.current?.focus();
              }}
            >
              <span>
                {it.food.name}
                <small>
                  {it.qty > 0 ? Math.round(total([it]).kcal) : 0} kcal
                </small>
              </span>
              <ChevronDown />
            </button>
            <input
              aria-label={"Quantity of " + it.food.name}
              type="number"
              min=".01"
              step="any"
              value={it.qty || ""}
              onChange={(e) => patch({ qty: +e.target.value })}
            />
            <Dropdown
              aria-label={"Unit for " + it.food.name}
              value={it.unit}
              onChange={(e) => {
                const unit = e.target.value as Unit;
                const portionGrams = (u: Unit) => u === "g" ? 1 : (it.food.grams[u] || 1);
                const qty = it.qty * portionGrams(it.unit) / portionGrams(unit);
                patch({ unit, qty: Number(qty.toPrecision(10)) });
              }}
            >
              {["g", ...Object.keys(it.food.grams)].map((u) => (
                <option key={u} value={u}>
                  {u === "units"
                    ? (it.food.portion || "unit") +
                      " · " +
                      it.food.grams.units +
                      " g"
                    : u}
                </option>
              ))}
            </Dropdown>
            <button
              aria-label={"Remove " + it.food.name}
              onClick={() => {
                plate(items.filter((_, j) => i !== j));
                reset();
              }}
            >
              <Trash2 />
            </button>
          </div>
        );
      })}
      <section className="finder">
        {index >= 0 && (
          <button className="link" onClick={reset}>
            Replacing {items[index]?.food.name} · Cancel <X />
          </button>
        )}
        <div className="searchbar">
          <Search />
          <input
            ref={input}
            type="search"
            aria-label="Search foods"
            placeholder="Search roti, dal, dosa…"
            value={query}
            onChange={(e) => {
              set(e.target.value);
              more(8);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") reset();
              if (e.key === "Enter" && results.length) add(results[0]);
            }}
          />
          <Dropdown
            aria-label="Food category"
            value={group}
            onChange={(e) => {
              filter(e.target.value);
              more(8);
            }}
          >
            {groups.map((x) => (
              <option key={x} value={x}>
                {x === "All" ? "All foods" : x}
              </option>
            ))}
          </Dropdown>
        </div>
        <small>
          {query || group !== "All"
            ? results.length + " matches"
            : (recent.length ? "Frequently logged first · " : "") +
              pantry.length +
              " available"}
        </small>
        <div className="matches" key={query + group}>
          {results.slice(0, limit).map((f, i) => {
            const it = defaultItem(f);
            return (
              <button key={i} onClick={() => add(f)}>
                <span>
                  {f.name}
                  <small>
                    {portion(it)} ·{" "}
                    {f.source
                      ? "Per serving"
                      : f.group === "Custom"
                        ? "Custom"
                        : "Estimate"}
                  </small>
                </span>
                <b>{Math.round(total([it]).kcal)} kcal</b>
                <Plus />
              </button>
            );
          })}
          {limit < results.length && (
            <button className="link" onClick={() => more(limit + 30)}>
              Show more
              <ChevronDown />
            </button>
          )}
          {!results.length && (
            <p>
              Try another name, clear the category or use + Custom food.
              <button onClick={reset}>Clear filters</button>
            </p>
          )}
        </div>
        <small>Recipes vary. Choose grams for a weighed portion.</small>
      </section>
    </>
  );
}
