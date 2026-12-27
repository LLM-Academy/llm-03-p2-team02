import raw from './lineup.json'
import type { Conditions, Product, Theme } from '../types'
import { shotOf } from './shots'

/** 대표 기획전. 시연 모드에서만 쓴다. 예산은 처음 값일 뿐이고 손님이 바꿀 수 있다 */
export const feature = raw.feature as Conditions & { title: string }
const picked = new Set(raw.products)
/**
 * 시연 손님 화면에 낼 상품. 상품 데이터와 기록은 건드리지 않고 화면에서만 고른다.
 * 실제 상품에는 적용하지 않는다. 시연 상품은 lineup.json에 있으면서 샘플 사진이 붙거나, 관리자가 사진을 직접 넣은 것만 낸다
 */
export const onStage = (p: Product): boolean => p.source === 'real' || !!p.photo || (picked.has(p.id) && !!shotOf(p))
/** 대표 기획전 조건 그대로일 때만 그 이름을 쓴다. 예산을 바꾸면 '3만 원'이 맞지 않으므로 테마 이름을 쓴다 */
export const titleOf = (t: Theme, c: Conditions, demo: boolean) => (demo && t.id === feature.theme && c.budget === feature.budget ? feature.title : t.name)
