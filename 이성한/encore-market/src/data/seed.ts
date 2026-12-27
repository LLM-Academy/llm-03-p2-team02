import raw from './catalog.json'
import type { Product, Store, Theme } from '../types'

export const demoStore: Store = raw.store
export const emptyStore: Store = { id: 'S1', name: '', address: '', intro: '', buyUrl: '', contact: '' }
export const themes = raw.themes as Theme[]
export const themeOf = (id: string): Theme => themes.find(t => t.id === id) ?? themes[0]!

/** 사진에 스터드가 없어 이름을 바꿨다. 이 브라우저에 저장된 시연 상품도 처음 이름 그대로면 같이 바꾼다 */
const rename = (p: Product): Product => (p.source === 'demo' && p.id === 'P003' && p.name === '스터드 볼캡' ? { ...p, name: '검정 볼캡' } : p)

/** 새 항목이 없는 예전 상품을 읽을 때도 모르는 값은 미입력으로 둔다 */
export const complete = (p: Partial<Product>): Product =>
  rename({ promo: false, promoReason: '', trialStart: '', startQty: null, nowQty: null, receivedAt: '', checkedAt: '', buyUrl: '', story: '', ...p } as Product)

/** JSON의 한 줄을 상품으로 바꾼다. JSON에 있는 상품은 모두 시연용이다 */
export const seedProducts = (): Product[] =>
  raw.products.map(row => {
    const [id, name, kind, price, color, material, size, use, styles, themeIds, status] = row
    return complete({ id, storeId: demoStore.id, source: 'demo', name, kind, price, color, material, size, use, styles, themes: themeIds, status } as Partial<Product>)
  })
