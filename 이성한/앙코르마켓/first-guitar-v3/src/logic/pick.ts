import type { CatalogRow, Cond, Data, Model, Offer, Option, Play, Quote } from '../types.ts'
import { bill, type Bill } from './budget.ts'
import { reviewed } from './review.ts'
import { fresh, stateOf } from './state.ts'
import { GUESS, HAND, HUE, PLAY, won } from './words.ts'

export interface Reason { text: string; fact: string | null }
export interface Candidate { model: Model; option: Option; offer: Offer; bill: Bill; fits: Reason[]; misses: Reason[]; unknown: string[]; others: { offer: Offer; bill: Bill }[] }
export interface Out { model: Model; why: string }
/** sold는 온라인 품절이라 후보에서 뺀 것. nowhere는 고른 권역에 등록된 매장이 없다는 뜻 */
export interface Result { list: Candidate[]; sold: Candidate[]; out: Out[]; unreviewed: number; nowhere: boolean }
/** 마지막 확인이 품절이면 기한이 지나도 품절로 둔다. 다시 확인하기 전에는 추천으로 되돌리지 않는다 */
export const soldOut = (o: Offer) => o.states.onSale.value === 'no'
export const optionOf = (d: Data, o: Offer) => d.options.find(x => x.id === o.optionId && x.modelId === o.modelId)
export const usable = (d: Data, m: Model, o: Offer) => { const x = optionOf(d, o); return !!x && reviewed('models', m) && reviewed('options', x) && reviewed('offers', o) }
/** 모델 자료가 있는 브랜드만 고를 수 있다. 쇼핑몰의 브랜드 분류에 이름만 있는 것은 뺀다 */
export const brandsWith = (d: Data) => d.brands.filter(b => d.models.some(m => m.brandId === b.id && m.spec.length + d.offers.filter(o => o.modelId === m.id).length > 0))
const liked = (x: Option | undefined, c: Cond) => !!x && x.hues.some(h => c.colors.includes(h))
export const storesIn = (c: Cond, d: Data) => d.stores.filter(s => !c.areas.length || c.areas.includes(s.area))

/** 손님의 글에 나온, 모델 자료가 없는 브랜드 */
export function brandsWithout(d: Data, text: string): { id: string; name: string; ko: string }[] {
  const has = brandsWith(d), t = text.toLowerCase(), all = [...d.brands.filter(b => !has.includes(b)), ...bodies(d).filter(b => !d.brands.some(x => x.name.toLowerCase() === b.name.toLowerCase()))]
  return all.filter(b => (b.ko.length > 1 && t.includes(b.ko)) || (b.name.length > 2 && !COMMON.has(b.name) && new RegExp(`(^|[^a-z])${b.name.toLowerCase().replace(/[^a-z0-9 ]/g, '.')}($|[^a-z])`).test(t))).map(({ id, name, ko }) => ({ id, name, ko }))
}
/** 이름이 흔한 영어 낱말이라 글에서 브랜드로 읽지 않는 것 */
const COMMON = new Set(['Orange', 'Nature', 'Swing', 'British', 'Atom', 'Spear', 'Reverend'])
/** 색인에서 기타 본체 분류에 이름이 있는 브랜드. 생산국이나 제품군 표기는 한 이름으로 묶는다 */
export const bodies = (d: Data) => { const m = new Map<string, { id: string; name: string; ko: string; rows: CatalogRow[] }>(); for (const r of d.catalog.rows) if (r.kind === 'guitar') { const o = m.get(r.name); if (o) o.rows.push(r); else m.set(r.name, { id: r.brandId ?? 'catalog-' + r.name, name: r.name, ko: r.ko, rows: [r] }) } return [...m.values()] }

export const wanted = (c: Cond): Play[] => c.play.length ? c.play : [...new Set(c.music.flatMap(m => GUESS[m] ?? []))]
const fact = (m: Model, k: string) => m.spec.find(s => s.id === `${m.id}.${k}`)?.id ?? null

