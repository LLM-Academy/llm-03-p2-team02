import test from "node:test";
import assert from "node:assert/strict";
import { createRunTurn } from "../src/graph.ts";
import type { Deps, Dong, GuideRequest, GuideStep } from "../src/steps.ts";
import type { Turn } from "../src/core.ts";

const never = () => { throw new Error("부르면 안 됨"); };
const dong = (dong_code: string, dong_name: string, dist_km: number, visit_pop: number, cafes: number, redev_overlap = false): Dong =>
  ({ dong_code, dong_name, dist_km, visit_pop, redev_overlap, sub_counts: { 카페: cafes }, lat: 35.1, lng: 129.1 });
const moves = async () => ({
  dongs: [dong("A", "가동", 1.2, 9000, 7), dong("B", "나동", 1.8, 5000, 3), dong("C", "다동", 0.5, 99999, 1, true)],
  industries: ["카페", "치킨"], origin: "Z", asof: { store: "2026-09-30", visit: "2026-09" },
});
/** 정해 둔 순서대로 답하는 가짜 AI */
const script = (...steps: GuideStep[]) => {
  const seen: GuideRequest[] = [];
  return { seen, guide: async (r: GuideRequest) => (seen.push(structuredClone(r)), steps[Math.min(seen.length, steps.length) - 1]) };
};
const deps = (d: Partial<Deps>): Deps => ({ listen: never, readPaper: never, rulings: never, moves, ...d });
const base: Turn = { event: { type: "시작" }, consent: { words: true, photo: true }, sheet: {}, asked: [], blurry: [] };
const talk = (text: string, extra: Partial<Turn> = {}): Turn => ({ ...base, ...extra, event: { type: "동네 상담", text, history: [] } });
const find = (industry = "카페", km = 2, by: "사람 많음" | "가까움" = "사람 많음", quote = "카페"): GuideStep => ({ find: { industry, quote, km, by } });
const guideScreen = (s: any) => (assert.equal(s.kind, "동네 상담"), s);

test("AI가 도구를 골라 부르고, 결과를 보고 설명한다. 목록과 경고는 코드가 만든다", async () => {
  const ai = script(find(), { say: "가동은 방문인구 9,000명, 같은 업종 7곳이에요. 거리는 1.2km예요." });
  const out = await createRunTurn(deps({ guide: ai.guide }))(talk("카페 옮길 곳 알려줘"));
  const s = guideScreen(out.screen);
  assert.equal(s.message, "가동은 방문인구 9,000명, 같은 업종 7곳이에요. 거리는 1.2km예요.");
  assert.deepEqual(s.list.map((d: any) => d.dong_name), ["가동", "나동"]);
  assert.match(s.list[0].map, /^https:\/\/fin\.land\.naver\.com\/map\?center=.+-.+&.*tradeTypes=B2/);
  assert.match(s.warning, /2년/);
  assert.match(s.note, /재개발/);
  assert.deepEqual(out.sheet["업종"], { v: "카페", s: "들음" });
  assert.equal(ai.seen.length, 2);
  assert.deepEqual(ai.seen[1].results[0].dongs!.map((d) => d.name), ["가동", "나동"]);
});

test("업종을 모르면 묻기만 하고 도구를 부르지 않는다", async () => {
  const out = await createRunTurn(deps({ guide: script({ say: "어떤 가게를 하세요?" }).guide }))(talk("옮길 곳 알려줘"));
  const s = guideScreen(out.screen);
  assert.equal(s.message, "어떤 가게를 하세요?");
  assert.deepEqual(s.list, []);
});

test("목록에 없는 업종이나 잘못된 거리는 오류를 AI에게 돌려줘 다시 고르게 한다", async () => {
  const ai = script(find("커피"), find("카페", 500), find(), { say: "두 곳을 찾았어요." });
  const out = await createRunTurn(deps({ guide: ai.guide }))(talk("커피 파는 카페"));
  assert.match(ai.seen[1].results[0].error!, /업종/);
  assert.match(ai.seen[2].results[1].error!, /거리/);
  assert.equal(guideScreen(out.screen).list.length, 2);
});

