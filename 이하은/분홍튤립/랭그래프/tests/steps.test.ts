import test from "node:test";
import assert from "node:assert/strict";
import { readPaper as read, neighborhoods, type Deps, type Dong } from "../src/steps.ts";
import { createRunTurn } from "../src/graph.ts";
import type { Turn, Sheet } from "../src/core.ts";
import { caseRulings } from "../src/adapters.ts";

const yes = (v: string) => ({ v, s: "확인" as const });
const turn = (t: Partial<Turn> = {}): Turn => ({ event: { type: "시작" }, consent: { words: true, photo: true }, sheet: {}, asked: [], blurry: [], ...t });
const never = () => { throw new Error("부르면 안 됨"); };
/** 시험도 앱처럼 그래프 전체를 거칩니다. */
const render = (t: Turn, d: Deps) => createRunTurn(d)(t);
const ruling = async (t: Turn, d: Deps) => (await render(t, d)).screen;
const deps = (d: Partial<Deps> = {}): Deps => ({ readPaper: never, rulings: never, moves: never, log: () => {}, ...d });
const dong = (dong_code: string, over: Partial<Dong> = {}): Dong => ({ dong_code, dong_name: dong_code, dist_km: 1, visit_pop: 100, sub_counts: { 카페: 1 }, redev_overlap: false, ...over });

test("종이에서 읽은 값은 들음이고 흐린 칸이 표시된다", async () => {
  const r = await read(turn({ event: { type: "종이", data: "x", mime: "image/png" } }), deps({
    readPaper: async () => ({ "보낸 사람": { value: "조합", sure: true }, "보낸 날": { value: "2026-12-28", sure: false }, "요구": { value: "가게 비우기", sure: true } }),
  }));
  assert.deepEqual(r.turn!.sheet, { "보낸 사람": { v: "조합", s: "들음" }, "보낸 날": { v: "2026-12-28", s: "들음" } });
  assert.deepEqual(r.turn!.blurry, ["보낸 날"]);
});

test("옮길 동네: 재개발이 있거나 모르는 동, 먼 동, 지금 동은 뺀다", () => {
  const list = [dong("0"), dong("a", { visit_pop: 10 }), dong("b", { visit_pop: 30 }), dong("c", { redev_overlap: true }), dong("d", { redev_overlap: null }), dong("e", { dist_km: 9 }), dong("f", { visit_pop: null })];
  assert.deepEqual(neighborhoods(list, { km: 2, by: "사람 많음", industry: "카페", origin: "0" }).map((d) => d.dong_code), ["b", "a"]);
});

const facts: Sheet = { "요구": yes("가게 비우기"), "보낸 사람": yes("조합"), "사업 종류": yes("재개발"), "권리": yes("빌렸어요"), "재결서·소장": yes("아니에요"), "보상 이야기": yes("아직이요") };

test("판례: 공탁을 모르면 먼저 묻고, 모르겠다고 하면 찾지 않는다", async () => {
  const ask = await ruling(turn({ event: { type: "열기", tab: "판례" }, sheet: facts }), deps());
  assert.deepEqual(ask, { kind: "판례 질문", id: "공탁" });
  const stop = await ruling(turn({ event: { type: "열기", tab: "판례", confirmed: true }, sheet: { ...facts, "공탁": { v: "모르겠어요", s: "알아볼 것" } } }), deps());
  assert.equal(stop.kind, "판례 보류");
});

test("판례: 재결서·소장을 받았으면 둘 중 무엇인지 묻는다", async () => {
  const s = await ruling(turn({ event: { type: "열기", tab: "판례" }, sheet: { ...facts, "재결서·소장": yes("받았어요") }, asked: ["긴급"] }), deps());
  assert.deepEqual(s, { kind: "판례 질문", id: "받은 서류" });
});

test("판례: 5칸을 보여 주고 확인받은 뒤에야 찾는다", async () => {
  const sheet = { ...facts, "공탁": yes("아니에요") };
  const first = await ruling(turn({ event: { type: "열기", tab: "판례" }, sheet }), deps());
  assert.deepEqual(first, { kind: "판례 확인", facts: { 다툼: "비우기", 상대방: "사업시행자(조합 등)", "보상 단계": "협의 전", "사업 종류": "재개발", 권리: "빌려서 장사" } });
  const none = await ruling(turn({ event: { type: "열기", tab: "판례", confirmed: true }, sheet }), deps({ rulings: async () => ({ similar: [], opposite: null, ask: [] }) }));
  assert.deepEqual(none, { kind: "판례 없음", message: "아직 확인을 마친 판례가 없어요.", tel: "132", handout: { facts: (first as { facts: object }).facts, links: [], tel: "132" } });
});

test("단추만 누른 차례에는 AI와 DB를 부르지 않는다", async () => {
  const s = await render(turn({ event: { type: "열기", tab: "서류" } }), deps());
  assert.equal(s.screen.kind, "서류");
});

const moves = async () => ({ industries: ["카페"], origin: "0", asof: { store: "2026-09-30", visit: "2026-09" }, dongs: [dong("a")] });
const open = (over: Partial<Turn> = {}) => turn({ event: { type: "열기", tab: "동네", km: 2, by: "사람 많음" }, ...over });

