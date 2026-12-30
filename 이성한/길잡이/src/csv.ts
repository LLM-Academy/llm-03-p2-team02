import { readFileSync } from "node:fs";

/** CSV(UTF-8, BOM 있어도 됨)를 읽습니다. 따옴표 안의 쉼표와 줄바꿈을 처리하고 값 앞뒤 빈칸을 지웁니다. */
export function readCsv(path: string, required: string[]): Record<string, string>[] {
  const text = readFileSync(path, "utf8").replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let i = 0;
  while (i < text.length) {
    let value = "";
    if (text[i] === '"') {
      i++;
      for (;;) {
        const end = text.indexOf('"', i);
        if (end < 0) throw new Error(`${path}: 닫히지 않은 따옴표가 있습니다`);
        value += text.slice(i, end);
        i = end + 1;
        if (text[i] !== '"') break;
        value += '"';
        i++;
      }
    } else {
      const start = i;
      while (i < text.length && text[i] !== "," && text[i] !== "\n" && text[i] !== "\r") i++;
      value = text.slice(start, i);
    }
    row.push(value.trim());
    if (text[i] === ",") {
      i++;
      if (i < text.length) continue;
      row.push("");
    }
    while (text[i] === "\r" || text[i] === "\n") i++;
    rows.push(row);
    row = [];
  }
  const header = rows.shift() ?? [];
  const missing = required.filter((name) => !header.includes(name));
  if (missing.length) throw new Error(`${path}: 열이 없습니다: ${missing.join(", ")}`);
  return rows.map((r, n) => {
    if (r.length !== header.length) throw new Error(`${path}: ${n + 2}번째 줄의 칸 수가 다릅니다`);
    return Object.fromEntries(header.map((name, c) => [name, r[c]!]));
  });
}
