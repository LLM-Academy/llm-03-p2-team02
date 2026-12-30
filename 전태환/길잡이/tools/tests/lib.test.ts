import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";
import { parseCsv, toCsv } from "../lib/csv.ts";
import { readExtraction } from "../lib/extraction.ts";
import { TOOLS, readJson } from "../lib/io.ts";
import { checkQuote, readPages } from "../lib/pages.ts";
import { findDates, hasQuote, squeeze } from "../lib/text.ts";

test("날짜: 꼴이 달라도 같은 날짜", () => {
  for (const s of ["2022-05-01", "2022. 5. 1.", "2022.5.1", "2022년 5월 1일", "2022/05/01", "20220501", "２０２２. ５. １."]) assert.deepEqual(findDates(s), ["2022-05-01"], s);
});
test("날짜: 달력에 없는 날짜와 기간은 날짜가 아님", () => {
  for (const s of ["2022-02-30", "2022-13-01", "3개월", "2022년 5월"]) assert.deepEqual(findDates(s), [], s);
});
test("인용: 띄어쓰기, 줄바꿈, 문장부호, 한글 풀어쓰기가 달라도 찾음", () => {
  assert.ok(hasQuote("주민공람\n공고일 : 2022. 5. 1.", "주민 공람 공고일 2022.5.1"));
  assert.ok(hasQuote("「도시정비법」 제16조ㆍ제17조", "도시정비법 제16조·제17조"));
  assert.ok(hasQuote("주민공람 공고일", "주민공람 공고일".normalize("NFD")));
  assert.ok(hasQuote("면적 12,500㎡", "면적 12500㎡"));
});
test("인용: 숫자 경계가 다르면 다른 글", () => {
  assert.ok(!hasQuote("공고일 2022. 5. 11.", "공고일 2022. 51. 1."));
  assert.ok(!hasQuote("공고일 2022. 5. 11.", "공고일 2022. 5. 1"));
  assert.ok(!hasQuote("2022. 15. 1. 공고", "5. 1. 공고"));
  assert.ok(!hasQuote("아무 글", " . "));
});
test("구역명 비교에서는 문장부호를 지우지 않음", () => assert.notEqual(squeeze("중동5-1구역"), squeeze("중동51구역")));

test("CSV: 따옴표 안의 쉼표, 줄바꿈, 겹따옴표", () => {
  const rows = [["가,나", '그는 "예"라고', "두\n줄"], ["1", "", "3"]];
  assert.deepEqual(parseCsv(toCsv(rows)), rows);
  assert.throws(() => parseCsv('"열림'), /따옴표/);
});

const page = readPages({ 쪽: [{ 쪽수: 1, 글: "가상1구역 안내문" }, { 쪽수: 2, 글: "공람 공고일 2022. 5. 1." }, { 쪽수: 3, "글자 없음": true }] }, "t");
const q = (p: number | null, quote: string | null, value: string | null = "값") => checkQuote(page, { value, page: p, quote }).status;
test("인용 상태를 구분함", () => {
  assert.equal(q(2, "공람 공고일 2022.5.1"), "확인됨");
  assert.deepEqual(checkQuote(page, { value: "값", page: 1, quote: "공람 공고일 2022.5.1" }), { status: "다른 쪽에 있음", foundOn: [2] });
  assert.equal(q(1, "지어낸 문장입니다"), "문서에 없음");
  assert.equal(q(9, "가상1구역 안내문"), "없는 쪽");
  assert.equal(q(null, "가상1구역 안내문"), "쪽수 없음");
  assert.equal(q(1, "1"), "인용 너무 짧음");
  assert.equal(q(1, null), "인용 없음");
  assert.equal(q(null, null, null), "해당 없음");
  assert.equal(q(3, "스캔된 쪽의 글"), "눈으로 확인");
  assert.equal(checkQuote(readPages({ "글자 없음": true }, "t"), { value: "값", page: 1, quote: "스캔본의 글" }).status, "눈으로 확인");
});
test("쪽별글 형식 오류를 거절함", () => {
  assert.throws(() => readPages({ 쪽: [] }, "t"));
  assert.throws(() => readPages({ 쪽: [{ 쪽수: 1, 글: "가" }, { 쪽수: 1, 글: "나" }] }, "t"), /두 번/);
});

const cell = (v: unknown) => ({ value: v, page: v, quote: v });
const cells = (v: unknown = null) => ({ zoneName: cell(v), noticeDate: cell(v), stage: cell(v) });
test("추출 형식: null, 빈칸, 없음은 모두 빈칸", () => {
  for (const v of [null, "", "없음"]) for (const c of Object.values(readExtraction({ extraction: cells(v) }, "t"))) assert.deepEqual(c, { value: null, page: null, quote: null });
});
test("추출 형식: 앱의 예시 파일을 그대로 읽음", () => {
  const r = readExtraction(readJson(path.join(TOOLS, "../../../차현우/길잡이/data/sample_doc.json")), "예시");
  assert.deepEqual([r["구역명"].value, r["기준일"].value, r["기준일"].page, r["사업 단계"].value], ["가상1구역", "2021-06-01", 2, "관리처분계획인가"]);
});
test("추출 형식: 결과 화면에서 받은 파일은 AI가 읽은 문서 한 건일 때만 읽음", () => {
  const doc = { source: "AI", extraction: { ...cells(), stage: { value: "이주", page: 1, quote: "이주 안내" } } };
  assert.equal(readExtraction({ docs: [doc] }, "t")["사업 단계"].value, "이주");
  assert.throws(() => readExtraction({ docs: [doc, doc] }, "t"), /여러 건/);
  assert.throws(() => readExtraction({ docs: [{ ...doc, source: "예시" }] }, "t"), /AI가 읽은 결과가 아닙니다/);
});
test("추출 형식: 칸이 없거나 앱이 실패했으면 빈칸으로 세지 않고 멈춤", () => {
  assert.throws(() => readExtraction({ 구역명: null }, "t"), /extraction/);
  assert.throws(() => readExtraction({ extraction: { ...cells(), stage: undefined } }, "t"), /stage/);
  assert.throws(() => readExtraction({ extraction: { ...cells(), stage: { value: "이주", page: 1 } } }, "t"), /quote/);
  assert.throws(() => readExtraction({ state: "ERROR", code: "AI_FAILED" }, "t"), /AI_FAILED/);
});
