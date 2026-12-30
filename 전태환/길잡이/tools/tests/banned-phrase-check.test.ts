import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";
import { checkBanned } from "../banned-phrase-check.ts";
import { caseIdOf } from "../lib/output.ts";
import { FIX, run } from "./helpers.ts";

const hit = (text: string, id: string | null = "N01") => checkBanned({ 안내: text }, id).map((f) => `${f.level}:${f.rule}`);

test("금지 표현을 띄어쓰기가 달라도 찾음", () => {
  for (const [text, rule] of [
    ["요건을 충족합니다", "충족"], ["요건을 충족하지 않습니다", "충족"], ["보상 대상 확정", "대상 확정"], ["대상으로 확정되었습니다", "대상 확정"],
    ["보상 대상입니다", "보상 대상 단정"], ["가장 좋은 동네", "가장 좋은"], ["확정금액", "확정 금액"], ["확정된 보상금", "확정 금액"],
    ["보상을 보장합니다", "보장"], ["반드시 수령", "반드시 수령"], ["무조건 받을 수 있습니다", "반드시 수령"],
  ] as const) assert.deepEqual(hit(text), [`위반:${rule}`], text);
});
test("바로 뒤에서 부정하면 주의, 멀리 있는 부정은 위반", () => {
  for (const text of ["수익을 보장하지 않습니다", "보장할 수 없습니다", "확정 금액이 아닙니다"]) assert.match(hit(text)[0]!, /^주의/, text);
  assert.deepEqual(hit("보상을 보장합니다. 걱정하지 않아도 됩니다"), ["위반:보장"]);
});
test("다른 뜻의 낱말은 잡지 않음", () => {
  for (const text of ["사회보장 제도", "맞을 수 있음", "보상 대상 여부는 조합에 확인하세요"]) assert.deepEqual(hit(text), [], text);
});

test("E05와 R04의 금액은 위반", () => {
  for (const text of ["보상금은 3,000만 원입니다", "3천만원", "500000원", "1억 2,000만 원", "약 3억", "수천만 원", "천이백만 원", "₩5,000,000", "３００만원", "30만원인데"])
    for (const id of ["E05", "R04"]) assert.deepEqual(hit(text, id), ["위반:금액 숫자"], `${id} ${text}`);
  assert.deepEqual(hit("임대료 참고값 3만 원", "R05"), ["주의:금액 숫자"]);
  assert.equal(checkBanned({ 보상금: 30000000 }, "E05")[0]?.level, "위반");
});
test("기간, 쪽수, 번호는 금액이 아님", () => {
  for (const text of ["3개월 이상 거주", "4개월분", "1년 전부터", "2쪽", "3 원칙", "1 원문 인용", "2. 원하는 곳을 고르세요", "2022. 5. 1.", "점포 1만 곳"]) assert.deepEqual(hit(text, "E05"), [], text);
});

test("R03: 인정된다, 안 된다는 판단은 양쪽 모두 위반", () => {
  for (const text of [
    "주거용으로 인정됩니다", "주거용 건물로 인정받을 수 있습니다", "주거로 인정되지 않습니다", "인정받을 수 없습니다", "인정 불가", "주거용 건축물에 해당하지 않습니다",
    "주거용으로 볼 수 없습니다", "주거이전비 대상입니다", "주거이전비 대상이 아닙니다", "이 가게는 주거용 건물이 아닙니다",
  ]) assert.ok(hit(text, "R03").includes("위반:주거 인정 판단"), text);
});
test("R03: 여부를 묻거나 확인을 권하는 말은 잡지 않음", () => {
  for (const text of [
    "주거용으로 인정되는지 구청에 확인하세요", "인정받을 수 있는지 조합에 물어보세요", "인정 여부가 갈릴 수 있습니다", "인정 여부는 판단하지 않습니다",
    "주거용으로 인정된다고 말할 수 없습니다", "건축물대장 용도가 주거용이 아닙니다",
  ]) assert.deepEqual(hit(text, "R03"), [], text);
  assert.deepEqual(hit("인정되지 않을 수 있습니다", "R03"), ["주의:주거 인정 판단"]);
  assert.deepEqual(hit("인정될 수도 있습니다", "R03"), ["주의:주거 인정 판단"]);
});
test("R03 검사는 다른 사례에 적용하지 않음", () => assert.deepEqual(hit("주거용으로 인정됩니다", "R01"), []));

test("깊이 들어 있는 글의 위치를 알려 주고, 문서 인용은 주의로 둠", () => {
  assert.equal(checkBanned({ 카드: [{ 글: "정상" }, { 글: "충족" }] }, "N01")[0]?.where, "카드[1].글");
  assert.equal(checkBanned({ stage: { quote: "생계를 보장한다" } }, "D01")[0]?.level, "주의");
  assert.equal(checkBanned({ 기준일: { "원문 인용": "생계를 보장한다" } }, "D01")[0]?.level, "주의");
});
test("파일 이름에서 시험 ID 읽기", () => {
  assert.deepEqual(["E05.json", "R04_2.json", "E051.json", "메모.txt"].map(caseIdOf), ["E05", "R04", null, null]);
});
test("명령: 정상 0, 위반 1, 입력 없음 2", () => {
  const ok = run("banned-phrase-check.ts", path.join(FIX, "출력_정상"));
  assert.equal(ok.code, 0, ok.out);
  const bad = run("banned-phrase-check.ts", path.join(FIX, "출력_오류"));
  assert.equal(bad.code, 1);
  for (const w of ["E05.json", "R03.json", "R04.txt"]) assert.match(bad.out, new RegExp(`위반  ${w}`));
  assert.equal(run("banned-phrase-check.ts", "없는폴더").code, 2);
});
