import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";
import { checkGrounding } from "../grounding-check.ts";
import { readExtraction } from "../lib/extraction.ts";
import { readJson } from "../lib/io.ts";
import { readPages } from "../lib/pages.ts";
import { FIX, run } from "./helpers.ts";

const dir = path.join(FIX, "시험");
const check = (d: string) => checkGrounding(readExtraction(readJson(path.join(dir, `실행결과/${d}.json`)), d), readPages(readJson(path.join(dir, `문서/쪽별글/${d}.json`)), d));

test("진짜 인용은 띄어쓰기와 문장부호가 달라도 확인됨", () => assert.deepEqual(check("D01").map((r) => [r.status, r.valueOutside]), [["확인됨", false], ["확인됨", false], ["확인됨", false]]));
test("지어낸 인용은 문서에 없음", () => assert.equal(check("D03")[1]!.status, "문서에 없음"));
test("쪽수가 틀리면 실제 쪽을 알려 줌", () => {
  const r = check("D04")[1]!;
  assert.deepEqual([r.status, r.foundOn, r.ok], ["다른 쪽에 있음", [2], false]);
});
test("인용은 진짜인데 값이 인용 안에 없으면 주의", () => {
  const cell = { value: "2022-05-02", page: 2, quote: "주민공람 공고일 2022. 5. 1." }, blank = { value: null, page: null, quote: null };
  const r = checkGrounding({ 구역명: blank, 기준일: cell, "사업 단계": blank }, new Map([[2, "주민공람 공고일 2022. 5. 1."]]));
  assert.deepEqual([r[1]!.status, r[1]!.valueOutside], ["확인됨", true]);
});
test("명령: 정상 0, 오류 1, 입력 없음 2", () => {
  const ok = run("grounding-check.ts", path.join(FIX, "정상"));
  assert.equal(ok.code, 0, ok.out);
  assert.equal(run("grounding-check.ts", dir).code, 1);
  assert.equal(run("grounding-check.ts", FIX).code, 2);
});
