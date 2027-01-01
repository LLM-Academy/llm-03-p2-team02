// 이하은 님의 `이하은/분홍튤립/랭그래프/tests`(2027-01-01 판)를 앱의 모양에 맞춰 옮겼습니다.
// 화면 설계(2026-12-31)의 화면에 맞추는 시험
import test from "node:test";
import assert from "node:assert/strict";
import { TurnInput } from "../lib/graph/input.ts";
import { initial, revive } from "../lib/state.ts";
import { createRunTurn } from "../lib/graph/graph.ts";
import type { Deps } from "../lib/graph/steps.ts";
import type { Sheet, Turn } from "../lib/graph/core.ts";

const never = () => { throw new Error("부르면 안 됨"); };
const make = (d: Partial<Deps> = {}) => createRunTurn({ listen: never, wish: never, readPaper: never, rulings: never, moves: never, log: () => {}, today: () => "2026-12-31", ...d });
const run = make();
const yes = (v: string) => ({ v, s: "확인" as const });
const turn = (sheet: Sheet = {}, event: Turn["event"] = { type: "시작" }, asked: string[] = []): Turn => ({ event, consent: { words: false, photo: true }, sheet, asked, blurry: [] });
const screen = async (t: Turn) => (await run(t)).screen as any;

test("설계에 글이 있는 질문에는 묻는 까닭을 싣는다 (5~7쪽)", async () => {
  assert.equal((await screen(turn())).why, "다툴 수 있는 기한이 있어 먼저 여쭤봐요.");
  const paper = await screen(turn({ "재결서·소장": yes("아니에요"), "권리": yes("빌렸어요"), "보낸 사람": yes("조합") }));
  assert.deepEqual([paper.id, paper.why], ["종이", "누가 언제 보냈는지 같이 볼게요."]);
  assert.equal((await screen(turn({ "재결서·소장": yes("아니에요") }))).why, "빌린 가게와 내 건물은 보상 기준이 달라요.");
});

test("긴급 화면에는 132에 무엇을 말할지 적는다 (6쪽)", async () => {
  const s = await screen(turn({}, { type: "답", cell: "재결서·소장", value: "받았어요" }));
  assert.equal(s.body, "받은 날과 서류에 적힌 날짜를 함께 말씀하세요. 다툴 수 있는 기한이 정해져 있어요.");
});

test("흐린 날짜는 AI가 본 다른 후보를 함께 주고, 고르면 후보가 사라진다 (8쪽)", async () => {
  const read = make({ readPaper: async () => ({ "보낸 날": { value: "2026-12-28", sure: false, alt: "2026-12-23" }, "기한": { value: "2027-01-31", sure: true, alt: "내일" } }) });
  const first = await read(turn({}, { type: "종이", data: "AAAA", mime: "image/png" }));
  assert.deepEqual((first.screen as any).choices, { "보낸 날": ["2026-12-28", "2026-12-23"] });
  const next = await read({ ...turn(first.sheet, { type: "답", cell: "보낸 날", value: "2026-12-23" }, first.asked), blurry: first.blurry });
  assert.deepEqual(next.sheet["보낸 날"], yes("2026-12-23"));
  assert.equal((next.screen as any).choices, undefined);
});

test("보낸 사람은 직접 써도 받고, 조합이 아니면 안심시키지 않는다 (16쪽)", async () => {
  const sheet = { "재결서·소장": yes("아니에요"), "권리": yes("빌렸어요"), "공탁": yes("아니에요") };
  const out = await run(turn(sheet, { type: "답", cell: "보낸 사람", value: "구청" }));
  assert.deepEqual(out.sheet["보낸 사람"], yes("구청"));
  assert.equal((await screen(turn(out.sheet, { type: "열기", tab: "오늘" }))).card.id, "물어보기");
});

test("AI가 읽은 보낸 사람은 여전히 보기만 받는다", async () => {
  const read = make({ readPaper: async () => ({ "보낸 사람": { value: "구청", sure: true } }) });
  assert.equal((await read(turn({}, { type: "종이", data: "AAAA", mime: "image/png" }))).sheet["보낸 사람"], undefined);
});

