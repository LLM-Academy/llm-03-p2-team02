import test from "node:test";
import assert from "node:assert/strict";
import type { Case } from "../lib/cases.ts";
import { card, type Event, fromAnswer, fromSpeech, type Sheet, type Turn } from "../lib/graph/core.ts";
import { createRunTurn } from "../lib/graph/graph.ts";
import { TurnInput } from "../lib/graph/input.ts";
import { type Deps, type Dong, neighborhoods } from "../lib/graph/steps.ts";
import { fromLetter } from "../lib/extract.ts";
import { overLimit, PER_MINUTE, PER_PERSON } from "../lib/limit.ts";
import peopleJson from "../data/dong_people.json" with { type: "json" };
import table from "../data/dong_table.json" with { type: "json" };

const no = async () => { throw new Error("부르면 안 됨"); };
const row = (case_no: string, issue: string, favors: string, opposite: string): Case => ({ row_no: case_no, grade: "핵심", opponent: issue.startsWith("다") ? "건물주" : "사업시행자(조합 등)", point: "", who: "", case_no, issue, favors, opposite, project: "재개발", right: "빌려서 장사", court: "대법원", decided_on: "2020-01-01", url: "", result: "", status: "", quote: "", caution: "" });
const rows = [row("2다2", "가. 보상 전 비우기", "세입자 쪽", "3다3"), row("3다3", "나. 재결·공탁 뒤 비우기", "상대방 쪽", "2다2"), row("4다4", "다. 건물주의 갱신·권리금", "세입자 쪽", ""), row("5다5", "라. 영업보상 대상·범위", "세입자 쪽", ""), row("6다6", "마. 보상 금액과 휴업·폐업", "세입자 쪽", ""), row("7다7", "그 밖", "세입자 쪽", "")];
const deps: Deps = { log: () => {}, today: () => "2026-12-31", listen: no, wish: no, readPaper: no, rulings: async () => rows, moves: no };
const sheet = (o: Record<string, string>, s: "확인" | "들음" = "확인"): Sheet => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { v, s }]));
const turn = (event: Event, x: Partial<Turn> = {}): Turn => ({ event, consent: { words: false, photo: false }, sheet: {}, asked: [], blurry: [], ...x });
const ok = { 권리: "빌렸어요", 요구: "가게 비우기", "보낸 사람": "조합", "재결서·소장": "아니에요", 공탁: "아니에요", "받은 서류": "재결서" };
const blank = (o: Record<string, string>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v));
const cases = async (o: Record<string, string>, heard: Record<string, string> = {}): Promise<any> => (await createRunTurn(deps)(turn({ type: "열기", tab: "판례", confirmed: true }, { asked: ["긴급"], sheet: { ...sheet(blank(o)), ...sheet(heard, "들음") } }))).screen;

test("그래프: 단추만으로 AI 없이 오늘의 한 장까지 간다", async () => {
  const run = createRunTurn(deps);
  let s = await run(turn({ type: "시작" })), n = 0;
  const answers: Record<string, string> = { ...ok, "보상 이야기": "아직이요", "연 방법": "직접 차렸어요", "지금 영업": "영업 중이에요", "건물 용도": "상가예요" };
  while (s.screen.kind === "질문" && n++ < 20) { const id = s.screen.id; s = await run(turn(id === "종이" ? { type: "나중에" } : { type: "답", cell: id, value: answers[id] }, s)); }
  assert.equal(n, 9);
  assert.equal(s.screen.kind === "한 장" && s.screen.card.id, "기본");
});

