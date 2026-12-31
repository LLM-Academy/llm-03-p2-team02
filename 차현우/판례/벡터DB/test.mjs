// 찾기 시험. 질문과 정답은 AI가 만든 연습용입니다. 기획서 12장의 본시험(사람이 정답을 정한 20개)이 아닙니다.
import fs from "node:fs";
import assert from "node:assert/strict";
import { connect, embedQueries, here } from "./lib.mjs";

const same = JSON.parse(fs.readFileSync(here("같은분쟁.json"), "utf8"));
const disputeOf = (no) => same[no] ?? no;
const Q = [
  ["조합에서 다음 달까지 가게를 비우래요. 보상금은 아직 한 푼도 못 받았어요.", "2009다28394"],
  ["조합이 보상금을 법원에 맡겼다면서 가게를 빼라는데 금액이 너무 적어요.", "2020다217083"],
  ["보상금은 맡겼다는데 이사비는 못 받았어요. 저는 가게 안쪽 방에서 살고 있어요.", "2019다227695"],
  ["재건축이라서 장사하는 사람한테는 보상이 없대요. 그냥 나가야 하나요?", "2012다62561"],
  ["건물주가 여기 곧 재개발된다고 재계약을 안 해 준대요.", "2018나31860"],
  ["건물주가 건물을 새로 지을 거라서 다음 사람을 못 받는대요. 권리금을 날리게 생겼어요.", "2022다202498 2017다225312 2019가단5317324"],
  ["건물주가 자기가 직접 장사하겠다고 가게를 비워 달래요. 들어올 사람도 못 구하게 해요.", "2018다284226 2024다305605"],
  ["처음 계약할 때 몇 년 뒤 건물을 헐 거라고 들었는데 이제 나가래요.", "2022가단5123215"],
  ["구청에 영업신고를 안 하고 장사했는데 보상을 받을 수 있나요?", "2010두26513 2010두12842"],
  ["허가 없이 지은 건물에서 장사했는데 보상이 안 된대요.", "2013두25863 2010두11641 2001다7209"],
  ["가게를 옮기면 되니까 문 닫는 보상은 못 준대요. 잠깐 쉬는 걸로만 쳐 준대요.", "2018두54507"],
  ["보상도 안 해 주고 벌써 공사를 시작했어요.", "2018다204022"],
];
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
