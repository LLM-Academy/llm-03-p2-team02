export type Field = { value: string | null; page: number | null; quote: string | null };
export const FIELDS = ["zoneName", "noticeDate", "designationDate", "stage", "projectType"] as const;
export type FieldKey = (typeof FIELDS)[number];
export type Extraction = Record<FieldKey, Field>;

export type Paper = { name: string; page: number | null; quote: string };

const empty: Field = { value: null, page: null, quote: null };
const squeeze = (s: string) => s.replace(/\s/g, "");

/** 글에 연·월·일이 붙어 적힌 날짜만 뽑습니다. 달력에 없는 날짜는 버립니다. */
export function datesIn(text: string): string[] {
  return [...text.matchAll(/(?<!\d)(\d{4}|\d{2})\s*[년.\-/]\s*(\d{1,2})\s*[월.\-/]\s*(\d{1,2})(?!\d)/g)].flatMap(([, y, m, d]) => {
    const iso = `${y.length === 2 ? "20" + y : y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
    const t = new Date(iso + "T00:00:00Z");
    return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === iso ? [iso] : [];
  });
}

/** 정비구역을 처음 지정하려고 낸 주민공람의 공고일로 볼 수 있는 인용인지 봅니다. */
function isNoticeQuote(value: string, quote: string, stageQuote: string): boolean {
  const other = /사업시행|관리처분|촉진계획|변경/;
  const dates = datesIn(quote);
  if (other.test(quote)) return false;
  if (/공람/.test(quote)) {
    if (dates.length === 1) return !/공람\s*기간/.test(quote);
    return datesIn(quote.split(/공람\s*공고일?/)[1] ?? "")[0] === value;
  }
  // 실제 공람 공고문은 맨 아래에 "2025년 11월 12일"처럼 날짜만 적혀 있습니다(전태환 정답표 D04, D05, D10).
  return dates.length === 1 && /공람/.test(stageQuote) && !other.test(stageQuote) && !/지정|고시|인가|기간|~/.test(quote);
}

/** AI가 낸 값을 그대로 믿지 않습니다. 인용으로 뒷받침되지 않는 값은 버립니다. */
export function cleanExtraction(raw: unknown): Extraction {
  const src = (raw && typeof raw === "object" ? raw : {}) as Record<string, Partial<Field> | undefined>;
  const out = {} as Extraction;
  for (const k of FIELDS) {
    const f = src[k];
    const value = typeof f?.value === "string" ? f.value.trim().slice(0, 100) : "";
    const quote = typeof f?.quote === "string" ? f.quote.trim().slice(0, 300) : "";
    const backed = k === "noticeDate" || k === "designationDate" ? datesIn(quote).includes(value) : k !== "zoneName" || squeeze(quote).includes(squeeze(value));
    out[k] = value && quote && backed ? { value, quote, page: Number.isInteger(f?.page) ? (f!.page as number) : null } : empty;
  }
  const n = out.noticeDate;
  if (n.value && (n.value === out.designationDate.value || !isNoticeQuote(n.value, n.quote!, out.stage.quote ?? ""))) out.noticeDate = empty;
  return out;
}

/** 문서에 적힌 제출 서류. 인용에 이름이 없는 서류는 버립니다. */
export function cleanPapers(raw: unknown): Paper[] {
  const list = (raw as { papers?: unknown } | null)?.papers;
  const seen = new Set<string>();
  return (Array.isArray(list) ? list : []).flatMap((p) => {
    const name = typeof p?.name === "string" ? p.name.trim().slice(0, 60) : "";
    const quote = typeof p?.quote === "string" ? p.quote.trim().slice(0, 300) : "";
    if (!name || !squeeze(quote).includes(squeeze(name)) || seen.has(squeeze(name))) return [];
    seen.add(squeeze(name));
    return [{ name, quote, page: Number.isInteger(p.page) ? (p.page as number) : null }];
  }).slice(0, 30);
}