test("그래프: 판례는 세입자가 확인한 답으로만 고르고, 공탁 앞뒤를 섞지 않는다", async () => {
  const nos = (x: any) => [x.similar.map((r: Case) => r.case_no), x.opposite?.case_no];
  assert.deepEqual(nos(await cases(ok)), [["2다2"], "3다3"]);
  assert.deepEqual(nos(await cases({ ...ok, "재결서·소장": "받았어요", 공탁: "아니에요" })), [["2다2"], "3다3"]);
  assert.deepEqual(nos(await cases({ ...ok, "재결서·소장": "받았어요", 공탁: "맡겼대요" })), [["3다3"], "2다2"]);
  assert.deepEqual(nos(await cases({ ...ok, 공탁: "맡겼대요" })), [["3다3"], "2다2"]);
  assert.deepEqual(await cases({ ...ok, 공탁: "" }), { kind: "판례 질문", id: "공탁" });
  assert.deepEqual(await cases({ ...ok, 공탁: "" }, { 공탁: "맡겼대요" }), { kind: "판례 질문", id: "공탁" });
  assert.deepEqual(await cases({}, ok), { kind: "판례 질문", id: "요구" });
  for (const x of [{ 권리: "모르겠어요" }, { 권리: "내 건물이에요", "보낸 사람": "건물주" }, { 권리: "내 건물이에요", 요구: "재계약·권리금" }, { "보낸 사람": "모르겠어요" }, { "보낸 사람": "해운대구청" }, { "재결서·소장": "모르겠어요" }, { 공탁: "모르겠어요" }]) assert.equal((await cases({ ...ok, ...x })).kind, "판례 보류", JSON.stringify(x));
  // 조합이 비우라고 할 때가 아니면 재결서와 공탁을 몰라도 찾습니다.
  const dark = { ...ok, "재결서·소장": "모르겠어요", 공탁: "", "받은 서류": "" };
  for (const [x, no] of [[{ "보낸 사람": "건물주" }, "4다4"], [{ 요구: "재계약·권리금", "보낸 사람": "" }, "4다4"], [{ 요구: "보상 대상", 권리: "내 건물이에요" }, "5다5"], [{ 요구: "보상 금액" }, "6다6"], [{ 요구: "그 밖" }, "7다7"]] as const) assert.deepEqual(nos(await cases({ ...dark, ...x })), [[no], undefined], JSON.stringify(x));
  assert.equal((await createRunTurn({ ...deps, rulings: async () => [] })(turn({ type: "열기", tab: "판례", confirmed: true }, { sheet: sheet(ok) }))).screen.kind, "판례 없음");
  assert.equal((await createRunTurn({ ...deps, rulings: no })(turn({ type: "열기", tab: "판례", confirmed: true }, { sheet: sheet(ok) }))).screen.kind, "판례 보류");
});

const listen = (heard: Record<string, [string, string]>) => ({ ...deps, listen: async () => Object.fromEntries(Object.entries(heard).map(([k, [value, quote]]) => [k, { value, quote }])) });
const speak = (text: string, x: Partial<Turn> = {}) => turn({ type: "말", text }, { consent: { words: true, photo: false }, ...x });

test("그래프: 동의가 없으면 AI를 부르지 않는다", async () => {
  assert.match((await createRunTurn(deps)(turn({ type: "말", text: "조합이 가게를" }))).notice!, /동의/);
  assert.match((await createRunTurn(deps)(turn({ type: "종이", data: "AAAA", mime: "image/png" }))).notice!, /동의/);
});

test("그래프: 글에서 들은 값은 맞는지 묻고, 맞다고 한 것만 확인으로 적는다", async () => {
  const run = createRunTurn(listen({ 권리: ["내 건물이에요", "가게"], "보낸 사람": ["조합", "조합"], "지금 영업": ["영업 중이에요", "가게"], 요구: ["가게 비우기", "없는 말"] }));
  const r = await run(speak("조합이 가게를", { sheet: sheet({ 권리: "빌렸어요" }) }));
  assert.deepEqual(r.screen, { kind: "말 확인", rows: [{ cell: "보낸 사람", v: "조합", quote: "조합" }, { cell: "권리", v: "내 건물이에요", quote: "가게", before: "빌렸어요" }, { cell: "지금 영업", v: "영업 중이에요", quote: "가게" }] });
  assert.deepEqual(r.sheet["권리"], { v: "빌렸어요", s: "확인", other: "내 건물이에요" });
  const done = await run(turn({ type: "말 확인", keep: ["보낸 사람"], drop: ["권리", "지금 영업"] }, r));
  assert.deepEqual(done.sheet, { 권리: { v: "빌렸어요", s: "확인" }, "보낸 사람": { v: "조합", s: "확인" } });
  assert.deepEqual((await run(turn({ type: "말 확인", keep: ["권리"], drop: [] }, r))).sheet["권리"], { v: "내 건물이에요", s: "확인" });
});

