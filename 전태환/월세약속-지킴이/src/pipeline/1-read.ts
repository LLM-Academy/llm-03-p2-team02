import type { Biz, Lease, Msg } from "./types";
/* 1단계 읽기: 카톡 내보내기 파일과 서류 글자를 정해진 모양으로 옮긴다. */
const p2 = (n: string | number) => String(n).padStart(2, "0");
const hm = (ap: string, h: string, m: string) => `${p2(+h % 12 + (ap === "오후" ? 12 : 0))}:${m}`;
const D = String.raw`(\d{4})\s*[년.\-]\s*(\d{1,2})\s*[월.\-]\s*(\d{1,2})\s*일?\.?`;
const PHONE = new RegExp(String.raw`^${D}\s*(오전|오후)\s*(\d{1,2}):(\d\d),\s*(.+?)\s:\s(.*)$`);
const PC = /^\[(.+?)\]\s*\[(오전|오후)\s*(\d{1,2}):(\d\d)\]\s?(.*)$/;
const DAY = new RegExp(String.raw`^[-\s]*${D}(?:\s*[월화수목금토일]요일)?[-\s]*$`);
const NEAT = /^(?:\[(\d{4}-\d\d-\d\d)\]\s*)?([^\s:：][^:：]{0,14}?)\s*[:：]\s*(.+)$/;

/** 카카오톡 '대화 내보내기'(폰, PC)와 "이름: 내용" 꼴을 읽는다. */
export function readChat(raw: string, day: string): Msg[] {
  const out: Msg[] = []; let date = day, kakao = false;
  const add = (d: string, time: string, who: string, text: string) => { out.push({ id: out.length + 1, date: d, time, who: who.trim(), text: text.trim() }); };
  for (const line of raw.replace(/\uFEFF/g, "").split(/\r?\n/).map((l) => l.trim())) {
    if (!line || /^저장한 날짜|님과 카카오톡 대화$/.test(line)) continue; let m;
    if ((m = line.match(PHONE))) { kakao = true; date = `${m[1]}-${p2(m[2])}-${p2(m[3])}`; add(date, hm(m[4], m[5], m[6]), m[7], m[8]); }
    else if ((m = line.match(DAY)) ) date = `${m[1]}-${p2(m[2])}-${p2(m[3])}`;
    else if ((m = line.match(PC))) { kakao = true; add(date, hm(m[2], m[3], m[4]), m[1], m[5]); }
    else if (!kakao && (m = line.match(NEAT))) { if (m[1]) date = m[1]; add(date, "", m[2], m[3]); }
    else if (out.length && !/님이 (들어왔|나갔)/.test(line)) out[out.length - 1].text += " " + line;
  }
  return out;
}

const TOPIC = /월세|임대료|차임|보증금|계약|연장|깎|내려|내릴|올려|올릴|올리|빼|할인|인상|면제|안 ?받|\d{2,}\s*(만|으로|로|원)|\d,\d{3}|(\d+|[한두세일이삼])\s*(년|달|개월)\s*만?\s*더|끝나는|나가야|비워/;
/** 돈과 계약 이야기 앞뒤 3줄만 남기고, 전화번호와 계좌번호를 가린다. AI에는 이것만 보낸다. */
export function trim(msgs: Msg[], max = 80): Msg[] {
  const keep = new Set<number>();
  msgs.forEach((m, i) => { if (TOPIC.test(m.text)) for (let j = i - 3; j <= i + 3; j++) keep.add(j); });
  return msgs.filter((_, i) => keep.has(i)).slice(-max).map((m) => ({ ...m, text: hide(m.text).slice(0, 300) }));
}
export const hide = (s: string) => s.replace(/01\d[-\s.]?\d{3,4}[-\s.]?\d{4}/g, "(전화번호)").replace(/\d{2,6}-\d{2,6}-\d{2,8}(-\d+)?|\b\d{10,}\b/g, "(계좌번호)");

const K: Record<string, number> = { 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 칠: 7, 팔: 8, 구: 9 };
/** '천오백', '이천' 같은 한글 숫자 */
export function hangul(s: string): number { let sum = 0, n = 0; for (const c of s) { if (K[c]) n = K[c]; else { const u = { 십: 10, 백: 100, 천: 1000 }[c]; if (!u) return 0; sum += (n || 1) * u; n = 0; } } return sum + n; }
/** 돈으로 적힌 말을 원으로. 없으면 0 */
export function money(s: string): number {
  const t = s.replace(/\s/g, "").replace(/(\d)\.(?=\d{3}(\D|$))/g, "$1,"); let m;
  if ((m = t.match(/(\d+)억(?:(\d[\d,]*)만?)?/))) return +m[1] * 1e8 + +(m[2] ?? "0").replace(/,/g, "") * 1e4;
  if ((m = t.match(/(\d[\d,]*)(백|천)?만/))) return +m[1].replace(/,/g, "") * (m[2] === "백" ? 100 : m[2] === "천" ? 1000 : 1) * 1e4;
  if ((m = t.match(/([일이삼사오육칠팔구십백천]+)만/))) return hangul(m[1]) * 1e4;
  if ((m = t.match(/(\d{1,3}(?:,\d{3})+)/))) return +m[1].replace(/,/g, "");
  if ((m = t.match(/(\d{5,})/))) return +m[1];
  return 0;
}
export const won = (n: number) => n === 0 ? "0원" : n % 1e4 ? `${n.toLocaleString("ko-KR")}원` : n >= 1e8 ? `${Math.floor(n / 1e8)}억${n % 1e8 ? ` ${(n % 1e8 / 1e4).toLocaleString("ko-KR")}만` : ""} 원` : `${(n / 1e4).toLocaleString("ko-KR")}만 원`;

