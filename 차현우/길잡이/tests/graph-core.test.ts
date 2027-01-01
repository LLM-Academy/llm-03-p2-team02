// 이하은 님의 `이하은/분홍튤립/랭그래프/tests`(2027-01-01 판)를 앱의 모양에 맞춰 옮겼습니다.
import test from "node:test";
import assert from "node:assert/strict";
import { fromAnswer, merge, pending, card as cardOn, apply, where, type Sheet, type Turn } from "../lib/graph/core.ts";

const yes = (v: string) => ({ v, s: "확인" as const });
const TODAY = "2026-12-31";
const card = (sheet: Sheet, asked: string[] = []) => cardOn(sheet, asked, TODAY);
const turn = (t: Partial<Turn> = {}): Turn => ({ event: { type: "시작" }, consent: { words: true, photo: true }, sheet: {}, asked: [], blurry: [], ...t });

test("들음은 확인을 덮지 못하고, 확인은 들음을 덮는다", () => {
  assert.equal(merge({ "보낸 사람": yes("건물주") }, { "보낸 사람": { v: "조합", s: "들음" } })["보낸 사람"]!.v, "건물주");
  assert.equal(merge({ "보낸 사람": { v: "조합", s: "들음" } }, { "보낸 사람": yes("건물주") })["보낸 사람"]!.v, "건물주");
});

test("모르겠어요는 알아볼 것, 보기에 없는 답은 받지 않는다", () => {
  assert.deepEqual(fromAnswer("권리", "모르겠어요"), { "권리": { v: "모르겠어요", s: "알아볼 것" } });
  assert.deepEqual(fromAnswer("권리", "전세"), {});
});

test("정한 순서로 묻고, AI가 읽기만 한 칸은 다시 묻는다", () => {
  assert.deepEqual(pending(turn()), ["재결서·소장", "사업 종류", "권리", "보낸 사람", "종이", "보상 이야기", "공탁", "연 방법", "지금 영업", "건물 용도"]);
  const t = turn({ sheet: { "보낸 사람": { v: "조합", s: "들음" }, "사업 종류": { v: "재개발", s: "들음" }, "재결서·소장": yes("아니에요") }, asked: ["종이"] });
  assert.deepEqual(pending(t), ["사업 종류", "권리", "보낸 사람", "보상 이야기", "공탁", "연 방법", "지금 영업", "건물 용도"]);
});

test("서둘러 비우지 마세요는 다섯 칸이 모두 확인됐을 때만 나온다", () => {
  const base = { "재결서·소장": yes("아니에요"), "사업 종류": yes("재개발"), "권리": yes("빌렸어요"), "보낸 사람": yes("조합"), "공탁": yes("아니에요") };
  assert.equal(card(base).id, "기본");
  assert.equal(card({ ...base, "재결서·소장": yes("받았어요") }).id, "받음");
  assert.equal(card({}).id, "모름");
  assert.equal(card({ ...base, "권리": yes("내 건물이에요") }).id, "내 건물");
  for (const change of [{ "사업 종류": yes("재건축") }, { "공탁": yes("맡겼대요") }, { "사업 종류": yes("모르겠어요") }, { "보낸 사람": yes("건물주") }, { "권리": yes("모르겠어요") }]) {
    const c = card({ ...base, ...change });
    assert.equal(c.id, "물어보기");
    assert.doesNotMatch(c.dont, /서둘러/);
  }
});

test("재결서를 받았다고 하면 질문을 멈추고 전화부터 한 번 안내한다", () => {
  const t = apply(turn({ event: { type: "답", cell: "재결서·소장", value: "받았어요" } }));
  assert.equal(where(t), "긴급");
  assert.equal(where({ ...t, asked: ["긴급"] }), "다음질문");
});

test("흐린 값이 남아 있으면 다 맞아요가 되지 않고, 고르면 풀린다", () => {
  const read = turn({ sheet: { "보낸 날": { v: "2026-12-28", s: "들음" }, "보낸 사람": { v: "조합", s: "들음" } }, blurry: ["보낸 날"], asked: ["종이 읽음"] });
  const blocked = apply({ ...read, event: { type: "종이 확인" } });
  assert.equal(blocked.sheet["보낸 사람"]!.s, "들음");
  const fixed = apply({ ...read, event: { type: "답", cell: "보낸 날", value: "2026-12-23" } });
  assert.deepEqual(fixed.blurry, []);
  const done = apply({ ...fixed, event: { type: "종이 확인" } });
  assert.equal(done.sheet["보낸 사람"]!.s, "확인");
  assert.ok(done.asked.includes("종이"));
});

test("다 답하면 오늘의 한 장이 나온다", () => {
  let t = turn();
  for (const [cell, value] of [["재결서·소장", "아니에요"], ["사업 종류", "재개발"], ["권리", "빌렸어요"], ["보낸 사람", "조합"], ["보상 이야기", "아직이요"], ["공탁", "아니에요"], ["연 방법", "직접 차렸어요"], ["지금 영업", "영업 중이에요"], ["건물 용도", "모르겠어요"]] as const)
    t = apply({ ...t, event: { type: "답", cell, value } });
  t = apply({ ...t, event: { type: "나중에" } });
  assert.equal(where(t), "오늘의한장");
  assert.equal(card(t.sheet, t.asked).bring, "조합에서 온 종이");
});

test("공탁이나 보낸 사람을 모르겠다고 하면 서둘러 비우지 마세요가 아니다", () => {
  const base = { "재결서·소장": yes("아니에요"), "사업 종류": yes("재개발"), "권리": yes("빌렸어요"), "보낸 사람": yes("조합"), "공탁": yes("아니에요") };
  const unknown = { v: "모르겠어요", s: "알아볼 것" as const };
  for (const cell of ["공탁", "보낸 사람"]) assert.equal(card({ ...base, [cell]: unknown }).id, "물어보기");
});
