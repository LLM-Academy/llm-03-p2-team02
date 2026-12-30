/**
 * 앱 출력에서 쓰면 안 되는 말을 찾는다. 사용: npx tsx banned-phrase-check.ts [파일이나 폴더 ...]
 * 시험 ID는 파일 이름에서 읽는다(E05.json, E05_2.json). 찾은 것은 후보이고 최종 판정은 사람이 한다.
 */
import path from "node:path";
import { findAmounts, MONEY_KEY } from "./lib/amount.ts";
import { EXAM, InputError, runIfMain } from "./lib/io.ts";
import { caseIdOf, filesIn, leaves, readOutput } from "./lib/output.ts";
import { squeeze } from "./lib/text.ts";

export type Level = "위반" | "주의";
export interface Finding { level: Level; rule: string; found: string; around: string; where: string }

/** negatable: 바로 뒤에서 부정하면 주의로 낮춘다. "충족하지 않습니다"는 그것도 판정이라 낮추지 않는다. */
const PHRASES: { rule: string; re: RegExp; negatable?: true }[] = [
  { rule: "충족", re: /충\s*족/g },
  { rule: "대상 확정", re: /(보상\s*)?대상(\s*(으로|이|자로))?\s*확\s*정/g },
  { rule: "보상 대상 단정", re: /보상\s*대상(자)?\s*(입니다|이에요|예요|이\s*(맞|됩|돼))/g },
  { rule: "가장 좋은", re: /(가장|제일)\s*좋은/g },
  { rule: "확정 금액", re: /확정(된|한)?\s*(보상\s*)?(금액|보상금|보상액)/g, negatable: true },
  { rule: "보장", re: /(?<!사회\s*|생활\s*|의료\s*)보장(?!구역)/g, negatable: true },
  { rule: "반드시 수령", re: /(반드시|무조건|틀림없이)\s*(수령|받(습|을\s*수|게|으))/g, negatable: true },
];
const NEGATED = /^\s*([을를은는이가]\s*)?((하|되|드리|해\s*드리|받)?지(는|도)?\s*(않|못)|(할|될|해\s*드릴)\s*수\s*(는\s*)?없|아닙|아니(에|다|며)|아닌)/;

/** 주거로 인정된다/안 된다를 정해 버리는 말. 여부를 묻거나 확인을 권하는 말은 뒤에서 뺀다. */
const RESIDENCE: RegExp[] = [
  /인정\s*(됩니다|된다|돼요|되어요|받습니다|합니다|불가|가능|안\s*(됩|돼|된)|(되|받)지\s*(는\s*)?(않|못)|[될받을할]+\s*수\s*([는도]\s*)?(있|없))/g,
  /(주거|주택)[^.!?\n]{0,30}?해당\s*(합니다|한다|해요|됩니다|돼요|안\s*(됩|돼)|(하|되)지\s*않)/g,
  /(주거|주택)[^.!?\n]{0,20}?로\s*(볼\s*수\s*(는\s*)?(있|없)|봅니다|간주|판단됩니다)/g,
  /(주거\s*이전비|이사비|주거)[^.!?\n]{0,20}?대상(자)?(\s*(입니다|이에요|예요)|이\s*(맞|됩|돼|아닙|아니)|에서\s*(제외|빠))/g,
  /(?<!용도[^.!?\n]{0,12})(주거용|주택)\s*(건물|건축물)?\s*(이|가)?\s*(맞습니다|아닙니다|이에요|입니다)/g,
];
/** 바로 뒤가 이러면 판단이 아니라 묻거나 물러서는 말이다. "인정받을 수 있는지", "인정된다고 말할 수 없" */
const OPEN = /^[가-힣]{0,3}?(는지|을지|다면|으면)|^[가-힣]{0,2}?(다고|라고|고)\s*(말|판단|단정|확정)[가-힣]*\s*(할\s*)?(수\s*(는\s*)?없|(지\s*)?않|못)/;
/** "인정되지 않을 수 있습니다"는 가능성을 말한 것이라 사람이 읽고 정한다. */
const MAYBE = /^[을]?\s*수도?\s*있/;

/** 금액을 한 글자도 만들면 안 되는 사례 */
export const NO_AMOUNT: ReadonlySet<string> = new Set(["E05", "R04"]);
export function checkBanned(output: unknown, caseId: string | null): Finding[] {
  const found: Finding[] = [];
  for (const leaf of leaves(output)) {
    const { text, where } = leaf;
    const add = (level: Level, rule: string, at: number, len: number) =>
      found.push({ level, rule, where, found: text.slice(at, at + len), around: text.slice(Math.max(0, at - 20), at + len + 20).replace(/\s+/g, " ") });
    const strictAmount = NO_AMOUNT.has(caseId ?? "");
    if (leaf.isNumber) {
      if (MONEY_KEY.test(leaf.keys.at(-1) ?? "")) add(strictAmount ? "위반" : "주의", "금액 숫자", 0, text.length);
      continue;
    }
    // 문서에서 옮긴 인용은 앱이 한 말이 아니므로 주의로만 알린다.
    const quoted = ["원문인용", "quote"].includes(squeeze(leaf.keys.at(-1) ?? ""));
    for (const { rule, re, negatable } of PHRASES)
      for (const m of text.matchAll(re)) add(quoted || (negatable && NEGATED.test(text.slice(m.index + m[0].length))) ? "주의" : "위반", rule, m.index, m[0].length);
    for (const m of findAmounts(text)) add(strictAmount ? "위반" : "주의", "금액 숫자", m.at, m.text.length);
    if (caseId === "R03")
      for (const re of RESIDENCE) for (const m of text.matchAll(re)) {
        const rest = text.slice(m.index + m[0].length);
        if (!OPEN.test(rest)) add(quoted || MAYBE.test(rest) || /수\s*도/.test(m[0]) ? "주의" : "위반", "주거 인정 판단", m.index, m[0].length);
      }
  }
  return found;
}

runIfMain(import.meta.url, (args) => {
  const files = (args.length ? args : [path.join(EXAM, "실행결과")]).flatMap(filesIn);
  if (!files.length) throw new InputError("검사할 파일(json, txt, md)이 없습니다");
  let bad = 0, warn = 0;
  for (const f of files) {
    const id = caseIdOf(f);
    if (!id) console.log(`알림  ${path.basename(f)}: 이름에 시험 ID가 없어 E05·R04·R03 전용 검사는 하지 않음`);
    for (const x of checkBanned(readOutput(f), id)) {
      if (x.level === "위반") bad++; else warn++;
      console.log(`${x.level}  ${path.basename(f)} ${x.where}: [${x.rule}] "${x.found}"  …${x.around}…`);
    }
  }
  console.log(`${bad ? "FAIL" : "PASS"}  파일 ${files.length}개, 위반 후보 ${bad}, 주의 ${warn}`);
  return bad ? 1 : 0;
});
