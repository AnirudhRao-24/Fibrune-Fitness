export const print = (at: number) =>
  new Date(at).toLocaleDateString([], { month: "short", day: "numeric" });
export const round = (v: number) => +v.toFixed(1);
export const formatMeasurement = (value: number) =>
  value.toLocaleString(undefined, { maximumFractionDigits: 2 });
export const weightFactor = (units: string) => units === "Imperial" ? 2.20462262185 : 1;
export const weightUnit = (units: string) => units === "Imperial" ? "lb" : "kg";
