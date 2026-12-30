export interface Word { t: string; x: number; y: number; w: number; h: number }
export interface Line { text: string; words: Word[] }
export interface Box { x: number; y: number; w: number; h: number }
/** 한 칸이 사진 어디에 있는지: 줄 전체와 값 부분의 낱말들 */
export interface Spot { line: Box; value: Word[] }

const sq = (s: string) => s.replace(/[\s,.:：]/g, "");
export const around = (ws: Box[]): Box => {
  const x = Math.min(...ws.map((w) => w.x)), y = Math.min(...ws.map((w) => w.y));
  return { x, y, w: Math.max(...ws.map((w) => w.x + w.w)) - x, h: Math.max(...ws.map((w) => w.y + w.h)) - y };
};

export function locate(lines: Line[], quote: string): Spot | null {
  const hit = quote && lines.find((l) => l.words.length && sq(l.text) === sq(quote));
  if (!hit) return null;
  const colon = hit.words.findIndex((w) => /[:：]/.test(w.t));
  const digit = /년/.test(quote) ? hit.words.findIndex((w) => /\d{4}/.test(w.t)) : -1;
  const from = colon >= 0 ? colon + 1 : digit > 0 ? digit : 1;
  // 얼룩이나 줄이 낱말로 읽힌 것은 뺀다.
  const value = hit.words.slice(from).filter((w) => /[0-9A-Za-z가-힣]/.test(w.t) && w.h < 0.06);
  return { line: around(hit.words), value: value.length ? value : hit.words };
}

/** 상대 서류에 없는 낱말만 고른다. 예: 12 와 21 */
export function differ(a: Word[], b: Word[]): Word[] {
  const other = new Set(b.map((w) => sq(w.t)));
  const d = a.filter((w) => sq(w.t) && !other.has(sq(w.t)));
  return d.length ? d : a;
}
