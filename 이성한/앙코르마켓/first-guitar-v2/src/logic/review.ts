import type { Data, Fact, Gear, Model, Offer, Proof, Review, Store } from '../types.ts'
import { HAND, TYPE, won } from './words.ts'
export type Kinds = 'models' | 'offers' | 'gear' | 'stores'
export interface Field { key: string; label: string; value: string }
export const SALE = (f: Fact) => (f.value === 'yes' ? '판매 중' : f.value === 'no' ? '품절' : '모름')
export const SHIP = (o: Offer) => (o.ship?.value === 'now' ? '당일 출고 대상' : o.ship?.value === 'wait' ? '재고 입고 후 출고' : '모름')
/** 사람이 원문에서 하나씩 짚어 봐야 하는 항목 */
export function fieldsOf(k: Kinds, item: Model | Offer | Gear | Store): Field[] {
  if (k === 'models') { const m = item as Model; return [{ key: 'name', label: '모델', value: `${m.brand} ${m.name}` }, { key: 'type', label: '종류와 방향', value: `${TYPE[m.type]}, ${HAND[m.hand]}` }, ...m.spec.map(s => ({ key: s.id, label: s.label, value: s.value }))] }
  if (k === 'offers') { const o = item as Offer; return [{ key: 'title', label: '상품', value: `${o.title} (상품 번호 ${o.sku})` }, { key: 'price', label: '판매가', value: o.price.amount ? won(o.price.amount) : '없음' }, { key: 'color', label: '색상', value: o.color }, { key: 'includes', label: '구성', value: o.includes.map(i => i.name).join(', ') || '적힌 것 없음' }, { key: 'sale', label: '온라인 판매', value: SALE(o.states.onSale) }, { key: 'ship', label: '출고 안내', value: SHIP(o) }] }
  if (k === 'gear') { const g = item as Gear; return [{ key: 'name', label: '이름', value: g.name }, { key: 'price', label: '판매가', value: g.price.amount ? won(g.price.amount) : '없음' }] }
  const s = item as Store; return [{ key: 'name', label: '매장', value: s.name }, { key: 'address', label: '주소', value: s.address }, { key: 'hours', label: '영업시간', value: s.hours }, { key: 'way', label: '오는 길', value: s.way }, { key: 'tel', label: '연락처', value: s.channels.filter(c => c.kind === 'tel').map(c => c.label).join(', ') }, ...s.services.map(v => ({ key: 'svc.' + v.id, label: v.label, value: v.text }))]
}
export const proofOf = (x: Model | Offer | Gear | Store, key: string): Proof | null => x.proof?.[key] ?? null
export const sourceOf = (k: Kinds, x: Model | Offer | Gear | Store): string | null => (k === 'offers' ? (x as Offer).url : k === 'gear' ? (x as Gear).url : (x as Model | Store).check?.src ?? null)
const same = (r: Review, f: Field[]) => f.length > 0 && f.every(x => r.seen?.[x.key] === x.value)
/** 사람이 모든 항목을 짚었고, 그 뒤로 자료가 바뀌지 않았을 때만 대조한 것으로 본다 */
export const reviewed = (k: Kinds, x: Model | Offer | Gear | Store) => !!x.review && same(x.review, fieldsOf(k, x))
/** 사람이 방금 원문을 봤으므로 확인일도 함께 새로 적는다 */
export function sign<T extends Model | Offer | Gear | Store>(k: Kinds, x: T, by: string, at: string): T {
  const check = { at, by, via: k === 'models' ? 'maker' as const : 'online' as const, src: sourceOf(k, x) }, review = { by, at, seen: Object.fromEntries(fieldsOf(k, x).map(f => [f.key, f.value])) }
  if (k === 'offers') { const o = x as Offer; return { ...o, review, price: { ...o.price, check: o.price.amount ? check : null }, ship: { value: o.ship?.value ?? null, check: o.ship?.value ? check : null }, states: { ...o.states, onSale: { ...o.states.onSale, check: o.states.onSale.value ? check : null } } } as unknown as T }
  if (k === 'gear') { const g = x as Gear; return { ...g, review, price: { ...g.price, check: g.price.amount ? check : null } } as unknown as T }
  return { ...x, review, check } as T
}
export function badReviews(d: Data): string[] {
  const e: string[] = []
  for (const k of ['models', 'offers', 'gear', 'stores'] as const) for (const x of d[k]) if (x.review) {
    if (!x.review.by?.trim() || !Number.isFinite(new Date(x.review.at).getTime())) e.push(`${x.id}: 대조한 사람과 날짜가 있어야 합니다`)
    else if (/claude|gpt|gemini|\bAI\b|인공지능/i.test(x.review.by)) e.push(`${x.id}: 대조는 사람만 할 수 있습니다`)
    else if (!sourceOf(k, x)) e.push(`${x.id}: 원문 주소가 없어 대조할 수 없습니다`)
    else if (!reviewed(k, x)) e.push(`${x.id}: 짚지 않은 항목이 있거나 대조한 뒤 자료가 바뀌었습니다. 다시 대조하세요`)
  }
  return e
}
/** 한 번 저장할 때 새로 대조한 것이 몇 개인지. 일괄 완료를 막는 데 쓴다 */
export const newReviews = (old: Data, next: Data) => (['models', 'offers', 'gear', 'stores'] as const).flatMap(k => next[k].filter(x => x.review && JSON.stringify(x.review) !== JSON.stringify((old[k] as { id: string; review: Review | null }[]).find(o => o.id === x.id)?.review ?? null)).map(x => x.id))
