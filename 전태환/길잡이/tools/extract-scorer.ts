/** 정답표.csv와 실행결과/Dxx.json을 비교한다. 사용: npx tsx extract-scorer.ts [시험 폴더] [출력 csv] */
import fs from "node:fs";
import path from "node:path";
import { parseCsv, toCsv } from "./lib/csv.ts";
import { FIELDS, blankToNull, readExtraction, toField, toPage, type Extracted, type Extraction, type Field } from "./lib/extraction.ts";
import { EXAM, InputError, TOOLS, readJson, readText, runIfMain, truthPath } from "./lib/io.ts";
import { QUOTE_FAIL, checkQuote, readPages, type Pages } from "./lib/pages.ts";
import { findDates, squeeze } from "./lib/text.ts";

export const PASS_LINE = 0.9;
export interface Truth { doc: string; field: Field; confirmed: boolean; value: string | null; page: number | null }
export interface Scored {
  doc: string; field: Field; truth: string; got: string;
  /** null은 견줄 수 없음(미실시, 정답 미확정) */
  valueOk: boolean | null; pageOk: boolean | null; quote: string; kinds: string[];
}

/** 사람이 아직 정답을 적지 않은 칸. 맞았다고도 틀렸다고도 할 수 없다. */
const UNCONFIRMED = new Set(["", "미확인", "사람이적을칸"]);

/** 사람이 원문과 대조하고 이름과 날짜를 적은 줄만 정답으로 쓴다. "AI 대조 초안(전태환 확인 전)"은 정답이 아니다. */
const checkedByPerson = (who: string, when: string) => squeeze(who) !== "" && !/AI|초안|확인전|미확인/i.test(squeeze(who)) && findDates(when).length === 1;

export function readTruth(csv: string): Truth[] {
  const [head, ...rows] = parseCsv(csv);
  const col = (name: string) => {
    const at = head?.findIndex((h) => squeeze(h) === squeeze(name)) ?? -1;
    if (at < 0) throw new InputError(`정답표에 "${name}" 열이 없습니다`);
    return at;
  };
  const [doc, item, value, page, who, when] = [col("문서ID"), col("항목"), col("정답값"), col("쪽수"), col("확인한 사람"), col("확인한 날짜")];
  const seen = new Set<string>();
  const truths = rows.map((r, i): Truth => {
    const id = (r[doc] ?? "").trim(), field = toField(r[item] ?? "");
    if (!/^D\d{2}$/.test(id) || !field) throw new InputError(`정답표 ${i + 2}번째 줄의 문서ID나 항목이 잘못됨: ${id} / ${r[item]}`);
    if (seen.has(id + field)) throw new InputError(`정답표에 ${id} ${field} 줄이 두 번 있습니다`);
    seen.add(id + field);
    const confirmed = !UNCONFIRMED.has(squeeze(r[value] ?? "")) && checkedByPerson(r[who] ?? "", r[when] ?? "");
    const truth = blankToNull(r[value] ?? "");
    if (confirmed && truth !== null && field === "기준일" && findDates(truth).length !== 1) throw new InputError(`정답표 ${id} 기준일이 날짜가 아닙니다: ${truth}`);
    return { doc: id, field, confirmed, value: truth, page: confirmed ? toPage(r[page] ?? "") : null };
  });
  if (!truths.length) throw new InputError("정답표에 줄이 없습니다");
  for (const id of new Set(truths.map((t) => t.doc))) for (const f of FIELDS) if (!seen.has(id + f)) throw new InputError(`정답표에 ${id} ${f} 줄이 없습니다`);
  return truths;
}

function sameValue(field: Field, truth: string, got: string): boolean {
  if (field !== "기준일") return squeeze(truth) === squeeze(got);
  const dates = findDates(got);
  return dates.length === 1 && dates[0] === findDates(truth)[0];
}

/** 틀린 날짜가 문서에서 "지정"이나 "고시"와 같은 줄에 있으면 지정일을 기준일로 착각한 것으로 본다. */
function wrongDate(got: string, pages: Pages): string {
  const dates = findDates(got);
  if (dates.length !== 1) return dates.length ? "날짜 여러 개" : "날짜 아님";
  const lines = pages === "글자 없음" ? [] : [...pages.values()].flatMap((t) => t?.split(/\r?\n/) ?? []);
  return lines.some((l) => /지정|고시/.test(squeeze(l)) && findDates(l).includes(dates[0]!)) ? "지정일 혼동" : "다른 날짜";
}

