import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";
import { EXAM, readJson } from "../lib/io.ts";
import { validateCases } from "../validate-cases.ts";
import { run } from "./helpers.ts";

type Case = Record<string, any>;
const real = () => readJson(path.join(EXAM, "cases.json")) as Case[];
/** 진짜 사례에서 한 군데만 망가뜨리고 오류 글을 받는다. */
const broken = (edit: (cs: Case[], by: (id: string) => Case) => void) => {
  const cs = real();
  edit(cs, (id) => cs.find((c) => c.id === id)!);
  return validateCases(cs, () => true).errors.join("\n");
};

test("실제 cases.json은 오류가 없음", () => assert.deepEqual(validateCases(real(), () => true).errors, []));
test("ID 중복과 빠진 ID", () => {
  const e = broken((_, by) => (by("N02").id = "N01"));
  assert.match(e, /N01: ID 중복/);
  assert.match(e, /빠진 ID: N02/);
});
test("필수 키 누락과 모르는 키", () => {
  assert.match(broken((_, by) => delete by("N01").expected_behavior), /N01: 필수 키 expected_behavior 없음/);
  assert.match(broken((_, by) => delete by("N01").input.building_use), /N01 input: 필수 키 building_use 없음/);
  assert.match(broken((_, by) => (by("N01").input.bizType = "x")), /약속에 없는 키 bizType/);
});
test("정해진 값 밖의 값", () => {
  assert.match(broken((_, by) => (by("E05").expected_state = "STOP")), /E05: expected_state 값이 잘못됨/);
  assert.match(broken((_, by) => (by("E05").checks[0].how = "AI")), /how 값이 잘못됨/);
  assert.match(broken((_, by) => (by("N01").input.business_start_date = "2024-02-30")), /business_start_date 값이 잘못됨/);
  assert.match(broken((_, by) => (by("N01").input.operating = "장사 중")), /operating 값이 잘못됨/);
  assert.match(broken((_, by) => (by("R01").input.moving_planned = true)), /moving_planned 값이 잘못됨/);
  assert.match(broken((_, by) => delete by("R01").input.moving_planned), /필수 키 moving_planned 없음/);
  assert.match(broken((_, by) => (by("R01").input.living_part_use = "예")), /living_part_use 값이 잘못됨/);
  assert.match(broken((_, by) => delete by("R01").input.home_before), /필수 키 home_before 없음/);
  assert.match(broken((_, by) => (by("R05").input.recommend.priority = "싼 곳")), /priority 값이 잘못됨/);
});
test("필수 통과와 필수 확인 항목", () => {
  assert.match(broken((_, by) => (by("R03").must_pass = false)), /R03: must_pass는 true/);
  assert.match(broken((_, by) => (by("N01").must_pass = true)), /N01: must_pass는 false/);
  for (const id of ["E02", "E05", "R03", "R04"]) assert.match(broken((_, by) => by(id).checks.shift()), new RegExp(`${id}: 확인 항목 .* 없음`));
});
test("확인 항목이 1개거나 예·아니오로 답할 수 없음", () => {
  assert.match(broken((_, by) => by("N01").checks.splice(1)), /2개보다 적음/);
  assert.match(broken((_, by) => (by("N01").checks[0].text = "기준일 확인")), /text 값이 잘못됨/);
});
test("합의한 사람만 있고 날짜가 없음", () => assert.match(broken((_, by) => (by("N01").agreed_by = "가, 나")), /함께 채워야/));
test("문서가 없으면 경고로만 표시", () => {
  const cs = real();
  cs[0]!.input.documents = ["D99.pdf"];
  const r = validateCases(cs, () => false);
  assert.deepEqual(r.errors, []);
  assert.ok(r.warnings.includes("N01: 문서 파일 없음 (D99.pdf)"));
});
test("명령: 통과는 0, 파일 없음은 2", () => {
  assert.equal(run("validate-cases.ts").code, 0);
  assert.equal(run("validate-cases.ts", "없는파일.json").code, 2);
});
