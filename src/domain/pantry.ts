import type { Food, Item } from "./engine.ts";

export const staples: Food[] = [
  ["Paneer", "Dairy", 265, 18.3, 1.2, 20.8, 0, 0],
  ["Dahi (plain curd)", "Dairy", 61, 3.5, 4.7, 3.3, 0, 150, "bowl"],
  ["Ghee", "Staples", 900, 0, 0, 100, 0, 0],
  ["Atta (whole wheat flour)", "Staples", 340, 13, 72, 2.5, 10.7, 0],
  ["Besan (gram flour)", "Staples", 387, 22, 58, 6.7, 10.8, 0],
  ["Chicken biryani", "Rice", 185, 10, 22, 6.3, 1, 250, "plate"],
  ["Chole (chana masala)", "Dal & beans", 145, 6.5, 20, 4.6, 5, 150, "bowl"],
  ["Dal tadka", "Dal & beans", 116, 5.5, 15, 3.8, 3.8, 150, "bowl"],
  ["Moong dal (cooked)", "Dal & beans", 105, 7, 19, 0.4, 7.6, 150, "bowl"],
  ["Toor dal (cooked)", "Dal & beans", 121, 6.8, 23.3, 0.4, 6.7, 150, "bowl"],
  [
    "Rajma (boiled kidney beans)",
    "Dal & beans",
    127,
    8.7,
    22.8,
    0.5,
    6.4,
    150,
    "bowl",
  ],
  [
    "Chana (boiled chickpeas)",
    "Dal & beans",
    164,
    8.9,
    27.4,
    2.6,
    7.6,
    150,
    "bowl",
  ],
  ["Soya chunks (dry)", "Staples", 345, 52, 33, 0.5, 13, 0],
  ["Ragi flour", "Staples", 336, 7.3, 72, 1.3, 11, 0],
  ["Peanuts (roasted)", "Staples", 587, 24, 21, 50, 8.4, 0],
  ["Jaggery", "Staples", 383, 0.4, 95, 0.1, 0, 0],
  ["Coconut (fresh)", "Staples", 354, 3.3, 15.2, 33.5, 9, 0],
  ["Mango", "Fruit", 60, 0.8, 15, 0.4, 1.6, 0],
  ["Guava", "Fruit", 68, 2.6, 14.3, 1, 5.4, 0],
  ["Papaya", "Fruit", 43, 0.5, 10.8, 0.3, 1.7, 0],
  ["Watermelon", "Fruit", 30, 0.6, 7.6, 0.2, 0.4, 0],
  ["Ven pongal", "Breakfast", 152, 4, 23, 5, 2, 180, "bowl"],
  ["Hyderabadi chicken dum biryani", "Rice", 203, 11, 22, 7.9, 1, 250, "plate"],
  [
    "Pesarattu (green gram dosa)",
    "Breakfast",
    170,
    8,
    24,
    4.7,
    4,
    100,
    "piece",
  ],
  ["Pulihora (tamarind rice)", "Rice", 186, 3.7, 30, 6, 2, 180, "bowl"],
  ["Pappu (tomato dal)", "Dal & beans", 105, 5.1, 14.8, 2.9, 3.2, 150, "bowl"],
  ["Ragi mudde", "Staples", 118, 2.6, 25, 0.5, 3.8, 150, "ball"],
  ["Jowar roti", "Breads", 225, 6.7, 47, 1.4, 6.8, 50, "roti"],
  ["Bajra roti", "Breads", 240, 7.7, 44, 3.4, 7.4, 50, "roti"],
  [
    "Masala chai with milk and sugar",
    "Drinks",
    54,
    1.6,
    8.2,
    1.6,
    0,
    150,
    "cup",
  ],
  ["Chaas (spiced buttermilk)", "Drinks", 32, 1.7, 2.5, 1.6, 0, 200, "glass"],
].map(([n, g, k, p, c, f, b, w, u]) => ({
  name: String(n),
  group: String(g),
  kcal: +k,
  protein: +p,
  carbs: +c,
  fat: +f,
  fiber: +b,
  grams: w ? { units: +w } : n === "Ghee" ? { tbsp: 14 } : {},
  portion: String(u || ""),
}));
const related = [
  "roti chapati chapathi chappati phulka रोटी चपाती రోటీ చపాతీ",
  "idli idly इडली ఇడ్లీ இட்லி",
  "dosa dosai dose डोसा దోసె தோசை",
  "rice chawal bhaat annam चावल అన్నం சாதம்",
  "paneer panir पनीर పనీర్",
  "dal dhal daal pappu दाल పప్పు",
  "curd dahi yogurt yoghurt perugu thayir दही పెరుగు",
  "biryani biriyani biryani बिरयानी బిర్యానీ",
  "chana channa chole chhole chickpeas chickpea छोले",
  "tea chai चाय",
  "rajma rajmah",
  "sambar sambhar सांभर",
  "paratha parantha parotta पराठा",
  "ghee nei neyyi घी",
  "potato aloo alu आलू",
  "chicken murgh kodi చికెన్",
  "milk doodh paalu दूध",
  "poha pohe atukulu पोहा",
  "egg anda guddu अंडा",
  "banana kela aratipandu",
  "jaggery gur gud bellam",
  "okra bhindi",
  "spinach palak",
  "semolina sooji suji rava",
  "upma upma ఉప్మా",
  "peanuts groundnuts moongphali",
  "ragi nachni",
  "almonds badam",
  "wheat atta",
  "moong mung",
  "brinjal eggplant baingan",
  "chilli chili mirchi",
  "vada vada vadai garelu",
  "cauliflower gobi gobhi",
  "samosa samosa समोसा",
].map((s) => s.split(" "));
const normalize = (s: string) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\d]+/gu, " ")
    .trim();
export function searchFoods(list: Food[], query: string, group = "All") {
  const q = normalize(query),
    terms = q.split(" ");
  const matches = list
    .filter((f) => group === "All" || (f.group || "Everyday") === group)
    .map((f) => {
      const name = normalize(f.name);
      const score = terms.reduce((sum, t) => {
        if (name.includes(t)) return sum + (name.startsWith(t) ? 0 : 1);
        const aliases = related.find((a) => a.includes(t));
        return (
          sum +
          (aliases?.some((a) => (" " + name + " ").includes(" " + a + " "))
            ? 3
            : Infinity)
        );
      }, 0);
      return {
        f,
        score:
          name === q
            ? -2
            : name === "chapati roti" && Number.isFinite(score)
              ? -1
              : score,
      };
    });
  return matches
    .filter((m) => Number.isFinite(m.score))
    .sort((a, b) => a.score - b.score || a.f.name.length - b.f.name.length)
    .map((m) => m.f);
}
export function defaultItem(food: Food): Item {
  return food.grams.units
    ? { food, qty: 1, unit: "units" }
    : food.name === "Ghee"
      ? { food, qty: 1, unit: "tbsp" }
      : { food, qty: 100, unit: "g" };
}