test("그래프: 글로 재결서를 받았다고 하면 확인한 뒤 바로 132를 안내한다", async () => {
  const run = createRunTurn(listen({ "재결서·소장": ["받았어요", "재결서가 왔어요"] }));
  const r = await run(speak("재결서가 왔어요"));
  assert.equal(r.screen.kind, "말 확인");
  assert.equal((await run(turn({ type: "말 확인", keep: ["재결서·소장"], drop: [] }, r))).screen.kind, "긴급");
  assert.equal((await run(turn({ type: "열기", tab: "판례" }, r))).screen.kind, "긴급");
});

test("그래프: 듣기만 한 값으로는 점검하지 않고 다시 묻는다", async () => {
  const s = (await createRunTurn(deps)(turn({ type: "열기", tab: "점검" }, { sheet: sheet({ "재결서·소장": "아니에요", 권리: "내 건물이에요" }, "들음") }))).screen;
  assert.deepEqual(s, { kind: "점검 질문", id: "재결서·소장" });
});

test("그래프: 글의 날짜는 연·월·일이 모두 있을 때만, 업종은 목록에 있을 때만 받는다", () => {
  const text = "2015년 3월에 열고 2027년 2월 28일까지 비우래요. 커피숍이에요";
  const q = (value: string, quote: string) => ({ value, quote });
  assert.deepEqual(fromSpeech(text, { "영업 시작일": q("2015-03-01", "2015년 3월"), 기한: q("2027-02-28", "2027년 2월 28일까지"), 업종: q("커피숍", "커피숍"), "문서 사업": q("재건축", "비우래요"), constructor: q("x", "비우래요") }), { 기한: { v: "2027-02-28", s: "들음" } });
  assert.deepEqual(fromSpeech(text, { 업종: q("카페", "커피숍") }), { 업종: { v: "카페", s: "들음" } });
});

test("그래프: 직접 적은 종이 값은 확인한 값이고, 이상한 칸은 받지 않는다", async () => {
  const r = await createRunTurn(deps)(turn({ type: "종이 적음", values: { "보낸 사람": "조합", 기한: "2027-02-28" } }));
  assert.deepEqual([r.sheet["기한"], r.asked], [{ v: "2027-02-28", s: "확인" }, ["종이"]]);
  assert.deepEqual(fromAnswer("constructor", "x"), {});
  assert.equal(card(sheet({ ...ok }, "들음"), [], "2026-12-31").id, "모름");
});

test("비우라는 종이: 누가, 언제 보냈고, 언제까지인지 찾고 헷갈리면 비워 둔다", () => {
  assert.deepEqual(fromLetter("중동5구역 주택재개발정비사업 조합\n안내문\n2027년 1월 31일까지 가게를 비워 주시기 바랍니다.\n2026. 12. 28.\n"), { "보낸 사람": "조합", 기한: "2027-01-31", "보낸 날": "2026-12-28", "문서 사업": "주택재개발정비사업" });
  assert.deepEqual(fromLetter("임대인 드림\n2027년 1월 31일까지 또는 2027년 2월 10일까지\n재건축 조합"), { "문서 사업": "재건축" });
  assert.deepEqual(fromLetter("읽을 수 없음"), {});
});

