import type { Product, StockChange, Trial, TrialConditions, TrialProduct } from '../types'
import { ASK_VERSION } from './reasons'
import { REMOVE_VERSION } from './remove'
import { RULE_VERSION, sellable, START_BUDGET, withShop } from './recommend'

/** 삭제한 뒤에도 다시 쓰이지 않는 상품 ID. 날짜와 무작위 값으로 만들고, 기록에 남은 ID와도 겹치지 않는지 본다 */
export function newProductId(source: Product['source'], used: Set<string>): string {
  for (;;) {
    const rnd = Array.from(crypto.getRandomValues(new Uint8Array(6)), b => b.toString(16).padStart(2, '0')).join('')
    const id = `${source === 'demo' ? 'P' : 'R'}-${new Date().toISOString().slice(0, 10).replaceAll('-', '')}-${rnd}`
    if (!used.has(id)) return id
  }
}

/** 시험 중에도 바꿀 수 있는 항목. 나머지는 모두 잠근다 */
export const STOCK_FIELDS = ['status', 'nowQty', 'checkedAt'] as const
export type StockPatch = Partial<Pick<Product, (typeof STOCK_FIELDS)[number]>>
export const LOCK_TEXT = '비교 시험 중에는 상품 추가와 삭제, 가격, 분류 같은 정보를 바꿀 수 없습니다. 「비교 시험」에서 시험을 끝내고, 상품을 고친 뒤 새 시험을 시작해 주세요.'
export class LockedError extends Error { constructor() { super(LOCK_TEXT) } }

const fixed = (p: Product) => JSON.stringify(Object.entries(p).filter(([k, v]) => !(STOCK_FIELDS as readonly string[]).includes(k) && v !== undefined).sort(([a], [b]) => a.localeCompare(b)))
/** 실제 상품의 구성이나 잠긴 항목이 달라졌는지 본다. 시연 상품은 시험과 관계없다 */
export function breaksLock(before: Product[], after: Product[]): boolean {
  const a = before.filter(p => p.source === 'real'), b = new Map(after.filter(p => p.source === 'real').map(p => [p.id, p]))
  return a.length !== b.size || a.some(p => { const n = b.get(p.id); return !n || fixed(n) !== fixed(p) })
}

/** 시험 시작 당시 조건. 판매할 수 없는 실제 상품도 재입고될 수 있어 함께 남긴다 */
export function takeConditions(products: Product[], storeUrl: string): TrialConditions {
  return {
    ruleVersion: RULE_VERSION, startBudget: START_BUDGET, askVersion: ASK_VERSION, removeVersion: REMOVE_VERSION,
    products: products.filter(p => p.source === 'real').map((p): TrialProduct => ({
      id: p.id, name: p.name, price: p.price, kind: p.kind, color: p.color, material: p.material, size: p.size, use: p.use, styles: [...p.styles], themes: [...p.themes],
      promo: p.promo, promoReason: p.promoReason, status: p.status, nowQty: p.nowQty, sellable: sellable(withShop(p, storeUrl)), story: p.story })),
  }
}
export function stockDiff(p: Product, patch: StockPatch, trialId: string, at: string, id: () => string): StockChange[] {
  return STOCK_FIELDS.filter(k => k in patch && patch[k] !== p[k]).map(field => ({ id: id(), trialId, productId: p.id, productName: p.name, field, from: p[field], to: patch[field] ?? null, at }))
}
/** 화면 쪽에서 실수로 고치지 못하게 얼린다 */
export function freeze(t: Trial): Trial {
  t.conditions?.products.forEach(p => { Object.freeze(p.styles); Object.freeze(p.themes); Object.freeze(p) })
  if (t.conditions) { Object.freeze(t.conditions.products); Object.freeze(t.conditions) }
  return Object.freeze(t)
}
