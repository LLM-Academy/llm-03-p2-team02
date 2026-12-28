import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import type { Cond, Data, Fact, Gear, Include, Kind, Model, Offer, Option, Photo } from '../types.ts'
import { bill, verdict } from './budget.ts'
import { clashes } from './clash.ts'
import { check } from './guard.ts'
import { parseMoney } from './money.ts'
import { again, brandsWith, brandsWithout, colorsOf, pick } from './pick.ts'
import { badReviews, fieldsOf, newReviews, reviewed, seenOf, sign, type Item, type Kinds } from './review.ts'
import { apply, pack, row, unpack } from './ledger.ts'
import { photoOf } from './photo.ts'
import { withReplies } from '../saved.ts'
import { questions, sheet } from './sheet.ts'
import { stateOf } from './state.ts'
import { validate } from './validate.ts'

// 아래 값은 규칙을 시험하려고 만든 가상의 값이다. 화면에 나가지 않는다
const NOW = Date.parse('2026-12-28T12:00:00+09:00'), on = { at: '2026-12-28', by: '시험', via: 'online' as const, src: 'https://example.com' }, st = { ...on, via: 'store' as const }, rv = { by: '시험', at: '2026-12-28', seen: {} }, none: Fact = { value: null, check: null }
const seal = <T extends Item>(k: Kinds, x: T): T => (x.review ? { ...x, review: { ...x.review, seen: Object.fromEntries(fieldsOf(k, x).map(f => [f.key, f.value])), ticks: Object.fromEntries(fieldsOf(k, x).map(f => [f.key, x.review!.at])) } } : x)
const model = (id: string, x: Partial<Model> = {}): Model => seal<Model>('models', { id, brandId: 'b', brand: '시험', name: id, type: 'electric', hand: 'right', shape: 'electric', pickups: 'HSS', year: '2026', spec: [{ id: id + '.pickup', label: '픽업', value: 'HSS' }], check: { ...on, via: 'maker' }, note: '', review: rv, proof: {}, ...x })
const offer = (id: string, modelId: string, amount: number | null, x: Partial<Offer> = {}): Offer => seal<Offer>('offers', { id, optionId: modelId + '.black', barcode: null, sku: id, pageName: id, proof: {}, modelId, storeId: 's', title: id, url: 'https://example.com', color: '검정', year: '2026', options: [], pack: false, price: { amount, check: amount ? on : null }, includes: [], note: '', states: { onSale: { value: 'yes', check: on }, storeStock: none, onDisplay: none, demoReady: none }, ship: { value: 'now', check: on }, review: rv, ...x })
const option = (modelId: string, key = 'black', x: Partial<Option> = {}): Option => seal<Option>('options', { id: `${modelId}.${key}`, modelId, name: key, code: null, hues: [key as never], maker: 'yes', note: '', check: on, proof: {}, review: rv, ...x })
const photo = (optionId: string, x: Partial<Photo> = {}): Photo => ({ id: 'p-' + optionId, optionId, hand: 'right', file: 'a.webp', page: 'https://example.com/p', author: '시험', permission: 'allowed', license: '시험', licenseUrl: null, match: { model: 'yes', color: 'yes', hand: 'yes' }, note: '', check: on, proof: {}, review: null, ...x })
const gear = (kind: Kind, amount: number | null): Gear => seal('gear', { id: 'g-' + kind, kind, for: 'any', name: kind, url: null, price: { amount, check: amount ? on : null }, review: rv, proof: {} })
const has = (kind: Kind): Include => ({ name: kind, kind, maybe: [] })
const make = (models: Model[], offers: Offer[], more: Option[] = []): Data => ({ brands: [{ id: 'b', name: '시험', ko: '시험', note: '', listing: '', check: on, proof: {}, review: null }], options: [...models.map(m => option(m.id)), ...more], photos: [], models, offers, gear: [gear('amp', 100000), gear('headphoneAmp', 30000), gear('headphones', 20000), gear('interface', null), gear('cable', 5000), gear('tuner', 4000), gear('pick', 1000), gear('bag', 25000)], settings: { version: 't', ttlDays: { price: 7, onSale: 3, storeStock: 1, onDisplay: 3, demoReady: 1, storeInfo: 60, service: 60, ship: 3 }, core: { models: [], offers: [] } },
  stores: [{ id: 's', name: '시험 매장', area: 'east', district: '', station: '', address: '', way: '', hours: '', channels: [], check: on, services: [{ id: 'setup', label: '셋업', headerPrice: null, fee: { kind: 'unknown', amount: null }, text: '', check: on }], demo: { text: null, check: null }, review: rv, proof: {} }] })