test("그래프: 서버는 모양과 크기가 맞지 않는 입력을 받지 않는다", () => {
  const good = turn({ type: "답", cell: "권리", value: "빌렸어요" }, { sheet: sheet(ok) });
  assert.ok(TurnInput.safeParse(good).success);
  for (const x of [null, {}, { ...good, sheet: undefined }, { ...good, event: { type: "답", cell: "constructor", value: "x" } }, { ...good, sheet: { 이상한칸: { v: "x", s: "확인" } } }, { ...good, event: { type: "말", text: "가".repeat(501) } }, { ...good, event: { type: "열기", tab: "없는탭" } }, { ...good, event: { type: "종이", data: "AAAA", mime: "text/html" } }]) assert.ok(!TurnInput.safeParse(x).success, JSON.stringify(x)?.slice(0, 80));
});

test("그래프: 옮길 동네는 화면설계 12쪽의 숫자와 같다", () => {
  const people = peopleJson.dongs as Record<string, { kids: number; old: number }>;
  const dongs = table.dongs.map((d) => ({ ...d, ...people[d.dong_code] })) as unknown as Dong[];
  const see = (km: number, by: Parameters<typeof neighborhoods>[1]["by"]) => neighborhoods(dongs, { km, by, industry: "카페", origin: table.meta.origin.dong_code }).map((d) => [d.dong_name, by === "사람 많음" ? Math.round(d.visit_pop!) : d.sub_counts["카페"]]);
  assert.deepEqual(see(2, "사람 많음"), [["좌4동", 5397], ["좌1동", 4658], ["좌2동", 4291]]);
  assert.deepEqual(see(5, "같은 가게 모임"), [["재송1동", 74], ["송정동", 44], ["좌1동", 41]]);
  assert.deepEqual(see(2, "같은 가게 적음"), [["좌3동", 10], ["좌4동", 21], ["좌2동", 40]]);
  assert.deepEqual(see(2, "초등학생 많음").map(([n]) => n), ["좌1동", "좌2동", "좌3동"]);
  assert.deepEqual(see(2, "어르신 많음").map(([n]) => n), ["좌2동", "좌4동", "좌3동"]);
});

test("AI 횟수 제한: 한 사람은 1시간에 10번, 모두 합쳐 1분에 10번", () => {
  const ask = (ip: string, at: number) => overLimit(new Request("http://x", { headers: { "x-real-ip": ip } }), at);
  for (let i = 0; i < PER_PERSON; i++) assert.equal(ask("a", i * 60_000), "");
  assert.match(ask("a", 11 * 60_000), /1시간/);
  assert.equal(ask("b", 11 * 60_000), "");
  assert.equal(ask("a", 61 * 60_000), "");
  for (let i = 0; i < PER_MINUTE; i++) assert.equal(ask("c" + i, 300 * 60_000), "");
  assert.match(ask("d", 300 * 60_000), /1분/);
  assert.equal(ask("d", 302 * 60_000), "");
});

test("판례: 답할 수 없는 경우와 듣기만 한 값으로는 DB를 부르지 않는다", async () => {
  let called = 0;
  const no = async () => { called++; return rows; };
  const kind = async (s: Sheet) => (await createRunTurn({ ...deps, rulings: no })(turn({ type: "열기", tab: "판례", confirmed: true }, { sheet: s, asked: ["긴급"] }))).screen.kind;
  for (const x of [{ 권리: "모르겠어요" }, { "보낸 사람": "모르겠어요" }, { 권리: "내 건물이에요", "보낸 사람": "건물주" }]) assert.equal(await kind(sheet(blank({ ...ok, ...x }))), "판례 보류", JSON.stringify(x));
  for (const cell of ["권리", "요구", "보낸 사람", "공탁"]) assert.equal(await kind({ ...sheet(blank(ok)), [cell]: { v: blank(ok)[cell], s: "들음" } }), "판례 질문", cell);
  assert.equal(called, 0);
});