test("도구는 세 번까지만 부른다", async () => {
  const ai = script(find());
  const out = await createRunTurn(deps({ guide: ai.guide }))(talk("카페"));
  assert.equal(ai.seen.length, 4);
  assert.match(guideScreen(out.screen).message, /가까운 순서/);
});

for (const [why, say] of [
  ["도구 결과에 없는 숫자", "가동은 방문인구 12,000명이에요."],
  ["목록에서 뺀 동네 이름", "다동도 좋아요."],
  ["매출 예측", "가동이 매출이 잘 나올 거예요."],
  ["보상 이야기", "옮겨도 보상은 그대로예요."],
])
  test(`AI 설명에 ${why}이 있으면 코드 문구로 바꾼다`, async () => {
    const out = await createRunTurn(deps({ guide: script(find(), { say }).guide }))(talk("카페"));
    assert.match(guideScreen(out.screen).message, /가까운 순서/);
  });

test("동의하지 않으면 AI를 부르지 않고 단추 화면을 보여 준다", async () => {
  const out = await createRunTurn(deps({ guide: never }))(talk("카페", { consent: { words: false, photo: true }, sheet: { 업종: { v: "카페", s: "확인" } } }));
  assert.equal(out.screen.kind, "동네");
  assert.match(out.notice!, /AI에 보내지 않았/);
});

test("AI가 실패하면 단추 화면으로 돌아간다", async () => {
  const out = await createRunTurn(deps({ guide: async () => { throw new Error("503"); } }))(talk("카페"));
  assert.equal(out.screen.kind, "업종 질문");
  assert.match(out.notice!, /단추/);
});

test("다툼이 있으면 판례를 권하고, 없으면 권하지 않는다", async () => {
  const run = createRunTurn(deps({ guide: script({ say: "어떤 가게를 하세요?" }).guide }));
  assert.equal((await run(talk("a"))).suggest, undefined);
  assert.equal((await run(talk("a", { sheet: { 요구: { v: "가게 비우기", s: "확인" } } }))).suggest, "판례");
});

const facts: Turn["sheet"] = Object.fromEntries(Object.entries({ 요구: "가게 비우기", "재결서·소장": "아니에요", 공탁: "아니에요" }).map(([k, v]) => [k, { v, s: "확인" as const }]));
const ruling = { case_no: "2011다1", court: "대법원", url: "u", quote: "q", same: [], different: [] };

test("판례 화면에는 상담 때 보여 줄 한 장이 붙고, 옮길 동네로 돌아갈 수 있다", async () => {
  const run = createRunTurn(deps({ rulings: async () => ({ similar: [ruling], opposite: { ...ruling, case_no: "2012다2" }, ask: [], reviewed: true }) }));
  const out = await run({ ...base, sheet: facts, event: { type: "열기", tab: "판례", confirmed: true } });
  const s = out.screen as any;
  assert.deepEqual(s.handout.links, [{ case_no: "2011다1", court: "대법원", url: "u" }, { case_no: "2012다2", court: "대법원", url: "u" }]);
  assert.equal(s.handout.facts.다툼, "비우기");
  assert.equal(s.handout.tel, "132");
  assert.equal(out.suggest, "동네");
});

test("판례가 없어도 사건표 한 장은 준다", async () => {
  const run = createRunTurn(deps({ rulings: async () => ({ similar: [], opposite: null, ask: [], reviewed: false }) }));
  const s = (await run({ ...base, sheet: facts, event: { type: "열기", tab: "판례", confirmed: true } })).screen as any;
  assert.deepEqual([s.kind, s.handout.links], ["판례 없음", []]);
});

const heard = async () => ({ "재결서·소장": { value: "받았어요", quote: "재결서 받았" } });

test("상담에서 재결서를 받았다고 하면 동네보다 132 안내가 먼저", async () => {
  const out = await createRunTurn(deps({ listen: heard, guide: never }))(talk("재결서 받았는데 카페 옮길 곳 찾아줘"));
  assert.equal(out.screen.kind, "긴급");
  assert.equal(out.suggest, "판례");
  const next = await createRunTurn(deps({ listen: heard, guide: script({ say: "어떤 가게를 하세요?" }).guide }))(talk("재결서 받았어", { sheet: out.sheet, asked: out.asked }));
  assert.equal(next.screen.kind, "동네 상담");
});

