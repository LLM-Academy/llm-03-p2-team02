import { describe, expect, it } from 'vitest'
import { complete, seedProducts } from './seed'
import { shotOf, shots, styleRef } from './shots'

const by = (id: string) => seedProducts().find(p => p.id === id)!
describe('샘플 사진', () => {
  it('사진은 모두 있는 시연 상품에 붙고 출처가 적혀 있다', () => {
    expect(Object.keys(shots)).toHaveLength(7)
    for (const [id, s] of Object.entries(shots)) { expect(shotOf(by(id))).toBe(s); expect(s.by && s.lic && s.page.startsWith('https://')).toBeTruthy() }
    expect(shotOf(by(styleRef.id))).toBeDefined()
  })
  it('사진을 못 구한 상품, 고친 상품, 실제 상품에는 붙지 않는다', () => {
    const p = by('P005')
    expect([by('P006'), { ...p, color: '파랑' as const }, { ...p, name: '다른 것' }, { ...p, source: 'real' as const }, { ...p, photo: 'data:x' }].map(shotOf)).toEqual(Array(5).fill(undefined))
  })
  it('예전에 저장된 스터드 볼캡은 사진과 같은 이름으로 읽고, 직접 고친 이름과 실제 상품은 그대로 둔다', () => {
    const old = { ...by('P003'), name: '스터드 볼캡' }
    expect(complete(old).name).toBe('검정 볼캡'); expect(complete({ ...old, name: '내 모자' }).name).toBe('내 모자'); expect(complete({ ...old, source: 'real' }).name).toBe('스터드 볼캡')
  })
})
