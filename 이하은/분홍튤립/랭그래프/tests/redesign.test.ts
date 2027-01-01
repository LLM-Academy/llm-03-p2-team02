// 다시 설계하면서 고치거나 더한 것의 시험
import test from "node:test";
import assert from "node:assert/strict";
import { BadInput, buildGraph, createRunTurn } from "../src/graph.ts";
import { gemini } from "../src/adapters.ts";
import type { Deps } from "../src/steps.ts";
import type { Sheet, Turn } from "../src/core.ts";

const never = () => { throw new Error("부르면 안 됨"); };
const deps = (d: Partial<Deps> = {}): Deps => ({ readPaper: never, rulings: never, moves: never, today: () => "2026-12-31", log: () => {}, ...d });
const yes = (v: string) => ({ v, s: "확인" as const });
const turn = (t: Partial<Turn>): Turn => ({ event: { type: "시작" }, consent: { words: true, photo: true }, sheet: {}, asked: [], blurry: [], ...t });
const paper = { type: "종이" as const, data: "x", mime: "image/png" };
const calm: Sheet = { "재결서·소장": yes("아니에요"), "사업 종류": yes("재개발"), "권리": yes("빌렸어요"), "보낸 사람": yes("조합"), "공탁": yes("아니에요") };
const reads = (values: Record<string, string>, sure = true) => deps({ readPaper: async () => Object.fromEntries(Object.entries(values).map(([k, value]) => [k, { value, sure }])) });
/** 브라우저처럼 돌려받은 값을 다시 보냅니다. */
async function press(d: Deps, from: Turn, ...events: Turn["event"][]) {
  const run = createRunTurn(d);
  let state = JSON.parse(JSON.stringify(from)) as Turn, out = await run({ ...state, event: events[0] });
  for (const event of events.slice(1)) { state = { ...state, ...{ sheet: out.sheet, asked: out.asked, blurry: out.blurry } }; out = await run({ ...state, event }); }
  return out;
}
const today = { type: "열기" as const, tab: "오늘" as const };
const cardId = (s: Awaited<ReturnType<typeof press>>) => s.screen.kind === "한 장" && s.screen.card.id;

test("1. 어느 탭에서 재결서를 받았다고 해도 전화 안내가 먼저 나오고, 한 번만 나온다", async () => {
  for (const tab of [undefined, "판례", "내 정리", "동네"] as const) {
    const answer = { type: "답" as const, cell: "재결서·소장", value: "받았어요", ...(tab && { tab }) };
    const out = await press(deps(), turn({}), answer);
    assert.deepEqual(out.screen, { kind: "긴급", title: "오늘 안에 132에 전화하세요", body: "받은 날과 서류에 적힌 날짜를 함께 말씀하세요. 다툴 수 있는 기한이 정해져 있어요.", tel: "132", back: tab });
  }
  const again = await press(deps(), turn({}), { type: "답", cell: "재결서·소장", value: "받았어요", tab: "판례" }, { type: "열기", tab: "판례" });
  assert.equal(again.screen.kind, "판례 질문");
});

test("1. 답을 고쳤다가 다시 받았다고 하면 전화 안내도 다시 나온다", async () => {
  const say = (value: string) => ({ type: "답" as const, cell: "재결서·소장", value, tab: "내 정리" as const });
  assert.equal((await press(deps(), turn({}), say("받았어요"), say("아니에요"), say("받았어요"))).screen.kind, "긴급");
});

test("2. 새 종이의 기한이 다르면 버리지 않고 둘을 보여 주고, 고르기 전에는 넘어가지 않는다", async () => {
  const from = turn({ sheet: { ...calm, "기한": yes("2027-03-31") }, asked: ["종이"] });
  const d = reads({ "기한": "2027-01-05" });
  const clash = [{ cell: "기한", before: "2027-03-31", now: "2027-01-05" }];
  assert.deepEqual((await press(d, from, paper)).screen, { kind: "종이 확인", blurry: [], clash });
  assert.deepEqual((await press(d, from, paper, { type: "종이 확인" })).screen, { kind: "종이 확인", blurry: [], clash });
  const chosen = await press(d, from, paper, { type: "답", cell: "기한", value: "2027-01-05" }, { type: "종이 확인" });
  assert.deepEqual(chosen.sheet["기한"], yes("2027-01-05"));
  // 고르지 않고 미루면 더 급한 쪽으로 안내합니다.
  assert.equal(cardId(await press(d, from, paper, { type: "나중에" }, today)), "물어보기");
});

