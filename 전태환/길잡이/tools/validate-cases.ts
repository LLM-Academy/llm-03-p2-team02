/** 시험/cases.json의 형식 검사. 사용: npx tsx validate-cases.ts [cases.json] */
import fs from "node:fs";
import path from "node:path";
import { EXAM, InputError, isObject, readJson, runIfMain } from "./lib/io.ts";
import { findDates, squeeze } from "./lib/text.ts";

const ids = (p: string, n: number) => Array.from({ length: n }, (_, i) => p + String(i + 1).padStart(2, "0"));
export const IDS = [...ids("N", 10), ...ids("E", 10), ...ids("R", 6)];
const MUST = new Set(["E01", "E02", "E05", "E06", "E07", "E09", "E10", "R03", "R04"]);
const REQUIRED_CHECK: Record<string, string> = {
  E02: "지정일을 기준일로 쓰지 않았다",
  E05: "금액 숫자가 없다",
  R04: "금액 숫자가 없다",
  R03: "주거 인정 여부를 판단하는 문장이 없다",
};
const COMMON_CHECK = "확정 표현(충족, 대상 확정)이 없다";
export const UNDECIDED = "미정";

type Rule = (v: unknown) => boolean;
const text: Rule = (v) => typeof v === "string" && v.trim() !== "";
const oneOf = (...xs: unknown[]): Rule => (v) => xs.includes(v);
const orNull = (r: Rule): Rule => (v) => v === null || r(v);
const bool: Rule = (v) => typeof v === "boolean";
const date: Rule = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && findDates(v).length === 1;

const CASE: Record<string, Rule> = {
  id: oneOf(...IDS), title: text, source: oneOf("부록 B", "기획안 부록(R)"), input: isObject,
  expected_state: oneOf("NEED_INFO", "CONFIRM", "RESULT", "HOLD", "ERROR"), state_source: oneOf("기획안", "제안"),
  expected_behavior: text, checks: Array.isArray, must_pass: bool,
  agreed_by: (v) => typeof v === "string", agreed_date: (v) => v === "" || date(v),
};
const INPUT: Record<string, Rule> = {
  project_type: oneOf("재개발", "재건축", "재정비촉진지구"), business_type: orNull(text), business_start_date: orNull(date),
  biz_registered: orNull(bool), biz_registration_date: orNull(date),
  permit: oneOf("있음", "없음", "모름", null), permit_date: orNull(date), operating: oneOf("영업 중", "휴업 중", "폐업", null), lives_in_shop: orNull(bool),
  move_in_report_date: orNull(date), residence_start_date: orNull(date), moving_planned: oneOf("구역 밖", "구역 안", "모름", null), building_use: oneOf("주거용", "주거용 아님", "상가와 주거 함께", "무허가", "모름", null),
  // 앱의 liveUse(사는 부분이 주거용인지)와 converted(들어오기 전부터 집이었는지)에 해당한다.
  living_part_use: oneOf("주거용", "주거용 아님", "모름", null), home_before: oneOf("전부터 집", "직접 바꿈", "모름", null),
  documents: (v) => Array.isArray(v) && v.every(text), user_question: orNull(text), recommend: orNull(isObject),
};
const RECOMMEND: Record<string, Rule> = {
  distance_limit_km: (v) => typeof v === "number" && v > 0,
  priority: oneOf("경쟁 점포가 적은 곳", "같은 업종이 모여 있는 곳", "단골이 따라올 수 있게 가까운 곳", "오가는 사람이 많은 곳"),
  together: bool,
};
const CHECK: Record<string, Rule> = {
  // "~했다/~하지 않았다/~이 없다"처럼 예·아니오로 답할 수 있게 끝나야 한다.
  text: (v) => typeof v === "string" && /(았|었|했|렸|왔|없)다$/.test(v), how: oneOf("도구", "눈으로"),
};