test("보상 금액 다툼도 판례를 권한다", async () => {
  const run = createRunTurn(deps({ guide: script({ say: "어떤 가게를 하세요?" }).guide }));
  assert.equal((await run(talk("a", { sheet: { 요구: { v: "보상 금액", s: "확인" } } }))).suggest, "판례");
  assert.equal((await run(talk("a", { sheet: { 요구: { v: "그 밖", s: "확인" } } }))).suggest, undefined);
});

test("네이버부동산에서 맞출 조건은 사장님이 말한 글자만 남긴다", async () => {
  const ai = script({ say: "어떤 가게를 하세요?", terms: { 보증금: "2천만 원", 월세: "150만 원", 넓이: "10평" } });
  const turn = talk("월세는 150만 원이면 좋겠어");
  (turn.event as any).history = [{ who: "사장님", text: "보증금 2천만 원까지" }, { who: "도우미", text: "10평이요?" }];
  const s = guideScreen((await createRunTurn(deps({ guide: ai.guide }))(turn)).screen);
  assert.deepEqual(s.conditions, { 보증금: "2천만 원", 월세: "150만 원" });
});

test("사장님이 말하지 않은 업종으로는 찾지 않는다", async () => {
  const ai = script(find("카페", 2, "가까움", ""), { say: "어떤 가게를 하세요?" });
  const out = await createRunTurn(deps({ guide: ai.guide }))(talk("옮길 곳 알려줘"));
  assert.match(ai.seen[1].results[0].error!, /업종을 물어/);
  assert.equal(out.sheet["업종"], undefined);
  assert.equal(guideScreen(out.screen).message, "어떤 가게를 하세요?");
});

test("오류만 났으면 거리를 넓히라고 하지 않는다", async () => {
  const out = await createRunTurn(deps({ guide: script(find("커피")).guide }))(talk("카페"));
  assert.doesNotMatch(guideScreen(out.screen).message, /거리를 넓혀/);
});

for (const [why, say] of [
  ["다른 동네의 값", "가동은 방문인구 5,000명이에요."],
  ["장사 예측", "가동은 장사가 잘될 곳이에요."],
  ["비우라는 말", "가게를 비우고 가동으로 가세요."],
])
  test(`AI 설명에 ${why}이 있으면 코드 문구로 바꾼다 (2)`, async () => {
    const out = await createRunTurn(deps({ guide: script(find(), { say }).guide }))(talk("카페"));
    assert.match(guideScreen(out.screen).message, /가까운 순서/);
  });

test("이름이 겹치는 동이 있어도 맞는 설명은 남고, 모르는 방문인구를 0명이라 하면 바꾼다", async () => {
  const two = async () => ({ ...(await moves()), dongs: [{ ...dong("A", "구서1동", 1, 0, 1), visit_pop: null }, dong("B", "서1동", 20, 1, 1)] });
  const say = async (text: string) => guideScreen((await createRunTurn(deps({ moves: two, guide: script(find("카페", 2, "가까움"), { say: text }).guide }))(talk("카페"))).screen).message;
  assert.equal(await say("구서1동은 1km 거리예요."), "구서1동은 1km 거리예요.");
  assert.match(await say("구서1동은 방문인구 0명이에요."), /가까운 순서/);
});

test("두 번째 차례: 아는 업종을 다시 묻지 않는다", async () => {
  const run = createRunTurn(deps({ guide: script({ say: "가동은 좋아요." }).guide }));
  const turn = talk("첫 번째 동네는 어때?", { sheet: { 업종: { v: "카페", s: "들음" } } });
  (turn.event as any).history = [{ who: "사장님", text: "카페 옮길 곳" }, { who: "도우미", text: "가동, 나동을 찾았어요." }];
  assert.doesNotMatch(guideScreen((await run(turn)).screen).message, /어떤 가게/);
});
