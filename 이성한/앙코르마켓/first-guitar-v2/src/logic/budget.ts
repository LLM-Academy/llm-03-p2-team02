import type { Cond, Data, Gear, Kind, Model, Offer, Quote } from '../types.ts'
import { reviewed } from './review.ts'
import { fresh, priceNow } from './state.ts'
import { KIND, won } from './words.ts'

/** option은 사기로 하지 않은 선택 장비. 값은 upTo에만 두고 소계에 넣지 않는다 */
export interface Line { key: string; label: string; detail: string; state: 'add' | 'owned' | 'included' | 'ask' | 'option'; amount: number; upTo?: number | null }
/** 남은 확인 비용. upTo는 확인 결과에 따라 더해질 수 있는, 지금 아는 값 */
export interface Pending { key: string; label: string; detail: string; upTo: number | null }
/** told는 손님이 옮겨 적은 비용의 합. 공식 확인이 아니라서 known에 섞지 않는다 */
export interface Bill { lines: Line[]; options: Line[]; known: number; told: number; optional: number; pending: Pending[]; twice: string[]; status: 'over' | 'pending' | 'within'; cap: number; left: number; gear: string[] }

/** 소리를 듣는 데 꼭 필요한 것. 고른 연습 경로의 것만이고, 앰프와 헤드폰 앰프와 인터페이스를 모두 더하지 않는다 */
export function needs(m: Model, c: Cond): Kind[] {
  if (m.type === 'acoustic') return []
  return ({ amp: ['amp', 'cable'], headphone: ['headphoneAmp', 'headphones'], interface: ['interface', 'cable', 'headphones'], store: [] } as Record<Cond['route'], Kind[]>)[c.route]
}
/** 사용 상황에 따라 정하는 부속품. 필수로 더하지 않고 이유만 알려 준다 */
export const EXTRAS: Kind[] = ['tuner', 'pick', 'bag']
export function advice(k: Kind, c: Cond): string {
  if (k === 'tuner') return '음을 맞출 때 씀. 휴대전화 튜너 앱으로 시작하는 방법도 있음'
  if (k === 'pick') return c.play.length && c.play.every(p => p === 'finger') ? '손가락으로만 치면 없어도 됨' : '줄을 튕기는 연주에 흔히 씀'
  return c.env === 'studio' ? '연습실로 들고 다니면 필요함' : '집에서만 치면 급하지 않음'
}
export function bill(o: Offer, m: Model, c: Cond, d: Data, now: number, quotes: Quote[] = []): Bill {
  const lines: Line[] = [], options: Line[] = [], pending: Pending[] = [], used: Gear[] = [], ttl = d.settings.ttlDays
  const priced = (p: Offer['price']) => (p.amount !== null && p.amount > 0 && fresh(p.check, ttl.price, now) ? p.amount : null)
  const at = priceNow(o, now), body = priced({ ...o.price, amount: at.amount }), past = o.price.amount, color = d.options.find(x => x.id === o.optionId)
  lines.push({ key: 'body', label: o.pack ? '기타 패키지 (온라인가)' : '기타 본체 (온라인가)', detail: `${m.brand} ${o.title}, ${color?.name ?? o.color}${at.deal ? `. 할인가이며 ${new Date(o.price.deal!.until).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: 'numeric' })}까지. 그 뒤에는 ${won(o.price.amount!)}` : ''}`, state: body === null ? 'ask' : 'add', amount: body ?? 0 })
  if (body === null) pending.push({ key: 'body', label: '기타 가격', detail: past ? `지난 확인값 ${won(past)}, 기한이 지나 다시 확인` : '확인한 가격이 없음', upTo: null })
  const must = needs(m, c), twice: string[] = []
  for (const k of [...must, ...EXTRAS]) {
    const inc = o.includes.find(i => i.kind === k), maybe = o.includes.find(i => i.maybe.includes(k)), g = d.gear.find(x => x.kind === k && (x.for === m.type || x.for === 'any')), p = g ? priced(g.price) : null
    const row = (state: Line['state'], detail: string, amount = 0) => lines.push({ key: k, label: KIND[k], detail, state, amount })
    if (c.owned.includes(k)) row('owned', '이미 가지고 있음')
    else if (inc) row('included', `구성에 포함: ${inc.name}`)
    else if (!must.includes(k) && !c.buy.includes(k)) options.push({ key: k, label: KIND[k], detail: advice(k, c) + (maybe ? `. 「${maybe.name}」에 들어 있는지 확인` : ''), state: 'option', amount: 0, upTo: p })
    else if (maybe) { row('ask', `「${maybe.name}」에 들어 있는지 확인`); pending.push({ key: k, label: KIND[k], detail: '묶음 구성에 없으면 따로 사야 함', upTo: p }); if (g) used.push(g) }
    else if (p === null) { row('ask', '확인한 가격이 없음'); pending.push({ key: k, label: KIND[k], detail: g?.price.amount ? `지난 확인값 ${won(g.price.amount)}, 기한이 지남` : '확인한 가격이 없음', upTo: null }) }
    else { row('add', g!.name, p); used.push(g!) }
  }
  if (at.deal && o.price.amount) pending.push({ key: 'deal', label: '할인 시간', detail: `할인이 끝나면 ${won(o.price.amount - at.amount!)} 더 듦`, upTo: null })
  for (const i of o.includes) if (i.kind && c.owned.includes(i.kind)) twice.push(KIND[i.kind])
  if (m.type === 'electric' && c.route === 'store') pending.push({ key: 'route', label: '소리를 듣는 장비', detail: '연습 경로를 정하면 비용이 더해짐', upTo: null })
  if (c.setup) {
    const s = d.stores.find(x => x.id === o.storeId)?.services.find(x => x.id === 'setup')
    // 시작 공임도, 상품 머리의 0원도, 손님이 전해 들은 금액도 확정 견적이 아니다. 팀이 매장에서 확인한 값만 더한다
    if (s?.fee.kind === 'fixed' && s.fee.amount !== null && s.check?.via === 'store' && fresh(s.check, ttl.service, now)) lines.push({ key: 'setup', label: '셋업', detail: '매장이 확인한 공임', state: 'add', amount: s.fee.amount })
    else {
      const from = s?.fee.kind === 'start' && s.fee.amount ? `시작 공임 ${won(s.fee.amount)}부터, 확정 견적 아님` : '확정된 공임이 없음'
      lines.push({ key: 'setup', label: '셋업', detail: from, state: 'ask', amount: 0 }); pending.push({ key: 'setup', label: '셋업 비용', detail: from, upTo: null })
    }
  }
  if (!reviewed('models', m) || !reviewed('offers', o) || !color || !reviewed('options', color) || used.some(g => !reviewed('gear', g))) pending.push({ key: 'review', label: '자료 대조', detail: '팀이 아직 원문과 대조하지 않은 값이 있음', upTo: null })
  if (quotes.length) pending.push({ key: 'told', label: '사용자 전달 비용', detail: '손님이 옮겨 적은 값이라 매장의 공식 확인이 아님', upTo: null })
  const known = lines.reduce((s, l) => s + l.amount, 0), told = quotes.reduce((s, q) => s + q.amount, 0), cap = c.budget ?? 0
  return { lines, options, known, told, optional: options.reduce((s, l) => s + (l.upTo ?? 0), 0), pending, twice, cap, left: cap - known, status: known > cap ? 'over' : pending.length ? 'pending' : 'within', gear: used.map(g => g.id) }
}
export const verdict = (b: Bill) => (b.status === 'over' ? `총예산보다 ${won(-b.left)} 많음` : b.status === 'pending' ? `확인할 비용 ${b.pending.length}건이 남아 예산 안이라고 아직 말할 수 없음` : '확인된 비용으로 총예산 안 (온라인 판매가 기준)')
  + (b.status !== 'over' && b.told && b.known + b.told > b.cap ? '. 사용자 전달 비용을 더하면 총예산을 넘음' : b.status !== 'over' && b.optional && b.known + b.optional > b.cap ? '. 선택 장비까지 모두 사면 총예산을 넘음' : '')
