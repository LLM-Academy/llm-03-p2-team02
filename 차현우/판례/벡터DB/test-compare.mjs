// 사건표 비교 시험. 손으로 적은 사건표와 AI가 뽑은 사건표를 따로 재서 어디서 틀리는지 봅니다.
import assert from "node:assert/strict";
import { connect, embedQueries } from "./lib.mjs";
import { compare, decide, extractFacts, loadHits, loadRows } from "./compare.mjs";
import { Q } from "./questions.mjs";

const F = (다툼, 상대방 = "모름", 단계 = "모름", 사업 = "모름", 권리 = "모름") => ({ 다툼, 상대방, "보상 단계": 단계, "사업 종류": 사업, 권리 });
const 조합 = "사업시행자(조합 등)";
// 질문을 만든 사람이 생각한 실제 상황입니다. 되물었을 때의 답으로도 씁니다.
const HAND = [
  F("비우기", 조합, "협의 전", "재개발", "빌려서 장사"), F("비우기", 조합, "공탁됨", "재개발", "빌려서 장사"), F("비우기", 조합, "공탁됨", "재개발", "여러 권리가 겹침"), F("비우기", 조합, "모름", "재건축", "빌려서 장사"),
  F("재계약·권리금", "건물주", "모름", "재개발", "빌려서 장사"), F("재계약·권리금", "건물주", "모름", "정비사업 아님", "빌려서 장사"), F("재계약·권리금", "건물주", "모름", "정비사업 아님", "빌려서 장사"), F("비우기", "건물주", "모름", "정비사업 아님", "빌려서 장사"),
  F("보상 대상", 조합), F("보상 대상", 조합), F("보상 금액·휴업·폐업", 조합), F("보상 대상", 조합, "협의 전"),
];
const texts = [...Q.map(([q]) => q), "김치찌개 맛있게 끓이는 법 알려 주세요"];
const [vectors, ai] = await Promise.all([embedQueries(texts), Promise.all(texts.map(extractFacts))]);
const db = await connect();
const rows = await loadRows(db);
const hits = [];
for (let i = 0; i < texts.length; i++) hits.push(await loadHits(db, texts[i], vectors[i]));
await db.close();

for (const [name, table] of [["손으로 적은 사건표", HAND], ["AI가 뽑은 사건표", ai]]) {
  let first = 0, three = 0, asked = 0;
  const lines = Q.map(([q, gold], i) => {
    let facts = table[i], d = decide(facts, q), asks = 0;
    // 되물으면 상인이 그 칸만 답한다고 보고 이어 갑니다.
    while (d.ask.length && asks < 4) { asks++; const k = d.ask[0].field; facts = { ...facts, [k]: HAND[i][k] }; d = decide(facts, q); }
    asked += asks;
    const { issue } = d;
    const { similar, opposite } = compare(facts, issue, hits[i], rows);
    const at = similar.findIndex((r) => gold.split(" ").includes(r.case_no)) + 1;
    first += at === 1; three += at > 0;
    return `${i + 1}: ${at ? `정답 ${at}번째` : "정답 없음"} [${issue?.slice(0, 1) ?? "-"}] ${similar.map((r) => `${r.row_no} ${r.case_no}(${r.points})`).join(", ") || "0건"} | 반대 ${opposite?.case_no ?? "없음"}${asks ? ` | ${asks}번 되물음` : ""}`;
  });
  console.log(`\n${name}: 첫 번째 ${first}/12, 3건 안 ${three}/12, 되물은 횟수 ${asked}\n${lines.join("\n")}`);
}
console.log("\nAI와 손이 다른 칸:"); HAND.forEach((h, i) => { const d = Object.keys(h).filter((k) => h[k] !== ai[i][k]); if (d.length) console.log(`${i + 1}: ${d.map((k) => `${k} 손=${h[k]} AI=${ai[i][k]}`).join(", ")}`); });

// 꼭 지켜야 하는 것
for (const [q, gold] of Q) for (const no of gold.split(" ")) assert.ok(rows.some((r) => r.case_no === no && !["뒤집힘", "참고"].includes(r.grade)), `정답으로 쓸 수 없는 판결: ${no} (${q})`);
for (const no of ["13", "16"]) { const r = rows.find((x) => x.row_no === no); assert.equal(compare({ ...F("보상 대상", 조합) }, r.detail["쟁점"], [{ case_no: r.case_no }], rows).opposite, null, "함께 볼 판결이 반대 결론으로 나옴"); }
const run = (f, i) => compare(f, decide(f).issue, hits[i], rows);
const before = F("비우기", 조합, "협의 전", "재개발", "빌려서 장사"), after = { ...before, "보상 단계": "공탁됨" };
assert.equal(run(before, 0).similar[0].case_no, "2009다28394");
assert.equal(run(before, 0).opposite.case_no, "2020다217083");
assert.ok(run(after, 0).similar.some((r) => r.case_no === "2020다217083") && !run(after, 0).similar.some((r) => r.case_no === "2009다28394"), "보상 단계만 바꿨는데 결과가 그대로임");
assert.ok(!run(before, 0).similar.some((r) => r.case_no === "2012다62561"), "재개발인데 재건축 판결이 비슷하다고 나옴");
const rebuild = run({ ...before, "사업 종류": "재건축", "보상 단계": "모름" }, 3);
assert.deepEqual(rebuild.similar.map((r) => r.row_no), ["02-1"]);
assert.equal(rebuild.opposite.case_no, "2009다28394");
assert.equal(decide(F("비우기", 조합, "협의 전")).ask[0].field, "사업 종류");
assert.ok(decide(F("비우기", 조합, "모름", "재개발")).ask.length && decide(F("비우기")).ask.length, "모르는데 되묻지 않음");
assert.equal(decide(F("비우기", 조합, "협의 전", "재개발"), "법원에 맡겼대요").ask[0].field, "보상 단계", "공탁 신호를 놓침");
assert.equal(decide(F("보상 금액·휴업·폐업", 조합, "공탁됨", "재개발")).ask[0].field, "다툼");
assert.equal(run(F("그 밖"), 12).similar.length, 0);
assert.equal(ai[12]["다툼"], "그 밖", "관련 없는 말을 다툼으로 봄");
console.log("\n검사 통과");
