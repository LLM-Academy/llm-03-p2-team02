import type { LogEvent, Plan, Product, Reason, SwapReason, Trial } from '../types'
import { MODE_NAME, toCsv } from './stats'

/** 질문이나 선택지를 바꾸면 이 값도 올린다. 시험 조건과 교체 기록에 함께 저장된다 */
export const ASK_VERSION = 'swap-reason-1'
export const REASONS: Record<Reason, string> = { price: '가격이 부담돼요', design: '디자인이 취향과 달라요', own: '비슷한 물건을 이미 가지고 있어요', hard: '사용하기 불편해 보여요', prefer: '다른 상품이 더 마음에 들어요', other: '기타' }
export const REASON_IDS = Object.keys(REASONS) as Reason[]

/** 시연과 미리보기는 바로 쓰고, 시험은 이 기능의 버전을 적고 시작한 새 시험에서만 쓴다 */
export const canAsk = (trial: Trial | null) => !trial || trial.conditions?.askVersion === ASK_VERSION
/** 질문이 붙은 교체에만 답할 수 있다 */
export const askable = (e: LogEvent | undefined) => e?.type === 'combo_swap' && !!e.askVersion

/** 교체 하나에 답은 하나. 어쩌다 둘이 저장되어도 먼저 남긴 것만 쓴다 */
export function reasonMap(l: SwapReason[]): Map<string, SwapReason> {
  const m = new Map<string, SwapReason>()
  for (const r of l) if (!m.has(r.eventId)) m.set(r.eventId, r)
  return m
}

export interface ReasonStat { id: string; swaps: number; asked: number; answered: number; silent: number; notAsked: number; stockOut: number; visitors: number; reasons: Record<Reason, number>; to: { id: string; count: number }[] }
/** 바꾸기 전 상품별 집계. 답은 교체 기록이 이 목록에 있을 때만 센다 */
export function reasonStats(events: LogEvent[], answers: SwapReason[]): ReasonStat[] {
  const by = reasonMap(answers), m = new Map<string, ReasonStat & { who: Set<string>; next: Map<string, number> }>(), seen = new Set<string>()
  for (const e of events) {
    const [a, b] = e.productIds
    if (e.type !== 'combo_swap' || !a || !b || seen.has(e.id)) continue
    seen.add(e.id)
    const s = m.get(a) ?? { id: a, swaps: 0, asked: 0, answered: 0, silent: 0, notAsked: 0, stockOut: 0, visitors: 0, reasons: Object.fromEntries(REASON_IDS.map(r => [r, 0])) as Record<Reason, number>, to: [], who: new Set<string>(), next: new Map<string, number>() }
    const r = askable(e) ? by.get(e.id) : undefined
    s.swaps++; s.next.set(b, (s.next.get(b) ?? 0) + 1); if (e.fromSellable === false) s.stockOut++
    if (!askable(e)) s.notAsked++; else { s.asked++; if (r) { s.answered++; s.reasons[r.reason]++; s.who.add(e.visitorId) } else s.silent++ }
    m.set(a, s)
  }
  return [...m.values()].map(({ who, next, ...s }) => ({ ...s, visitors: who.size, to: [...next].map(([id, count]) => ({ id, count })).sort((x, y) => y.count - x.count) })).sort((a, b) => b.swaps - a.swaps || a.id.localeCompare(b.id))
}

/** 교체 한 건에 한 줄. 답하지 않았거나 예전 기록에 없는 값은 빈칸으로 둔다 */
export const reasonsCsv = (events: LogEvent[], answers: SwapReason[]) => {
  const by = reasonMap(answers), yn = (b: boolean | undefined) => (b === undefined ? null : b ? '예' : '아니요')
  return toCsv(['교체이벤트ID', '교체시각', '기록구분', '시험ID', '실험그룹', '익명방문구분값', '세션ID', '교체후조합ID', '테마', '옷색상', '스타일', '총예산', '이전상품ID', '이전상품명', '바꾼상품ID', '바꾼상품명', '교체때이전상품판매가능', '질문대상', '질문버전', '바꾼이유', '응답시각'],
    events.filter(e => e.type === 'combo_swap').map(e => {
      const r = askable(e) ? by.get(e.id) : undefined
      return [e.id, e.at, MODE_NAME[e.mode], e.trialId, e.group, e.visitorId, e.sessionId, e.lookId, e.theme, e.color, e.style, e.budget, e.productIds[0], e.productNames?.[0], e.productIds[1], e.productNames?.[1], yn(e.fromSellable), yn(askable(e)), e.askVersion, r && REASONS[r.reason], r?.at]
    }))
}

/** 메모를 쓸 상품 목록: 지금 상품에, 삭제됐지만 교체 기록이나 메모가 남은 상품을 더한다 */
export function planTargets(base: { id: string }[], stats: ReasonStat[], plans: Plan[], source: Product['source']): string[] {
  return [...new Set([...stats.map(s => s.id), ...base.map(p => p.id), ...plans.filter(p => p.source === source).map(p => p.productId)])]
}