test("판례 되묻기의 칸 이름을 사건표 칸으로 바꾸고, 이미 답한 칸은 다시 묻지 않는다", async () => {
  const sheet: Sheet = { ...facts, "공탁": yes("아니에요") };
  delete sheet["보낸 사람"];
  const real = caseRulings({ query: async () => ({ rows: [] }) }, async () => []);
  const t = turn({ event: { type: "열기", tab: "판례", confirmed: true }, sheet });
  assert.deepEqual(await ruling(t, deps({ rulings: real })), { kind: "판례 질문", id: "보낸 사람" });
  const again = await ruling({ ...t, sheet: { ...sheet, "보낸 사람": { v: "모르겠어요", s: "알아볼 것" } } }, deps({ rulings: real }));
  assert.equal(again.kind, "판례 보류");
});

test("탭 안에서 답하면 그 탭에 남는다", async () => {
  const a = await render(turn({ event: { type: "답", cell: "공탁", value: "아니에요", tab: "판례" }, sheet: { ...facts, "공탁": yes("아니에요") } }), deps());
  const b = await render(turn({ event: { type: "답", cell: "권리", value: "빌렸어요", tab: "내 정리" } }), deps());
  assert.deepEqual([a.screen.kind, b.screen.kind], ["판례 확인", "내 정리"]);
});

test("업종이 없거나 목록에 없으면 0곳을 보여 주지 않고 묻는다", async () => {
  for (const sheet of [{}, { "업종": yes("커피숍") }]) assert.deepEqual((await render(open({ sheet }), deps({ moves }))).screen, { kind: "업종 질문", options: ["카페"] });
});

test("동네 화면에는 기준일이 있고, 자료를 못 읽으면 알려 준다", async () => {
  const sheet = { "업종": yes("카페") };
  const ok = (await render(open({ sheet }), deps({ moves }))).screen;
  assert.match(ok.kind === "동네" ? ok.note : "", /2026-09.*2026-09-30/);
  assert.equal((await render(open({ sheet }), deps({ moves: async () => { throw new Error("db"); } }))).screen.kind, "안내");
});

test("서류 탭은 알아볼 칸도 보여 준다", async () => {
  const s = (await render(turn({ event: { type: "열기", tab: "서류" }, sheet: { "건물 용도": { v: "모르겠어요", s: "알아볼 것" } } }), deps())).screen;
  assert.deepEqual(s.kind === "서류" && s.check.map((c) => c.cell), ["건물 용도"]);
});

test("확인한 판결이 있는데 비슷한 것이 없으면 다른 문구, 동의 여부를 검색에 넘긴다", async () => {
  let words: boolean | undefined;
  const t = turn({ event: { type: "열기", tab: "판례", confirmed: true }, sheet: { ...facts, "공탁": yes("아니에요") }, consent: { words: false, photo: false } });
  const s = await ruling(t, deps({ rulings: async (_f, c) => { words = c.words; return { similar: [], opposite: null, ask: [], reviewed: true }; } }));
  assert.deepEqual([words, s.kind === "판례 없음" && s.message], [false, "비슷한 판례를 찾지 못했어요."]);
});

test("동네 안내에는 어디서 잰 거리인지 적는다", async () => {
  const s = (await render(open({ sheet: { "업종": yes("카페") } }), deps({ moves }))).screen;
  assert.match(s.kind === "동네" ? s.note : "", /중동5구역에서 잰/);
});

test("동의가 없으면 사진을 AI에 보내지 않고, 실패하거나 읽은 것이 없으면 알려 준다", async () => {
  const paper = { type: "종이" as const, data: "x", mime: "image/png" };
  assert.ok((await read(turn({ event: paper, consent: { words: false, photo: false } }), deps())).notice);
  assert.ok((await read(turn({ event: paper }), deps({ readPaper: async () => ({}) }))).notice);
  const failed = await read(turn({ event: paper }), deps({ readPaper: async () => { throw new Error("503"); } }));
  assert.deepEqual([failed.turn, !!failed.notice], [undefined, true]);
});

test("동네 화면의 각 동에는 네이버부동산 상가 월세 지도가 붙는다", async () => {
  const one = async () => ({ ...(await moves()), dongs: [{ dong_code: "A", dong_name: "가동", dist_km: 1, visit_pop: 1, sub_counts: {}, redev_overlap: false, lat: 35.1, lng: 129.1 }], industries: ["카페"], origin: "Z" });
  const s = (await render(open({ sheet: { "업종": yes("카페") } }), deps({ moves: one }))).screen as any;
  assert.match(s.list[0].map, /^https:\/\/fin\.land\.naver\.com\/map\?center=.+-.+&.*tradeTypes=B2/);
});

test("종이를 못 읽어도 글을 적으라고 하지 않는다", async () => {
  const t = turn({ event: { type: "종이", data: "x", mime: "image/png" } });
  for (const readPaper of [async () => ({}), async () => { throw new Error("x"); }]) {
    const { notice } = await read(t, deps({ readPaper }));
    assert.match(notice!, /단추로 답해/);
    assert.doesNotMatch(notice!, /적어/);
  }
});
