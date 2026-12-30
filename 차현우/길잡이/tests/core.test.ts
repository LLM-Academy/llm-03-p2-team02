import test from "node:test";
import assert from "node:assert/strict";
import { addMonths, answerQuestion, check, holdReasons, stopReasons, type Input } from "../lib/rules.ts";
import { canUseVisitors, recommend, type Dong, type Priority, type Table } from "../lib/recommend.ts";
import { cleanExtraction } from "../lib/extract.ts";
import table from "../data/dong_table.json" with { type: "json" };

const base: Input = { projectType: "재개발", tenure: "임차", industry: "백반/한정식", permitNeed: "필요", startDate: "2019-03-02", registered: "예", regDate: "2019-03-02", permit: "있음", permitDate: "2019-02-20", buildingUse: "상가용", unlicensed: "아니오", operating: "영업 중", livesIn: "아니오", moveInDate: "", liveStart: "", noticeDate: "2021-06-01" };
const v = (i: Input, id: string) => check(i, true).find((r) => r.id === id)?.verdict;

test("달력 기준 개월 더하기", () => {
  assert.equal(addMonths("2021-03-01", 3), "2021-06-01");
  assert.equal(addMonths("2020-11-30", 3), "2021-02-28");
  assert.equal(addMonths("2020-06-01", 12), "2021-06-01");
});

test("영업보상 요건", () => {
  assert.equal(v(base, "B01"), "맞을 수 있음");
  assert.equal(v({ ...base, startDate: "2021-06-01" }, "B01"), "맞지 않을 수 있음");
  assert.equal(v({ ...base, noticeDate: "" }, "B01"), "확인 불가");
  assert.equal(v({ ...base, regDate: "2020-01-01" }, "B02"), "확인 필요");
  assert.equal(v({ ...base, permit: "없음" }, "B03"), "맞지 않을 수 있음");
  assert.equal(v({ ...base, permitNeed: "모름" }, "B03"), "확인 필요");
  assert.equal(v({ ...base, buildingUse: "주거용" }, "B04"), "확인 필요");
  assert.equal(v({ ...base, operating: "휴업 중" }, "B05"), "확인 필요");
  assert.equal(check(base, true).some((r) => r.group === "주거"), false);
});

test("빈 답을 답한 것처럼 쓰지 않는다", () => {
  const none: Input = { projectType: "재개발", tenure: "임차", industry: "", permitNeed: "필요", startDate: "", registered: "", regDate: "", permit: "", permitDate: "", buildingUse: "", unlicensed: "", operating: "", livesIn: "예", moveInDate: "", liveStart: "", noticeDate: "" };
  const all = check(none, true);
  assert.equal(all.length, 9);
  for (const r of all) assert.equal(r.verdict, "확인 필요", r.id);
});

test("규칙표 v0.1: 등록, 신고일, 무허가 건물", () => {
  const no = { registered: "아니오", regDate: "" } as const;
  assert.equal(v({ ...base, ...no }, "B02"), "확인 필요");
  assert.equal(v({ ...base, permitDate: "2021-05-31" }, "B03"), "맞을 수 있음");
  assert.equal(v({ ...base, permitDate: "2021-06-01" }, "B03"), "맞지 않을 수 있음");
  assert.equal(v({ ...base, permitDate: "" }, "B03"), "확인 필요");
  assert.equal(v({ ...base, noticeDate: "" }, "B03"), "확인 필요");
  // 전태환 시험 N04
  const bad = { ...base, unlicensed: "예" as const };
  assert.equal(v({ ...bad, startDate: "2019-04-01", regDate: "2019-04-01", noticeDate: "2024-03-15", buildingUse: "모름" }, "B04"), "맞을 수 있음");
  assert.equal(v({ ...bad, regDate: "2020-06-01" }, "B04"), "맞을 수 있음");
  assert.equal(v({ ...bad, regDate: "2020-06-02" }, "B04"), "맞지 않을 수 있음");
  assert.equal(v({ ...bad, startDate: "2020-12-01" }, "B04"), "확인 필요");
  assert.equal(v({ ...bad, noticeDate: "" }, "B04"), "확인 필요");
  assert.equal(v({ ...bad, regDate: "" }, "B04"), "확인 필요");
  assert.equal(v({ ...bad, ...no }, "B04"), "맞지 않을 수 있음");
  assert.equal(v(bad, "B02"), undefined);
});