const cond = (x: Partial<Cond> = {}): Cond => ({ music: [], artists: '', liked: [], buy: [], play: ['drive'], type: 'any', hand: 'right', budget: 400000, owned: [], env: 'normal', route: 'headphone', areas: [], setup: false, brands: [], colors: [], colorOnly: false, ...x })
const E = model('e'), O = offer('o', 'e', 200000), D = make([E], [O]), B = (c: Partial<Cond> = {}, o = O, d = D, q = {}) => bill(o, E, cond(c), d, NOW, (q as never)[o.id])

describe('금액 단위', () => {
  it('분명한 금액만 읽는다', () => { for (const [t, n] of [['40만원', 400000], ['40만', 400000], ['1,250,000원', 1250000], ['약 35만 5천원', 355000], ['1백만원', 1000000], ['50만원 이하', 500000]] as const) expect(parseMoney(t), t).toEqual({ ok: true, amount: n }) })
  it('모호하면 묻는다', () => { for (const [t, w] of [['50', 'unit'], ['300000', 'unit'], ['30~50만원', 'range'], ['5백', 'unit'], ['적당히', 'unreadable'], ['$300', 'unreadable'], ['50만5', 'unreadable'], ['', 'empty'], ['50원', 'small']] as const) expect(parseMoney(t), t).toMatchObject({ ok: false, why: w }) })
})
describe('총예산', () => {
  it('저예산: 알려진 비용만으로 넘으면 뺀다', () => { const r = pick(cond({ budget: 210000 }), D, NOW); expect(r.list).toHaveLength(0); expect(r.out[0]!.why).toContain('250,000원') })
  it('고른 경로의 장비만 더한다', () => { const k = (route: Cond['route']) => B({ route }).lines.map(l => l.key); expect(k('amp')).toEqual(['body', 'amp', 'cable']); expect(k('headphone')).not.toContain('amp'); expect(k('interface')).not.toContain('headphoneAmp'); expect(B().known).toBe(250000); expect(B().status).toBe('within') })
  it('이미 가진 장비는 더하지 않는다', () => { expect(B({ owned: ['headphoneAmp', 'headphones', 'tuner'] }).known).toBe(200000) })
  it('튜너, 피크, 가방은 고르기 전에는 더하지 않는다', () => { expect(B().options.map(l => l.key)).toEqual(['tuner', 'pick', 'bag']); expect(B().optional).toBe(30000); const b = B({ buy: ['tuner', 'bag'] }); expect(b.known).toBe(279000); expect(b.options.map(l => l.key)).toEqual(['pick']); expect(B({ buy: ['tuner'], owned: ['tuner'] }).known).toBe(250000); expect(verdict(B({ budget: 260000 }))).toContain('선택 장비까지 모두 사면 총예산을 넘음') })
  it('패키지에 든 것은 다시 더하지 않고, 가진 것과 겹치면 알린다', () => { const p = offer('p', 'e', 230000, { pack: true, includes: [has('headphoneAmp'), has('tuner')] }); expect(B({}, p).known).toBe(250000); const b = B({ owned: ['tuner'] }, p); expect(b.known).toBe(250000); expect(b.twice).toEqual(['튜너']) })
  it('묶음 구성을 모르면 더하지 않고 남은 비용으로 둔다', () => { const b = B({ buy: ['bag'] }, offer('p', 'e', 200000, { includes: [{ name: '묶음', kind: null, maybe: ['bag'] }] })); expect(b.known).toBe(250000); expect(b.pending).toMatchObject([{ key: 'bag', upTo: 25000 }]); expect(b.status).toBe('pending') })
  it('가격 미확인: 예산 이내라고 하지 않는다', () => { for (const p of [null, { ...O.price, check: { ...on, at: '2026-12-10' } }]) { const b = B({}, { ...O, price: p ?? { amount: null, check: null } }); expect(b.status).toBe('pending'); expect(b.known).toBe(50000); expect(verdict(b)).toContain('아직 말할 수 없음') } expect(B({ route: 'interface' }).pending[0]).toMatchObject({ key: 'interface', upTo: null }) })
  it('시작 공임과 0원은 더하지 않는다', () => {
    const w = (fee: object, via = on, headerPrice: number | null = 0) => make([E], [O]).stores.map(s => ({ ...s, services: [{ ...s.services[0]!, headerPrice, fee, check: via }] })), b = (fee: object, via: object = on) => B({ setup: true }, O, { ...D, stores: w(fee, via as typeof on) as never })
    const s = b({ kind: 'start', amount: 30000 }); expect(s.known).toBe(250000); expect(s.pending[0]!.detail).toContain('30,000원부터'); expect(s.status).toBe('pending')
    expect(b({ kind: 'unknown', amount: null }).status).toBe('pending'); expect(b({ kind: 'fixed', amount: 30000 }).status).toBe('pending')
    expect(b({ kind: 'fixed', amount: 30000 }, st)).toMatchObject({ known: 280000, status: 'within' })
  })
  it('사용자 전달 비용은 소계에 섞지 않는다', () => { const b = B({ setup: true }, O, D, { o: [{ kind: 'setup', label: '셋업', amount: 40000, by: '직원', at: 'x' }] }); expect(b).toMatchObject({ known: 250000, told: 40000, status: 'pending' }); expect(b.pending.map(p => p.key)).toEqual(['setup', 'told']) })
  it('팀 대조 전 자료는 예산 이내라고 하지 않는다', () => { expect(B({}, { ...O, review: null }).status).toBe('pending') })
})
describe('후보', () => {
  it('왼손 모델 없음: 오른손 모델로 채우지 않고 이유를 남긴다', () => { const r = pick(cond({ hand: 'left' }), D, NOW); expect(r.list).toHaveLength(0); expect(r.out[0]!.why).toContain('오른손용') })
  it('조용한 연습: 통기타를 앞세우지 않고 아쉬운 점을 적는다', () => { const a = model('a', { type: 'acoustic', shape: 'dreadnought', pickups: null }), d = make([a, E], [offer('oa', 'a', 100000), O]), r = pick(cond({ env: 'quiet', play: [] }), d, NOW); expect(r.list[0]!.model.id).toBe('e'); expect(r.list[1]!.misses.map(m => m.text).join()).toContain('조용한 연습이 어렵습니다') })
  it('대조 전 모델은 기본 후보에 넣지 않는다', () => { const d = make([{ ...E, review: null }], [O]); expect(pick(cond(), d, NOW)).toMatchObject({ list: [], unreviewed: 1 }); expect(pick(cond(), d, NOW, true).list).toHaveLength(1) })
  it('최대 3개, 같은 모델은 한 번', () => { const m = [1, 2, 3, 4].map(i => model('m' + i)); const r = pick(cond(), make(m, m.flatMap(x => [offer(x.id + 'a', x.id, 200000), offer(x.id + 'b', x.id, 210000)])), NOW); expect(r.list).toHaveLength(3); expect(new Set(r.list.map(x => x.model.id)).size).toBe(3); expect(r.list[0]!.others).toHaveLength(1); expect(JSON.stringify(r.list)).not.toContain('score') })
  it('지난 결과는 그때 조건과 지금 자료로 다시 계산한다', () => { const old = cond({ budget: 300000 }); expect(again('o', old, D, NOW)!.bill.status).toBe('within'); expect(again('o', old, D, NOW + 9 * 86400000)!.bill.status).toBe('pending'); expect(again('없음', old, D, NOW)).toBeNull() })
})
describe('품절과 권역', () => {
  const no = { value: 'no' as const, check: on }, gone = (x: Partial<Offer> = {}) => offer('o', 'e', 200000, { states: { ...O.states, onSale: no }, ...x })
  it('온라인 품절은 추천에서 빼고 입고 문의로 나눈다', () => { const r = pick(cond(), make([E], [gone()]), NOW); expect(r.list).toHaveLength(0); expect(r.sold.map(x => x.offer.id)).toEqual(['o']); const t = sheet(r.sold[0]!, cond(), D, NOW); expect(t).toContain('[첫 기타 입고 문의]'); expect(t).toContain('언제 들어오나요'); expect(t).toContain('바로 살 수 있는 후보가 아님') })
  it('품절 확인이 오래되어도 추천으로 되돌리지 않는다', () => { const r = pick(cond(), make([E], [gone()]), NOW + 30 * 86400000); expect(r.list).toHaveLength(0); expect(r.sold).toHaveLength(1) })
  it('같은 모델에 파는 구성이 있으면 품절 구성 대신 그것을 고른다', () => { const r = pick(cond(), make([E], [gone(), offer('o2', 'e', 210000)]), NOW); expect(r.list[0]!.offer.id).toBe('o2'); expect(r.sold).toHaveLength(0) })
  it('판매 확인 기한이 지나면 확인할 것으로 적는다', () => { const r = pick(cond(), D, NOW + 5 * 86400000); expect(r.list[0]!.unknown.join()).toContain('온라인에서 지금도 파는지') })
  it('재고 입고 후 출고는 판매 중과 구분한다', () => { const w = pick(cond(), make([E], [offer('o', 'e', 200000, { ship: { value: 'wait', check: on } })]), NOW).list[0]!; expect(w.misses.map(m => m.text).join()).toContain('입고 후 출고'); expect(sheet(w, cond(), D, NOW)).toContain('판매 중, 재고 입고 후 출고') })
  it('등록된 매장이 없는 권역이면 후보를 내지 않는다', () => { for (const areas of [['haeundae'], ['outside', 'west']] as Cond['areas'][]) expect(pick(cond({ areas }), D, NOW)).toMatchObject({ list: [], sold: [], nowhere: true }); expect(pick(cond({ areas: ['haeundae', 'east'] }), D, NOW)).toMatchObject({ nowhere: false, list: [{}] }) })
})
describe('사람의 대조', () => {
  const O0: Offer = { ...O, review: null }
  it('모든 항목을 짚어야 대조로 본다', () => { const s = sign('offers', O0, '팀원', '2026-12-28T10:00:00Z'); expect(reviewed('offers', s)).toBe(true); expect(s.price.check!.by).toBe('팀원'); const { ship: _, ...part } = s.review!.seen; expect(reviewed('offers', { ...s, review: { ...s.review!, seen: part } })).toBe(false); expect(reviewed('offers', { ...s, review: { ...s.review!, seen: {} } })).toBe(false) })
  it('대조한 뒤 값이 바뀌면 풀린다', () => { const s = sign('offers', O0, '팀원', '2026-12-28'); expect(reviewed('offers', { ...s, price: { ...s.price, amount: 1 } })).toBe(false); expect(pick(cond(), make([E], [{ ...s, color: '흰색' }]), NOW)).toMatchObject({ list: [], unreviewed: 1 }) })
  it('AI 이름과 원문 없는 대조를 받지 않는다', () => { const d = (o: Offer) => badReviews(make([], [o])).filter(e => e.startsWith('o:')); expect(d(sign('offers', O0, '팀원', '2026-12-28'))).toEqual([]); expect(d(sign('offers', O0, 'Claude', '2026-12-28'))[0]).toContain('사람만'); expect(badReviews(make([sign('models', { ...E, check: null, review: null }, '팀원', '2026-12-28')], []))[0]).toContain('원문 주소가 없어') })
  it('한 번에 새로 대조한 수를 센다', () => { const a = make([{ ...E, review: null }], [O0]), b = make([E], [O]); expect(newReviews(a, b)).toEqual(['e', 'o']); expect(newReviews(b, b)).toEqual([]) })
})
describe('매장 상태', () => {
  const s = D.settings
  it('온라인 기록으로 실물 재고와 시연을 확정하지 않는다', () => { expect(stateOf('storeStock', { value: 'yes', check: on }, s, NOW).sure).toBe(false); expect(stateOf('demoReady', { value: 'yes', check: st }, s, NOW)).toMatchObject({ sure: true, text: '시연 준비됨' }) })
  it('시연 정보 만료: 확인 필요로 바뀐다', () => { const f: Fact = { value: 'yes', check: { ...st, at: '2026-12-26' } }; expect(stateOf('demoReady', f, s, NOW)).toMatchObject({ sure: false, text: '확인 필요' }); expect(stateOf('onDisplay', f, s, NOW).sure).toBe(true); expect(stateOf('onDisplay', f, { ...s, ttlDays: { ...s.ttlDays, onDisplay: 1 } }, NOW).sure).toBe(false) })
  it('사용자 전달은 공식 확인과 따로 보인다', () => { const d = withReplies(D, { o: { opened: [], reply: { by: '직원', at: '2026-12-28', text: '', facts: { storeStock: 'yes' } } } }), f = d.offers[0]!.states.storeStock; expect(stateOf('storeStock', f, s, NOW)).toMatchObject({ sure: false, told: true, text: '사용자 전달: 매장에 있음' }); expect(D.offers[0]!.states.storeStock.value).toBeNull(); expect(validate(d).join()).toContain('확인 방법'); const own = make([E], [{ ...O, states: { ...O.states, storeStock: { value: 'no', check: st } } }]); expect(withReplies(own, { o: { opened: [], reply: { by: '직원', at: 'x', text: '', facts: { storeStock: 'yes' } } } }).offers[0]!.states.storeStock.value).toBe('no') })
  it('미래 날짜와 이름 없는 확인은 받지 않는다', () => { expect(stateOf('storeStock', { value: 'yes', check: { ...st, at: '2027-01-05' } }, s, NOW).sure).toBe(false); expect(stateOf('storeStock', { value: 'yes', check: { ...st, by: '' } }, s, NOW).sure).toBe(false) })
})
describe('조건 확인과 준비서', () => {
  it('부딪히는 조건을 알린다', () => { expect(clashes(cond())).toEqual([]); expect(clashes(cond({ type: 'acoustic', env: 'quiet' }))).toHaveLength(2); expect(clashes(cond({ env: 'quiet', route: 'amp' }))[0]!.text).toContain('앰프') })
  it('예산, 연주, 장비, 후보, 질문 순서이고 짧다', () => { const c = cond({ setup: true, artists: '시험 밴드', liked: ['sound'], owned: ['tuner'] }), x = pick(c, D, NOW).list[0]!, t = sheet(x, c, D, NOW), at = ['1. 예산', '2. 연주', '3. 가진 장비: 튜너', '4. 보고 싶은 기타', '5. 여쭤볼 것', '[참고]'].map(k => t.indexOf(k)); expect(at.every((n, i) => n > (at[i - 1] ?? -1))).toBe(true); expect(t).toContain('시험 밴드의 소리'); expect(t.split('\n   - ').length - 1).toBeLessThanOrEqual(5); expect(questions(x, c, D, NOW).length).toBeGreaterThan(0) })
})
describe('AI 글 검사', () => {
  it('자료에 없는 색, 사진 주소와 허락을 막는다', () => { const s = '{"색상":"Lake Placid Blue"}'; for (const t of ['분홍색도 있습니다.', '빨간색이 잘 어울립니다.', '사진은 https://a.com/b.jpg 입니다.', '이 사진은 사용 허락을 받았습니다.']) expect(check(t, s), t).not.toBeNull(); expect(check('파란색 옵션을 판매 페이지에서 볼 수 있습니다.', s)).toBeNull() })
  const src = '{"알려진소계":"212,500원","값":"648mm (25.5인치)"}'
  it('지어낸 값과 보장을 막는다', () => { for (const t of ['가격은 199,000원입니다.', '취향과 95% 맞습니다.', '좋아하는 뮤지션과 똑같은 소리가 납니다.', '부산 매장에 있습니다.', '예산 안에 들어옵니다.', '20만원대입니다.', '바로 시연할 수 있습니다.', '']) expect(check(t, src), t).not.toBeNull() })
  it('자료에 있는 말은 통과한다', () => { for (const t of ['스케일이 648mm입니다.', '픽업이 2가지라 비교하기 좋습니다.', '소계는 212,500원입니다.', '같은 소리가 난다고 할 수는 없습니다.']) expect(check(t, src), t).toBeNull() })
})
describe('브랜드, 색상, 사진', () => {
  const blue = option('e', 'blue'), red = option('e', 'red'), two = make([E], [O, offer('ob', 'e', 260000, { optionId: 'e.blue', color: '파랑' })], [blue, red]), P = cond({ budget: 500000 })
  it('같은 모델의 색으로 후보를 채우지 않는다', () => { const r = pick(P, two, NOW); expect(r.list).toHaveLength(1); expect(r.list[0]!.option.id).toBe('e.black') })
  it('좋아하는 색은 먼저 보여 주고, 이 색만이면 다른 색을 뺀다', () => { expect(pick({ ...P, colors: ['blue'] }, two, NOW).list[0]!.offer.id).toBe('ob'); expect(pick({ ...P, colors: ['white'] }, two, NOW).list).toHaveLength(1); const r = pick({ ...P, colors: ['white'], colorOnly: true }, two, NOW); expect(r.list).toHaveLength(0); expect(r.out[0]!.why).toContain('이 색만'); expect(pick({ ...P, budget: 280000, colors: ['blue'], colorOnly: true }, two, NOW).list).toHaveLength(0) })
  it('이 색만이어도 방향과 예산을 지킨다', () => { expect(pick({ ...P, hand: 'left', colors: ['blue'], colorOnly: true }, two, NOW).list).toHaveLength(0) })
  it('제조사 목록에만 있는 색은 고를 수 없게 나눈다', () => { const c = colorsOf({ model: E, offer: O }, two, true, P); expect(c.sale.map(s => s.option.id)).toEqual(['e.black', 'e.blue']); expect(c.makerOnly.map(s => s.id)).toEqual(['e.red']); expect(colorsOf({ model: E, offer: O }, two, true, { ...P, colors: ['blue'], colorOnly: true }).hidden).toBe(0) })
  it('색을 바꾸면 가격이 바뀌고 앞 색의 견적과 답을 쓰지 않는다', () => { const q = { o: [{ kind: 'setup' as const, label: '셋업', amount: 40000, by: '직원', at: 'x' }] }, d = withReplies(two, { o: { opened: [], reply: { by: '직원', at: '2026-12-28', text: '', facts: { storeStock: 'yes' } } } }), a = again('o', P, d, NOW, q)!, b = again('ob', P, d, NOW, q)!; expect([a.bill.told, b.bill.told]).toEqual([40000, 0]); expect(b.bill.known - a.bill.known).toBe(60000); expect(b.offer.states.storeStock.value).toBeNull(); expect(sheet(b, P, d, NOW)).toContain('색상 blue'); expect(sheet(b, P, d, NOW)).not.toContain('손님이 들은') })
  it('시간 할인가는 끝나는 시각까지만 쓴다', () => { const o = { ...O, price: { ...O.price, deal: { amount: 150000, until: '2026-12-28T13:00:00+09:00' } } }; expect(B({}, o).lines[0]!.amount).toBe(150000); expect(B({}, o).pending.map(p => p.key)).toContain('deal'); expect(bill(o, E, cond(), D, NOW + 7200000).lines[0]!.amount).toBe(200000) })
  it('모델 자료가 없는 브랜드는 고를 수 없고 후보가 되지 않는다', () => { const d = { ...D, brands: [...D.brands, { ...D.brands[0]!, id: 'x', name: 'Xname', ko: '엑스' }] }; expect(brandsWith(d).map(b => b.id)).toEqual(['b']); expect(brandsWithout(d, '엑스 기타 좋아요').map(b => b.id)).toEqual(['x']); expect(pick(cond({ brands: ['x'] }), d, NOW).list.every(x => x.model.brandId === 'b')).toBe(true) })
  it('허락과 모델, 색상, 방향이 모두 맞는 사진만 쓴다', () => { const g = (x: Partial<Photo>, id = 'e.black') => photoOf({ ...D, photos: [photo('e.black', x)] }, id, 'right').photo; expect(g({})).not.toBeNull(); expect(g({}, 'e.blue')).toBeNull(); for (const x of [{ permission: 'unknown' }, { file: null }, { author: '' }, { hand: 'left' }, { match: { model: 'yes', color: null, hand: 'yes' } }] as Partial<Photo>[]) expect(g(x), JSON.stringify(x)).toBeNull() })
})
describe('검수 기록', () => {
  const T = (i: number) => new Date(NOW + i * 1000).toISOString(), O0: Offer = { ...O, review: null }, E0: Model = { ...E, review: null }, d0 = make([E0], [O0])
  it('짚은 항목만 남고 나머지는 미완료다', () => { const s = sign('offers', O0, '가', T(9), { price: T(1), color: T(2) }); expect(seenOf('offers', s)).toEqual(['price', 'color']); expect(reviewed('offers', s)).toBe(false); expect(s.price.check!.by).toBe('가'); expect(s.states.onSale.check!.by).toBe('시험'); const rest = sign('offers', s, '나', T(20), { title: T(11), includes: T(12), sale: T(13), ship: T(14) }); expect(reviewed('offers', rest)).toBe(true); expect(rest.review!.by).toBe('가, 나') })
  it('원문과 다르다고 적으면 끝나지 않는다', () => { const s = sign('models', E0, '가', T(5), { name: T(1), type: T(2), 'e.pickup': T(3) }, { type: '왼손용이라고 적힘' }); expect(reviewed('models', s)).toBe(false); expect(s.review!.wrong).toEqual({ type: '왼손용이라고 적힘' }) })
  it('내보낸 파일을 가져오면 그대로 이어진다', () => { const s = sign('models', E0, '가', T(5), { name: T(1), type: T(2) }), text = JSON.stringify(pack({ ...d0, models: [s] }, T(6))), r = apply(d0, unpack(text).filter(i => i.kind === 'models')); expect(r.skipped).toEqual([]); expect(seenOf('models', r.data.models[0]!)).toEqual(['name', 'type']); expect(() => unpack('{}')).toThrow(); expect(() => unpack('x')).toThrow() })
  it('바뀐 자료, AI 이름, 일괄 완료, 지어낸 값은 받지 않는다', () => {
    const a = row('models', sign('models', E0, '가', T(5), { name: T(1) })), w = (rows: unknown[], d = d0) => apply(d, rows as never).skipped.map(s => s.why).join()
    expect(w([a], make([{ ...E0, name: '다른 이름' }], [O0]))).toContain('바뀜'); expect(w([{ ...a, review: { ...a.review, by: 'Claude' } }])).toContain('사람만'); expect(w([{ ...a, review: { ...a.review, seen: { name: '지어낸 값' } } }])).toContain('바뀌었습니다'); expect(w([{ ...a, review: { ...a.review, ticks: {} } }])).toContain('시각')
    expect(w([a, row('offers', sign('offers', O0, '가', T(5), { price: T(1) }))])).toContain('일괄 완료'); expect(w([null, { kind: 'x' }, { ...a, id: '없음' }])).toContain('없는 항목')
  })
})
describe('실제 자료 파일', () => {
  const d = Object.fromEntries(['brands', 'models', 'options', 'photos', 'offers', 'gear', 'stores', 'settings'].map(n => [n, JSON.parse(readFileSync(`data/${n}.json`, 'utf8'))])) as unknown as Data
  it('규칙을 지키고 매장 확인 없는 실물 상태가 없다', () => { expect(validate(d)).toEqual([]); const bad = structuredClone(d); bad.offers[0]!.states.storeStock = { value: 'yes', check: on }; bad.offers[1]!.price.amount = 0; expect(validate(bad)).toHaveLength(2) })
  it('자료를 섞으면 거절한다', () => { const v = (f: (d: Data) => void) => { const b = structuredClone(d); f(b); return validate(b).join() }; expect(v(b => { b.options[0]!.name = 'Black, Red' })).toContain('하나씩'); expect(v(b => { b.offers.find(o => o.id === 'fb-1000003471-04')!.proof.price = b.offers.find(o => o.id === 'fb-1000003471-01')!.proof.price! })).toContain('이 색상 옵션이 적혀 있지'); expect(v(b => { b.photos[1]!.file = 'x.webp' })).toContain('사용 허락'); expect(v(b => { b.offers[0]!.optionId = 'cort-x100.opbc' })).toContain('색상 옵션이 아닙니다'); expect(v(b => { b.models[0]!.brandId = 'none' })).toContain('없는 브랜드'); expect(d.offers.every(o => !/[·]/.test(o.color))).toBe(true) })
  it('모델과 브랜드 수에 제한이 없다', () => { const b = structuredClone(d); for (let i = 0; i < 20; i++) b.models.push({ ...b.models[0]!, id: 'm' + i, spec: [] }); expect(validate(b).filter(e => !/원문 주소/.test(e))).toEqual([]) })
  it('핵심 4종은 온라인에서 팔고, 대조하면 미리보기 없이 후보가 된다', () => { const n = Date.parse('2026-12-28T20:00:00+09:00'), core = d.settings.core, x = { ...d, models: d.models.map(m => core.models.includes(m.id) ? sign('models', m, '시험', '2026-12-28') : m), options: d.options.map(o => d.offers.some(f => core.offers.includes(f.id) && f.optionId === o.id) ? sign('options', o, '시험', '2026-12-28') : o), offers: d.offers.map(o => core.offers.includes(o.id) ? sign('offers', o, '시험', '2026-12-28') : o) }; expect(validate(x)).toEqual([]); for (const type of ['electric', 'acoustic'] as const) { const r = pick(cond({ type, hand: null, budget: 500000 }), x, n); expect(r.list.length, type).toBe(2); expect(r.sold).toHaveLength(0) } })
  it('모든 항목에 원문 주소, 시점, 주체가 있고 옮긴 주체와 사람의 대조가 나뉜다', () => { const bad = structuredClone(d); delete (bad.offers[0]!.proof as Record<string, unknown>).price; expect(validate(bad)[0]).toContain('판매가'); expect(d.offers.every(o => o.id.startsWith('fb-' + o.sku) && o.proof.price!.quote?.includes(o.price.amount!.toLocaleString('ko-KR')))).toBe(true); expect(d.offers.every(o => !o.review || !/AI/.test(o.review.by))).toBe(true) })
  it('왼손용은 모두 품절이라 추천이 없고 입고 문의만 남는다', () => { const r = pick(cond({ type: 'any', hand: 'left', budget: 500000 }), d, Date.parse('2026-12-28T20:00:00+09:00'), true); expect(r.list).toHaveLength(0); expect(r.sold.map(x => x.model.hand)).toEqual(['left', 'left']) })
  it('준비서에 접수나 예약으로 읽힐 말이 없고 미확인을 적는다', () => { const raw = { ...d, models: d.models.map(m => ({ ...m, review: null })), offers: d.offers.map(o => ({ ...o, review: null })) }, x = pick(cond({ setup: true }), raw, Date.parse('2026-12-28T20:00:00+09:00'), true).list[0]!, t = sheet(x, cond({ setup: true }), d, Date.parse('2026-12-28T20:00:00+09:00')); expect(t).toContain('부산 매장의 재고와 시연: 확인 필요'); expect(t).toContain('문의 접수나 예약이 아닙니다'); expect(t).toContain('팀이 원문과 대조하기 전'); expect(t).not.toMatch(/undefined|null|NaN/) })
})
