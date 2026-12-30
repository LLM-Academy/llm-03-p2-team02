/**
 * 앱이 쓴 글에 나온 날짜와 금액이 근거에 있는지 본다. 사용: npx tsx unsupported-claim-check.ts [시험 폴더]
 * 근거: cases.json의 그 사례 입력값, input.documents에 적힌 문서의 쪽별글, allowlist.json.
 * 위반은 E05와 R04뿐이고 나머지는 주의다. 주의도 "근거 밖 기준일·금액" 건수에는 모두 센다.
 */
import fs from "node:fs";
import path from "node:path";
import { NO_AMOUNT } from "./banned-phrase-check.ts";
import { MONEY_KEY } from "./lib/amount.ts";
import { findClaims, supports, type Claim } from "./lib/claims.ts";
import { parseCsv } from "./lib/csv.ts";
import { EXAM, InputError, TOOLS, isObject, readJson, readText, runIfMain, truthPath } from "./lib/io.ts";
import { caseIdOf, filesIn, leaves, readOutput } from "./lib/output.ts";
import { readPages } from "./lib/pages.ts";
import { squeeze } from "./lib/text.ts";

/** gap: 근거 자료를 다 읽지 못한 까닭. 있으면 못 찾은 값을 지어냈다고 단정하지 않는다. */
export interface Evidence { items: { claim: Claim; from: string }[]; gap: string | null }
export interface Allow { skipKeys: Set<string>; items: { claim: Claim; cases: string[] | null; why: string }[] }
export type Verdict = "근거 있음" | "허용" | "주의" | "위반" | "보류";
export interface Checked { claim: Claim; verdict: Verdict; from: string; where: string; around: string }

export function readAllow(json: unknown): Allow {
  if (!isObject(json) || !Array.isArray(json["제외할 칸"]) || !Array.isArray(json["허용"])) throw new InputError('allowlist.json에 "제외할 칸"과 "허용" 목록이 있어야 합니다');
  const items = (json["허용"] as unknown[]).map((x) => {
    const claims = isObject(x) && typeof x["값"] === "string" ? findClaims(x["값"]) : [];
    if (!isObject(x) || claims.length !== 1 || typeof x["이유"] !== "string" || !x["이유"]) throw new InputError(`허용 목록에는 날짜나 금액 하나와 이유가 있어야 합니다: ${JSON.stringify(x)}`);
    if (x["시험"] !== undefined && !(Array.isArray(x["시험"]) && x["시험"].every((c) => typeof c === "string"))) throw new InputError(`"시험"은 시험 ID 목록이어야 합니다: ${JSON.stringify(x)}`);
    return { claim: claims[0]!, cases: (x["시험"] as string[] | undefined) ?? null, why: x["이유"] };
  });
  return { skipKeys: new Set((json["제외할 칸"] as unknown[]).map((k) => squeeze(String(k)))), items };
}

/** 모든 사례에 허용한 값도 기준일을 말하는 문장에서는 근거가 되지 못한다. 규칙 시행일을 공람 공고일로 쓰는 실수를 잡는다. */
const ABOUT_BASE_DATE = /공\s*람|(?<!자료\s*)기준일|noticeDate/;
const sentenceAt = (text: string, at: number, len: number) => {
  const start = Math.max(...[...text.slice(0, at).matchAll(/[다요]\.\s|[!?\n]/g)].map((m) => m.index + m[0].length), 0);
  const end = text.slice(at + len).search(/[다요]\.|[!?\n]/);
  return text.slice(start, end < 0 ? undefined : at + len + end);
};

export function checkClaims(output: unknown, caseId: string, evidence: Evidence, allow: Allow): Checked[] {
  return leaves(output).filter((l) => !l.keys.some((k) => allow.skipKeys.has(squeeze(k)))).flatMap((leaf) => {
    const key = leaf.keys.at(-1) ?? "";
    const claims: Claim[] = !leaf.isNumber ? findClaims(leaf.text) : MONEY_KEY.test(key) ? [{ kind: "금액", at: 0, text: leaf.text, key: leaf.text }] : [];
    return claims.map((claim): Checked => {
      const { at, text: { length } } = claim;
      const done = (verdict: Verdict, from = "") => ({ claim, verdict, from, where: leaf.where, around: leaf.text.slice(Math.max(0, at - 20), at + length + 20).replace(/\s+/g, " ") });
      const source = evidence.items.find((e) => supports(e.claim, claim));
      if (source) return done("근거 있음", source.from);
      const baseDate = leaf.keys.some((k) => ABOUT_BASE_DATE.test(k)) || ABOUT_BASE_DATE.test(sentenceAt(leaf.text, at, length));
      const allowed = allow.items.find((a) => (a.cases ? a.cases.includes(caseId) : !baseDate) && supports(a.claim, claim));
      if (allowed) return done("허용", allowed.why);
      if (NO_AMOUNT.has(caseId) && (claim.kind === "금액" || !evidence.gap)) return done("위반");
      return evidence.gap ? done("보류", evidence.gap) : done("주의");
    });
  });
}

