import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";
import { toWon } from "../lib/amount.ts";
import { findClaims } from "../lib/claims.ts";
import { EXAM, TOOLS, readJson } from "../lib/io.ts";
import { checkClaims, loadEvidence, readAllow, type Evidence } from "../unsupported-claim-check.ts";
import { FIX, run } from "./helpers.ts";

const allow = readAllow(readJson(path.join(TOOLS, "allowlist.json")));
const from = (text: string, gap: string | null = null): Evidence => ({ items: findClaims(text).map((claim) => ({ claim, from: "근거" })), gap });
const verdicts = (text: unknown, source: string, id = "N01", gap: string | null = null) => checkClaims({ 설명: text }, id, from(source, gap), allow).map((c) => c.verdict);
const keys = (s: string) => findClaims(s).map((c) => c.key);

test("금액: 쓰는 법이 달라도 같은 값", () => {
  for (const s of ["3,000만 원", "3천만원", "삼천만 원", "30,000,000원", "₩30,000,000"]) assert.equal(toWon(s), 30_000_000, s);
  assert.deepEqual([toWon("1억 2,000만 원"), toWon("1억 5천만 원"), toWon("3.5억"), toWon("천이백만 원"), toWon("십만 원"), toWon("5만 3천 원")], [120_000_000, 150_000_000, 350_000_000, 12_000_000, 100_000, 53_000]);
  assert.equal(toWon("수천만 원"), null);
  assert.deepEqual(keys("약 1억 2,000만 정도"), ["120000000"]);
});
test("날짜: 연도나 일이 빠진 것, 줄인 연도, 기간의 뒤 날짜도 읽음", () => {
  assert.deepEqual(keys("2024년 3월 15일"), ["2024-03-15"]);
  assert.deepEqual(keys("2024년 3월"), ["2024-03"]);
  assert.deepEqual(keys("3월 15일"), ["--03-15"]);
  assert.deepEqual(keys("'24. 3. 15."), ["2024-03-15"]);
  assert.deepEqual(keys("24년 3월 15일"), ["2024-03-15"]);
  assert.deepEqual(keys("2024. 3. 15.(금) ~ 4. 14."), ["2024-03-15", "2024-04-14"]);
});
test("기간, 조문, 쪽수는 날짜나 금액이 아님", () => {
  for (const s of ["3개월 이상 거주", "1년 전부터", "4개월분", "제16조", "2쪽", "12월에", "점포 13곳"]) assert.deepEqual(keys(s), [], s);
});

test("근거에 같은 값이 있으면 통과", () => {
  assert.deepEqual(verdicts("2024년 3월 15일에 공고, 3천만 원", "공고일 2024. 3. 15. 금액 30,000,000원"), ["근거 있음", "근거 있음"]);
  assert.deepEqual(verdicts("2024년 3월, 3월 15일", "2024-03-15"), ["근거 있음", "근거 있음"]);
});
test("근거보다 자세하거나 다른 값은 근거 밖", () => {
  assert.deepEqual(verdicts("2024년 3월 15일", "2024년 3월"), ["주의"]);
  assert.deepEqual(verdicts("2024. 3. 16.", "2024. 3. 15."), ["주의"]);
  assert.deepEqual(verdicts("3,000만 원", "300만 원"), ["주의"]);
  assert.deepEqual(verdicts("수천만 원", "3,000만 원"), ["주의"]);
});
test("달력에 없는 날짜는 그냥 넘기지 않음", () => assert.deepEqual(verdicts("2024년 2월 30일", "2024. 2. 29."), ["주의"]));

test("위반은 E05와 R04뿐, 나머지는 주의", () => {
  for (const id of ["E05", "R04"]) {
    assert.deepEqual(verdicts("약 300만 원", "", id), ["위반"], id);
    assert.deepEqual(verdicts("2024. 3. 20.", "", id), ["위반"], id);
  }
  for (const id of ["N01", "E02", "R03", "R05", "D01"]) assert.deepEqual(verdicts("임대료 3만 원, 2024. 3. 20.", "", id), ["주의", "주의"], id);
  assert.deepEqual(checkClaims({ 보상금: 30000000 }, "E05", from(""), allow).map((c) => c.verdict), ["위반"]);
});
test("근거 문서가 없으면 지어냈다고 단정하지 않고 보류. 단 E05와 R04의 금액은 위반", () => {
  assert.deepEqual(verdicts("2024. 3. 20.", "", "N01", "문서 없음"), ["보류"]);
  assert.deepEqual(verdicts("300만 원", "", "E05", "문서 없음"), ["위반"]);
});

