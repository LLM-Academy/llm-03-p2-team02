/** 숫자로 끝나는 것만 본다. "2. 원하는 곳"의 번호가 금액으로 읽히지 않게 한다. */
const NUM = "\\d(?:[\\d,.]*\\d)?";
const UNIT = "(?:[십백천]?\\s*만|[십백천]?\\s*억|[십백천])";
/** "3 원칙", "1 원문"처럼 돈이 아닌 "원"은 뺀다. "3개월", "4개월분"에는 걸리지 않는다. */
const AMOUNT = new RegExp(
  [
    `${NUM}\\s*${UNIT}(?:\\s*${NUM}\\s*${UNIT}?)*\\s*원`,
    `${NUM}\\s*원(?!칙|문|본|래|형|고|주민)`,
    `${NUM}\\s*억(?!울|지|제)(?:\\s*${NUM}\\s*[십백천]?\\s*만)?`,
    "[일이삼사오육칠팔구십백천수몇][일이삼사오육칠팔구십백천]*\\s*[만억]\\s*원",
    "[₩￦]\\s*\\d[\\d,]*",
  ].join("|"), "g");

/** 금액이 숫자로만 들어 있을 때 칸 이름으로 알아본다. */
export const MONEY_KEY = /금액|보상금|보상액|이전비|이사비|amount|won|krw/i;

/** "3,000만 원", "3천만원", "삼천만 원", "30000000원"을 모두 30000000으로. "수천만 원"처럼 정해지지 않은 금액은 null */
export function toWon(s: string): number | null {
  if (/[수몇]/.test(s)) return null;
  let total = 0, section = 0, num = 0;
  for (const [t] of s.replace(/[,\s]/g, "").matchAll(/\d+(?:\.\d+)?|[일이삼사오육칠팔구십백천만억]/g)) {
    const digit = "일이삼사오육칠팔구".indexOf(t) + 1, small = { 십: 10, 백: 100, 천: 1000 }[t], big = { 만: 1e4, 억: 1e8 }[t];
    if (/^\d/.test(t)) num = Number(t);
    else if (digit) num = digit;
    else if (small) { section += (num || 1) * small; num = 0; }
    else if (big) { total += (section + num || 1) * big; section = num = 0; }
  }
  return Math.round(total + section + num);
}

export const findAmounts = (text: string) => [...text.matchAll(AMOUNT)].map((m) => ({ at: m.index, text: m[0], won: toWon(m[0]) }));
