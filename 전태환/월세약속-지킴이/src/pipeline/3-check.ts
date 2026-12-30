import { addMonths, hangul, money, sayDate, won } from "./1-read";
import type { Biz, Change, Diff, Item, Lease, Msg, Outcome, Raw } from "./types";
/* 3단계 맞춰 보기: 찾은 약속이 원문에 정말 있는지 확인하고, 계약서와 비교해 계산한다. 여기에는 AI가 없다. */

/** 근거로 댄 말 속에 그 숫자가 실제로 있는지 */
function grounded(r: Raw, said: Msg[]): boolean {
  const t = said.map((m) => m.text).join(" "); if (r.mode === "free") return /안 ?받|받지 ?않|면제|0원|공짜|무료|없이/.test(t);
  if (r.unit === "month") return [...t.matchAll(/(\d+|[일이삼사오한두세])\s*(년|개월|달)/g)].some((k) => (+k[1] || hangul(k[1]) || ({ 한: 1, 두: 2, 세: 3 } as Record<string, number>)[k[1]] || 0) * (k[2] === "년" ? 12 : 1) === r.amount);
  if (r.unit === "%") return new RegExp(`(^|\\D)${r.amount}\\s*(%|프로|퍼센트)`).test(t) || /절반|반만/.test(t) && r.amount === 50;
  if (r.item === "end") return !!r.date && t.replace(/\D+/g, " ").includes(`${+r.date.slice(5, 7)} ${+r.date.slice(8)}`);
  const all = t.split(/\s+/).flatMap((w, i, a) => [money(w), money(w + (a[i + 1] ?? "")), ...[...w.matchAll(/\d+/g)].map((x) => +x[0] * 1e4), ...[...w.matchAll(/[일이삼사오육칠팔구십백천]{2,}/g)].map((x) => hangul(x[0]) * 1e4)]); return all.includes(r.amount);
}
const AS: Record<Item, keyof Lease> = { rent: "rent", deposit: "deposit", end: "endDate" };
function after(r: Raw, now: string): string {
  if (r.item === "end") return r.unit === "month" ? (now ? addMonths(now, r.amount) : "") : r.date;
  const n = +now, a = r.unit === "%" ? n * r.amount / 100 : r.amount;
  if (r.mode === "free") return "0"; if (r.mode === "set") return String(r.amount); if (!now) return ""; return String(Math.max(0, r.mode === "cut" ? n - a : n + a));
}
export interface Checked { changes: Change[]; waiting: Change[]; dropped: Raw[] }
export function check(found: Raw[], second: Raw[] | null, msgs: Msg[], lease: Lease, landlord: string): Checked {
  const turn = (rs: Raw[], drop: Raw[]) => rs.flatMap((r) => {
    const said = msgs.filter((m) => r.ids.includes(m.id)); if (!said.length || !grounded(r, said)) { drop.push(r); return []; }
    // 집주인이 한 말이 근거에 없으면 '합의'로 보지 않는다.
    const status = r.status === "agreed" && !said.some((m) => m.who === landlord) ? "waiting" as const : r.status;
    return [{ ...r, status, ids: said.map((m) => m.id), key: "", before: lease[AS[r.item]], after: after(r, lease[AS[r.item]]), sure: false, temp: !!r.until }];
  });
  const last = (cs: Change[]) => (["deposit", "rent", "end"] as Item[]).flatMap((i) => { const c = cs.filter((x) => x.item === i && x.status === "agreed").sort((a, b) => Math.max(...a.ids) - Math.max(...b.ids)).at(-1); return c && c.after && c.after !== c.before ? [c] : []; });
  const dropped: Raw[] = [], all = turn(found, dropped), changes = last(all), other = second ? last(turn(second, [])) : [];
  for (const c of changes) { c.key = c.item; c.sure = other.some((o) => o.item === c.item && o.after === c.after); }
  // 규칙만 찾은 것도 버리지 않고 '확인 필요'로 보여 준다.
  const waiting = [...all.filter((c) => c.status === "waiting" && !changes.some((x) => x.item === c.item)), ...other.filter((o) => !changes.some((c) => c.item === o.item)).map((o) => ({ ...o, status: "waiting" as const }))];
  return { changes, waiting: waiting.map((c, i) => ({ ...c, key: `w${i}` })), dropped };
}
const sq = (s: string) => s.replace(/[\s,.]/g, "").replace(/^부산(광역)?시?/, "부산");
export function compare(lease: Lease, biz: Biz): Diff[] {
  const out: Diff[] = [];
  if (lease.address && biz.address && sq(lease.address) !== sq(biz.address)) out.push({ id: "address", title: "두 서류의 주소가 달라요", lease: lease.address, biz: biz.address });
  if (lease.tenant && biz.owner && sq(lease.tenant) !== sq(biz.owner)) out.push({ id: "name", title: "두 서류의 이름이 달라요", lease: lease.tenant, biz: biz.owner });
  return out;
}
export const NAME: Record<Item, string> = { rent: "월세", deposit: "보증금", end: "계약 끝나는 날" };
export const say = (i: Item, v: string) => (!v ? "모름" : i === "end" ? sayDate(v) : v === "0" ? "안 받음" : won(+v));
export const outcome = (c: Checked, d: Diff[]): Outcome => (c.changes.length || d.length ? "propose" : c.waiting.length ? "ask" : "none");