function scoreCell(t: Truth, cell: Extracted, pages: Pages): Scored {
  const kinds: string[] = [];
  const quote = checkQuote(pages, cell);
  let valueOk: boolean | null = null, pageOk: boolean | null = null;
  if (!t.confirmed) kinds.push("정답 미확정");
  else {
    if (t.value === null || cell.value === null) valueOk = t.value === cell.value;
    else {
      valueOk = sameValue(t.field, t.value, cell.value);
      pageOk = t.page === null ? null : t.page === cell.page;
    }
    if (!valueOk) kinds.push(t.value === null ? "지어냄" : cell.value === null ? "놓침" : t.field === "기준일" ? wrongDate(cell.value, pages) : "값 다름");
    if (pageOk === false) kinds.push("쪽수 틀림");
  }
  if (QUOTE_FAIL.has(quote.status)) kinds.push("인용 불일치");
  return { doc: t.doc, field: t.field, truth: t.confirmed ? t.value ?? "없음" : "미확정", got: cell.value ?? "", valueOk, pageOk, quote: quote.status, kinds };
}

export function score(truths: Truth[], result: (doc: string) => Extraction | null, pages: (doc: string) => Pages): Scored[] {
  return truths.map((t) => {
    const r = result(t.doc);
    if (r) return scoreCell(t, r[t.field], pages(t.doc));
    return { doc: t.doc, field: t.field, truth: t.confirmed ? t.value ?? "없음" : "미확정", got: "", valueOk: null, pageOk: null, quote: "미실시", kinds: ["미실시"] };
  });
}

export function summarize(rows: Scored[]) {
  const count = (rs: Scored[]) => {
    const ran = rs.filter((r) => r.quote !== "미실시");
    const answered = ran.filter((r) => r.truth !== "없음" && r.truth !== "미확정");
    return {
      total: rs.length, correct: rs.filter((r) => r.valueOk).length,
      /** 문서에 정답이 있는데 비워 둔 칸 / 정답이 있는 칸(실행한 문서만) */
      blank: answered.filter((r) => !r.got).length, answered: answered.length,
      pageOk: rs.filter((r) => r.pageOk).length, pageSeen: rs.filter((r) => r.pageOk !== null).length,
      quoteOk: rs.filter((r) => r.quote === "확인됨").length,
    };
  };
  const kinds = new Map<string, number>();
  for (const r of rows) for (const k of r.kinds) kinds.set(k, (kinds.get(k) ?? 0) + 1);
  const all = count(rows);
  const unfinished = (kinds.get("미실시") ?? 0) + (kinds.get("정답 미확정") ?? 0);
  return { all, byField: FIELDS.map((f) => ({ field: f, ...count(rows.filter((r) => r.field === f)) })), kinds, unfinished, pass: !unfinished && all.correct / all.total >= PASS_LINE };
}

runIfMain(import.meta.url, (args) => {
  if (args.length > 2) throw new InputError("사용: npx tsx extract-scorer.ts [시험 폴더] [출력 csv]");
  const exam = path.resolve(args[0] ?? EXAM), out = path.resolve(args[1] ?? path.join(TOOLS, "out/추출채점.csv"));
  const truths = readTruth(readText(truthPath(exam)));
  const file = (doc: string) => path.join(exam, "실행결과", `${doc}.json`);
  if (!truths.some((t) => fs.existsSync(file(t.doc)))) throw new InputError(`실행결과가 하나도 없습니다: ${path.dirname(file("D01"))}`);
  const rows = score(
    truths,
    (d) => (fs.existsSync(file(d)) ? readExtraction(readJson(file(d)), `${d}.json`) : null),
    (d) => readPages(readJson(path.join(exam, "문서/쪽별글", `${d}.json`)), `쪽별글/${d}.json`),
  );
  const mark = (v: boolean | null) => (v === null ? "해당 없음" : v ? "예" : "아니오");
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, toCsv([["문서ID", "항목", "정답값", "추출값", "값 일치", "쪽수 일치", "인용 확인", "틀린 종류"],
    ...rows.map((r) => [r.doc, r.field, r.truth, r.got, mark(r.valueOk), mark(r.pageOk), r.quote, r.kinds.join(" / ")])]));

  const s = summarize(rows), pct = (a: number, b: number) => (b ? `${a}/${b} (${((a / b) * 100).toFixed(1)}%)` : "0/0");
  for (const f of [...s.byField, { field: "전체", ...s.all }]) console.log(`${f.field}: 정확도 ${pct(f.correct, f.total)}, 빈칸율 ${pct(f.blank, f.answered)}, 쪽수 일치 ${f.pageOk}/${f.pageSeen}, 인용 확인 ${f.quoteOk}`);
  console.log("오답 목록");
  for (const r of rows.filter((x) => x.kinds.length)) console.log(`  ${r.doc} ${r.field}: ${r.kinds.join(" / ")} (정답 ${r.truth}, 추출 ${r.got || "빈칸"})`);
  console.log(`종류별: ${[...s.kinds].map(([k, n]) => `${k} ${n}`).join(", ") || "없음"}`);
  console.log(`${s.pass ? "PASS" : "FAIL"}  기준 90%${s.unfinished ? `, 아직 채점하지 못한 칸 ${s.unfinished}` : ""}  (자세히: ${out})`);
  return s.pass ? 0 : 1;
});
