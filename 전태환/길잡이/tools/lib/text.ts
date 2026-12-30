/** 띄어쓰기만 지운다. 구역명과 사업 단계 비교에 쓴다. "중동5-1구역"과 "중동51구역"은 다르게 남는다. */
export const squeeze = (s: string): string => s.normalize("NFKC").replace(/[\s\p{Cf}]/gu, "");

/**
 * 인용 비교용. 띄어쓰기와 문장부호를 지운다(시제품 locate.ts의 방식).
 * 다만 숫자와 숫자 사이의 경계는 "|"로 남긴다. 그냥 지우면 "5. 11."과 "51. 1."이 같아진다.
 */
export const forQuote = (s: string): string =>
  s
    .normalize("NFKC")
    .replace(/\p{Cf}/gu, "")
    .replace(/(?<=\d),(?=\d{3}(?!\d))/g, "")
    // ㆍ(아래아 가운뎃점)는 문장부호가 아니라 글자로 분류되어 따로 적는다.
    .replace(/[\s\p{P}\p{S}\u318D\u119E]+/gu, (_, at: number, all: string) => {
      const next = all.slice(at).search(/[^\s\p{P}\p{S}\u318D\u119E]/u);
      return at > 0 && /\d/.test(all[at - 1]!) && next >= 0 && /\d/.test(all[at + next]!) ? "|" : "";
    });

/** 인용이 글 안에 있는지. 숫자가 중간에서 잘린 것("5. 1."이 "15. 1." 안에 있음)은 있다고 보지 않는다. */
export function hasQuote(text: string, quote: string): boolean {
  const t = forQuote(text), q = forQuote(quote);
  if (!q) return false;
  for (let at = t.indexOf(q); at >= 0; at = t.indexOf(q, at + 1)) {
    const cutStart = /^\d/.test(q) && /\d/.test(t[at - 1] ?? "");
    const cutEnd = /\d$/.test(q) && /\d/.test(t[at + q.length] ?? "");
    if (!cutStart && !cutEnd) return true;
  }
  return false;
}

/** 달력에 없는 날짜면 null */
export function toIso(y: string, m: string, d: string): string | null {
  const iso = `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`, t = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(t.getTime()) && t.toISOString().startsWith(iso) ? iso : null;
}

/** 연월일이 모두 있는 날짜. 앞의 세 묶음 또는 뒤의 세 묶음에 연, 월, 일이 들어온다. */
export const FULL_DATE = /(?<!\d)(\d{4})(?:\s*년\s*|\s*[.\-/]\s*)(\d{1,2})(?:\s*월\s*|\s*[.\-/]\s*)(\d{1,2})(?!\d)|(?<!\d)((?:19|20)\d{2})(\d{2})(\d{2})(?!\d)/g;

/** 글에 나온 날짜를 모두 YYYY-MM-DD로 바꿔 돌려준다. 달력에 없는 날짜는 뺀다. */
export const findDates = (s: string): string[] => [
  ...new Set([...s.normalize("NFKC").matchAll(FULL_DATE)].flatMap((m) => toIso(m[1] ?? m[4]!, m[2] ?? m[5]!, m[3] ?? m[6]!) ?? [])),
];
