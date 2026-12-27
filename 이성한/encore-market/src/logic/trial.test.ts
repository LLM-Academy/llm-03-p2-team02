import { beforeEach, describe, expect, it } from 'vitest'
import { shared } from '../data/repository'
import { complete, seedProducts, themes } from '../data/seed'
import type { LogEvent, Product } from '../types'
import { buildLooks, OUTFIT_COLORS, RULE_VERSION, STYLES } from './recommend'
import { conditionsCsv, productLabel, stockCsv } from './stats'
import { LockedError } from './trial'

const box = new Map<string, string>()
Object.assign(globalThis, { localStorage: { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v) } })
const real = (o: Partial<Product> = {}) => complete({ ...seedProducts()[0]!, id: '', source: 'real', name: '가방', checkedAt: '2026-12-27', buyUrl: 'https://example.com', promo: true, promoReason: '오래됨', nowQty: 3, ...o })
const reals = async () => (await shared.load('products')).filter(p => p.source === 'real')
const click = (p: Product): LogEvent => ({ id: 'e1', visitorId: 'v', sessionId: 's', at: '', mode: 'preview', trialId: null, group: 'A', type: 'detail_view', screen: 'list', productIds: [p.id], productNames: [p.name], lookId: null, theme: null, color: null, style: null, budget: null })
beforeEach(() => box.clear())

describe('상품 ID', () => {
  it('삭제한 뒤 등록해도 다시 쓰지 않고 과거 기록이 옮겨 붙지 않는다', async () => {
    await shared.saveProduct(real({ name: '옛 가방' })); const old = (await reals())[0]!; await shared.addEvent(click(old)); await shared.removeProduct(old.id)
    for (let i = 0; i < 200; i++) { await shared.saveProduct(real({ name: '새 가방' })); const n = (await reals())[0]!; expect(n.id).not.toBe(old.id); await shared.removeProduct(n.id) }
    await shared.saveProduct(real({ name: '새 가방' }))
    expect(productLabel(old.id, undefined, await shared.loadEvents(), await shared.load('products')).name).toBe(`옛 가방 (삭제된 상품 ${old.id})`)
    expect(productLabel('R001', undefined, [], []).name).toBe('삭제된 상품 R001')
  })
  it('기존 ID는 그대로 둔다', async () => { const l = [...seedProducts(), real({ id: 'R001' })]; box.set('encore.v2.products', JSON.stringify(l)); await shared.saveProduct({ ...l[24]!, name: '고침' }); expect((await reals()).map(p => p.id)).toEqual(['R001']) })
})
describe('시험 조건', () => {
  it('시험 중 추가, 삭제, 가격과 분류 변경을 저장 계층에서 막는다', async () => {
    await shared.saveProduct(real()); await shared.startTrial(); const p = (await reals())[0]!, was = box.get('encore.v2.products')
    for (const job of [() => shared.saveProduct(real()), () => shared.removeProduct(p.id), () => shared.saveProduct({ ...p, price: 1 }), () => shared.saveProduct({ ...p, themes: ['city'] }), () => shared.saveProduct({ ...p, styles: ['빈티지'] }), () => shared.saveProduct({ ...p, promo: false })]) await expect(job()).rejects.toBeInstanceOf(LockedError)
    expect(box.get('encore.v2.products')).toBe(was); await shared.endTrial(); await shared.saveProduct({ ...p, price: 1 }); expect((await reals())[0]!.price).toBe(1)
  })
  it('나중에 상품을 고치거나 지워도 시작 당시 조건은 그대로다', async () => {
    await shared.saveProduct(real({ price: 20000 })); const p = (await reals())[0]!; await shared.startTrial(); await shared.endTrial(); const before = JSON.stringify((await shared.load('trials'))[0]!.conditions)
    await shared.saveProduct({ ...p, name: '바뀐 이름', price: 5, promo: false }); await shared.startTrial(); await shared.endTrial(); await shared.removeProduct(p.id)
    const [a, b] = await shared.load('trials'); expect(JSON.stringify(a!.conditions)).toBe(before); expect(a!.conditions).toMatchObject({ ruleVersion: RULE_VERSION, startBudget: 40000, products: [{ id: p.id, name: '가방', price: 20000, promo: true, promoReason: '오래됨' }] }); expect(a!.id).not.toBe(b!.id)
    expect(productLabel(p.id, a, [], await shared.load('products'))).toEqual({ name: '가방', promo: true }); expect(() => { (a!.conditions!.products[0] as { price: number }).price = 1 }).toThrow(); expect(conditionsCsv([a!, b!]).trim().split('\r\n').length).toBe(3)
  })
  it('재고 변경은 허용하고 전후 값을 남긴다. 시험 밖의 변경은 남기지 않는다', async () => {
    await shared.saveProduct(real()); const p = (await reals())[0]!; await shared.changeStock(p.id, { nowQty: 2 }); expect(await shared.load('stockLog')).toEqual([])
    await shared.startTrial(); await shared.changeStock(p.id, { status: 'out', nowQty: 0 }); await shared.changeStock(p.id, { status: 'out' }); const l = await shared.load('stockLog'), t = (await shared.load('trials'))[0]!
    expect(l.map(x => [x.trialId, x.productId, x.field, x.from, x.to])).toEqual([[t.id, p.id, 'status', 'on', 'out'], [t.id, p.id, 'nowQty', 2, 0]]); expect((await reals())[0]).toMatchObject({ status: 'out', nowQty: 0 }); expect(stockCsv(l)).toContain('판매 중,품절')
  })
  it('조건이 없는 예전 시험은 지어내지 않는다', () => { const t = { id: 'T1', startedAt: 'a', endedAt: 'b' }, p = real({ id: 'R001' }); expect(conditionsCsv([t])).toContain('시작 당시 조건 기록 없음'); expect(productLabel('R001', t, [], [p])).toEqual({ name: '가방 (지금 이름, 당시 이름 기록 없음)', promo: null }) })
  it('규칙 결과가 달라지면 규칙 버전을 올려야 한다', () => {
    let h = 5381
    for (const t of themes) for (const color of OUTFIT_COLORS) for (const s of STYLES) for (const budget of [10000, 25000, 40000]) for (const c of JSON.stringify(buildLooks(seedProducts(), { theme: t.id, color, style: s.id, budget }, 'demo'))) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0
    expect(`${RULE_VERSION}:${h}`).toMatchInlineSnapshot(`"look-rules-1:728426031"`)
  })
})
