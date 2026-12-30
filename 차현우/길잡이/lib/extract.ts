export type Field = { value: string | null; page: number | null; quote: string | null };
export const FIELDS = ["zoneName", "noticeDate", "designationDate", "stage", "projectType"] as const;
export type FieldKey = (typeof FIELDS)[number];
export type Extraction = Record<FieldKey, Field>;

const empty: Field = { value: null, page: null, quote: null };

function dateInQuote(iso: string, quote: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [y, m, d] = iso.split("-").map(Number);
  const nums = (quote.match(/\d+/g) ?? []).map(Number);
  return (nums.includes(y) || nums.includes(y % 100)) && nums.includes(m) && nums.includes(d);
}

/** AI가 낸 값을 그대로 믿지 않습니다. 인용이 없거나, 인용에 그 날짜가 없거나, 지정일을 공람 공고일로 낸 값은 버립니다. */
export function cleanExtraction(raw: unknown): Extraction {
  const src = (raw && typeof raw === "object" ? raw : {}) as Record<string, Partial<Field> | undefined>;
  const out = {} as Extraction;
  for (const k of FIELDS) {
    const f = src[k];
    const value = typeof f?.value === "string" ? f.value.trim().slice(0, 100) : "";
    const quote = typeof f?.quote === "string" ? f.quote.trim().slice(0, 300) : "";
    const isDate = k === "noticeDate" || k === "designationDate";
    out[k] = !value || !quote || (isDate && !dateInQuote(value, quote)) ? empty : { value, quote, page: Number.isInteger(f?.page) ? (f!.page as number) : null };
  }
  const n = out.noticeDate;
  if (n.value && (!/공람/.test(n.quote ?? "") || n.value === out.designationDate.value)) out.noticeDate = empty;
  return out;
}
