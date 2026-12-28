import type { Check, Fact, Offer, Settings, StateKey } from '../types.ts'
const DAY = 86_400_000
/** 날짜만 있으면 한국 시각 0시로 본다 */
export const time = (at: string) => new Date(/^\d{4}-\d{2}-\d{2}$/.test(at) ? at + 'T00:00:00+09:00' : at).getTime()
export const day = (at: string | number) => new Date(typeof at === 'number' ? at : time(at)).toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' })
/** 확인일이 없거나 미래이거나 기한이 지났으면 지금 사실로 쓰지 않는다 */
export function fresh(c: Check | null, ttl: number, now: number) { if (!c?.at || !c.by) return false; const t = time(c.at); return Number.isFinite(t) && t <= now + 60_000 && now - t <= ttl * DAY }
/** 부산 매장의 실물 상태는 매장이 확인해 준 기록이 있어야만 확정한다 */
const STORE_ONLY: StateKey[] = ['storeStock', 'onDisplay', 'demoReady']
const YES: Record<StateKey, string> = { onSale: '온라인에서 판매 중', storeStock: '매장에 있음', onDisplay: '전시 중', demoReady: '시연 준비됨' }
const NO: Record<StateKey, string> = { onSale: '온라인 품절 표시', storeStock: '매장에 없음', onDisplay: '전시 안 함', demoReady: '시연 준비 안 됨' }
export interface Shown { sure: boolean; value: 'yes' | 'no' | null; text: string; why: string; told?: boolean }
export function stateOf(key: StateKey, f: Fact, s: Settings, now: number): Shown {
  const ask = (why: string): Shown => ({ sure: false, value: null, text: '확인 필요', why })
  if (!f.value || !f.check) return ask('확인한 기록이 없습니다')
  if (f.check.via === 'user') return fresh(f.check, s.ttlDays[key], now) ? { sure: false, value: null, told: true, text: `사용자 전달: ${(f.value === 'yes' ? YES : NO)[key]}`, why: `${day(f.check.at)} · ${f.check.by}. 매장의 공식 확인이 아닙니다` } : ask('사용자가 전달한 답의 기한이 지났습니다')
  if (STORE_ONLY.includes(key) && f.check.via !== 'store') return ask('온라인 페이지만으로는 확정할 수 없습니다')
  if (!fresh(f.check, s.ttlDays[key], now)) return ask(`${day(f.check.at)} 확인 기록의 기한(${s.ttlDays[key]}일)이 지났습니다`)
  return { sure: true, value: f.value, text: (f.value === 'yes' ? YES : NO)[key], why: `${day(f.check.at)} · ${f.check.by}` }
}
/** 할인 시간 안이면 할인가, 아니면 옵션 판매가 */
export const priceNow = (o: Offer, now: number) => (o.price.deal && now <= time(o.price.deal.until) ? { amount: o.price.deal.amount, deal: true } : { amount: o.price.amount, deal: false })
export const states = (o: Offer, s: Settings, now: number) => (Object.keys(YES) as StateKey[]).map(key => ({ key, ...stateOf(key, o.states[key], s, now) }))
