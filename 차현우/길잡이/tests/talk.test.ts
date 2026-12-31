import test from "node:test";
import assert from "node:assert/strict";
import { answer, type Answers, cell, CELLS, docs, left, nextAsk, places, status, today, unknowns } from "../lib/talk.ts";
import { type Case, pickCases } from "../lib/cases.ts";
import type { Table } from "../lib/recommend.ts";
import tableJson from "../data/dong_table.json" with { type: "json" };

const table = tableJson as unknown as Table;

const all: Answers = { ruling: "아니에요", project: "재개발", right: "빌렸어요", sender: "조합", paper: "있어요", pay: "아직이요", opened: "직접 차렸어요", open: "영업 중이에요", use: "모르겠어요" };

test("새 화면: 어떤 답을 골라도 단추만으로 오늘의 한 장까지 간다", () => {
  const walk = (a: Answers, at: string, asked: number): void => {
    if (at === "today") { assert.equal(left(a), 0); assert.equal(asked, 9); const t = today(a); assert.ok(t.stop && t.act && t.bring.name); return; }
    if (at === "urgent" || at === "dates") return walk(a, nextAsk(a), asked);
    for (const o of cell(at)!.options!) { const n = answer(a, at, o, false); walk(n.a, n.at, asked + 1); }
  };
  walk({}, nextAsk({}), 0);
});

test("새 화면: 재결서부터 묻고, 받았으면 전화부터 안내한다", () => {
  assert.equal(nextAsk({}), "ruling");
  assert.equal(left({ sender: "조합" }), 8);
  assert.equal(answer({}, "ruling", "받았어요", false).at, "urgent");
  assert.equal(answer(all, "use", "상가예요", true).at, "all");
});

test("새 화면: '서둘러 비우지 마세요'는 재결서가 없고 재개발이고 빌린 가게일 때만 나온다", () => {
  const early = (a: Answers) => /끝나기 전에/.test(today(a).stop);
  assert.ok(early(all));
  for (const x of [{ ruling: "받았어요" }, { ruling: "모르겠어요" }, { ruling: "" }, { project: "모르겠어요" }, { right: "내 건물이에요" }, { right: "모르겠어요" }]) assert.ok(!early({ ...all, ...x }), JSON.stringify(x));
  assert.match(today({ ...all, ruling: "받았어요" }).act, /132/);
  assert.equal(today({ ...all, paper: "없어요" }).bring.name, "조합에서 온 종이");
});

test("새 화면: 내 정리는 열두 칸이고, 모르는 답은 알아볼 것이다", () => {
  assert.equal(CELLS.length, 12);
  assert.deepEqual([status(), status("조합"), status("모르겠어요")], ["", "확인", "알아볼 것"]);
  assert.deepEqual(Object.keys(answer(all, "ruling", "아니에요", true).a).at(-1), "ruling");
});

test("새 화면: 옮길 동네는 설계서 12쪽의 숫자와 같고, 재개발 구역이 있거나 모르는 동은 없다", () => {
  const see = (km: number, sort: Parameters<typeof places>[3]) => places(table.dongs, table.meta.origin.dong_code, km, sort, "카페").map((d) => [d.dong_name, Math.round(d.visit_pop!), d.dist_km.toFixed(1), d.sub_counts["카페"]]);
  assert.deepEqual(see(2, "visitors"), [["좌4동", 5397, "1.6", 21], ["좌1동", 4658, "1.0", 41], ["좌2동", 4291, "0.7", 40]]);
  assert.deepEqual(see(5, "many"), [["재송1동", 5454, "4.9", 74], ["송정동", 6618, "3.2", 44], ["좌1동", 4658, "1.0", 41]]);
  assert.deepEqual(see(2, "few"), [["좌3동", 2511, "1.2", 10], ["좌4동", 5397, "1.6", 21], ["좌2동", 4291, "0.7", 40]]);
  for (const km of [2, 3, 5, 8]) for (const { sub_name } of table.meta.categories) {
    const list = places(table.dongs, table.meta.origin.dong_code, km, "near", sub_name);
    assert.equal(list.length, 3);
    assert.ok(list.every((d) => d.redev_overlap === false && d.dist_km <= km && d.dong_code !== table.meta.origin.dong_code));
  }
});

test("새 화면: 보따리는 모르는 칸마다 알아볼 곳을 알려 주고, 내 건물이면 임대차계약서를 뺀다", () => {
  const dunno = Object.fromEntries(CELLS.filter((x) => x.key !== "open").map((x) => [x.key, "모르겠어요"]));
  assert.equal(unknowns(dunno).length, 11);
  assert.ok(unknowns(dunno).every((x) => x.find));
  assert.deepEqual(unknowns(all).map((x) => x.name), ["건물 용도"]);
  assert.equal(docs(all).length, 5);
  assert.ok(!docs({ right: "내 건물이에요" }).some((d) => d.name === "임대차계약서"));
});

test("새 화면: 판례는 재결서를 받기 전과 뒤를 섞지 않고, 모르면 고르지 않는다", () => {
  const row = (case_no: string, issue: string, project: string, right: string, favors: string, opposite = ""): Case => ({ case_no, issue, project, right, favors, opposite, court: "대법원", decided_on: "2020-01-01", url: "", reviewed: true, result: "", status: "", quote: "", caution: "" });
  const rows = [
    row("1다1", "가. 보상 전 비우기", "재건축", "빌려서 장사", "상대방 쪽", "2다2"),
    row("2다2", "가. 보상 전 비우기", "도시환경정비", "빌려서 장사", "세입자 쪽", "1다1, 3다3"),
    row("3다3", "나. 재결·공탁 뒤 비우기", "재개발", "판결문에 없음", "상대방 쪽", "2다2(보상 전)"),
  ];
  const see = (x: Answers) => { const p = pickCases({ ...all, ...x }, rows); return typeof p === "string" ? "안내" : [p.similar.map((r) => r.case_no), p.opposite?.case_no]; };
  assert.deepEqual(see({}), [["2다2"], "3다3"]);
  assert.deepEqual(see({ ruling: "받았어요" }), [["3다3"], "2다2"]);
  for (const x of [{ ruling: "모르겠어요" }, { ruling: "" }, { project: "모르겠어요" }, { right: "내 건물이에요" }, { sender: "건물주" }]) assert.equal(see(x), "안내");
  assert.deepEqual(pickCases(all, []), { similar: [], opposite: null });
});