export function toDate(s: string): string {
  const m = s.match(/(\d{4})\s*[년.\-/]\s*(\d{1,2})\s*[월.\-/]\s*(\d{1,2})/); if (!m) return "";
  const t = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); return t.getUTCMonth() === +m[2] - 1 && t.getUTCDate() === +m[3] ? t.toISOString().slice(0, 10) : "";
}
export const sayDate = (d: string) => (d ? `${d.slice(0, 4)}년 ${+d.slice(5, 7)}월${d.length > 7 ? ` ${+d.slice(8)}일` : ""}` : "");
/** 몇 달 뒤 같은 날. 월말이면 월말로 맞춘다(2027-02-28 + 1년 = 2028-02-29) */
export function addMonths(d: string, n: number): string { const [y, m, dd] = d.split("-").map(Number), end = (k: number) => new Date(Date.UTC(y, m + k, 0)).getUTCDate(); return new Date(Date.UTC(y, m - 1 + n, dd === end(0) ? end(n) : Math.min(dd, end(n)))).toISOString().slice(0, 10); }

const loose = (w: string) => [...w].join("\\s*");
type Field = [string, string, string[], "text" | "money" | "date" | "end"];
export const LEASE: Field[] = [["landlord", "집주인 (임대인)", ["임대인"], "text"], ["tenant", "사장님 (임차인)", ["임차인"], "text"], ["address", "가게 주소", ["소재지"], "text"], ["deposit", "보증금", ["보증금"], "money"], ["rent", "월세", ["차임", "월세", "월임대료"], "money"], ["startDate", "계약 시작일", ["계약기간"], "date"], ["endDate", "계약 끝나는 날", ["계약기간"], "end"]];
export const BIZ: Field[] = [["shop", "가게 이름", ["상호"], "text"], ["owner", "대표자", ["성명", "대표자"], "text"], ["address", "가게 주소", ["사업장소재지", "소재지"], "text"]];
export interface Got { fields: Record<string, string>; quotes: Record<string, string>; unclear: string[] }
function once(list: Field[], raw: string): Got {
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean), g: Got = { fields: {}, quotes: {}, unclear: [] };
  for (const [k, , labels, type] of list) {
    g.fields[k] = ""; g.quotes[k] = "";
    for (const l of labels) {
      const re = new RegExp(`${loose(l)}\\s*[:：;]?\\s*(.+)$`), line = lines.find((x) => re.test(x)); if (!line) continue;
      const v = line.match(re)![1].trim();
      g.quotes[k] = line; g.fields[k] = type === "money" ? String(money(v) || "") : type === "date" ? toDate(v) : type === "end" ? endOf(v) : v; if (g.fields[k]) break;
    }
    if (!g.fields[k] || type === "money" && /\d\.\d{3}/.test(g.quotes[k])) g.unclear.push(k); // 쉼표를 점으로 읽었으면 사람에게 묻는다
  }
  return g;
}
function endOf(v: string): string {
  const all = [...v.matchAll(/\d{4}\s*[년.\-/]\s*\d{1,2}\s*[월.\-/]\s*\d{1,2}/g)].map((x) => toDate(x[0])); if (all[1]) return all[1];
  const y = v.match(/부터\s*(\d+)\s*(년|개월)/); if (!all[0] || !y) return "";
  return new Date(Date.parse(addMonths(all[0], +y[1] * (y[2] === "년" ? 12 : 1))) - 864e5).toISOString().slice(0, 10);
}
/** 같은 사진을 두 번 읽은 글자를 맞춰 본다. 다르면 '확인 필요'로 돌린다. */
export function readDoc(list: Field[], first: string, second = ""): Got {
  const a = once(list, first); if (!second.trim()) return a; const b = once(list, second), sq = (s: string) => s.replace(/[\s,.]/g, "");
  for (const [k] of list) { if (sq(a.fields[k]) !== sq(b.fields[k]) && !a.unclear.includes(k)) a.unclear.push(k); if (!a.fields[k] && b.fields[k]) { a.fields[k] = b.fields[k]; a.quotes[k] = b.quotes[k]; } }
  return a;
}
export const EMPTY_LEASE: Lease = { landlord: "", tenant: "", address: "", deposit: "", rent: "", startDate: "", endDate: "" };
export const EMPTY_BIZ: Biz = { shop: "", owner: "", address: "" };
