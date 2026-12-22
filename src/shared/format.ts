export const print = (at: number) =>
  new Date(at).toLocaleDateString([], { month: "short", day: "numeric" });
export const round = (v: number) => +v.toFixed(1);
