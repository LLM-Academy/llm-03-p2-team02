import type { Data, Photo, Review } from '../types.ts'
import { KINDS, badReview, fieldsOf, stamped, type Item, type Kinds } from './review.ts'
/** 검수 기록 하나. base는 짚을 때의 자료를 줄인 값이라, 그 뒤 자료가 바뀌면 다시 쓰지 않는다. 자료의 값 자체는 옮기지 않는다 */
export interface Row { kind: Kinds; id: string; base: string; review: Review }
export const APP = 'first-guitar-v3'
/** app은 내보낸 화면의 판, version은 그때의 자료 판. photos는 그 브라우저에서 더한 사진 기록 */
export interface Ledger { type: 'first-guitar-review'; schema: 1 | 2; app?: string; scope?: string; version: string; photos?: Photo[]; savedAt: string; rows: Row[] }
export interface Applied { data: Data; used: Row[]; skipped: { id: string; why: string }[] }
/** 항목의 값과 근거를 줄인 값. 지어낸 값을 막는 암호가 아니라, 바뀐 자료를 알아보는 용도 */
export function print(k: Kinds, x: Item): string { const s = JSON.stringify([fieldsOf(k, x).map(f => [f.key, f.value]), x.proof]); let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36) + '.' + s.length }
const list = (d: Data, k: Kinds) => d[k] as Item[]
/** 검수 기록을 자료에 얹는다. 자료가 바뀌었거나 기록이 잘못됐으면 쓰지 않고 이유를 돌려준다 */
export function apply(d: Data, rows: Row[]): Applied {
  const used: Row[] = [], skipped: Applied['skipped'] = [], next = { ...d }, when = new Map<string, Set<string>>()
  for (const r of rows) for (const t of Object.values(r?.review?.ticks ?? {})) when.set(t, (when.get(t) ?? new Set()).add(`${r.kind}/${r.id}`))
  for (const r of rows) {
    const no = (why: string) => skipped.push({ id: String(r?.id ?? '알 수 없음').slice(0, 60), why })
    if (!r || !KINDS.includes(r.kind)) { no('알 수 없는 종류'); continue }
    const now = list(next, r.kind).find(x => x.id === r.id)
    if (!now) { no('지금 자료에 없는 항목'); continue }
    if (!r.review) { no('대조 기록이 없음'); continue }
    if (r.base !== print(r.kind, now)) { no('짚은 뒤에 자료나 근거가 바뀜. 다시 대조해야 함'); continue }
    if (Object.values(r.review.ticks ?? {}).some(t => when.get(t)!.size > 1)) { no('여러 항목이 같은 순간에 짚은 것으로 적힘. 일괄 완료는 받지 않음'); continue }
    let x: Item; try { x = stamped(r.kind, { ...now, review: r.review }) } catch { no('읽을 수 없는 기록'); continue }
    const e = badReview(r.kind, x); if (e) { no(e); continue }
    Object.assign(next, { [r.kind]: list(next, r.kind).map(i => (i.id === r.id ? x : i)) }); used.push(r)
  }
  return { data: next, used, skipped }
}
export const row = (k: Kinds, x: Item): Row => ({ kind: k, id: x.id, base: print(k, x), review: x.review! })
export const pack = (d: Data, at: string, photos: Photo[] = []): Ledger => ({ type: 'first-guitar-review', schema: 2, app: APP, scope: '팀의 원문 대조 기록. 매장의 공식 확인이 아님', photos: photos.map(p => ({ ...p, review: null })), version: d.settings.version, savedAt: at, rows: KINDS.flatMap(k => list(d, k).filter(x => x.review).map(x => row(k, x))) })
/** 이미 있는 기록과 다른 것을 골라낸다. 조용히 덮어쓰지 않고 사람에게 묻기 위한 것 */
export function split(d: Data, rows: Row[]): { free: Row[]; hit: Row[]; same: number } {
  const free: Row[] = [], hit: Row[] = []; let same = 0
  for (const r of rows) { const old = r && KINDS.includes(r.kind) ? list(d, r.kind).find(x => x.id === r.id)?.review : null; if (!old) free.push(r); else if (JSON.stringify(old) === JSON.stringify(r.review)) same++; else hit.push(r) }
  return { free, hit, same }
}
export const unpack = (text: string): Row[] => open(text).rows
export function open(text: string): Ledger { let j: Ledger; try { j = JSON.parse(text) } catch { throw new Error('JSON으로 읽을 수 없습니다') } if (j?.type !== 'first-guitar-review' || ![1, 2].includes(j.schema) || !Array.isArray(j.rows)) throw new Error('이 화면에서 내보낸 검수 파일이 아닙니다'); return { ...j, photos: Array.isArray(j.photos) ? j.photos : [] } }
