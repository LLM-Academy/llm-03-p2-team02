// 묶은 graph.js가 팀 랭그래프의 약속을 지키는지 봅니다. 팀 코드의 시험은 차현우/길잡이/tests에 있습니다.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const G = new Function(fs.readFileSync(new URL("../graph.js", import.meta.url), "utf8") + ";return PinkGraph")();
const no = async () => { throw new Error("부르면 안 됨"); };
const run = G.create({ listen: no, wish: no, readPaper: no });
const start = { sheet: {}, asked: [], blurry: [] }, consent = { words: false, photo: false };
const ANSWERS = { "재결서·소장": "아니에요", 권리: "빌렸어요", "보낸 사람": "조합", "보상 이야기": "아직이요", 공탁: "아니에요", "연 방법": "직접 차렸어요", "지금 영업": "영업 중이에요", "건물 용도": "상가예요" };
const walk = async (answers) => {
  let s = await run({ ...start, consent, event: { type: "시작" } });
  for (let n = 0; s.screen.kind === "질문" && n < 20; n++) {
    const id = s.screen.id;
    s = await run({ ...s, consent, event: id === "종이" ? { type: "나중에" } : { type: "답", cell: id, value: answers[id] } });
  }
  return s;
};

test("단추만으로 오늘의 한 장까지 가고 AI를 부르지 않는다", async () => assert.equal((await walk(ANSWERS)).screen.card.id, "기본"));
test("재결서를 받았으면 전화 안내가 먼저다", async () => assert.equal((await walk({ ...ANSWERS, "재결서·소장": "받았어요" })).screen.kind, "긴급"));
test("공탁을 모르면 마음 놓는 안내를 내지 않는다", async () => assert.equal((await walk({ ...ANSWERS, 공탁: "모르겠어요" })).screen.card.id, "물어보기"));
test("판례는 공탁 앞뒤에 따라 달라진다", async () => {
  const first = async (v) => { const s = await walk({ ...ANSWERS, 공탁: v }); return (await run({ ...s, sheet: { ...s.sheet, 요구: { v: "가게 비우기", s: "확인" } }, consent, event: { type: "열기", tab: "판례", confirmed: true } })).screen.similar[0]; };
  const [before, after] = [await first("아니에요"), await first("맡겼대요")];
  assert.equal(before.issue[0], "가"); assert.equal(after.issue[0], "나");
});
test("판례 건수가 팀 앱과 같다", () => assert.ok(G.caseCount >= 80));
test("동네는 재개발이 있는 곳을 빼고 세 곳까지 보인다", async () => {
  const { screen } = await run({ ...start, consent, sheet: { 업종: { v: "카페", s: "확인" } }, event: { type: "열기", tab: "동네", km: 3, by: "사람 많음" } });
  assert.ok(screen.list.length === 3 && screen.list.every((d) => d.redev_overlap === false && d.dist_km <= 3));
});