const live: Input = { ...base, livesIn: "예", liveStart: "2021-03-01", moveInDate: "2021-03-01", buildingUse: "주거용" };
test("주거 이전 요건", () => {
  assert.equal(v(live, "H01"), "맞을 수 있음");
  assert.equal(v({ ...live, liveStart: "2021-03-02", moveInDate: "2021-03-02" }, "H01"), "맞지 않을 수 있음");
  assert.equal(v({ ...live, moveInDate: "2021-01-01" }, "H01"), "확인 필요");
  assert.equal(v({ ...live, noticeDate: "" }, "H01"), "확인 불가");
  assert.equal(v(live, "H02"), undefined);
  assert.equal(v(live, "H03"), "맞을 수 있음");
  // 상가 건물에 사는 경우: 3개월로 결론 내지 않고 1년 요건도 함께 확인하게 한다
  const shop = { ...live, buildingUse: "상가용" as const };
  for (const id of ["H01", "H02", "H03", "H04"]) assert.equal(v(shop, id), "확인 필요", id);
  const bad = { ...live, unlicensed: "예" as const };
  assert.equal(v(bad, "H01"), undefined);
  assert.equal(v(bad, "H02"), "맞지 않을 수 있음");
  assert.equal(v({ ...bad, liveStart: "2020-06-01" }, "H02"), "맞을 수 있음");
  assert.equal(v({ ...bad, liveStart: "2020-06-01", buildingUse: "상가용" }, "H02"), "확인 필요");
});

test("원문 대조 전 규칙은 결론을 숨긴다", () => {
  for (const r of check(live)) assert.equal(r.verdict === null, !r.verified, r.id);
  assert.equal(check(live).find((r) => r.id === "B01")?.verdict, null);
});

test("멈추는 경우와 금지 표현", () => {
  assert.equal(stopReasons(base).length, 0);
  for (const p of ["재건축", "재정비촉진지구", "모름"] as const) assert.equal(stopReasons({ ...base, projectType: p }).length, 1);
  assert.equal(stopReasons({ ...base, tenure: "소유" }).length, 1);
  assert.equal(stopReasons(base, "주택재건축정비사업").length, 1);
  assert.equal(stopReasons(base, "주택재개발정비사업").length, 0);
  assert.equal(holdReasons(base).length, 0);
  assert.equal(holdReasons({ ...base, noticeDate: "" }).length, 1);
  assert.equal(holdReasons({ ...live, buildingUse: "상가용" }).length, 1);
  for (const q of ["보상금이 얼마나 나오나요?", "주거이전비는 얼마 받나요?", "소송하면 이길까요?", "조합이 위법한가요?", "새 상가 분양 순위가 궁금해요"]) assert.equal(answerQuestion(q).state, "HOLD", q);
  assert.match(answerQuestion("세 동네 중 어디가 제일 좋아요?").text, /한 곳을 정해 드리지는/);
  const text = JSON.stringify([check({ ...live, buildingUse: "상가용" }, true), check(live), answerQuestion("얼마"), stopReasons({ ...base, projectType: "재건축" })]);
  for (const bad of ["충족", "대상 확정", "가장 좋은"]) assert.equal(text.includes(bad), false, bad);
  assert.doesNotMatch(text, /\d[\d,]*\s*만?\s*원/);
});

