import type { Cond, Data, Model, Offer, Play, Quote } from '../types.ts'
import { bill, type Bill } from './budget.ts'
import { reviewed } from './review.ts'
import { fresh, stateOf } from './state.ts'
import { GUESS, HAND, PLAY, won } from './words.ts'

export interface Reason { text: string; fact: string | null }
export interface Candidate { model: Model; offer: Offer; bill: Bill; fits: Reason[]; misses: Reason[]; unknown: string[]; others: { offer: Offer; bill: Bill }[] }
export interface Out { model: Model; why: string }
/** sold는 온라인 품절이라 후보에서 뺀 것. nowhere는 고른 권역에 등록된 매장이 없다는 뜻 */
export interface Result { list: Candidate[]; sold: Candidate[]; out: Out[]; unreviewed: number; nowhere: boolean }
/** 마지막 확인이 품절이면 기한이 지나도 품절로 둔다. 다시 확인하기 전에는 추천으로 되돌리지 않는다 */
export const soldOut = (o: Offer) => o.states.onSale.value === 'no'
export const usable = (m: Model, o: Offer) => reviewed('models', m) && reviewed('offers', o)
export const storesIn = (c: Cond, d: Data) => d.stores.filter(s => !c.areas.length || c.areas.includes(s.area))

export const wanted = (c: Cond): Play[] => c.play.length ? c.play : [...new Set(c.music.flatMap(m => GUESS[m] ?? []))]
const fact = (m: Model, k: string) => m.spec.find(s => s.id === `${m.id}.${k}`)?.id ?? null

/** 사양에서 말할 수 있는 만큼만 적는다. 특정 뮤지션의 소리가 난다고 하지 않는다 */
export function reasons(m: Model, o: Offer, c: Cond, d: Data, now: number) {
  const fits: Reason[] = [], misses: Reason[] = [], unknown: string[] = [], play = wanted(c), P = (p: Play) => play.includes(p), H = m.pickups === 'HH' || m.pickups === 'HSS', S = m.pickups === 'SSS' || m.pickups === 'HSS'
  let score = 0
  const fit = (text: string, k: string | null, n = 2) => { fits.push({ text, fact: k && fact(m, k) }); score += n }, miss = (text: string, k: string | null, n = 1) => { misses.push({ text, fact: k && fact(m, k) }); score -= n }
  if (c.hand === 'left') fit('왼손용으로 나온 모델입니다.', null)
  if (m.type === 'electric') {
    if (P('drive')) H ? fit(`험버커 픽업이 있어 「${PLAY.drive}」에 흔히 쓰는 구성입니다.`, 'pickup') : miss(`싱글코일만 있어 강하게 찌그러뜨린 소리에서는 잡음이 더 들릴 수 있습니다.`, 'pickup')
    if (P('clean')) S ? fit(`싱글코일 픽업이 있어 「${PLAY.clean}」을 시도하기 좋은 구성입니다.`, 'pickup') : miss('싱글코일이 없어 얇고 맑은 소리는 직접 들어 보고 정하세요.', 'pickup')
    if (P('lead') && fact(m, 'fret')) fit('높은 음까지 쓸 수 있는 프렛 수를 사양에서 확인할 수 있습니다.', 'fret', 1)
    if (P('strum') || P('finger')) miss('통기타처럼 기타만으로 크게 울리지는 않습니다.', null)
    if (c.env === 'quiet') c.route === 'amp' ? miss('조용해야 하는 곳에서 앰프로 연습하면 소리가 샐 수 있습니다. 헤드폰 단자가 있는지 확인하세요.', null) : fit('헤드폰으로 들으며 연습할 수 있는 종류입니다.', null)
    if (c.route === 'interface') unknown.push('컴퓨터와 앰프 프로그램이 준비되어 있는지')
  } else {
    if (P('strum')) m.shape === 'dreadnought' ? fit(`드레드넛 바디라 「${PLAY.strum}」에 흔히 쓰는 모양입니다.`, 'shape') : fit(`앰프 없이 바로 「${PLAY.strum}」을 할 수 있습니다.`, null, 1)
    if (P('finger')) m.shape === 'concert' ? fit(`콘서트 바디는 「${PLAY.finger}」 칠 때 많이 고르는 모양입니다.`, 'shape') : fit(`앰프 없이 「${PLAY.finger}」 연습할 수 있습니다.`, null, 1)
    if (P('drive')) miss('통기타라 일렉의 찌그러진 소리는 나지 않습니다.', null, 3)
    if (P('clean') || P('lead')) miss('고르신 연주 성격은 일렉에서 더 흔합니다. 매장에서 두 종류를 함께 쳐 보세요.', null)
    if (c.env === 'quiet') miss('통기타는 기타 자체가 소리를 내서 조용한 연습이 어렵습니다.', null, 3)
  }
  if (o.pack && !twiceAll(o, c)) fit('한 번에 시작할 구성이 묶여 있어 따로 살 것이 줄어듭니다.', null, 0)
  const sale = stateOf('onSale', o.states.onSale, d.settings, now)
  if (soldOut(o)) miss('온라인에서 품절로 표시됩니다. 입고 여부를 매장에 물어야 합니다.', null, 4)
  if (o.ship?.value === 'wait' && fresh(o.ship.check, d.settings.ttlDays.ship, now) && !soldOut(o)) miss('온라인에서 「재고 입고 후 출고」라고 안내합니다. 바로 받지 못할 수 있습니다.', null, 1)
  if (sale.value === null && !soldOut(o)) unknown.push('온라인에서 지금도 파는지 (확인 기한이 지남)')
  if (!m.spec.length) { miss('제조사 사양 원문을 찾지 못해 비교할 근거가 적습니다.', null, 1); unknown.push('제조사 사양') }
  if (!m.year && !o.year) unknown.push('연식')
  if (o.price.check) unknown.push('부산 매장 판매가가 온라인과 같은지')
  if (c.hand === null) unknown.push('왼손 · 오른손 중 어느 쪽이 편한지')
  if (m.note) unknown.push(m.note)
  if (o.note) unknown.push(o.note)
  return { fits, misses, unknown, score }
}
const twiceAll = (o: Offer, c: Cond) => o.includes.some(i => i.kind && c.owned.includes(i.kind))