test("한 장의 말은 보낼 글인지 전화로 할 말인지 나눈다 (10쪽)", async () => {
  const card = async (sheet: Sheet) => (await screen(turn(sheet, { type: "열기", tab: "오늘" }))).card.how;
  assert.equal(await card({}), "보내기");
  assert.equal(await card({ "재결서·소장": yes("받았어요") }), "전화");
  assert.equal(await card({ "재결서·소장": yes("아니에요"), "권리": yes("내 건물이에요") }), "전화");
});

test("내 정리는 열한 칸과 채운 수를 준다 (11쪽)", async () => {
  const s = await screen(turn({ "보낸 사람": yes("조합"), "재결서·소장": { v: "모르겠어요", s: "알아볼 것" }, "무허가": yes("아니에요") }, { type: "열기", tab: "내 정리" }));
  assert.deepEqual(s.rows.map((r: any) => r.cell), ["보낸 사람", "요구", "보낸 날", "기한", "재결서·소장", "권리", "연 방법", "지금 영업", "건물 용도", "영업 기간", "보상 이야기"]);
  assert.deepEqual([s.filled, s.total], [2, 11]);
  assert.deepEqual(s.rows[0], { cell: "보낸 사람", v: "조합", s: "확인" });
  assert.deepEqual(s.rows[1], { cell: "요구" });
});

test("전화 탭은 조합 줄과 번호별 설명을 준다 (14쪽)", async () => {
  const s = await screen(turn({}, { type: "열기", tab: "전화" }));
  assert.deepEqual(s.items.map((i: any) => [i.name, i.tel]), [["조합", undefined], ["대한법률구조공단", "132"], ["국세상담센터", "126"], ["정부24", "1588-2188"]]);
  assert.ok(s.items.every((i: any) => i.hint));
});

test("열한 칸 밖의 답도 내 정리에서 보고 고칠 수 있다", async () => {
  const calm = { "재결서·소장": yes("아니에요"), "권리": yes("빌렸어요"), "보낸 사람": yes("조합"), "공탁": yes("아니에요") };
  const s = await screen(turn(calm, { type: "열기", tab: "내 정리" }));
  assert.equal(s.total, 11);
  assert.deepEqual(s.extra, [{ cell: "공탁", v: "아니에요", s: "확인" }]);
  const fixed = await run(turn(calm, { type: "답", cell: "공탁", value: "맡겼대요", tab: "내 정리" }));
  assert.equal((await screen(turn(fixed.sheet, { type: "열기", tab: "오늘" }))).card.id, "물어보기");
});

test("직접 쓴 보낸 사람이 조합으로 끝나면 조합으로 적는다", async () => {
  const write = async (value: string) => (await run(turn({}, { type: "답", cell: "보낸 사람", value }))).sheet["보낸 사람"]!.v;
  assert.equal(await write("중동5구역 조합"), "조합");
  assert.equal(await write("중동 재건축조합"), "중동 재건축조합");
});

test("재개발인지 묻지 않고, 예전에 저장된 답이 있어도 이어서 쓸 수 있다", async () => {
  const sheet = { "재결서·소장": yes("아니에요"), "사업 종류": yes("재건축") };
  const input = TurnInput.parse({ ...turn(), sheet });
  assert.deepEqual(input.sheet, { "재결서·소장": yes("아니에요") });
  assert.equal((await screen(input as Turn)).id, "권리");
  const step = (id: string) => ({ screen: { kind: "질문", id, left: 1 }, sheet, asked: [], blurry: [] });
  const old = revive({ ...initial, trail: ["start", "care", "care", "fix:사업 종류"], steps: [step("재결서·소장"), step("사업 종류")] })!;
  assert.deepEqual([old.trail, old.steps.map((x) => [(x.screen as any).id, Object.keys(x.sheet)])], [["start", "care"], [["재결서·소장", ["재결서·소장"]]]]);
});

test("글에 재건축이라고 적으면 재개발만 돕는다고 알린다", async () => {
  const hear = make({ listen: async () => ({ "보낸 사람": { value: "조합", quote: "조합" } }) });
  const say = async (text: string) => (await hear({ ...turn({}, { type: "말", text }), consent: { words: true, photo: false } })).notice;
  assert.match((await say("재건축 조합에서 나가래요"))!, /재개발만/);
  assert.equal(await say("재개발 조합에서 나가래요"), undefined);
});
