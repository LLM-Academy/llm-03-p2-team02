// 찾기 시험. 질문과 정답은 AI가 만든 연습용입니다. 기획서 12장의 본시험(사람이 정답을 정한 20개)이 아닙니다.
import fs from "node:fs";
import assert from "node:assert/strict";
import { connect, embedQueries, here } from "./lib.mjs";
import { Q } from "./questions.mjs";

const same = JSON.parse(fs.readFileSync(here("같은분쟁.json"), "utf8"));
const disputeOf = (no) => same[no] ?? no;
const vecs = await embedQueries(Q.map(([q]) => q));
const db = await connect();
const run = async (i, mode, ref = false) => (await db.query("select * from search_rulings($1, $2::vector, 100, $3, $4)", [Q[i][0], vecs[i], mode, ref])).rows;

for (const [mode, name] of [["text", "글자로만"], ["meaning", "뜻으로만"], ["both", "글자 + 뜻"]]) {
  const ranks = [];
  for (let i = 0; i < Q.length; i++) {
    const rows = await run(i, mode);
    const gold = Q[i][1].split(" ").map(disputeOf);
    ranks.push(rows.findIndex((r) => gold.includes(disputeOf(r.case_no))) + 1);
    assert.ok(rows.every((r) => r.grade !== "뒤집힘" && r.grade !== "참고"), "뒤집힌 판결이나 참고 판결이 나옴");
    assert.equal(new Set(rows.map((r) => disputeOf(r.case_no))).size, rows.length, "같은 분쟁이 두 번 나옴");
  }
  assert.ok(ranks.every((r) => r > 0), "정답이 DB에 없음");
  const hit = (k) => ranks.filter((r) => r <= k).length;
  console.log(`${name}: 1위 ${hit(1)}/12, 3위 안 ${hit(3)}/12, 20위 안 ${hit(20)}/12 | 정답 순위 ${ranks.join(" ")}`);
}
assert.ok((await run(0, "both", true)).some((r) => r.grade === "참고"), "참고 판결을 켜도 나오지 않음");
const { rows: [c] } = await db.query("select bigrams('가게를 비우래요!') g");
assert.deepEqual([...c.g].sort(), ["가게", "게를", "래요", "비우", "우래"].sort());
console.log("검사 통과");
await db.close();