test("2. 새 종이의 값이 확인한 값과 같으면 다시 묻지 않는다", async () => {
  const out = await press(reads({ "기한": "2027-03-31" }), turn({ sheet: { "기한": yes("2027-03-31") } }), paper);
  assert.deepEqual([out.screen, out.sheet["기한"]], [{ kind: "종이 확인", blurry: [], clash: [] }, yes("2027-03-31")]);
});

test("3. 확인하지 않은 보낸 사람으로는 서둘러 비우지 마세요가 나오지 않고, 다시 묻는다", async () => {
  const { "보낸 사람": _, ...sheet } = calm;
  const d = reads({ "보낸 사람": "조합" }, false);
  assert.equal(cardId(await press(d, turn({ sheet }), paper, { type: "나중에" }, today)), "물어보기");
  assert.deepEqual((await press(d, turn({ sheet: { ...sheet } }), paper, { type: "나중에" })).screen, { kind: "질문", id: "보낸 사람", left: 5 });
});

test("4. 공탁이나 보낸 사람을 아직 묻지 않았으면 132에 묻게 한다", async () => {
  assert.equal(cardId(await press(deps(), turn({ sheet: calm }), today)), "기본");
  for (const cell of ["공탁", "보낸 사람"]) assert.equal(cardId(await press(deps(), turn({ sheet: { ...calm, [cell]: undefined } }), today)), "물어보기");
});

test("5. 기한이 7일 안이거나 지났거나 날짜를 모르면 132에 묻게 한다", async () => {
  const id = async (v: string) => cardId(await press(deps(), turn({ sheet: { ...calm, "기한": yes(v) } }), today));
  assert.deepEqual(await Promise.all(["2027-01-08", "2027-01-07", "2027-01-01", "2026-12-01", "모르겠어요"].map(id)), ["기본", "물어보기", "물어보기", "물어보기", "물어보기"]);
});

test("날짜가 아닌 기한은 답으로 받지 않는다", async () => {
  assert.equal((await press(deps(), turn({}), { type: "답", cell: "기한", value: "다음 달", tab: "내 정리" })).sheet["기한"], undefined);
});

test("재결서를 받았다가 아니라고 고치면, 전에 답한 받은 서류로 판례 단계를 정하지 않는다", async () => {
  const s = (await press(deps(), turn({ sheet: { ...calm, "요구": yes("가게 비우기"), "받은 서류": yes("재결서"), "보상 이야기": yes("아직이요") } }), { type: "열기", tab: "판례" })).screen;
  assert.equal(s.kind === "판례 확인" && s.facts["보상 단계"], "협의 전");
});

test("모양이 맞지 않는 입력은 BadInput으로 알린다", async () => {
  const run = createRunTurn(deps());
  for (const bad of [{ sheet: undefined }, { event: { type: "없는 것" } }, { event: { type: "답", cell: "constructor", value: "x" } }]) await assert.rejects(run({ ...turn({}), ...bad } as Turn), BadInput);
});

test("실패 기록에는 단계와 이유만 있고 읽은 내용은 없다", async () => {
  const lines: string[] = [];
  await press(deps({ readPaper: async () => JSON.parse("비밀 이름"), log: (...x) => lines.push(x.join(" ")) }), turn({}), paper);
  assert.deepEqual(lines, ["종이 읽기 SyntaxError"]);
});

test("Gemini가 503이면 두 번 더 물어보고, 다른 오류면 바로 멈춘다", async () => {
  const ok = JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"items":[]}' }] } }] });
  let n = 0;
  const busy = (async () => (++n < 3 ? new Response("", { status: 503 }) : new Response(ok))) as typeof fetch;
  assert.deepEqual(await gemini("k", busy, undefined, [0, 0]).readPaper("x", "image/png"), {});
  assert.equal(n, 3);
  n = 0;
  await assert.rejects(gemini("k", (async () => (n++, new Response("", { status: 400 }))) as typeof fetch, undefined, [0, 0]).readPaper("x", "image/png"), /Gemini 400/);
  assert.equal(n, 1);
});

