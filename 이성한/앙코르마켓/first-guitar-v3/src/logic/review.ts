import type { Brand, Data, Fact, Gear, Model, Offer, Option, Photo, Proof, Review, Store } from '../types.ts'
import { HAND, HUE, PERMIT, TYPE, won } from './words.ts'
export const KINDS = ['brands', 'models', 'options', 'photos', 'offers', 'gear', 'stores'] as const
export type Kinds = typeof KINDS[number]
export type Item = Brand | Model | Option | Photo | Offer | Gear | Store
export interface Field { key: string; label: string; value: string }
export const SALE = (f: Fact) => (f.value === 'yes' ? '판매 중' : f.value === 'no' ? '품절' : '모름')
export const SHIP = (o: Offer) => (o.ship?.value === 'now' ? '당일 출고 대상' : o.ship?.value === 'wait' ? '재고 입고 후 출고' : '모름')
/** 사람이 원문에서 하나씩 짚어 봐야 하는 항목 */
const YN = (v: 'yes' | 'no' | null) => (v === 'yes' ? '일치' : v === 'no' ? '다름' : '확인 안 됨')
export const PRICE = (o: Offer) => (o.price.amount ? won(o.price.amount) + (o.price.deal ? ` (시간 할인가 ${won(o.price.deal.amount)})` : '') : '없음')
export function fieldsOf(k: Kinds, item: Item): Field[] {
  if (k === 'brands') { const b = item as Brand; return [{ key: 'name', label: '브랜드', value: b.name }, { key: 'listing', label: '이름이 나온 곳', value: b.listing || '없음' }] }
  if (k === 'options') { const o = item as Option; return [{ key: 'name', label: '색상 이름', value: o.name + (o.code ? ` (${o.code})` : '') }, { key: 'finish', label: '마감과 색', value: `마감 ${o.finish ?? '표기 없음'}, 색 ${o.tone ?? '표기 없음'}` }, { key: 'hues', label: '색 계열 (우리 분류)', value: o.hues.map(h => HUE[h]).join(', ') || '모름' }, { key: 'maker', label: '제조사 색상 목록', value: o.maker === 'yes' ? '있음' : o.maker === 'no' ? '없음' : '확인 안 됨' }] }
  if (k === 'photos') { const p = item as Photo; return [{ key: 'permission', label: '사용 허락', value: `${PERMIT[p.permission]}${p.license ? `, ${p.license}` : ''}, 권리자 ${p.author || '모름'}` }, { key: 'model', label: '모델', value: YN(p.match.model) }, { key: 'color', label: '색상', value: YN(p.match.color) }, { key: 'hand', label: '방향', value: `${HAND[p.hand]}, ${YN(p.match.hand)}` }] }
  if (k === 'models') { const m = item as Model; return [{ key: 'name', label: '모델', value: `${m.brand} ${m.name}` }, { key: 'type', label: '종류와 방향', value: `${TYPE[m.type]}, ${HAND[m.hand]}` }, ...m.spec.map(s => ({ key: s.id, label: s.label, value: s.value }))] }
  if (k === 'offers') { const o = item as Offer; return [{ key: 'title', label: '상품', value: `${o.title} (상품 번호 ${o.sku})` }, { key: 'price', label: '판매가', value: PRICE(o) }, { key: 'color', label: '판매 옵션', value: o.color + (o.barcode ? ` (바코드 ${o.barcode})` : '') }, { key: 'includes', label: '구성', value: o.includes.map(i => i.name).join(', ') || '적힌 것 없음' }, { key: 'sale', label: '온라인 판매', value: SALE(o.states.onSale) }, { key: 'ship', label: '출고 안내', value: SHIP(o) }] }
  if (k === 'gear') { const g = item as Gear; return [{ key: 'name', label: '이름', value: g.name }, { key: 'price', label: '판매가', value: g.price.amount ? won(g.price.amount) : '없음' }] }
  const s = item as Store; return [{ key: 'name', label: '매장', value: s.name }, { key: 'address', label: '주소', value: s.address }, { key: 'hours', label: '영업시간', value: s.hours }, { key: 'way', label: '오는 길', value: s.way }, { key: 'tel', label: '연락처', value: s.channels.filter(c => c.kind === 'tel').map(c => c.label).join(', ') }, ...s.services.map(v => ({ key: 'svc.' + v.id, label: v.label, value: v.text }))]
}
export const proofOf = (x: Item, key: string): Proof | null => x.proof?.[key] ?? null
export const sourceOf = (k: Kinds, x: Item): string | null => (k === 'photos' ? (x as Photo).page : k === 'offers' ? (x as Offer).url : k === 'gear' ? (x as Gear).url : (x as Model | Store).check?.src ?? null)
const same = (r: Review, f: Field[]) => f.length > 0 && f.every(x => r.seen?.[x.key] === x.value && !r.wrong?.[x.key] && !r.lack?.[x.key])
/** 사람이 원문과 같다고 짚은 항목. 하나씩 저장할 수 있고, 모두 짚어야 대조가 끝난다 */
export const seenOf = (k: Kinds, x: Item) => fieldsOf(k, x).filter(f => x.review?.seen?.[f.key] === f.value && !x.review.wrong?.[f.key] && !x.review.lack?.[f.key]).map(f => f.key)
/** 사람이 모든 항목을 짚었고, 그 뒤로 자료가 바뀌지 않았을 때만 대조한 것으로 본다 */
export const reviewed = (k: Kinds, x: Item) => !!x.review && same(x.review, fieldsOf(k, x))
/** 사람이 짚은 값에만 그 사람과 짚은 시각을 확인 기록으로 적는다 */
export function stamped<T extends Item>(k: Kinds, x: T): T {
  const r = x.review; if (!r) return x
  const on = new Set(seenOf(k, x)), check = (key: string) => ({ at: r.ticks?.[key] ?? r.at, by: r.by, via: 'online' as const, src: sourceOf(k, x) })
  if (k === 'offers') { const o = x as Offer; return { ...o, price: { ...o.price, check: o.price.amount && on.has('price') ? check('price') : o.price.check }, ship: { value: o.ship?.value ?? null, check: o.ship?.value && on.has('ship') ? check('ship') : o.ship?.check ?? null }, states: { ...o.states, onSale: { ...o.states.onSale, check: o.states.onSale.value && on.has('sale') ? check('sale') : o.states.onSale.check } } } as unknown as T }
  if (k === 'gear') { const g = x as Gear; return { ...g, price: { ...g.price, check: g.price.amount && on.has('price') ? check('price') : g.price.check } } as unknown as T }
  return (k === 'models' || k === 'stores') && reviewed(k, x) ? { ...x, check: { at: r.at, by: r.by, via: k === 'models' ? 'maker' : 'online', src: sourceOf(k, x) } } as T : x
}
/** 짚은 항목만 적는다. ticks에 없는 항목은 미완료로 남고, 앞서 짚은 항목은 값이 그대로일 때만 이어 간다 */
export function sign<T extends Item>(k: Kinds, x: T, by: string, at: string, ticks?: Record<string, string>, wrong: Record<string, string> = {}, lack: Record<string, string> = {}): T {
  const all = fieldsOf(k, x), t = ticks ?? Object.fromEntries(all.map(f => [f.key, at])), old = x.review, seen: Record<string, string> = {}, times: Record<string, string> = {}, bad: Record<string, string> = {}, thin: Record<string, string> = {}
  let kept = false
  for (const f of all) {
    if (f.key in wrong) { bad[f.key] = wrong[f.key]!; continue }
    if (f.key in lack) { thin[f.key] = lack[f.key]!; continue }
    if (f.key in t) { seen[f.key] = f.value; times[f.key] = t[f.key]! }
    else if (old?.seen?.[f.key] === f.value && old.ticks?.[f.key]) { seen[f.key] = f.value; times[f.key] = old.ticks[f.key]!; kept = true }
    else if (old?.wrong?.[f.key]) { bad[f.key] = old.wrong[f.key]!; kept = true }
    else if (old?.lack?.[f.key]) { thin[f.key] = old.lack[f.key]!; kept = true }
  }
  const names = kept && old && !old.by.split(', ').includes(by) ? `${old.by}, ${by}` : kept && old ? old.by : by
  return stamped(k, { ...x, review: { by: names, at, seen, ticks: times, ...(Object.keys(bad).length ? { wrong: bad } : {}), ...(Object.keys(thin).length ? { lack: thin } : {}) } })
}
const human = (by: string | undefined) => !!by?.trim() && !/claude|gpt|gemini|\bAI\b|인공지능/i.test(by)
/** 대조 기록 하나의 문제. 없으면 null */
export function badReview(k: Kinds, x: Item): string | null {
  const r = x.review; if (!r) return null
  if (!r.by?.trim() || !Number.isFinite(new Date(r.at).getTime())) return '대조한 사람과 날짜가 있어야 합니다'
  if (!human(r.by)) return '대조는 사람만 할 수 있습니다'
  if (!sourceOf(k, x)) return '원문 주소가 없어 대조할 수 없습니다'
  const f = fieldsOf(k, x), seen = Object.entries(r.seen ?? {})
  if (!seen.length && !Object.keys(r.wrong ?? {}).length && !Object.keys(r.lack ?? {}).length) return '짚은 항목이 없습니다'
  if (seen.some(([key, v]) => f.find(i => i.key === key)?.value !== v)) return '대조한 뒤 자료가 바뀌었습니다. 다시 대조하세요'
  if (seen.some(([key]) => !Number.isFinite(new Date(r.ticks?.[key] ?? '').getTime()))) return '항목마다 짚은 시각이 있어야 합니다'
  return null
}
export function badReviews(d: Data): string[] { return KINDS.flatMap(k => (d[k] as Item[]).flatMap(x => { const e = badReview(k, x); return e ? [`${x.id}: ${e}`] : [] })) }
/** 한 번 저장할 때 새로 대조한 것이 몇 개인지. 일괄 완료를 막는 데 쓴다 */
export const newReviews = (old: Data, next: Data) => KINDS.flatMap(k => (next[k] as Item[]).filter(x => x.review && JSON.stringify(x.review) !== JSON.stringify((old[k] as Item[]).find(o => o.id === x.id)?.review ?? null)).map(x => x.id))