export function pick(c: Cond, d: Data, now: number, preview = false, quotes: Record<string, Quote[]> = {}, max = 3): Result {
  const found: (Candidate & { score: number })[] = [], gone: Candidate[] = [], out: Out[] = [], near = new Set(storesIn(c, d).map(s => s.id)); let unreviewed = 0
  if (!near.size) return { list: [], sold: [], out: [], unreviewed: 0, nowhere: true }
  for (const model of d.models) {
    const all = d.offers.filter(o => o.modelId === model.id && near.has(o.storeId)), offers = all.filter(o => preview || usable(model, o))
    if (all.length ? !offers.length : !preview && !reviewed('models', model)) { unreviewed++; continue }
    if (c.type !== 'any' && model.type !== c.type) continue
    if (c.hand && model.hand !== c.hand) { out.push({ model, why: `${HAND[model.hand]}이라 제외` }); continue }
    if (!offers.length) { out.push({ model, why: '등록된 매장의 판매 페이지와 가격을 찾지 못함' }); continue }
    const rows = offers.map(offer => ({ offer, bill: bill(offer, model, c, d, now, quotes[offer.id]), sold: soldOut(offer) }))
    const ok = rows.filter(r => r.bill.status !== 'over')
    if (!ok.length) { out.push({ model, why: `알려진 비용만 ${won(Math.min(...rows.map(r => r.bill.known)))}으로 총예산을 넘음` }); continue }
    const lost = (r: { bill: Bill }) => (r.bill.lines[0]!.state === 'ask' ? 1 : 0), high = (r: { bill: Bill }) => r.bill.known + r.bill.pending.reduce((s, p) => s + (p.upTo ?? 0), 0)
    const late = (r: { offer: Offer }) => Number(r.offer.ship?.value === 'wait')
    ok.sort((a, b) => Number(a.sold) - Number(b.sold) || lost(a) - lost(b) || late(a) - late(b) || high(a) - high(b))
    const best = ok[0]!, r = reasons(model, best.offer, c, d, now)
    const one = { model, offer: best.offer, bill: best.bill, fits: r.fits, misses: r.misses, unknown: r.unknown, others: rows.filter(x => x !== best).map(({ offer, bill }) => ({ offer, bill })) }
    // 품절은 추천이 아니라 입고 문의로 따로 보여 준다
    if (best.sold) { gone.push(one); continue }
    found.push({ ...one, score: r.score - lost(best) })
  }
  // 순서를 정하는 데만 쓰는 값이라 화면에는 내보내지 않는다
  found.sort((a, b) => b.score - a.score || a.bill.known - b.bill.known)
  return { list: found.slice(0, max).map(({ score: _, ...x }) => x), sold: gone, out, unreviewed, nowhere: false }
}
/** 저장해 둔 결과를 다시 볼 때, 그때의 조건과 지금의 자료로 다시 계산한다 */
export function again(offerId: string, c: Cond, d: Data, now: number, quotes: Record<string, Quote[]> = {}, preview = true): Candidate | null {
  const offer = d.offers.find(o => o.id === offerId), model = d.models.find(m => m.id === offer?.modelId)
  if (!offer || !model) return null
  const r = reasons(model, offer, c, d, now)
  return { model, offer, bill: bill(offer, model, c, d, now, quotes[offer.id]), fits: r.fits, misses: r.misses, unknown: r.unknown, others: d.offers.filter(o => o.modelId === model.id && o !== offer && (preview || usable(model, o))).map(o => ({ offer: o, bill: bill(o, model, c, d, now, quotes[o.id]) })) }
}
