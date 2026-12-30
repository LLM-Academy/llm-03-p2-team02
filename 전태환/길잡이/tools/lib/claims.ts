/** 글에 나온 날짜와 금액을 꺼내고, 근거 자료에 같은 값이 있는지 견준다. */
import { findAmounts } from "./amount.ts";
import { FULL_DATE, toIso } from "./text.ts";

/**
 * key는 견줄 때 쓰는 값. 날짜는 "2024-03-15", 일이 없으면 "2024-03", 연도가 없으면 "--03-15". 금액은 원 단위 숫자.
 * 달력에 없는 날짜나 "수천만 원"은 null이고, 근거가 있을 수 없는 값으로 본다.
 */
export interface Claim { kind: "날짜" | "금액"; at: number; text: string; key: string | null }

const RANGE_END = /^[\s.일]*(?:\([^)]{1,3}\)\s*)?(?:부터|[~∼〜\-–])\s*(\d{1,2})\s*[.월/]\s*(\d{1,2})(?!\d)/;
const SHORT_YEAR = /(?<!\d)(?:'|‘|’)(\d{2})\s*[.년]\s*(\d{1,2})\s*[.월]\s*(\d{1,2})(?!\d)|(?<!\d)(\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})(?=\s*일)/g;
const YEAR_MONTH = /(?<!\d)(\d{4})\s*년\s*(\d{1,2})\s*월/g;
const MONTH_DAY = /(?<!\d)(\d{1,2})\s*월\s*(\d{1,2})\s*일/g;

export function findClaims(raw: string): Claim[] {
  const text = raw.normalize("NFKC");
  const out: Claim[] = [];
  // 이미 읽은 날짜는 지워서 "2024년 3월 15일"이 "2024년 3월"과 "3월 15일"로 또 읽히지 않게 한다.
  let rest = text;
  const take = (at: number, len: number, key: string | null) => {
    out.push({ kind: "날짜", at, text: text.slice(at, at + len), key });
    rest = rest.slice(0, at) + " ".repeat(len) + rest.slice(at + len);
  };
  for (const m of text.matchAll(FULL_DATE)) {
    const year = m[1] ?? m[4]!, end = m.index + m[0].length;
    take(m.index, m[0].length, toIso(year, m[2] ?? m[5]!, m[3] ?? m[6]!));
    // "2022. 5. 1. ~ 5. 31."의 뒤 날짜는 앞의 연도를 따른다.
    const r = RANGE_END.exec(rest.slice(end));
    if (r) take(end + r[0].search(/\d/), r[0].length - r[0].search(/\d/), toIso(year, r[1]!, r[2]!));
  }
  for (const m of [...rest.matchAll(SHORT_YEAR)]) take(m.index, m[0].length, toIso(`20${m[1] ?? m[4]}`, m[2] ?? m[5]!, m[3] ?? m[6]!));
  for (const m of [...rest.matchAll(YEAR_MONTH)]) take(m.index, m[0].length, toIso(m[1]!, m[2]!, "1")?.slice(0, 7) ?? null);
  // 2월 29일이 있도록 윤년으로 확인한다.
  for (const m of [...rest.matchAll(MONTH_DAY)]) take(m.index, m[0].length, toIso("2024", m[1]!, m[2]!)?.replace("2024", "-") ?? null);
  for (const a of findAmounts(rest)) out.push({ kind: "금액", at: a.at, text: a.text, key: a.won === null ? null : String(a.won) });
  return out.sort((a, b) => a.at - b.at);
}

/** 근거의 값이 주장과 같은지. 덜 자세한 주장("2024년 3월")은 더 자세한 근거("2024-03-15")로 뒷받침된다. 거꾸로는 안 된다. */
export function supports(evidence: Claim, claim: Claim): boolean {
  if (claim.kind !== evidence.kind || claim.key === null || evidence.key === null) return false;
  if (claim.key === evidence.key) return true;
  if (claim.kind === "금액" || evidence.key.length !== 10) return false;
  return claim.key.startsWith("--") ? evidence.key.endsWith(claim.key.slice(1)) : claim.key.length === 7 && evidence.key.startsWith(claim.key);
}