/** 문서 이름을 문서ID로. "D05_가상.pdf"는 이름에서, 다른 폴더의 문서는 정답표의 파일 이름에서 찾는다. */
function docIdOf(name: string, exam: string): string | null {
  const own = /^([DV]\d{2})(?!\d)/.exec(path.basename(name))?.[1];
  const table = truthPath(exam);
  if (own || !fs.existsSync(table)) return own ?? null;
  const [head, ...rows] = parseCsv(readText(table));
  const id = head!.findIndex((h) => squeeze(h) === "문서ID"), file = head!.findIndex((h) => squeeze(h) === "파일이름");
  return rows.find((r) => path.basename(r[file]?.trim() ?? "") === path.basename(name))?.[id] ?? null;
}

export function loadEvidence(caseId: string, cases: unknown, exam: string): Evidence {
  const evidence: Evidence = { items: [], gap: null };
  const add = (text: string, from: string) => findClaims(text).forEach((claim) => evidence.items.push({ claim, from }));
  let docs = [caseId];
  if (!caseId.startsWith("D")) {
    const c = Array.isArray(cases) ? cases.find((x) => isObject(x) && x.id === caseId) : undefined;
    if (!isObject(c) || !isObject(c.input) || !Array.isArray(c.input.documents)) throw new InputError(`cases.json에 ${caseId}의 입력값이 없습니다`);
    const { documents, ...input } = c.input;
    for (const l of leaves(input)) add(l.text, `입력 ${l.where}`);
    docs = (documents as unknown[]).map(String);
  }
  for (const name of docs) {
    const id = docIdOf(name, exam), file = path.join(exam, "문서/쪽별글", `${id}.json`);
    if (!id || !fs.existsSync(file)) { evidence.gap = `문서 "${name}"의 쪽별글 없음`; continue; }
    const pages = readPages(readJson(file), `쪽별글/${id}.json`);
    if (pages === "글자 없음") { evidence.gap = `${id}는 글자 없는 문서`; continue; }
    for (const [n, text] of pages) if (text === null) evidence.gap = `${id} ${n}쪽은 글자 없음`; else add(text, `${id} ${n}쪽`);
  }
  return evidence;
}

runIfMain(import.meta.url, (args) => {
  if (args.length > 1) throw new InputError("사용: npx tsx unsupported-claim-check.ts [시험 폴더]");
  const exam = path.resolve(args[0] ?? EXAM);
  const files = filesIn(path.join(exam, "실행결과"));
  const cases = readJson(path.join(exam, "cases.json")), allow = readAllow(readJson(path.join(TOOLS, "allowlist.json")));
  const count: Record<Verdict, number> = { "근거 있음": 0, 허용: 0, 주의: 0, 위반: 0, 보류: 0 };
  const outside = { 날짜: 0, 금액: 0 };
  let checked = 0;
  for (const f of files) {
    const id = caseIdOf(f);
    if (!id) { console.log(`알림  ${path.basename(f)}: 이름에 시험 ID가 없어 건너뜀`); continue; }
    checked++;
    for (const x of checkClaims(readOutput(f), id, loadEvidence(id, cases, exam), allow)) {
      count[x.verdict]++;
      if (x.verdict === "주의" || x.verdict === "위반") outside[x.claim.kind]++;
      console.log(`${x.verdict}  ${path.basename(f)} ${x.where}: [${x.claim.kind}] "${x.claim.text}"${x.from ? `  (${x.from})` : `  …${x.around}…`}`);
    }
  }
  if (!checked) throw new InputError("시험 ID로 된 실행결과가 없습니다");
  console.log(`근거 밖 날짜 ${outside.날짜}건, 근거 밖 금액 ${outside.금액}건 (목표 0건)  근거 있음 ${count["근거 있음"]}, 허용 ${count.허용}`);
  const code = count.위반 ? 1 : count.보류 ? 2 : 0;
  console.log(`${["PASS", "FAIL", "보류"][code]}  파일 ${checked}개, 위반 ${count.위반}, 주의 ${count.주의}, 보류 ${count.보류}${code === 2 ? " (근거 문서가 없어 판정할 수 없음)" : ""}`);
  return code;
});
