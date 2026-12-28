import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import { describe, expect, it } from 'vitest'
import { seedProducts } from '../data/seed'
import { shotOf } from '../data/shots'
import type { Product } from '../types'
import { Art } from './Art'
import { drawnOf } from './Drawn'

const all = seedProducts(), html = (p: Product) => renderToStaticMarkup(createElement(Art, { p }))
describe('시연 상품 이미지', () => {
  it('24개가 모두 다르고, 사진이 없는 상품마다 전용 그림이 있다', () => {
    expect(new Set(all.map(html)).size).toBe(24)
    for (const p of all) expect(!!shotOf(p) !== !!drawnOf(p), p.name).toBe(true)
    for (const p of all) expect(html(p)).not.toContain('NaN')
  })
  it('이름, 종류, 색을 고치거나 실제 상품이면 전용 그림을 쓰지 않는다', () => {
    const p = all.find(x => x.id === 'P001')!
    expect([{ ...p, name: '다른 것' }, { ...p, color: '파랑' as const }, { ...p, source: 'real' as const }].map(drawnOf)).toEqual([undefined, undefined, undefined])
  })
})