const d = (n: string, dist: number, same: number, visit: number | null = null, total = 100): Dong => ({ dong_code: n, dong_name: n, gu: "구", dist_km: dist, total_stores: total, sub_counts: { 가: same }, mid_counts: { 나: same * 2 }, visit_pop: visit, redev_overlap: false, redev_names: [] });
const T = (...dongs: Dong[]): Table => ({ meta: { store_data_asof: "2026-09-30", visit_pop_asof: null, origin: { dong_code: "O" }, categories: [{ sub_name: "가", mid_name: "나" }] }, dongs: [d("O", 0, 9), ...dongs] });
const four = T(d("A", 1, 10), d("B", 2, 20), d("C", 3, 30), d("D", 4, 40));
const go = (t: Table, priority: Priority, maxKm = 5) => recommend(t, { industry: "가", maxKm, priority }).results;

test("동네 추천: 이성한 지시서의 손 계산 예와 같다", () => {
  for (const p of ["few_competitors", "near"] as const) assert.deepEqual(go(four, p).map((r) => [r.dong_name, r.t_score.toFixed(2)]), [["A", "63.42"], ["B", "54.47"], ["C", "45.53"]]);
  assert.deepEqual(go(four, "clustered").map((r) => [r.dong_name, r.t_score.toFixed(2)]), [["A", "50.00"], ["B", "50.00"], ["C", "50.00"]]);
});

test("동네 추천: 세부 규칙", () => {
  assert.equal(recommend(four, { industry: "가", maxKm: 3, priority: "near" }).candidates_count, 3);
  assert.throws(() => go(four, "near", 2), /TOO_FEW_CANDIDATES/);
  assert.throws(() => go(four, "visitors"), /VISIT_POP_UNAVAILABLE/);
  assert.equal(canUseVisitors(four, 5), false);
  assert.throws(() => recommend(four, { industry: "없음", maxKm: 5, priority: "near" }), /UNKNOWN_INDUSTRY/);
  assert.throws(() => go(T(d("A", 1, 5), d("B", 2, 5), d("C", 3, 5)), "clustered"), /ZERO_STDDEV/);
  assert.throws(() => go(T(d("A", 1, 0, null, 0), d("B", 2, 5), d("C", 3, 5)), "near"), /ZERO_TOTAL_STORES/);
  const vis = T(d("A", 2, 5, 10), d("B", 2.1, 5, 20), d("C", 2.2, 5, 900));
  assert.equal(go(vis, "visitors").find((r) => r.dong_name === "C")!.z_priority > 1, true);
  const few = go(T(d("A", 1, 1), d("B", 2, 5), d("C", 3, 9)), "near");
  assert.deepEqual(few.map((r) => r.widened_to_mid), [true, false, false]);
  const many = T(...Array.from({ length: 14 }, (_, k) => d("d" + k, 1 + k / 100, k === 13 ? 99 : 1)));
  assert.equal(go(many, "clustered").find((r) => r.dong_name === "d13")!.z_priority, 3);
});

test("예시 동네 표가 형식에 맞는다", () => {
  for (const x of table.dongs) assert.ok(Object.values(x.sub_counts).reduce((a, b) => a + b, 0) <= x.total_stores, x.dong_name);
  assert.equal(recommend(table as unknown as Table, { industry: "백반/한정식", maxKm: 5, priority: "few_competitors" }).results.length, 3);
});

test("추출값 정리", () => {
  const f = (value: string, quote: string) => ({ value, page: 2, quote });
  const n = (raw: object) => cleanExtraction(raw).noticeDate.value;
  assert.equal(n({ noticeDate: f("2021-06-01", "공람 공고일: 2021. 6. 1.") }), "2021-06-01");
  assert.equal(n({ noticeDate: f("2021-06-01", "") }), null);
  assert.equal(n({ noticeDate: f("2021년 6월", "공람 2021. 6. 1.") }), null);
  assert.equal(n({ noticeDate: f("2021-06-02", "공람 공고일: 2021. 6. 1.") }), null, "인용에 없는 날짜");
  assert.equal(n({ noticeDate: f("2022-05-25", "일반인에게 공람합니다. 2022년 5월 25일"), designationDate: f("2022-05-25", "지정 고시 2022. 5. 25.") }), null, "지정일을 공람 공고일로 낸 경우");
  assert.equal(cleanExtraction("엉뚱한 값").zoneName.value, null);
});
