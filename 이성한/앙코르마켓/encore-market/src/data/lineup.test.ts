import { describe, expect, it } from 'vitest'
import { advise, buildLooks, OUTFIT_COLORS, brief, outfit, STYLES, swapOptions } from '../logic/recommend'
import type { Conditions, Product } from '../types'
import { feature, onStage } from './lineup'
import raw from './lineup.json'
import { seedProducts, themes } from './seed'
import { shotOf } from './shots'

const all = seedProducts(), stage = all.filter(onStage), get = (id: string) => stage.find(p => p.id === id)!
describe('시연 상품 선정', () => {
  it('목록의 상품만 나오고 모두 사진이 있다', () => {
    expect(stage.map(p => p.id).sort()).toEqual([...raw.products].sort()); expect(stage.every(p => shotOf(p))).toBe(true); expect(all.length).toBe(24)
  })
  it('실제 상품에는 적용하지 않고, 관리자가 사진을 넣은 시연 상품은 낸다', () => {
    const p = all.find(x => x.id === 'P006')!
    expect([p, { ...p, source: 'real' as const }, { ...p, photo: 'data:x' }].map(onStage)).toEqual([false, true, true])
    expect(onStage({ ...get('P005'), color: '파랑' } as Product)).toBe(false)
  })
  it('모든 조건에서 추천, 교체, 하나 더하기가 사진 상품이고 예산 안이다', () => {
    let empty = 0
    for (const t of themes) for (const color of OUTFIT_COLORS) for (const s of STYLES) for (const budget of [5000, 15000, 30000, 50000, 80000]) {
      const c: Conditions = { theme: t.id, color, style: s.id, budget }, looks = buildLooks(stage, c, 'demo')
      if (!looks.length) { empty++; expect(advise(stage, c, 'demo', themes).length).toBeGreaterThan(0) }
      for (const l of looks) { const sum = (ids: string[]) => ids.reduce((n, i) => n + get(i).price, 0); expect(sum(l.ids)).toBeLessThanOrEqual(budget)
        for (const i of [0, 1]) for (const p of swapOptions(stage, l, i, c, 'demo')) { const ids = [...l.ids]; ids[i] = p.id; expect(shotOf(p)).toBeDefined(); expect(sum(ids)).toBeLessThanOrEqual(budget) } }
    }
    expect(empty).toBeGreaterThan(0)
  })
  it('대표 기획전은 두 상품 조합이 나오고, 하나를 고정해도 다른 하나를 바꿀 수 있다', () => {
    const l = buildLooks(stage, feature, 'demo'), a = l.find(x => x.ids.includes('P003') && x.ids.includes('P005'))!
    expect(a).toBeDefined(); expect(swapOptions(stage, { ...a, locked: 'P003' }, a.ids.indexOf('P005'), feature, 'demo').map(p => p.id)).toEqual(['P004'])
  })
  it('시연 추천 이유는 가격과 용도를 적고 소재와 크기는 말하지 않는다', () => {
    expect(outfit(feature)).toBe('검정 티셔츠와 청바지')
    for (const c of OUTFIT_COLORS) for (const s of STYLES) for (const p of stage) { const r = brief(p, { ...feature, color: c, style: s.id }); expect(r).toContain(p.use); expect(r).not.toMatch(/undefined|null/); expect(r).not.toContain(p.size); expect(r).not.toContain('소재') }
  })
})