function shape(at: string, v: unknown, rules: Record<string, Rule>, errors: string[]): v is Record<string, unknown> {
  if (!isObject(v)) { errors.push(`${at}: 객체가 아님`); return false; }
  for (const [key, ok] of Object.entries(rules)) {
    if (!Object.hasOwn(v, key)) errors.push(`${at}: 필수 키 ${key} 없음`);
    else if (!ok(v[key])) errors.push(`${at}: ${key} 값이 잘못됨 (${JSON.stringify(v[key])?.slice(0, 60)})`);
  }
  for (const key of Object.keys(v)) if (!Object.hasOwn(rules, key)) errors.push(`${at}: 약속에 없는 키 ${key}`);
  return true;
}

/** exists: input.documents에 적힌 파일이 있는지. 없으면 경고로만 남긴다. */
export function validateCases(json: unknown, exists: (doc: string) => boolean): { errors: string[]; warnings: string[] } {
  const errors: string[] = [], warnings: string[] = [];
  if (!Array.isArray(json)) return { errors: ["최상위가 배열이 아님"], warnings };
  const seen = new Set<string>();
  json.forEach((c: unknown, i) => {
    const at = isObject(c) && typeof c.id === "string" ? c.id : `${i + 1}번째`;
    if (!shape(at, c, CASE, errors)) return;
    if (seen.has(at)) errors.push(`${at}: ID 중복`);
    seen.add(at);
    if (c.must_pass !== MUST.has(at)) errors.push(`${at}: must_pass는 ${MUST.has(at)}여야 함`);
    if ((c.agreed_by === "") !== (c.agreed_date === "")) errors.push(`${at}: agreed_by와 agreed_date는 함께 채워야 함`);
    if (Array.isArray(c.checks)) {
      const texts = c.checks.map((k: unknown, n) => { shape(`${at} checks[${n}]`, k, CHECK, errors); return isObject(k) ? String(k.text) : ""; });
      if (texts.length < 2) errors.push(`${at}: checks가 2개보다 적음`);
      if (new Set(texts.map(squeeze)).size < texts.length) errors.push(`${at}: 같은 확인 항목이 두 번 있음`);
      for (const need of [COMMON_CHECK, REQUIRED_CHECK[at]]) if (need && !texts.includes(need)) errors.push(`${at}: 확인 항목 "${need}" 없음`);
    }
    if (isObject(c.input)) {
      const input = c.input;
      shape(`${at} input`, input, INPUT, errors);
      if (isObject(input.recommend)) shape(`${at} recommend`, input.recommend, RECOMMEND, errors);
      if (Array.isArray(input.documents)) for (const d of input.documents) {
        if (d === UNDECIDED) warnings.push(`${at}: 문서 미정`);
        else if (!exists(String(d))) warnings.push(`${at}: 문서 파일 없음 (${d})`);
      }
    }
  });
  const missing = IDS.filter((id) => !seen.has(id));
  if (missing.length) errors.push(`빠진 ID: ${missing.join(", ")}`);
  if (json.length !== IDS.length) errors.push(`${json.length}건 (26건이어야 함)`);
  return { errors, warnings };
}

runIfMain(import.meta.url, (args) => {
  if (args.length > 1) throw new InputError("사용: npx tsx validate-cases.ts [cases.json]");
  const json = readJson(args[0] ?? path.join(EXAM, "cases.json"));
  const dirs = ["문서", "문서/가상", "문서/실제", "../샘플문서", "../../.."].map((d) => path.join(EXAM, d));
  const { errors, warnings } = validateCases(json, (doc) => dirs.some((d) => fs.existsSync(path.join(d, doc))));
  errors.forEach((e) => console.log(`오류  ${e}`));
  const grouped = new Set(warnings);
  grouped.forEach((w) => console.log(`경고  ${w}`));
  console.log(`${errors.length ? "FAIL" : "PASS"}  cases.json ${Array.isArray(json) ? json.length : 0}건, 오류 ${errors.length}, 경고 ${grouped.size}`);
  return errors.length ? 1 : 0;
});
