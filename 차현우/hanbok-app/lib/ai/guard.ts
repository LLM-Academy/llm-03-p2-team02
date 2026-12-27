import type { Listing } from "./schema.ts";

const num = (s: string) => Number(s.replace(/,/g, ""));

/** 상인이 한국어로 적은 금액을 모두 숫자로 바꾼다. "3만 5천원" → 35000 */
export function koreanAmounts(text: string): Set<number> {
  const found = new Set<number>();
  for (const m of text.matchAll(/(\d[\d,]*(?:\.\d+)?)\s*만\s*(?:(\d[\d,]*)\s*(천)?)?/g)) {
    found.add(Math.round(num(m[1]) * 10000 + (m[2] ? num(m[2]) * (m[3] ? 1000 : 1) : 0)));
    found.add(Math.round(num(m[1]) * 10000));
  }
  for (const m of text.matchAll(/(\d[\d,]*)\s*천\s*원/g)) found.add(num(m[1]) * 1000);
  for (const m of text.matchAll(/(\d[\d,]*(?:\.\d+)?)\s*(?:원|won|krw|달러|불|엔|유로|dollars?|usd)/gi)) found.add(num(m[1]));
  for (const m of text.matchAll(/[₩$€£¥]\s*(\d[\d,]*(?:\.\d+)?)/g)) found.add(num(m[1]));
  for (const m of text.matchAll(/\d[\d,]{3,}/g)) found.add(num(m[0]));
  return found;
}

const FOREIGN = /[$€£¥]|\b(?:usd|eur|gbp|jpy|dollars?|euros?|pounds?|yen)\b/i;
const FOREIGN_KO = /[$€£¥]|usd|달러|불|엔|유로|파운드/i;
const SCALE: Record<string, number> = { k: 1e3, thousand: 1e3, million: 1e6 };

/** 영어 글에 상인이 말하지 않은 금액이나 할인율이 있으면 이유를 돌려준다. 비어 있으면 통과. */
export function priceProblems(english: string, merchantKo: string): string[] {
  const allowed = koreanAmounts(merchantKo);
  const problems: string[] = [];
  const amount = /(?:(?:US)?\$|[₩€£¥]|\b(?:KRW|USD|EUR|GBP|JPY)\b)\s*(\d[\d,]*(?:\.\d+)?)\s*(k|thousand|million)?\b|(\d[\d,]*(?:\.\d+)?)\s*(k|thousand|million)?\s*(?:Korean\s+)?(?:won|KRW|USD|EUR|GBP|JPY|dollars?|euros?|pounds|yen)\b/gi;

  let rest = english;
  for (const m of english.matchAll(amount)) {
    rest = rest.replace(m[0], " ");
    const value = Math.round(num(m[1] ?? m[3]) * (SCALE[(m[2] ?? m[4] ?? "").toLowerCase()] ?? 1) * 100) / 100;
    const wrongCurrency = FOREIGN.test(m[0]) && !FOREIGN_KO.test(merchantKo);
    if (!allowed.has(value) || wrongCurrency) problems.push(`사장님이 적지 않은 금액: ${m[0].trim()}`);
  }
  // "three hundred thousand won"처럼 글자로 쓴 금액은 비교할 수 없으므로 막는다.
  const words = rest.match(/\b(?:hundred|thousand|million)\s+(?:Korean\s+)?(?:won|dollars?)\b/i);
  if (words) problems.push(`숫자로 확인할 수 없는 금액: ${words[0]}`);
  // 화폐가 붙지 않은 큰 수도 금액으로 본다. 연도는 뺀다.
  for (const m of rest.matchAll(/\d{1,3}(?:,\d{3})+|\d{4,}/g)) if (!/^(19|20)\d\d$/.test(m[0]) && !allowed.has(num(m[0]))) problems.push(`사장님이 적지 않은 숫자: ${m[0]}`);
  const free = english.match(/(?<!feel )\bfree\b|\bno (?:extra )?charge|\bcomplimentary\b/i);
  if (free && !/무료|공짜|안 받|그냥 (?:해|드)/.test(merchantKo)) problems.push(`사장님이 적지 않은 말: ${free[0]} (무료)`);
  for (const m of english.matchAll(/(\d+(?:\.\d+)?)\s*(?:%|percent)/gi)) {
    if (!new RegExp(`(?<![\\d.])${m[1].replace(".", "\\.")}\\s*(?:%|퍼센트|프로)`).test(merchantKo)) problems.push(`사장님이 적지 않은 비율: ${m[0]}`);
  }
  return problems;
}

