import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { readExtraction } from "../lib/extraction.ts";
import { readJson, readText, truthPath } from "../lib/io.ts";
import { readPages } from "../lib/pages.ts";
import { readTruth, score, summarize } from "../extract-scorer.ts";
import { FIX, run } from "./helpers.ts";

const dir = path.join(FIX, "시험");
const csv = readText(path.join(dir, "정답표.csv"));
const rows = score(
  readTruth(csv),
  (d) => (d === "D05" ? null : readExtraction(readJson(path.join(dir, `실행결과/${d}.json`)), d)),
  (d) => readPages(readJson(path.join(dir, `문서/쪽별글/${d}.json`)), d),
);
const kinds = (doc: string, field: string) => rows.find((r) => r.doc === doc && r.field === field)!.kinds;

test("맞은 문서는 틀린 종류가 없음", () => {
  for (const f of ["구역명", "기준일", "사업 단계"]) assert.deepEqual(kinds("D01", f), []);
});
test("지정일을 기준일로 냄", () => assert.deepEqual(kinds("D02", "기준일"), ["지정일 혼동"]));
test("정답이 없음인데 날짜를 냄", () => assert.deepEqual(kinds("D03", "기준일"), ["지어냄", "인용 불일치"]));
test("정답이 있는데 비움", () => assert.deepEqual(kinds("D03", "사업 단계"), ["놓침"]));
test("값은 맞지만 쪽수와 인용이 틀림", () => {
  assert.deepEqual(kinds("D04", "기준일"), ["쪽수 틀림", "인용 불일치"]);
  assert.equal(rows.find((r) => r.doc === "D04" && r.field === "기준일")!.valueOk, true);
});
test("집계: 실행하지 않은 문서도 분모에 넣음", () => {
  const s = summarize(rows);
  assert.deepEqual([s.all.correct, s.all.total, s.all.blank, s.all.answered], [9, 15, 1, 11]);
  assert.equal(s.kinds.get("미실시"), 3);
  assert.deepEqual(s.byField.map((f) => [f.field, f.correct, f.total]), [["구역명", 4, 5], ["기준일", 2, 5], ["사업 단계", 3, 5]]);
  assert.equal(s.pass, false);
});
test("사람이 정답을 적지 않은 칸은 맞음으로 세지 않음", () => {
  const t = readTruth(csv.replace("기준일,2022-05-01,2", "기준일,사람이 적을 칸,"));
  const r = score(t.slice(0, 3), () => readExtraction(readJson(path.join(dir, "실행결과/D01.json")), "D01"), () => "글자 없음");
  assert.deepEqual(r[1]!.kinds, ["정답 미확정"]);
  assert.equal(summarize(r).pass, false);
});
test("사람이 원문과 대조하지 않은 줄은 정답으로 쓰지 않음", () => {
  const first = (who: string, when: string) => readTruth(csv.replace("가짜 확인자,2026-12-30", `${who},${when}`))[0]!.confirmed;
  assert.equal(first("가짜 확인자", "2026-12-30"), true);
  for (const who of ["AI 대조 초안(전태환 확인 전)", "", "미확인"]) assert.equal(first(who, "2026-12-30"), false, who);
  assert.equal(first("가짜 확인자", ""), false);
});
test("정답표는 시험/ 다음에 시험/문서/에서 찾음", () => {
  const exam = fs.mkdtempSync(path.join(os.tmpdir(), "truth-"));
  fs.mkdirSync(path.join(exam, "문서"));
  assert.equal(truthPath(exam), path.join(exam, "정답표.csv"));
  fs.writeFileSync(path.join(exam, "문서/정답표.csv"), "");
  assert.equal(truthPath(exam), path.join(exam, "문서/정답표.csv"));
  fs.writeFileSync(path.join(exam, "정답표.csv"), "");
  assert.equal(truthPath(exam), path.join(exam, "정답표.csv"));
});
test("날짜가 아니거나 두 개면 맞음으로 세지 않음", () => {
  const cell = (v: string) => score(readTruth(csv).slice(1, 2), () => ({ 구역명: blank, "사업 단계": blank, 기준일: { value: v, page: 2, quote: "주민공람 공고일" } }), () => "글자 없음")[0]!.kinds;
  const blank = { value: null, page: null, quote: null };
  assert.deepEqual(cell("2022. 5. 1. ~ 2022. 5. 15."), ["날짜 여러 개"]);
  assert.deepEqual(cell("5월 초"), ["날짜 아님"]);
  assert.deepEqual(cell("2021-01-01"), ["다른 날짜"]);
});
test("정답표 오류를 거절함", () => {
  assert.throws(() => readTruth(csv.replace("정답값", "답")), /"정답값" 열/);
  assert.throws(() => readTruth(csv + csv.split("\r\n")[1] + "\r\n"), /두 번/);
  assert.throws(() => readTruth(csv.replace("기준일,2022-05-01", "기준일,2022-02-30")), /날짜가 아닙니다/);
  assert.throws(() => readTruth(csv.split("\r\n").slice(0, 3).join("\r\n")), /사업 단계 줄이 없습니다/);
});
test("명령: 정상 0, 오답 1, 입력 없음 2", () => {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "score-")), "out.csv");
  const ok = run("extract-scorer.ts", path.join(FIX, "정상"), out);
  assert.equal(ok.code, 0, ok.out);
  assert.equal(run("extract-scorer.ts", dir, out).code, 1);
  assert.equal(fs.readFileSync(out, "utf8").split("\r\n").length, 17);
  assert.equal(run("extract-scorer.ts", FIX, out).code, 2);
});
