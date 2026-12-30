/**
 * 쪽별글(시험/문서/쪽별글/Dxx.json)을 읽는 유일한 곳.
 *   {"쪽": [{"쪽수": 1, "글": "..."}, {"쪽수": 2, "글자 없음": true}]}   스캔본은 {"글자 없음": true}
 */
import { InputError, isObject } from "./io.ts";
import { hasQuote } from "./text.ts";

/** 글자 정보가 없는 쪽은 null */
export type Pages = Map<number, string | null> | "글자 없음";

export function readPages(json: unknown, from: string): Pages {
  if (isObject(json) && json["글자 없음"] === true) return "글자 없음";
  if (!isObject(json) || !Array.isArray(json["쪽"]) || !json["쪽"].length) throw new InputError(`${from}: "쪽" 목록이 없습니다`);
  const pages = new Map<number, string | null>();
  for (const p of json["쪽"] as unknown[]) {
    if (!isObject(p) || !Number.isInteger(p["쪽수"]) || (p["글자 없음"] !== true && typeof p["글"] !== "string"))
      throw new InputError(`${from}: 쪽마다 "쪽수"(숫자)와 "글"이 있어야 합니다`);
    const n = p["쪽수"] as number;
    if (pages.has(n)) throw new InputError(`${from}: ${n}쪽이 두 번 있습니다`);
    pages.set(n, p["글자 없음"] === true ? null : (p["글"] as string));
  }
  return pages;
}

export type QuoteStatus = "확인됨" | "해당 없음" | "인용 없음" | "쪽수 없음" | "인용 너무 짧음" | "없는 쪽" | "다른 쪽에 있음" | "문서에 없음" | "눈으로 확인";
export interface QuoteResult { status: QuoteStatus; foundOn: number[] }
export const QUOTE_FAIL: ReadonlySet<QuoteStatus> = new Set(["인용 없음", "쪽수 없음", "인용 너무 짧음", "없는 쪽", "다른 쪽에 있음", "문서에 없음"]);

const letters = (s: string) => s.replace(/[^\p{L}\p{N}]/gu, "").length;

export function checkQuote(pages: Pages, cell: { value: string | null; page: number | null; quote: string | null }): QuoteResult {
  const none = (status: QuoteStatus): QuoteResult => ({ status, foundOn: [] });
  if (cell.quote === null) return none(cell.value === null ? "해당 없음" : "인용 없음");
  // "5" 같은 인용은 어느 쪽에나 있어서 근거가 되지 못한다.
  if (letters(cell.quote) < 4) return none("인용 너무 짧음");
  if (pages === "글자 없음") return none("눈으로 확인");
  const quote = cell.quote;
  const foundOn = [...pages].filter(([, text]) => text !== null && hasQuote(text, quote)).map(([n]) => n);
  if (cell.page === null) return { status: "쪽수 없음", foundOn };
  if (!pages.has(cell.page)) return { status: "없는 쪽", foundOn };
  if (foundOn.includes(cell.page)) return { status: "확인됨", foundOn };
  if (pages.get(cell.page) === null) return { status: "눈으로 확인", foundOn };
  return { status: foundOn.length ? "다른 쪽에 있음" : "문서에 없음", foundOn };
}
