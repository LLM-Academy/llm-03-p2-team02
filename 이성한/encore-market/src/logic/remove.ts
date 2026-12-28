import { inspect, lookId } from './recommend'
import type { Look, LogEvent, Product, Trial } from '../types'

/** 상품 빼기의 동작이나 기록 방법을 바꾸면 이 값도 올린다. 시험 조건에 함께 저장된다 */
export const REMOVE_VERSION = 'combo-remove-1'
/** 시연과 미리보기는 바로 쓰고, 시험은 이 기능의 버전을 적고 시작한 새 시험에서만 쓴다 */
export const canRemove = (trial: Trial | null | undefined) => !trial || trial.conditions?.removeVersion === REMOVE_VERSION

export const KEEP_ONE = '소품은 하나 이상 선택해 주세요'
export const UNLOCK_FIRST = '고정을 해제한 뒤 뺄 수 있습니다'
/** 뺄 수 없는 까닭. 뺄 수 있으면 null. 하나 남은 상품은 고정을 풀어도 뺄 수 없으므로 먼저 본다 */
export const whyKeep = (l: Look, id: string): string | null => (l.ids.length < 2 ? KEEP_ONE : l.locked === id ? UNLOCK_FIRST : null)

export type Removal = Required<Pick<LogEvent, 'beforeIds' | 'afterIds' | 'beforeTotal' | 'afterTotal'>>
/** 조합 하나에서 상품 번호만 뺀다. 원래 조합과 상품 목록은 고치지 않는다 */
export function removeItem(all: Product[], l: Look, id: string, budget: number): { look: Look; id: string; record: Removal } | null {
  if (!l.ids.includes(id) || whyKeep(l, id)) return null
  const look: Look = { ...l, ids: l.ids.filter(x => x !== id) }
  // 가격을 모르는 상품이 섞여 있으면 총액을 지어내지 않는다
  const sum = (x: Look) => { const s = inspect(all, x, budget); return s.missing ? null : s.total }
  return { look, id: lookId(look), record: { beforeIds: [...l.ids], afterIds: [...look.ids], beforeTotal: sum(l), afterTotal: sum(look) } }
}