export function listingProblems(r: Listing, merchantKo: string): string[] {
  const all = [r.maps_en, r.instagram_en, r.etsy_title_en, r.etsy_description_en, r.etsy_tags.join("\n")].join("\n");
  const problems = priceProblems(all, merchantKo);
  if (r.maps_en.length > 750) problems.push("지도 소개가 750자를 넘습니다.");
  if (r.etsy_title_en.length > 140) problems.push("엣시 제목이 140자를 넘습니다.");
  return problems;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?";
const EN_NUMBER = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];
const enNumber = (word: string) => (/^an?$/i.test(word) ? 1 : EN_NUMBER.includes(word.toLowerCase()) ? EN_NUMBER.indexOf(word.toLowerCase()) : Number(word));
const KO_NUMBER: Record<string, number> = { 한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10 };
const KO_DAYS: Record<string, number> = { 하루: 1, 이틀: 2, 사흘: 3, 나흘: 4, 닷새: 5, 엿새: 6, 열흘: 10, 보름: 15 };

/** 글에 나온 달: "3월", "2027-03-15", "March", "3/15" */
export function monthsIn(source: string): Set<number> {
  const months = new Set([...source.matchAll(/(\d{1,2})\s*월|\d{4}-(\d{2})-\d{2}|(?<![\d/])(\d{1,2})\/\d{1,2}(?!\d)/g)].map((m) => Number(m[1] ?? m[2] ?? m[3])));
  for (const m of source.matchAll(new RegExp(`\\b${MONTH}`, "gi"))) months.add(MONTHS.indexOf(m[1].toLowerCase()) + 1);
  return months;
}

/** 영어 글의 치수, 기간, 날짜가 근거 글에 없으면 이유를 돌려준다. 납기와 치수를 지어내는 것을 막는다. */
export function factProblems(english: string, source: string): string[] {
  const numbers = new Set([...source.matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0])));
  for (const m of source.matchAll(/(한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)\s*(?:주|달|시간)/g)) numbers.add(KO_NUMBER[m[1]]);
  for (const [word, n] of Object.entries(KO_DAYS)) if (source.includes(word)) numbers.add(n);
  if (source.includes("일주일")) numbers.add(1);
  EN_NUMBER.forEach((word, n) => new RegExp(`\\b${word}\\b`, "i").test(source) && numbers.add(n));
  const months = monthsIn(source);

  const problems: string[] = [];
  for (const m of english.matchAll(new RegExp(`(\\d+(?:\\.\\d+)?|\\b(?:an?|${EN_NUMBER.join("|")}))[\\s-]*(?:(?:business|working|full|whole)\\s+)?(?:cm\\b|centimet|inch|weeks?\\b|days?\\b|months?\\b)`, "gi"))) {
    if (!numbers.has(enNumber(m[1]))) problems.push(`근거가 없는 치수나 기간: ${m[0]}. 숫자로 다시 적어 주세요.`);
  }
  for (const m of english.matchAll(new RegExp(`\\b${MONTH}\\s+(\\d{1,2})\\b|\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}`, "gi"))) {
    const month = MONTHS.indexOf((m[1] ?? m[4]).toLowerCase()) + 1;
    if (!months.has(month) || !numbers.has(Number(m[2] ?? m[3]))) problems.push(`근거가 없는 날짜: ${m[0]}. 날짜를 숫자로 다시 적어 주세요.`);
  }
  for (const m of english.matchAll(/\b\d{4}-(\d{2})-(\d{2})\b|(?<![\d/])(\d{1,2})\/(\d{1,2})(?!\d)/g)) {
    if (!months.has(Number(m[1] ?? m[3])) || !numbers.has(Number(m[2] ?? m[4]))) problems.push(`근거가 없는 날짜: ${m[0]}. 날짜를 숫자로 다시 적어 주세요.`);
  }
  return problems;
}

/** 답장은 상인이 쓴 글과 손님이 이미 말한 것만 담을 수 있다. 가격은 상인이 쓴 것만 된다. */
export const replyProblems = (english: string, merchantKo: string, customer: string) => [...priceProblems(english, merchantKo), ...factProblems(english, `${merchantKo}\n${customer}`)];
