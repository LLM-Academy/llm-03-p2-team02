import { describe, expect, it } from 'vitest'
import { seedProducts, themes } from '../data/seed'
import type { Conditions, Product } from '../types'
import { advise, buildLooks, condKey, inspect, stale, KINDS, OUTFIT_COLORS, reasons, sellable, sellableNow, STYLES, swapOptions, withShop } from './recommend'

const all = seedProducts()
const cases: Conditions[] = []
for (const t of themes) for (const color of OUTFIT_COLORS) for (const s of STYLES) for (const budget of [5000, 6000, 10000, 20000, 30000, 45000, 80000]) cases.push({ theme: t.id, color, style: s.id, budget })
const get = (l: Product[], id: string) => l.find(p => p.id === id)!
const valid = (l: Product[], ids: string[], c: Conditions) => {
  const it = ids.map(i => get(l, i))
  return it.length >= 1 && it.length <= 2 && it.every(sellable) && it.reduce((s, p) => s + p.price, 0) <= c.budget
    && new Set(it.map(p => p.storeId)).size === 1 && new Set(it.map(p => KINDS[p.kind].slot)).size === it.length && it.every(p => p.themes.includes(c.theme))
}

describe('조합 규칙', () => {
  it('초기 상품은 20~30개이고 모두 시연용이며 매장은 한 곳이다', () => {
    expect(all.length).toBeGreaterThanOrEqual(20); expect(all.length).toBeLessThanOrEqual(30)
    expect(all.every(p => p.source === 'demo')).toBe(true); expect(new Set(all.map(p => p.storeId)).size).toBe(1)
  })
  it('모든 조건에서 예산, 판매 상태, 개수, 매장 조건을 지키고 최대 3개만 나온다', () => {
    for (const c of cases) { const looks = buildLooks(all, c, 'demo'); expect(looks.length).toBeLessThanOrEqual(3)
      for (const l of looks) expect(valid(all, l.ids, c)).toBe(true)
      expect(new Set(looks.map(l => [...l.ids].sort().join())).size).toBe(looks.length) }
  })
  it('어떤 교체를 골라도 조건을 지키고 남긴 상품은 그대로다', () => {
    for (const c of cases) for (const l of buildLooks(all, c, 'demo')) for (let i = 0; i <= Math.min(1, l.ids.length); i++)
      for (const p of swapOptions(all, l, i, c, 'demo')) { const ids = [...l.ids]; ids[i] = p.id; expect(valid(all, ids, c)).toBe(true) }
  })
  it('고정한 상품은 교체할 수 없고 다른 상품은 교체할 수 있다', () => {
    const c: Conditions = { theme: 'rock', color: '검정', style: '스트리트', budget: 45000 }, l = buildLooks(all, c, 'demo')[0]!
    const k = { ...l, locked: l.ids[0]! }
    expect(swapOptions(all, k, 0, c, 'demo')).toEqual([]); expect(swapOptions(all, k, 1, c, 'demo').length).toBeGreaterThan(0)
  })
  it('품절이나 가격 변경이 생기면 저장된 조합을 막는다', () => {
    const c: Conditions = { theme: 'city', color: '검정', style: '빈티지', budget: 40000 }, l = buildLooks(all, c, 'demo')[0]!
    expect(inspect(all, l, c.budget).ok).toBe(true)
    expect(inspect(all.map(p => p.id === l.ids[0] ? { ...p, status: 'out' as const } : p), l, c.budget).ok).toBe(false)
    expect(inspect(all.map(p => p.id === l.ids[0] ? { ...p, price: 90000 } : p), l, c.budget).overBudget).toBe(true)
    expect(inspect(all.filter(p => p.id !== l.ids[0]), l, c.budget).ok).toBe(false)
  })
  it('조합을 만든 뒤 조건이 바뀐 것을 알아채고, 예전 저장값은 그대로 둔다', () => {
    const c: Conditions = { theme: 'rock', color: '검정', style: '캐주얼', budget: 30000 }
    expect([stale({ cond: c, made: condKey(c) }), stale({ cond: { ...c, theme: 'indie' }, made: condKey(c) }), stale({ cond: { ...c, budget: 5000 }, made: condKey(c) }), stale({ cond: c })]).toEqual([false, true, true, false])
  })
  it('결과가 없으면 실제로 결과가 나오는 변경을 안내한다', () => {
    let empty = 0
    for (const c of cases) if (!buildLooks(all, c, 'demo').length) { empty++; const a = advise(all, c, 'demo', themes); expect(a.length).toBeGreaterThan(0)
      for (const x of a) expect(buildLooks(all, { ...c, ...x.patch }, 'demo').length).toBeGreaterThan(0) }
    expect(empty).toBeGreaterThan(0)
  })
  it('실제 상품과 시연 상품을 섞지 않고, 구매 주소가 없는 실제 상품은 팔지 않는다', () => {
    const c: Conditions = { theme: 'rock', color: '검정', style: '스트리트', budget: 80000 }
    const real: Product = { ...all[0]!, id: 'R1', source: 'real', buyUrl: 'https://example.com/1', checkedAt: '2026-12-27' }
    expect(buildLooks([...all, real], c, 'real').map(l => l.ids)).toEqual([['R1']])
    expect(buildLooks([...all, { ...real, buyUrl: 'javascript:alert(1)' }], c, 'real')).toEqual([])
    expect(buildLooks([...all, real], c, 'demo').flatMap(l => l.ids)).not.toContain('R1')
  })
  it('추천 이유에 퍼센트나 정확도가 없고 등록 정보가 들어 있다', () => {
    for (const c of cases) for (const l of buildLooks(all, c, 'demo')) { const it = l.ids.map(i => get(all, i)), t = reasons(it, c).join(' ')
      expect(t).not.toMatch(/%|퍼센트|정확|점수|null|undefined/); for (const p of it) { expect(t).toContain(p.material); expect(t).toContain(p.size) } }
  })
})

describe('매장 공통 구매 주소', () => {
  const shop = 'https://example.com/shop', real: Product = { ...seedProducts()[0]!, id: 'R1', source: 'real', status: 'on', buyUrl: '', nowQty: 3, checkedAt: '2026-12-27' }
  const now = (o: Partial<Product>, url = shop) => sellableNow([{ ...real, ...o }], 'R1', url)
  it('상품 주소가 비어 있으면 매장 주소로 판정하고, 상품 주소가 있으면 그것을 쓴다', () => {
    expect([now({}), now({ nowQty: null }), now({}, ''), now({}, 'javascript:alert(1)'), now({ buyUrl: 'https://example.com/1' }, '')]).toEqual([true, true, false, false, true])
    expect(withShop({ ...real, buyUrl: 'https://example.com/1' }, shop).buyUrl).toBe('https://example.com/1')
  })
  it('품절, 수량 0, 확인 전, 지워진 상품은 매장 주소가 있어도 판매 불가', () => {
    expect([now({ status: 'out' }), now({ nowQty: 0 }), now({ checkedAt: '' }), sellableNow([], 'R1', shop)]).toEqual([false, false, false, false])
  })
  it('원본 상품은 바꾸지 않고, 시연 상품에는 매장 주소를 넣지 않는다', () => {
    withShop(real, shop); expect(real.buyUrl).toBe('')
    const demo = seedProducts()[0]!; expect(withShop(demo, shop)).toBe(demo)
  })
})
