import fs from "node:fs";
import { check } from "../src/lib/rules";
const rows = JSON.parse(fs.readFileSync("/tmp/rows.json", "utf8"));
for (const key of ["truth", "all"]) {
  let hit = 0, planted = 0, extra = 0;
  for (const r of rows) {
    const bad = check(r[key], r.quotes, "2026-12-30", { permit: "no", illegal: "no" }).filter((f) => f.level !== "ok").map((f) => f.id);
    const want = r.err === "none" ? [] : r.err === "open" ? ["open", "lease"] : [r.err];
    if (want.length) { planted++; if (want.every((w: string) => bad.includes(w))) hit++; }
    extra += bad.filter((x) => !want.includes(x)).length;
  }
  console.log(key === "truth" ? "규칙만(정답 입력)" : "사진부터 끝까지(사람 확인 없음)", `심은 오류 ${hit}/${planted} 찾음, 잘못 울림 ${extra}건`);
}
