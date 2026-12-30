import { readChat } from "../src/pipeline/1-read";
import { findByRule } from "../src/pipeline/2-find";
import { check } from "../src/pipeline/3-check";
import { CASES } from "./cases";
import { mark, BASE, HOST } from "./mark";
const from = +(process.argv[2] ?? 1), to = +(process.argv[3] ?? 40);
let ok = 0, start = 0, starts = 0, loud = 0, quiet = 0; const list = CASES.filter((c) => c.n >= from && c.n <= to);
for (const c of list) {
  const m = readChat(c.chat, c.day ?? "2026-03-10"), r = mark(c, check(findByRule(m, HOST), null, m, BASE, HOST).changes);
  if (r.ok) ok++; else { if (r.extra) loud++; if (r.missed) quiet++; console.log(`틀림 ${c.n} ${c.note}: 나온 답 ${JSON.stringify(r.got)} / 정답 ${JSON.stringify(c.want)}`); }
  if (c.want.s) { starts++; if (r.start) start++; }
}
console.log(`\n규칙만 (${from}~${to}번): ${ok}/${list.length} 맞음 · 괜히 찾음 ${loud} · 놓침 ${quiet} · 시작하는 달 ${start}/${starts}`);
