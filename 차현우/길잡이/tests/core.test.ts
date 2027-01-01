import { type Case, type Got, noFit, pickCases, unsure } from "../lib/cases.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { addMonths, answerQuestion, check, holdReasons, stopReasons, type Input } from "../lib/rules.ts";
import { canUseVisitors, recommend, type Dong, type Priority, type Table } from "../lib/recommend.ts";
import { cleanExtraction, cleanPapers, fromText } from "../lib/extract.ts";
import { termsIn } from "../lib/terms.ts";
import { mixupsFor } from "../lib/mixups.ts";
import { revive, initial, badDate, keepPast, isHomeZone, stageOf, STAGES, gather, demo } from "../lib/state.ts";
import { applies, firstGap, nextScreen } from "../lib/flow.ts";
import { landUrl } from "../lib/land.ts";
import { findZone } from "../lib/zone.ts";
import rulesJson from "../data/rules.json" with { type: "json" };
import stages from "../data/stages.json" with { type: "json" };
import industries from "../data/industries.json" with { type: "json" };
import table from "../data/dong_table.json" with { type: "json" };

const base: Input = { projectType: "재개발", tenure: "임차", industry: "백반/한정식", permitNeed: "필요", startDate: "2019-03-02", takeover: "아니오", registered: "예", regDate: "2019-03-02", permit: "있음", permitDate: "2019-02-20", buildingUse: "상가용", unlicensed: "아니오", old1989: "아니오", operating: "영업 중", noticeDate: "2021-06-01" };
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
  for (const takeover of ["예", "모름", ""] as const) assert.equal(v({ ...base, takeover }, "B01"), "확인 필요", `인수·상속 ${takeover}`);
  assert.equal(v({ ...base, regDate: "2020-01-01" }, "B02"), "확인 필요");
  assert.equal(v({ ...base, permit: "없음" }, "B03"), "확인 필요");
  assert.equal(v({ ...base, permitNeed: "모름" }, "B03"), "확인 필요");
  assert.equal(v({ ...base, buildingUse: "주거용" }, "B04"), "확인 필요");
  assert.equal(v({ ...base, operating: "휴업 중" }, "B05"), "확인 필요");
  assert.deepEqual(check(base, true).map((r) => r.id), ["B01", "B02", "B03", "B04", "B05"]);
});

test("2012년 8월 2일 전에 공람한 구역은 결론 내지 않는다", () => {
  const old = { ...base, startDate: "2008-01-01", regDate: "2008-01-01", permitDate: "2008-01-01" };
  for (const id of ["B01", "B03", "B04"]) {
    assert.equal(v({ ...old, noticeDate: "2012-08-01" }, id), "확인 필요", id);
    assert.equal(v({ ...old, noticeDate: "2012-08-02" }, id), "맞을 수 있음", id);
  }
});

test("빈 답을 답한 것처럼 쓰지 않는다", () => {
  const none: Input = { projectType: "재개발", tenure: "임차", industry: "", permitNeed: "필요", startDate: "", takeover: "", registered: "", regDate: "", permit: "", permitDate: "", buildingUse: "", unlicensed: "", old1989: "", operating: "", noticeDate: "" };
  const all = check(none, true);
  assert.equal(all.length, 5);
  for (const r of all) assert.equal(r.verdict, "확인 필요", r.id);
});

