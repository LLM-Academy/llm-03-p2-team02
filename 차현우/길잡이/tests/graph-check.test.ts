// 이하은 님의 `이하은/분홍튤립/랭그래프/tests`(2027-01-01 판)를 앱의 모양에 맞춰 옮겼습니다.
// 보상점검 탭의 시험. 규칙은 앱의 lib/rules.ts를 그대로 부릅니다.
import test from "node:test";
import assert from "node:assert/strict";
import { createRunTurn } from "../lib/graph/graph.ts";
import { OPTIONS } from "../lib/graph/content.ts";
import { pending } from "../lib/graph/core.ts";
import type { Sheet, Turn } from "../lib/graph/core.ts";

const never = () => { throw new Error("부르면 안 됨"); };
const run = createRunTurn({ listen: never, wish: never, readPaper: never, rulings: never, moves: never, log: () => {}, today: () => "2026-12-31" });
const yes = (v: string) => ({ v, s: "확인" as const });
const turn = (sheet: Sheet = {}, event: Turn["event"] = { type: "열기", tab: "점검" }): Turn => ({ event, consent: { words: false, photo: false }, sheet, asked: [], blurry: [] });
const open = async (sheet: Sheet) => (await run(turn(sheet))).screen as any;

const ANSWERS: [string, string][] = [
  ["재결서·소장", "아니에요"], ["사업 종류", "재개발"], ["권리", "빌렸어요"], ["공람 공고일", "2021-08-27"], ["업종", "카페"], ["연 방법", "직접 차렸어요"], ["영업 시작일", "2015-03-02"],
  ["사업자등록", "했어요"], ["등록일", "2015-03-02"], ["지금 영업", "영업 중이에요"], ["신고증", "있어요"], ["신고일", "2015-03-02"], ["건물 용도", "상가예요"], ["무허가", "아니에요"],
];
const full: Sheet = Object.fromEntries(ANSWERS.map(([c, v]) => [c, yes(v)]));

test("점검 탭은 빠진 답을 하나씩 묻고, 다 모이면 결과를 낸다", async () => {
  let state = turn();
  const asked: string[] = [];
  for (let i = 0; i < 20; i++) {
    const out = await run(state);
    const s = out.screen as any;
    if (s.kind !== "점검 질문") {
      assert.equal(s.kind, "점검");
      assert.deepEqual(s.results.map((r: any) => r.label), ["확인됨", "확인됨", "확인됨", "확인됨", "확인됨"]);
      assert.deepEqual(asked, ANSWERS.map(([c]) => c));
      return;
    }
    asked.push(s.id);
    const value = ANSWERS.find(([c]) => c === s.id)![1];
    state = { ...turn(out.sheet, { type: "답", cell: s.id, value, tab: "점검" }), asked: out.asked };
  }
  assert.fail("끝나지 않음");
});

test("내 건물이거나 재건축이면 날짜를 묻기 전에 멈춘다", async () => {
  for (const [cell, value] of [["권리", "내 건물이에요"], ["사업 종류", "재건축"]]) {
    const s = await open({ "재결서·소장": yes("아니에요"), "사업 종류": yes("재개발"), "권리": yes("빌렸어요"), [cell]: yes(value) });
    assert.equal(s.kind, "점검 멈춤");
    assert.equal(s.tel, "132");
  }
});

test("안 했다거나 없다고 하면 딸린 날짜는 묻지 않는다", async () => {
  const { "등록일": _, "신고일": __, ...rest } = full;
  const s = await open({ ...rest, "사업자등록": yes("안 했어요"), "신고증": yes("없어요") });
  assert.equal(s.kind, "점검");
});

test("무허가라고 하면 1989년에도 그랬는지 묻는다", async () => {
  assert.deepEqual(await open({ ...full, "무허가": yes("네") }), { kind: "점검 질문", id: "1989년 무허가" });
});

test("공람 공고일을 모르면 결론을 내지 않고 알려 준다", async () => {
  const s = await open({ ...full, "공람 공고일": { v: "모르겠어요", s: "알아볼 것" } });
  assert.equal(s.kind, "점검");
  assert.equal(s.results[0].label, "더 알아볼 것");
  assert.ok(s.hold.length);
});

test("앞날의 날짜는 받은 것으로 치지 않고 다시 묻는다", async () => {
  assert.deepEqual(await open({ ...full, "영업 시작일": yes("2099-01-01") }), { kind: "점검 질문", id: "영업 시작일" });
});

test("재결서를 받았으면 점검 탭에서도 전화 안내가 먼저다", async () => {
  assert.equal((await open({ ...full, "재결서·소장": yes("받았어요") })).kind, "긴급");
});

test("처음 질문은 화면 설계대로 가게 질문 셋까지 묻고, 건물 용도의 답은 셋이다", () => {
  assert.deepEqual(pending({ sheet: {}, asked: [] }), ["재결서·소장", "사업 종류", "권리", "보낸 사람", "종이", "보상 이야기", "공탁", "연 방법", "지금 영업", "건물 용도"]);
  assert.deepEqual(OPTIONS["건물 용도"], ["상가예요", "주택이에요", "모르겠어요"]);
});

test("점검 탭을 먼저 열어도 재결서부터 묻고, 받았다면 전화 안내가 나온다", async () => {
  assert.deepEqual(await open({}), { kind: "점검 질문", id: "재결서·소장" });
  const got = await run(turn({}, { type: "답", cell: "재결서·소장", value: "받았어요", tab: "점검" }));
  assert.deepEqual([got.screen.kind, (got.screen as any).back], ["긴급", "점검"]);
});