test("화살표가 실제로 갈 곳을 정한다: 누른 것마다 지나간 노드", async () => {
  const graph = buildGraph(deps({ ...reads({ "기한": "2027-03-31" }), rulings: async () => ({ similar: [], opposite: null, ask: [] }), moves: async () => ({ dongs: [], industries: [], origin: "", asof: { store: "", visit: null } }) }));
  const path = async (t: Partial<Turn>) => { const seen: string[] = []; for await (const step of await graph.stream({ turn: turn(t) }, { streamMode: "updates" })) seen.push(...Object.keys(step)); return seen.join(" > "); };
  const ruling = { ...calm, "요구": yes("가게 비우기") };
  assert.deepEqual(await Promise.all([
    path({}), path({ event: paper }), path({ event: today }), path({ event: { type: "열기", tab: "내 정리" } }), path({ event: { type: "열기", tab: "서류" } }), path({ event: { type: "열기", tab: "전화" } }),
    path({ event: { type: "열기", tab: "동네", km: 2, by: "가까움" } }),
    path({ event: { type: "열기", tab: "판례" }, sheet: ruling }), path({ event: { type: "열기", tab: "판례", confirmed: true }, sheet: ruling }),
  ]), ["반영 > 다음질문", "읽기 > 반영 > 종이확인", "반영 > 오늘의한장", "반영 > 내정리", "반영 > 서류", "반영 > 전화", "반영 > 옮길동네", "반영 > 판례준비", "반영 > 판례준비 > 판례검색"]);
});

/** 종이를 여러 장 찍는 상황: 찍을 때마다 다음 장의 값을 읽습니다. */
const pages = (...list: Record<string, [string, boolean]>[]) => deps({ readPaper: async () => Object.fromEntries(Object.entries(list.shift()!).map(([k, [value, sure]]) => [k, { value, sure }])) });
const done = { type: "종이 확인" as const };

test("흐리게 읽힌 기한은 다시 찍어 안 읽혀도 따로 확인받는다", async () => {
  // "나중에"를 눌렀다가 다시 찍어도 같습니다.
  for (const between of [[], [{ type: "나중에" as const }]]) {
    const d = pages({ "기한": ["2027-01-05", false] }, { "보낸 사람": ["조합", true] });
    const out = await press(d, turn({}), paper, ...between, paper, done);
    assert.equal(out.screen.kind, "종이 확인");
    assert.deepEqual([out.blurry, out.sheet["기한"]!.s], [["기한"], "들음"]);
  }
});

test("종이의 날짜가 날짜 모양이 아니어도 둘 중 하나를 고를 수 있다", async () => {
  const from = turn({ sheet: { "기한": yes("2027-03-31") } });
  for (const pick of ["1월 5일", "2027-03-31"]) {
    const out = await press(pages({ "기한": ["1월 5일", true] }), from, paper, { type: "답", cell: "기한", value: pick }, done);
    assert.notEqual(out.screen.kind, "종이 확인", pick);
    assert.deepEqual(out.sheet["기한"], { v: pick, s: "확인" });
  }
});

test("종이에서 아주 긴 값이 읽혀도 다음에 누를 때 오류가 나지 않는다", async () => {
  const out = await press(pages({ "기한": ["가".repeat(200), true] }), turn({}), paper, { type: "나중에" }, today);
  assert.equal(out.screen.kind, "한 장");
  assert.equal(out.sheet["기한"]!.v.length, 60);
});

test("종이에서 '모르겠어요'가 나와도 이미 있는 값과 겨루지 않는다", async () => {
  const sheet = { "보낸 사람": yes("건물주") };
  const out = await press(pages({ "보낸 사람": ["모르겠어요", false], "보낸 날": ["2026-12-28", true] }), turn({ sheet }), paper);
  assert.deepEqual(out.sheet["보낸 사람"], sheet["보낸 사람"]);
});

test("확인하지 않은 기한이 있으면 멀어도 마음 놓는 안내를 내지 않는다", async () => {
  const sheet = { ...calm };
  const unread = await press(pages({ "기한": ["2027-03-31", false] }), turn({ sheet }), paper, { type: "나중에" }, today);
  assert.equal(cardId(unread), "물어보기");
  const clash = await press(pages({ "기한": ["2027-04-30", true] }), turn({ sheet: { ...sheet, "기한": yes("2027-03-31") } }), paper, { type: "나중에" }, today);
  assert.equal(cardId(clash), "물어보기");
  const sure = await press(deps(), turn({ sheet: { ...sheet, "기한": yes("2027-03-31") } }), today);
  assert.equal(cardId(sure), "기본");
});

test("처음 읽힌 날짜 아닌 기한도 그대로 골라 넘어갈 수 있다", async () => {
  const out = await press(pages({ "기한": ["1월 5일", true] }), turn({}), paper, { type: "답", cell: "기한", value: "1월 5일" }, done);
  assert.notEqual(out.screen.kind, "종이 확인");
  assert.deepEqual(out.sheet["기한"], { v: "1월 5일", s: "확인" });
});

test("종이에서 읽은 '모르겠어요'는 확인한 값이 되지 않는다", async () => {
  const out = await press(pages({ "보낸 사람": ["모르겠어요", true], "보낸 날": ["2026-12-28", true] }), turn({}), paper, done);
  assert.equal(out.sheet["보낸 사람"], undefined);
});