test("규칙표 v0.1: 등록, 신고일, 무허가 건물", () => {
  const no = { registered: "아니오", regDate: "" } as const;
  assert.equal(v({ ...base, ...no }, "B02"), "확인 필요");
  assert.equal(v({ ...base, permitDate: "2021-05-31" }, "B03"), "맞을 수 있음");
  assert.equal(v({ ...base, permitDate: "2021-06-01" }, "B03"), "확인 필요");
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

test("규칙표 v1.6: 넘겨받은 가게는 전 주인의 날짜로 결론 내지 않는다", () => {
  const why = (i: Input, id: string) => check(i, true).find((r) => r.id === id)!.why;
  const bad = { ...base, unlicensed: "예" as const };
  for (const takeover of ["예", "모름", ""] as const) {
    assert.equal(v({ ...base, takeover }, "B03"), "확인 필요", takeover);
    assert.equal(v({ ...base, takeover, permitNeed: "불필요" }, "B03"), "맞을 수 있음", takeover);
    assert.equal(v({ ...base, takeover }, "B04"), "맞을 수 있음", takeover);
    assert.equal(v({ ...bad, takeover }, "B04"), "확인 필요", takeover);
    assert.equal(v({ ...bad, takeover, registered: "아니오", regDate: "" }, "B04"), "확인 필요", takeover);
  }
  assert.match(why({ ...base, takeover: "예" }, "B03"), /식품위생법 제39조/);
  assert.match(why(bad, "B04"), /물건을 쌓아 두면 안 되는 곳/);
  assert.match(why({ ...base, noticeDate: "2012-08-01" }, "B01"), /사업시행계획인가 고시일/);
});

test("규칙표 v1.7: 상가와 주택이 함께인 건물, 빌린 가게인지 모름, 대략만 아는 날짜", () => {
  assert.equal(v({ ...base, buildingUse: "상가와 주거 함께" }, "B04"), "확인 필요");
  assert.match(stopReasons({ ...base, tenure: "모름" })[0], /임대차계약서/);
  assert.equal(v({ ...base, startDate: "", unknown: ["startDate"] }, "B01"), "확인 필요");
  assert.equal(v({ ...base, permitDate: "", unknown: ["permitDate"] }, "B03"), "확인 필요");
});

test("1989년 예외: 그 뒤에 생겼다고 답한 경우에만 맞지 않을 수 있음", () => {
  for (const [old1989, want] of [["아니오", "맞지 않을 수 있음"], ["예", "확인 필요"], ["모름", "확인 필요"], ["", "확인 필요"]] as const) {
    const shop = { ...base, unlicensed: "예" as const, old1989 };
    assert.equal(v({ ...shop, regDate: "2020-06-02" }, "B04"), want);
    assert.equal(v({ ...shop, registered: "아니오", regDate: "" }, "B04"), want);
  }
});

test("문서에 적힌 서류: 원문에 이름이 있는 것만 한 번씩", () => {
  const p = (name: unknown, quote: unknown) => ({ name, quote, page: 1 });
  assert.deepEqual(cleanPapers({ papers: [p("임대차 계약서", "낼 서류: 임대차계약서"), p("임대차계약서", "임대차계약서"), p("인감증명서", "신분증"), p(1, null), null] }).map((x) => x.name), ["임대차 계약서"]);
  for (const raw of [null, "x", {}, { papers: "x" }]) assert.deepEqual(cleanPapers(raw), []);
});

test("구역 확인: 아는 주소만 말한다", () => {
  for (const a of ["해운대구 중동 785-8", "부산광역시 해운대구 중동 785-8번지", "중1동 785-8", "부산 해운대구 좌동순환로468번길 71-12 1층", "좌동순환로 468번길 71-12", "해운대구중동727-1"]) assert.equal(findZone(a).side, "in", a);
  assert.equal(findZone("부산 해운대구 중동 1516-5").side, "out");
  assert.deepEqual(findZone("중동 1516-5").nearby, ["중동6"]);
  assert.equal(findZone("중동 797-5").side, "edge");
  // 건물 번호 없이 길 이름만 적으면 큰길의 다른 건물로 읽지 않습니다.
  for (const a of ["좌동순환로468번길", "좌동순환로 468번길 지하1층", "해운대구 달맞이길 65번길"]) assert.equal(findZone(a).side, "unknown", a);
  for (const a of ["경기 부천시 중동 785-8", "부천시중동785-8", "중동 785", "중동", "중동 9999", "수영구 광안동 539-1", ""]) assert.equal(findZone(a).side, "unknown", a);
  assert.ok(findZone("부산 수영구 광안동 539-1").nearby.includes("광안3"));
  assert.ok(findZone("해운대구 우1동 100").nearby.includes("우동3"));
  assert.deepEqual(findZone("경기 부천시 중동 785-8").nearby, []);
});

test("동네 추천: 학생이 많은 곳", () => {
  assert.equal(go(four, "students").find((r) => r.dong_name === "A")!.z_priority < 0, true);
  const r = recommend(table as unknown as Table, { industry: "김밥/만두/분식", maxKm: 5, priority: "students" });
  assert.equal(r.results.length, 3);
  assert.equal(table.dongs.find((x) => x.dong_name === "중1동")!.schools.students, 4066);
});

test("동네 추천: 방문인구는 62개 동에 있고, 빈 동이 있으면 멈춘다", () => {
  const real = table as unknown as Table;
  const cafe = (t: Table, maxKm: number) => recommend(t, { industry: "카페", maxKm, priority: "visitors" });
  assert.equal(real.dongs.length, 62);
  assert.ok(real.dongs.every((d) => d.visit_pop! > 0));
  for (const km of [2, 3, 5, 8]) assert.equal(cafe(real, km).results.length, 3);
  const far = real.dongs.find((d) => d.dist_km > 5 && d.dist_km <= 8)!;
  const gap = { ...real, dongs: real.dongs.map((d) => (d === far ? { ...d, visit_pop: null } : d)) };
  assert.equal(cafe(gap, 5).results.length, 3);
  assert.throws(() => cafe(gap, 8), /VISIT_POP_UNAVAILABLE/);
});

test("헷갈리는 절차는 맞는 사람에게만", () => {
  const at = (where: string, p: Partial<Input> = {}) => mixupsFor(where, { ...base, ...p }).map((m) => m.n);
  const permit = "4. 신고와 건물 확인";
  assert.deepEqual(at(permit), [1, 2]);
  const smoke = industries.items.find((x) => x.big === "소매" && x.permit === "필요")!.small;
  assert.deepEqual(at(permit, { industry: smoke }), [2]);
  assert.deepEqual(at(permit, { industry: "슈퍼마켓", permitNeed: "모름" }), []);
  assert.deepEqual(at("6. 문서 확인"), [9]);
  assert.deepEqual(at("7. 결과: 가게를 비울 때"), [3]);
  assert.deepEqual(at("7. 결과: 이전한 뒤"), [4]);
  assert.deepEqual(at("7. 결과: 관리처분계획인가·이주"), [5, 6, 7, 8, 11, 12, 13, 14]);
});

test("어려운 말 풀이: 원문에 나온 말만", () => {
  const t = (s: string) => termsIn(s).map((x) => x.term);
  assert.deepEqual(t("중동5 재개발 정비계획 결정 및 정비구역 지정고시"), ["정비구역", "정비계획", "지정 고시"]);
  assert.deepEqual(t("사업시행인가일부터 4년 이내"), ["사업시행계획인가"]);
  assert.deepEqual(t("공람공고일: 2024. 3. 15."), ["주민공람 공고일"]);
  assert.deepEqual(t("관리처분계획 공람 공고일 2023. 5. 1."), ["관리처분계획"]);
  assert.deepEqual(t("임대차계약서, 사업자등록증"), []);
});

test("화면 순서: 지금 답에 필요한 질문만 묻는다", () => {
  const at = (input: Partial<Input>, p: object = {}) => ({ ...initial, ...p, input: { ...base, ...input } });
  assert.equal(nextScreen("addr", at({}, { side: "in" })), "zone");
  assert.equal(nextScreen("zone", at({}, { side: "in" })), "paper");
  assert.equal(nextScreen("addr", at({ projectType: "" })), "project");
  // 점검할 수 없는 답은 바로 멈춤 화면으로 갑니다.
  assert.equal(nextScreen("project", at({ projectType: "기타" })), "stop");
  assert.equal(nextScreen("tenure", at({ tenure: "소유" })), "stop");
  assert.equal(nextScreen("zonename", at({}, { zoneName: "가나 재건축구역" })), "stop");
  // 신고가 필요 없는 업종, 사업자등록 안 함
  assert.equal(nextScreen("operating", at({ permitNeed: "불필요" })), "use");
  assert.equal(nextScreen("registered", at({ registered: "아니오" })), "operating");
  assert.equal(nextScreen("unlicensed", at({ unlicensed: "아니오" })), "answers");
  assert.equal(nextScreen("unlicensed", at({ unlicensed: "예" })), "old1989");
  assert.ok(!applies("industry", at({ tenure: "" })));
});

test("결과 전에 빠진 답을 찾는다. 날짜 모름은 답한 것이다", () => {
  const done = { ...initial, approved: true, input: { ...base } };
  assert.equal(firstGap(done), "");
  assert.equal(firstGap({ ...done, approved: false, input: { ...base, noticeDate: "" } }), "date");
  assert.equal(firstGap({ ...done, input: { ...base, startDate: "", unknown: ["startDate"] } }), "");
  assert.equal(firstGap({ ...done, input: { ...base, startDate: "" } }), "startDate");
  assert.equal(firstGap({ ...done, input: { ...base, permitNeed: "불필요", permit: "" } }), "");
});

test("예전 화면 번호로 저장한 기록도 읽는다", () => {
  const { trail, side, ...saved } = initial;
  const old = { ...saved, step: 6, input: { ...base, projectType: "재건축", livesIn: "예" } };
  const s = revive(old)!;
  assert.deepEqual([s.trail, s.side, s.input.projectType, "step" in s], [[], "", "기타", false]);
  assert.equal(revive(null), null);
});

test("규칙 버전이 바뀌어도 예전 결과를 남긴다", () => {
  const p = (rules: string, verdict: string) => ({ rules, date: "2026-12-30", noticeDate: "", sample: false, results: [{ title: "가", verdict }] });
  const one = keepPast([], p("v1.0", "확인 필요"));
  assert.deepEqual(keepPast(one, p("v1.0", "맞을 수 있음")).map((x) => x.results[0].verdict), ["맞을 수 있음"]);
  assert.deepEqual(keepPast(one, p("v1.1", "맞을 수 있음")).map((x) => [x.rules, x.results[0].verdict]), [["v1.0", "확인 필요"], ["v1.1", "맞을 수 있음"]]);
});

test("네이버부동산 주소", () => {
  assert.match(landUrl(35.169, 129.178), /center=3ALYlO-2z9rZS&zoom=15&tradeTypes=B2&realEstateTypes=D02$/);
});

test("원문 확인이 아닌 규칙은 결론을 숨긴다", () => {
  assert.ok(check(base, false).every((r) => r.verdict !== null));
  const b01 = rulesJson.rules[0], before = b01.status;
  b01.status = "대조 전";
  try {
    assert.equal(check(base, false)[0].verdict, null);
    assert.notEqual(check(base, true)[0].verdict, null);
  } finally { b01.status = before; }
});

test("멈추는 경우와 금지 표현", () => {
  assert.equal(stopReasons(base).length, 0);
  for (const p of ["기타", "재정비촉진지구", "모름"] as const) assert.equal(stopReasons({ ...base, projectType: p }).length, 1);
  assert.equal(stopReasons({ ...base, tenure: "소유" }).length, 1);
  assert.equal(stopReasons(base, "주택재건축정비사업").length, 1);
  for (const [name, want] of [["소규모재개발사업", /소규모 정비사업/], ["가로주택정비사업", /공공인지 조합인지/]] as const) {
    const kind = fromText(`중동 ${name} 조합설립인가 고시`).extraction.projectType.value;
    assert.equal(kind, name);
    assert.match(stopReasons(base, kind!)[0], want);
  }
  const short = cleanExtraction({ projectType: { value: "재개발사업", quote: "중동 소규모재개발사업 고시" } });
  assert.equal(short.projectType.value, "소규모재개발사업");
  assert.match(stopReasons(base, "주택재건축정비사업")[0], /재개발 사업만 점검합니다/);
  assert.match(stopReasons(base, "재개발사업", "가상3 재정비촉진지구")[0], /재개발과 기준이 다를 수 있고, 기준이 되는 공람도/);
  assert.equal(stopReasons(base, "주택재개발정비사업").length, 0);
  assert.equal(stopReasons(base, "재개발사업", "시민공원주변 재정비촉진지구").length, 1);
  assert.doesNotMatch(answerQuestion("주거이전비는 얼마 받나요?").text, /영업보상|감정평가/);
  assert.equal(holdReasons(base).length, 0);
  assert.equal(holdReasons({ ...base, noticeDate: "" }).length, 1);
  for (const q of ["보상금이 얼마나 나오나요?", "주거이전비는 얼마 받나요?", "소송하면 이길까요?", "조합이 위법한가요?", "새 상가 분양 순위가 궁금해요"]) assert.equal(answerQuestion(q).state, "HOLD", q);
  assert.match(answerQuestion("세 동네 중 어디가 제일 좋아요?").text, /한 곳을 정해 드리지는/);
  const text = JSON.stringify([check({ ...base, buildingUse: "주거용" }, true), check(base), answerQuestion("얼마"), stopReasons({ ...base, projectType: "기타" })]);
  for (const bad of ["충족", "대상 확정", "가장 좋은"]) assert.equal(text.includes(bad), false, bad);
  assert.doesNotMatch(text, /\d[\d,]*\s*만?\s*원/);
});

const d = (n: string, dist: number, same: number, visit: number | null = null, total = 100): Dong => ({ dong_code: n, dong_name: n, gu: "구", lat: 0, lng: 0, dist_km: dist, total_stores: total, sub_counts: { 가: same }, mid_counts: { 나: same * 2 }, visit_pop: visit, schools: { count: 1, students: same * 100 }, redev_overlap: false, redev_names: [] });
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

test("문서의 단계 이름과 구역 이름", () => {
  for (const [from, to] of [["주민공람", "주민공람"], ["정비계획 수립 단계 (주민공람)", "주민공람"], ["정비구역 지정", "정비구역 지정"], ["정비구역 변경지정", ""], ["재정비촉진계획 변경", ""], ["사업시행인가", "사업시행계획인가"], ["사업시행계획인가", "사업시행계획인가"], ["관리처분인가", "관리처분계획인가"], ["관리처분계획인가 신청", ""], ["사업시행계획 공람", ""], ["", ""]]) assert.equal(stageOf(from), to, from);
  for (const x of STAGES) assert.equal(stageOf(x), x);
  for (const g of stages.guides) for (const x of g.stages) assert.ok(STAGES.includes(x), x);
  for (const z of ["중동5 재개발 정비구역", "중동5구역 재개발사업", "중동제5구역"]) assert.ok(isHomeZone(z), z);
  for (const z of ["중동6구역", "중동51구역", "광안6재개발 정비구역"]) assert.ok(!isHomeZone(z), z);
  assert.ok(badDate("0201-04-01") && badDate("2098-01-01") && !badDate("2021-06-01"));
});

test("실제 동네 표: 기획안의 숫자와 형식", () => {
  const sum = table.dongs.filter((x) => x.gu === "해운대구").reduce((a, x) => a + x.sub_counts["백반/한정식"], 0);
  assert.equal(sum, 1049);
  assert.equal(table.dongs.length, 62);
  const redev = (n: string) => table.dongs.find((x) => x.gu === "금정구" && x.dong_name === n)!;
  for (const n of ["서1동", "서3동"]) assert.ok(redev(n).redev_overlap && (redev(n).redev_names as string[]).includes("서금사재정비촉진6"), n);
  assert.equal(redev("서2동").redev_overlap, null); // 걸치는지 모르면 "없음"이라고 하지 않음
  assert.deepEqual(table.meta.categories.map((c) => c.sub_name).sort(), industries.items.map((x) => x.small).sort());
  assert.ok(table.dongs.some((x) => x.dong_code === table.meta.origin.dong_code));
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

test("송성민 검수 기록 2장의 경계 날짜 (공람 공고일 2024-03-15)", () => {
  const shop = { ...base, noticeDate: "2024-03-15" };
  const cases: [Input, string, string][] = [
    [{ ...shop, startDate: "2024-03-14" }, "B01", "맞을 수 있음"],
    [{ ...shop, startDate: "2024-03-15" }, "B01", "맞지 않을 수 있음"],
    [{ ...shop, permitDate: "2024-03-14" }, "B03", "맞을 수 있음"],
    [{ ...shop, permitDate: "2024-03-15" }, "B03", "확인 필요"],
    [{ ...shop, unlicensed: "예", regDate: "2023-03-15" }, "B04", "맞을 수 있음"],
    [{ ...shop, unlicensed: "예", regDate: "2023-03-16" }, "B04", "맞지 않을 수 있음"],
    [{ ...shop, operating: "폐업" }, "B05", "확인 필요"],
    [{ ...shop, operating: "휴업 중" }, "B05", "확인 필요"],
  ];
  for (const [i, id, want] of cases) assert.equal(v(i, id), want, id);
});

test("추출값 정리: 실제 문서의 날짜 적는 방식과 헷갈리는 날짜", () => {
  const f = (value: string, quote: string) => ({ value, page: 1, quote });
  const n = (value: string, quote: string, stage = "", designation = "") => cleanExtraction({ noticeDate: f(value, quote), stage: f("단계", stage), designationDate: f(designation, designation) }).noticeDate.value;
  // 전태환 정답표 D04, D05, D10: 날짜 인용에 "공람"이 없습니다
  assert.equal(n("2025-11-12", "2025년 11월 12일", "주민공람 및 주민설명회 개최 공고"), "2025-11-12");
  assert.equal(n("2026-04-01", "2026년 4월 1일", "하단4 재개발사업 정비계획 결정 및 정비구역 지정(안) 공람 공고"), "2026-04-01");
  assert.equal(n("2026-03-11", "2026년 3월 11일", "주례2-2 재개발사업 정비구역 지정 및 정비계획 결정(안) 주민설명회 개최 및 주민공람·공고"), "2026-03-11");
  // D01, D06: 지정·인가 고시문의 날짜는 공람 공고일이 아닙니다
  assert.equal(n("2022-05-25", "2022년 5월 25일", "중동5 재개발 정비계획 결정 및 정비구역 지정 고시"), null);
  assert.equal(n("2025-08-22", "사업시행계획인가일 2025. 8. 22.", "중동5구역 재개발사업 사업시행계획인가 고시"), null);
  assert.equal(n("2025-11-14", "공람기간: 2025. 11. 14.(금) ~ 2025. 12. 15.(월)", "주민공람 공고"), null);
  assert.equal(n("2023-05-01", "관리처분계획 공람 공고일 2023. 5. 1."), null);
  assert.equal(n("2023-05-01", "2023. 5. 1.", "관리처분계획 공람 공고"), null);
  assert.equal(n("2023-05-01", "2023. 5. 1.", "정비구역 변경지정(안) 주민공람 공고"), null);
  const both = "주민공람 공고일(2026년 3월 16일)은 정비구역 지정고시일(2025년 11월 20일)과 서로 다른 날짜입니다.";
  assert.equal(n("2026-03-16", both), "2026-03-16");
  assert.equal(n("2025-11-20", both), null);
  assert.equal(n("2026-11-16", both), null, "여러 날짜를 섞은 값");
  assert.equal(n("2021-02-31", "공람 공고일 2021. 2. 31."), null, "달력에 없는 날짜");
  const zone = (value: string, quote: string) => cleanExtraction({ zoneName: f(value, quote) }).zoneName.value;
  assert.equal(zone("중동5구역 재개발사업", "나. 명 칭 : 중동5구역 재개발사업"), "중동5구역 재개발사업");
  assert.equal(zone("보상금 지급 대상", "중동5 재개발 정비구역"), null);
});

test("기기에서 읽은 글: 가상 문서의 글에서 규칙으로 찾는다", () => {
  const read = (id: string) => fromText(JSON.parse(readFileSync(new URL(`../../../전태환/길잡이/시험/문서/쪽별글/${id}.json`, import.meta.url), "utf8")).쪽.map((x: { 글: string }) => x.글).join("\n")).extraction;
  const v1 = read("V01");
  assert.deepEqual([v1.zoneName.value, v1.noticeDate.value, v1.designationDate.value, stageOf(v1.stage.value!), v1.projectType.value], ["가상1구역", "2024-03-15", "2024-09-12", "조합설립인가", "재개발사업"]);
  assert.equal(read("V03").noticeDate.value, null, "지정일만 있는 문서");
  assert.match(read("V05").projectType.value!, /재건축/);
  assert.match(read("V06").projectType.value!, /촉진/);
  const n = (t: string) => fromText(t).extraction.noticeDate.value;
  assert.equal(n("주민공람 공고일:\n2024. 3. 15."), "2024-03-15");
  assert.equal(n("공람 공고일 2024. 3. 15.\n공람 공고일 2024. 3. 16."), null, "서로 다른 날짜");
  // 전태환의 샘플 1을 PaddleOCR로 읽은 글
  const s1 = "정비계획 수립을 위한 주민공람 공고\n구역명  푸른시 중앙동 제3구역 주택재개발정비사업\n주민공람 공고일(기준일): 2026년 3월 16일\n공람 기간  2026년 3월 16일 ~2026년 4월 15일 (30일간)\n정비구역 지정고시일  2025년 11월 20일 (주민공람 공고일과 다른 날짜임에 유의)\n2026년3월16일";
  assert.equal(n(s1), "2026-03-16");
  assert.equal(fromText(s1).extraction.zoneName.value, "푸른시 중앙동 제3구역 주택재개발정비사업");
  assert.equal(n("관리처분계획 공람 공고일 2024. 3. 15."), null);
  assert.equal(n("하단4 재개발사업 정비구역 지정(안) 공람 공고\n2026년 4월 1일"), "2026-04-01");
  assert.equal(n("공람기간 2024. 3. 15. ~ 2024. 4. 15."), null);
  const body = fromText("가상1구역 재개발사업 안내문\n재건축사업에는 이 규정을 적용하지 않습니다.\n제출 서류\n1. 임대차 계약서 2. 신분증");
  assert.equal(body.extraction.projectType.value, "재개발사업");
  assert.deepEqual(body.papers.map((x) => x.name), ["임대차계약서", "신분증"]);
  assert.deepEqual(fromText("임대차계약서를 미리 챙겨 두세요").papers, []);
  assert.deepEqual(fromText("").papers, []);
});

test("가상 고시문의 인용은 모두 문서에 그대로 있고, 답은 한 장으로 모인다", () => {
  const doc = JSON.parse(readFileSync(new URL("../data/sample_doc.json", import.meta.url), "utf8"));
  for (const f of [...Object.values(doc.extraction), ...doc.papers] as { page: number; quote: string }[]) assert.ok(doc.pages[f.page - 1].includes(f.quote), f.quote);
  assert.deepEqual(gather(initial), []);
  const s = { ...initial, approved: true, zoneName: "가상1구역", stage: "이주", docs: [{ name: "가", source: "예시" as const, model: null, extraction: doc.extraction }], input: { ...initial.input, projectType: "재개발" as const, industry: "카페", noticeDate: "2021-06-01" } };
  assert.deepEqual(gather(s), [["사업", "재개발, 가상1구역, 이주"], ["가게", "카페"], ["문서", "가"], ["공람 공고일", "2021-06-01 (시연용 가상 날짜)"]]);
  assert.deepEqual(gather({ ...s, docs: [], input: { ...s.input, noticeDate: "" } }).slice(2), [["문서", "직접 적음"], ["공람 공고일", "모름"]]);
});

test("발표용 답은 문서 화면까지 빠짐없이 채워져 있고 요건 다섯 개가 모두 맞을 수 있음이다", () => {
  assert.deepEqual(demo.trail, []);
  // 날짜 화면만 남아 있습니다.
  assert.equal(firstGap(demo), "date");
  assert.deepEqual(check({ ...demo.input, noticeDate: "2021-06-01" }, true).map((r) => r.verdict), Array(5).fill("맞을 수 있음"));
});

const ruling = (case_no: string, issue: string, x: Partial<Case> = {}): Case => ({ row_no: case_no, case_no, issue, project: "재개발", right: "빌려서 장사", opponent: "사업시행자(조합 등)", favors: "세입자 쪽", opposite: "", grade: "보조", point: "", who: "", court: "대법원", decided_on: "2020-01-01", url: "", result: "", status: "", quote: "", caution: "", ...x });
const nos = (p: ReturnType<typeof pickCases>) => [p.similar.map((x) => x.row_no), p.opposite?.row_no, p.more.map((x) => x.row_no)];

test("판례: 보상금을 맡기기 전과 뒤를 섞지 않고, 재건축의 비우기 판결은 쓰지 않는다", () => {
  const rows = [
    ruling("1다1", "가. 보상 전 비우기", { project: "재건축", favors: "상대방 쪽", opposite: "2다2" }),
    ruling("2다2", "가. 보상 전 비우기", { project: "도시환경정비", opposite: "1다1, 3다3" }),
    ruling("3다3", "나. 재결·공탁 뒤 비우기", { favors: "상대방 쪽", opposite: "2다2(보상 전)" }),
    ruling("1다1-2", "그 밖", { case_no: "1다1", project: "재건축", favors: "다시 재판" }), // 같은 판결의 다른 쟁점은 반대 결론이 아닙니다.
  ];
  assert.deepEqual(nos(pickCases({ issue: "가" }, rows)), [["2다2"], "3다3", []]);
  assert.deepEqual(nos(pickCases({ issue: "나" }, rows)), [["3다3"], "2다2", []]);
  assert.deepEqual(nos(pickCases({ issue: "그" }, rows)), [["1다1-2"], undefined, []]);
  assert.match(pickCases({ issue: "그" }, rows).similar[0].diff, /재건축/);
  assert.deepEqual(pickCases({ issue: "가" }, []), { similar: [], opposite: null, more: [] });
  for (const [r, d] of [["", ""], ["모르겠어요", ""], ["받았어요", ""], ["받았어요", "모르겠어요"]] as [Got, Got][]) assert.ok(unsure(r, d));
  for (const [r, d] of [["아니에요", ""], ["받았어요", "아니에요"], ["받았어요", "받았어요"]] as [Got, Got][]) assert.equal(unsure(r, d), "");
  for (const x of [{ projectType: "", tenure: "" }, { projectType: "재개발", tenure: "임차" }, { projectType: "재개발", tenure: "소유" }] as const) assert.equal(noFit(x), "");
  for (const x of [{ projectType: "모름", tenure: "임차" }, { projectType: "기타", tenure: "" }, { projectType: "", tenure: "모름" }] as const) assert.ok(noFit(x));
});

test("판례: 세 건이 넘으면 나머지도 빠짐없이 돌려주고, 건물 주인과 세입자의 판결을 가려 준다", () => {
  const lord = { opponent: "건물주", project: "정비사업 아님" };
  const many = [1, 2, 3, 4, 5].map((n) => ruling(`${n}다${n}`, "다. 건물주의 갱신·권리금", { ...lord, ...(n === 5 && { favors: "상대방 쪽", who: "건물주가 가게를 비우라고 요구" }), ...(n === 1 && { opposite: "5다5" }) }));
  assert.deepEqual(nos(pickCases({ issue: "다", owner: false }, many)), [["1다1", "2다2", "3다3"], "5다5", ["4다4"]]);
  const vacate = pickCases({ issue: "다", owner: false, vacate: true, foe: "건물주" }, many);
  assert.deepEqual(nos(vacate), [["5다5", "1다1", "2다2"], undefined, ["3다3", "4다4"]]);
  assert.deepEqual([vacate.similar[0].same, vacate.similar[0].diff], ["빌려서 장사함, 건물주와 다툼", "재개발이 아닌 일반 상가 사건"]);
  // 결과가 다른 판결이 가까운 3건에 들 만해도 따로 보여 줍니다.
  assert.deepEqual(nos(pickCases({ issue: "다", owner: false }, [many[0], many[4]])), [["1다1"], "5다5", []]);
  assert.equal(pickCases({ issue: "다" }, [ruling("1다1", "다. 건물주의 갱신·권리금", { caution: "지은 사람의 사건(1차선별의 등급은 다시 볼 필요). 옛 법. 통합표의 가 쟁점을 볼 것" })]).similar[0].diff, "지은 사람의 사건. 옛 법");
  // 상대방은 답한 것만 견줍니다.
  const foe = (x?: "조합" | "건물주") => { const r = pickCases({ issue: "다", foe: x }, [many[1]]).similar[0]; return [r.same, r.diff]; };
  assert.deepEqual([foe(), foe("건물주"), foe("조합")], [["", "재개발이 아닌 일반 상가 사건"], ["건물주와 다툼", "재개발이 아닌 일반 상가 사건"], ["", "재개발이 아닌 일반 상가 사건. 이 판결은 건물주와 다툼"]]);
  const see = [ruling("6다6", "그 밖", { ...lord, opposite: "함께 볼 판결: 8다8" }), ruling("7다7", "그 밖", { grade: "참고", right: "빌려서 거주" }), ruling("8다8", "그 밖", { grade: "참고", right: "소유(현금청산)", favors: "상대방 쪽" })];
  assert.deepEqual(nos(pickCases({ issue: "그", owner: false }, see)), [["6다6"], undefined, ["7다7", "8다8"]]);
  assert.deepEqual(nos(pickCases({ issue: "그", owner: true }, see)), [["8다8"], undefined, ["7다7"]]);
  // 집에 사는 사람의 사건은 가게 판례가 없어도 앞자리에 오지 않고, 결과가 다른 판례로도 쓰지 않습니다.
  const homes = [ruling("1다1", "나. 재결·공탁 뒤 비우기", { opposite: "2다2", favors: "상대방 쪽" }), ruling("2다2", "나. 재결·공탁 뒤 비우기", { grade: "참고", right: "소유(거주)" })];
  for (const owner of [true, false]) assert.deepEqual(nos(pickCases({ issue: "나", owner }, homes)), [["1다1"], undefined, ["2다2"]]);
  assert.deepEqual(nos(pickCases({ issue: "나" }, homes.slice(1))), [[], undefined, ["2다2"]]);
  assert.match(pickCases({ issue: "나", owner: false }, homes).more[0].diff, /^가게가 아니라 집에 사는 사람의 사건/);
  // "함께 볼 판결"은 결론이 다른 판례로 쓰지 않습니다.
  assert.equal(pickCases({ issue: "가" }, [ruling("6다6", "가. 보상 전 비우기", { opposite: "함께 볼 판결: 8다8" }), ruling("8다8", "나. 재결·공탁 뒤 비우기", { favors: "상대방 쪽" })]).opposite, null);
});

test("저장된 이야기는 길과 짝이 맞을 때만 이어 가고, 예전 글로 시작하기 화면은 건너뛴다", () => {
  const step = { screen: { kind: "한 장" }, sheet: { 권리: { v: "빌렸어요", s: "확인" } }, asked: [], blurry: [] };
  const open = (trail: string[], steps: unknown) => { const s = revive({ ...initial, trail, steps })!; return [s.trail, s.steps.length]; };
  assert.deepEqual(open(["care", "fix:권리"], [step]), [["care", "fix:권리"], 1]);
  assert.deepEqual(open(["addr", "care", "care"], [step]), [["addr"], 0]);
  assert.deepEqual(open(["care"], [{ ...step, sheet: { 권리: { v: 1 } } }]), [[], 0]);
  assert.deepEqual(open(["say"], undefined), [[], 0]);
});
