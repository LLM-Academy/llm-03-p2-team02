import test from "node:test";
import assert from "node:assert/strict";
import { createRunTurn } from "../src/graph.ts";
import type { Deps } from "../src/steps.ts";
import type { Turn } from "../src/core.ts";

const never = () => { throw new Error("부르면 안 됨"); };
const deps = (d: Partial<Deps> = {}): Deps => ({ readPaper: never, rulings: never, moves: never, log: () => {}, ...d });
const start: Turn = { event: { type: "시작" }, consent: { words: true, photo: true }, sheet: {}, asked: [], blurry: [] };

test("단추만으로 AI 없이 오늘의 한 장까지 간다", async () => {
  const run = createRunTurn(deps());
  let state: Turn = start;
  let out = await run(state);
  for (const [cell, value] of [["재결서·소장", "아니에요"], ["사업 종류", "재개발"], ["권리", "빌렸어요"], ["보낸 사람", "조합"], ["", ""], ["보상 이야기", "아직이요"], ["공탁", "아니에요"], ["연 방법", "직접 차렸어요"], ["지금 영업", "영업 중이에요"], ["건물 용도", "상가예요"]]) {
    out = await run({ ...state, event: cell ? { type: "답", cell, value } : { type: "나중에" } });
    state = { ...state, sheet: out.sheet, asked: out.asked, blurry: out.blurry };
  }
  assert.equal(out.screen.kind === "한 장" && out.screen.card.id, "기본");
});

test("종이를 읽으면 확인 화면과 흐린 칸이 나온다", async () => {
  const run = createRunTurn(deps({ readPaper: async () => ({ "보낸 날": { value: "2026-12-28", sure: false } }) }));
  const out = await run({ ...start, event: { type: "종이", data: "x", mime: "image/png" } });
  assert.deepEqual(out.screen, { kind: "종이 확인", blurry: ["보낸 날"], clash: [] });
  assert.deepEqual(out.blurry, ["보낸 날"]);
});

const paper = { type: "종이" as const, data: "x", mime: "image/png" };
/** 브라우저처럼 앞 차례의 값을 다시 보내며 여러 번 누릅니다. */
async function session(run: ReturnType<typeof createRunTurn>, from: Turn, events: Turn["event"][]) {
  let state = from;
  const out = [];
  for (const event of events) {
    const r = await run({ ...state, event });
    state = { ...state, sheet: r.sheet, asked: r.asked, blurry: r.blurry };
    out.push(r);
  }
  return out;
}

test("흐린 날짜를 고치면 확인 화면으로 돌아오고, 다 맞아요 뒤에 다음 질문", async () => {
  const run = createRunTurn(deps({ readPaper: async () => ({ "보낸 날": { value: "2026-12-28", sure: false } }) }));
  const [, fixed, done] = await session(run, start, [paper, { type: "답", cell: "보낸 날", value: "2026-12-23" }, { type: "종이 확인" }]);
  assert.deepEqual(fixed.screen, { kind: "종이 확인", blurry: [], clash: [] });
  assert.equal(done.screen.kind, "질문");
  assert.ok(done.asked.includes("종이"));
});

test("읽지 못했으면 확인 화면이 아니고, 종이에서 들은 값이 확인이 되지 않는다", async () => {
  const run = createRunTurn(deps({ readPaper: async () => { throw new Error("503"); } }));
  const [failed, done] = await session(run, { ...start, sheet: { "보낸 사람": { v: "조합", s: "들음" } } }, [paper, { type: "종이 확인" }]);
  assert.equal(failed.screen.kind, "질문");
  assert.equal(done.sheet["보낸 사람"]!.s, "들음");
});

test("나중에 찍은 종이도 확인 화면을 거친다. 날짜가 아닌 값은 흐림으로 본다", async () => {
  const run = createRunTurn(deps({ readPaper: async () => ({ "기한": { value: "다음 달", sure: true } }) }));
  const [, later] = await session(run, start, [{ type: "나중에" }, paper]);
  assert.deepEqual(later.screen, { kind: "종이 확인", blurry: ["기한"], clash: [] });
});

test("오늘 탭을 먼저 눌러도 들음 값으로는 서둘러 비우지 마세요가 나오지 않는다", async () => {
  const heard = (v: string) => ({ v, s: "들음" as const });
  const [out] = await session(createRunTurn(deps()), { ...start, sheet: { "재결서·소장": heard("아니에요"), "사업 종류": heard("재개발"), "권리": heard("빌렸어요") } }, [{ type: "열기", tab: "오늘" }]);
  assert.equal(out.screen.kind === "한 장" && out.screen.card.id, "모름");
});

test("알림은 그 차례에만 나온다", async () => {
  const run = createRunTurn(deps({ readPaper: async () => { throw new Error("503"); } }));
  assert.match((await run({ ...start, event: { type: "종이", data: "x", mime: "image/png" } })).notice!, /읽지 못했/);
  assert.equal((await run(start)).notice, undefined);
});

test("다툼이 있으면 판례를 권하고, 판례를 본 뒤에는 동네를 권한다", async () => {
  const run = createRunTurn(deps());
  assert.equal((await run(start)).suggest, undefined);
  assert.equal((await run({ ...start, sheet: { "요구": { v: "보상 금액", s: "확인" } } })).suggest, "판례");
});

test("판례 화면에는 상담 때 보여 줄 한 장이 붙는다", async () => {
  const ruling = { case_no: "2011다1", court: "대법원", url: "u", quote: "q", same: [], different: [] };
  const run = createRunTurn(deps({ rulings: async () => ({ similar: [ruling], opposite: null, ask: [], reviewed: true }) }));
  const sheet = Object.fromEntries(Object.entries({ "요구": "가게 비우기", "재결서·소장": "아니에요", "공탁": "아니에요" }).map(([k, v]) => [k, { v, s: "확인" as const }]));
  const out = await run({ ...start, sheet, event: { type: "열기", tab: "판례", confirmed: true } });
  assert.deepEqual([(out.screen as any).handout.links, out.suggest], [[{ case_no: "2011다1", court: "대법원", url: "u" }], "동네"]);
});