test("업종이 목록에 없는 사장님은 모르겠어요로 넘어갈 수 있다", async () => {
  const { "업종": _, ...rest } = full;
  assert.equal((await open(rest)).options.at(-1), "모르겠어요");
  assert.equal((await open({ ...rest, "업종": { v: "모르겠어요", s: "알아볼 것" } })).kind, "점검");
});

test("다른 사업이면 조합이나 구청에 문의하라며 점검을 멈춘다", async () => {
  for (const value of ["재건축", "모르겠어요"]) {
    const s = await open({ ...full, "사업 종류": yes(value) });
    assert.equal(s.kind, "점검 멈춤");
    assert.match(s.guide, /조합이나 구청에 문의/);
  }
});

test("재개발이라고 답해도 종이에 다른 사업이 적혀 있으면 멈추고, 마음 놓는 안내도 내지 않는다", async () => {
  for (const name of ["재건축", "재정비촉진", "가로주택정비", "소규모재개발"]) {
    const reader = createRunTurn({ listen: never, wish: never, readPaper: async () => ({ "문서 사업": { value: name, sure: true } }), rulings: never, moves: never, log: () => {}, today: () => "2026-12-31" });
    const calm = { ...full, "보낸 사람": yes("조합"), "공탁": yes("아니에요") };
    const read = await reader(turn(calm, { type: "종이", data: "AAAA", mime: "image/png" }) && { ...turn(calm, { type: "종이", data: "AAAA", mime: "image/png" }), consent: { words: false, photo: true } });
    const s = await open(read.sheet);
    assert.equal(s.kind, "점검 멈춤", name);
    assert.match(s.reasons[0], new RegExp(name));
    assert.match(s.guide, /조합이나 구청에 문의/);
    const card = (await run(turn(read.sheet, { type: "열기", tab: "오늘" }))).screen as any;
    assert.equal(card.card.id, "물어보기", name);
  }
});

test("종이를 잘못 읽었으면 재개발이라고 고쳐 점검을 이어 간다", async () => {
  const sheet = { ...full, "문서 사업": { v: "재건축", s: "들음" as const } };
  const out = await run(turn(sheet, { type: "답", cell: "문서 사업", value: "재개발", tab: "점검" }));
  assert.equal(out.screen.kind, "점검");
});

test("재개발 종이는 따로 적지 않는다", async () => {
  const reader = createRunTurn({ listen: never, wish: never, readPaper: async () => ({ "문서 사업": { value: "주택재개발", sure: true }, "보낸 사람": { value: "조합", sure: true } }), rulings: never, moves: never, log: () => {} });
  const out = await reader({ ...turn({}, { type: "종이", data: "AAAA", mime: "image/png" }), consent: { words: false, photo: true } });
  assert.equal(out.sheet["문서 사업"], undefined);
});

test("서류 탭은 왜 필요한지와 떼는 곳을 함께 안내한다", async () => {
  const s = (await run(turn({ "건물 용도": { v: "모르겠어요", s: "알아볼 것" } }, { type: "열기", tab: "서류" }))).screen as any;
  assert.deepEqual(s.items.map((i: any) => i.name), ["임대차계약서", "사업자등록증", "영업신고증", "부가세 신고 자료", "건축물대장"]);
  assert.ok(s.items.every((i: any) => i.hint));
  assert.deepEqual(s.items.filter((i: any) => i.link).map((i: any) => i.link.label), ["떼기", "홈택스", "떼기"]);
  assert.deepEqual(s.check, [{ cell: "건물 용도", hint: "건축물대장에 적혀 있어요." }]);
  assert.match(s.note, /조합마다/);
});

test("오늘의 한 장의 다음 서류에는 왜 필요한지 적는다", async () => {
  const s = (await run(turn({}, { type: "열기", tab: "오늘" }))).screen as any;
  assert.deepEqual([s.card.bring, s.card.why], ["사업자등록증", "언제부터 장사했는지 볼 수 있어요"]);
});

const readOnly = (values: Record<string, string>) => createRunTurn({ listen: never, wish: never, readPaper: async () => Object.fromEntries(Object.entries(values).map(([k, value]) => [k, { value, sure: true }])), rulings: never, moves: never, log: () => {}, today: () => "2026-12-31" });
const shot = (sheet: Sheet = {}) => ({ ...turn(sheet, { type: "종이", data: "AAAA", mime: "image/png" }), consent: { words: false, photo: true } });

test("네 낱말 말고 다른 사업 이름이 적혀 있어도 멈춘다", async () => {
  for (const name of ["주거환경개선사업", "도시개발사업"]) {
    const out = await readOnly({ "문서 사업": name })(shot(full));
    const s = await open(out.sheet);
    assert.equal(s.kind, "점검 멈춤", name);
    assert.match(s.reasons[0], new RegExp(name));
  }
});

test("재개발이거나 종류를 알 수 없는 말은 적지 않는다", async () => {
  for (const name of ["주택재개발정비사업", "정비사업", "모르겠어요"]) {
    const out = await readOnly({ "문서 사업": name, "보낸 사람": "조합" })(shot());
    assert.equal(out.sheet["문서 사업"], undefined, name);
  }
});

test("읽은 사업 이름은 화면에 실어 사장님이 고칠 수 있게 한다", async () => {
  const both = await readOnly({ "문서 사업": "재건축", "보낸 사람": "조합" })(shot());
  assert.equal((both.screen as any).project, "재건축");
  const only = await readOnly({ "문서 사업": "재건축" })(shot());
  assert.match(only.notice!, /재건축/);
  assert.equal((await open({ ...full, ...only.sheet })).project, "재건축");
});
