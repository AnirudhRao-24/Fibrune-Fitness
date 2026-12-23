export function spreadsheetCsv(rows: unknown[][]) {
  return rows.map((row) =>
    row.map((value) => {
      const text = String(value ?? "");
      const isFormulaLike = /^[\t\r\n]|^[\p{White_Space}\p{Cf}]*[=+@＝＋＠－-]/u.test(text);
      const prefix = typeof value !== "number" && isFormulaLike ? "Text: " : "";
      return '"' + prefix + text.replaceAll('"', '""') + '"';
    }).join(","),
  ).join("\r\n");
}
