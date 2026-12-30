/** 추출된 원문 인용이 문서의 그 쪽에 실제로 있는지 본다. 사용: npx tsx grounding-check.ts [시험 폴더] */
import fs from "node:fs";
import path from "node:path";
import { FIELDS, readExtraction, type Extracted, type Extraction, type Field } from "./lib/extraction.ts";
import { EXAM, InputError, readJson, runIfMain } from "./lib/io.ts";
import { QUOTE_FAIL, checkQuote, readPages, type Pages, type QuoteResult } from "./lib/pages.ts";
import { findDates, squeeze } from "./lib/text.ts";

export interface Grounded extends QuoteResult { field: Field; cell: Extracted; ok: boolean; /** 인용은 진짜인데 값이 그 안에 없음 */ valueOutside: boolean }

export function checkGrounding(extraction: Extraction, pages: Pages): Grounded[] {
  return FIELDS.map((field) => {
    const cell = extraction[field], result = checkQuote(pages, cell);
    const { value, quote } = cell;
    const inside = value === null || quote === null || (field === "기준일" ? findDates(value).length > 0 && findDates(value).every((d) => findDates(quote).includes(d)) : squeeze(quote).includes(squeeze(value)));
    return { field, cell, ...result, ok: !QUOTE_FAIL.has(result.status), valueOutside: !inside };
  });
}

runIfMain(import.meta.url, (args) => {
  if (args.length > 1) throw new InputError("사용: npx tsx grounding-check.ts [시험 폴더]");
  const exam = path.resolve(args[0] ?? EXAM), dir = path.join(exam, "실행결과");
  const docs = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^D\d{2}\.json$/.test(f)).sort() : [];
  if (!docs.length) throw new InputError(`검사할 Dxx.json이 없습니다: ${dir}`);
  let bad = 0, eyes = 0, outside = 0, confirmed = 0;
  for (const f of docs) {
    const rows = checkGrounding(readExtraction(readJson(path.join(dir, f)), f), readPages(readJson(path.join(exam, "문서/쪽별글", f)), `쪽별글/${f}`));
    for (const r of rows) {
      if (!r.ok) bad++;
      if (r.status === "눈으로 확인") eyes++;
      if (r.status === "확인됨") confirmed++;
      if (r.valueOutside) outside++;
      const where = r.foundOn.length && r.status !== "확인됨" ? ` (실제로는 ${r.foundOn.join(", ")}쪽)` : "";
      console.log(`${r.ok ? "    " : "오류"} ${f.slice(0, 3)} ${r.field} ${r.cell.page ?? "-"}쪽: ${r.status}${where}${r.valueOutside ? "  주의: 값이 인용문 안에 없음" : ""}${r.ok ? "" : `  인용: ${r.cell.quote ?? "없음"}`}`);
    }
  }
  console.log(`${bad ? "FAIL" : "PASS"}  문서 ${docs.length}건, 확인됨 ${confirmed}, 오류 ${bad}, 눈으로 확인 ${eyes}, 주의 ${outside}`);
  return bad ? 1 : 0;
});