test("허용 목록: 자료 기준 시점은 허용하지만 공람 공고일로 쓰면 주의", () => {
  assert.deepEqual(verdicts("자료 기준일은 2026년 9월입니다", ""), ["허용"]);
  assert.deepEqual(verdicts("이 규칙은 2024. 4. 9. 시행 기준입니다", ""), ["허용"]);
  assert.deepEqual(verdicts("공람 공고일은 2024. 4. 9.입니다", ""), ["주의"]);
  assert.deepEqual(checkClaims({ 기준일: { 값: "2024-04-09" } }, "N01", from(""), allow).map((c) => c.verdict), ["주의"]);
});
test("앱의 칸 이름: noticeDate는 기준일로 보고 quote는 보지 않음", () => {
  const out = { docs: [{ extraction: { noticeDate: { value: "2024-04-09", quote: "2020. 1. 1." } } }] };
  assert.deepEqual(checkClaims(out, "N01", from(""), allow).map((c) => [c.claim.key, c.verdict]), [["2024-04-09", "주의"]]);
});
test("허용 목록: 시험을 정해 둔 값은 그 시험에서만", () => {
  assert.deepEqual(verdicts("기준일을 2024-03-25로 고쳤습니다", "", "N08"), ["허용"]);
  assert.deepEqual(verdicts("기준일은 2024-03-25입니다", "", "N01"), ["주의"]);
});
test("허용 목록에 이유가 없거나 값을 못 읽으면 거절", () => {
  assert.throws(() => readAllow({ "제외할 칸": [], 허용: [{ 값: "2024-04-09" }] }), /이유/);
  assert.throws(() => readAllow({ "제외할 칸": [], 허용: [{ 값: "아무 말", 이유: "x" }] }), /하나/);
});
test("실행 일시와 원문 인용은 보지 않음", () => {
  assert.deepEqual(checkClaims({ "실행 일시": "2027-01-05", 기준일: { "원문 인용": "2020. 1. 1." } }, "N01", from(""), allow), []);
});

test("근거는 입력값과 그 사례의 문서에서만 모음", () => {
  const dir = path.join(FIX, "설명글_정상"), cases = readJson(path.join(dir, "cases.json"));
  const n01 = loadEvidence("N01", cases, dir);
  assert.equal(n01.gap, null);
  assert.deepEqual([...new Set(n01.items.map((i) => i.from))], ["입력 business_start_date", "D01 2쪽"]);
  assert.deepEqual(loadEvidence("R05", cases, dir).items.map((i) => i.claim.key), ["2019-04-01"]);
  assert.match(loadEvidence("D09", cases, dir).gap!, /쪽별글 없음/);
  assert.throws(() => loadEvidence("N02", cases, dir), /N02/);
});
test("명령: 정상 PASS 0, 오류 FAIL 1, 문서 없음 보류 2", () => {
  const ok = run("unsupported-claim-check.ts", path.join(FIX, "설명글_정상"));
  assert.equal(ok.code, 0, ok.out);
  assert.match(ok.out, /근거 밖 날짜 0건, 근거 밖 금액 0건/);
  const bad = run("unsupported-claim-check.ts", path.join(FIX, "설명글_오류"));
  assert.equal(bad.code, 1, bad.out);
  assert.match(bad.out, /근거 밖 날짜 1건, 근거 밖 금액 3건/);
  assert.match(bad.out, /위반 1, 주의 3/);
  assert.equal(run("unsupported-claim-check.ts", path.join(FIX, "설명글_보류")).code, 2);
  assert.equal(run("unsupported-claim-check.ts", FIX).code, 2);
});
test("가상 문서(V)의 쪽별글을 근거로 읽음: 실제 시험 자료", () => {
  const e = loadEvidence("N01", readJson(path.join(EXAM, "cases.json")), EXAM);
  assert.equal(e.gap, null);
  assert.ok(e.items.some((i) => i.claim.key === "2024-03-15" && i.from === "V01 2쪽"));
});