/** 사양에서 말할 수 있는 만큼만 적는다. 특정 뮤지션의 소리가 난다고 하지 않는다 */
export function reasons(m: Model, o: Offer, c: Cond, d: Data, now: number) {
  const fits: Reason[] = [], misses: Reason[] = [], unknown: string[] = [], play = wanted(c), P = (p: Play) => play.includes(p), H = m.pickups === 'HH' || m.pickups === 'HSS', S = m.pickups === 'SSS' || m.pickups === 'HSS'
  let score = 0
  const fit = (text: string, k: string | null, n = 2) => { fits.push({ text, fact: k && fact(m, k) }); score += n }, miss = (text: string, k: string | null, n = 1) => { misses.push({ text, fact: k && fact(m, k) }); score -= n }
  if (c.hand === 'left') fit('왼손용으로 나온 모델입니다.', null)
  const color = optionOf(d, o), say = c.colors.map(h => HUE[h]).join(', ')
  if (c.colors.length && color) liked(color, c) ? fit(`고르신 색(${say})에 드는 「${color.name}」 옵션이 판매 페이지에 있습니다.`, null, 2) : miss(color.hues.length ? `고르신 색(${say})이 아니라 「${color.name}」입니다.` : `「${color.name}」이 어떤 색 계열인지 확인하지 못했습니다.`, null, 1)
  if (c.brands.length) c.brands.includes(m.brandId) ? fit(`고르신 브랜드 ${m.brand}의 모델입니다.`, null, 2) : miss(`고르신 브랜드가 아니라 ${m.brand}입니다.`, null, 1)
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
    const all = d.offers.filter(o => o.modelId === model.id && near.has(o.storeId)), offers = all.filter(o => optionOf(d, o) && (preview || usable(d, model, o)))
    if (all.length ? !offers.length : !preview && !reviewed('models', model)) { unreviewed++; continue }
    if (c.type !== 'any' && model.type !== c.type) continue
    if (c.hand && model.hand !== c.hand) { out.push({ model, why: `${HAND[model.hand]}이라 제외` }); continue }
    if (!offers.length) { out.push({ model, why: '등록된 매장의 판매 페이지와 가격을 찾지 못함' }); continue }
    const only = c.colorOnly && c.colors.length ? offers.filter(o => liked(optionOf(d, o), c)) : offers, says = c.colors.map(h => HUE[h]).join(', ')
    if (!only.length) { out.push({ model, why: `「이 색만」 조건(${says})에 맞는 판매 옵션이 없음` }); continue }
    const rows = only.map(offer => ({ offer, bill: bill(offer, model, c, d, now, quotes[offer.id]), sold: soldOut(offer) }))
    const ok = rows.filter(r => r.bill.status !== 'over')
    if (!ok.length) { out.push({ model, why: `알려진 비용만 ${won(Math.min(...rows.map(r => r.bill.known)))}으로 총예산을 넘음` }); continue }
    const lost = (r: { bill: Bill }) => (r.bill.lines[0]!.state === 'ask' ? 1 : 0), high = (r: { bill: Bill }) => r.bill.known + r.bill.pending.reduce((s, p) => s + (p.upTo ?? 0), 0)
    const off = (r: { offer: Offer }) => (c.colors.length && !liked(optionOf(d, r.offer), c) ? 1 : 0)
    const late = (r: { offer: Offer }) => Number(r.offer.ship?.value === 'wait')
    ok.sort((a, b) => Number(a.sold) - Number(b.sold) || off(a) - off(b) || lost(a) - lost(b) || late(a) - late(b) || high(a) - high(b))
    const best = ok[0]!, r = reasons(model, best.offer, c, d, now)
    const one = { model, option: optionOf(d, best.offer)!, offer: best.offer, bill: best.bill, fits: r.fits, misses: r.misses, unknown: r.unknown, others: rows.filter(x => x !== best).map(({ offer, bill }) => ({ offer, bill })) }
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
  const offer = d.offers.find(o => o.id === offerId), model = d.models.find(m => m.id === offer?.modelId), option = offer && optionOf(d, offer)
  if (!offer || !model || !option) return null
  const r = reasons(model, offer, c, d, now)
  return { model, option, offer, bill: bill(offer, model, c, d, now, quotes[offer.id]), fits: r.fits, misses: r.misses, unknown: r.unknown, others: d.offers.filter(o => o.modelId === model.id && o !== offer && (preview || usable(d, model, o))).map(o => ({ offer: o, bill: bill(o, model, c, d, now, quotes[o.id]) })) }
}
/** 색 고르기에 쓰는 목록. 같은 구성(본체끼리, 패키지끼리)의 판매 옵션과, 제조사 목록에만 있는 색을 나눈다 */
export function colorsOf(x: { model: Model; offer: Offer }, d: Data, preview: boolean, c: Cond) {
  const sale = d.offers.filter(o => o.modelId === x.model.id && o.storeId === x.offer.storeId && o.pack === x.offer.pack && optionOf(d, o) && (o.id === x.offer.id || preview || usable(d, x.model, o)))
  const only = c.colorOnly && c.colors.length > 0, fits = sale.filter(o => o.id === x.offer.id || !only || liked(optionOf(d, o), c))
  const sold = new Set(d.offers.filter(o => o.modelId === x.model.id).map(o => o.optionId))
  return { hidden: sale.length - fits.length, sale: fits.map(offer => ({ offer, option: optionOf(d, offer)! })), makerOnly: d.options.filter(o => o.modelId === x.model.id && o.maker === 'yes' && !sold.has(o.id)) }
}
