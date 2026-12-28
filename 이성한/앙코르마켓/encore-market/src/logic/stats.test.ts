import { describe, expect, it } from 'vitest'
import { complete, seedProducts } from '../data/seed'
import type { EventType, Group, LogEvent, Mode } from '../types'
import { buildLooks, sellable } from './recommend'
import { groupStat, productStats, saleSums, swapStats, toCsv, trialEvents } from './stats'

let n = 0
const ev = (visitorId: string, group: Group, type: EventType, productIds: string[] = [], mode: Mode = 'trial', trialId: string | null = 'T1'): LogEvent =>
  ({ id: String(n++), visitorId, sessionId: 's', at: '', mode, trialId, group, type, screen: 'home', productIds, lookId: null, theme: null, color: null, style: null, budget: 40000 })

describe('분석', () => {
  it('같은 방문 구분값의 반복은 한 번, 행동은 횟수로 센다', () => {
    const l = [ev('a', 'A', 'screen_view'), ev('b', 'A', 'screen_view'), ev('a', 'A', 'detail_view', ['R1']), ev('a', 'A', 'detail_view', ['R1']), ev('a', 'A', 'buy_click', ['R1'])]
    const s = groupStat(l, 'A'); expect([s.visitors, s.detail, s.detailRate, s.buyRate, s.actions.detail_view]).toEqual([2, 1, .5, .5, 2])
  })
  it('노출이 없으면 비율을 계산하지 않는다', () => { const s = groupStat([ev('a', 'B', 'detail_view', ['R1'])], 'B'); expect([s.visitors, s.detail, s.detailRate]).toEqual([0, 0, null]) })
  it('시연, 미리보기, 다른 시험의 기록을 뺀다', () => {
    const l = [ev('a', 'A', 'screen_view'), ev('b', 'A', 'screen_view', [], 'demo', null), ev('c', 'A', 'screen_view', [], 'preview', null), ev('d', 'A', 'screen_view', [], 'trial', 'T2')]
    expect(trialEvents(l, 'T1').map(e => e.visitorId)).toEqual(['a'])
  })
  it('상품별 건수와 교체 결과를 센다', () => {
    const l = [ev('a', 'A', 'impression', ['R1']), ev('b', 'B', 'impression', ['R1']), ev('b', 'B', 'combo_swap', ['R1', 'R2']), ev('c', 'B', 'combo_swap', ['R1', 'R2']), ev('c', 'B', 'combo_swap', ['R1', 'R3'])]
    expect(productStats(l)[0]).toMatchObject({ id: 'R1', A: { impression: 1 }, B: { impression: 1 } })
    expect(swapStats(l)).toEqual([{ id: 'R1', count: 3, to: [{ id: 'R2', count: 2 }, { id: 'R3', count: 1 }] }])
  })
  it('취소와 환불은 판매 합계에서 뺀다', () => {
    const s = { id: '1', code: 'C1', productId: 'R1', productName: '', qty: 2, soldAt: '', amount: 20000, state: 'ok' as const, recordedAt: '' }
    expect(saleSums([s, { ...s, id: '2', code: 'C2', state: 'refund' }])).toEqual({ orders: 1, qty: 2, amount: 20000, undone: 1 })
  })
  it('CSV는 따옴표와 수식을 안전하게 바꾸고 미입력은 빈칸으로 둔다', () => expect(toCsv(['가', '나', '다', '라'], [['=1+1', 'a"b,c', null, 0]])).toBe('\ufeff가,나,다,라\r\n\'=1+1,"a""b,c",,0\r\n'))
})
describe('판매 촉진 상품', () => {
  it('촉진 대상 표시는 추천 결과를 바꾸지 않는다', () => {
    const all = seedProducts(), c = { theme: 'rock', color: '검정', style: '단정', budget: 40000 } as const
    for (const p of all) expect(buildLooks(all.map(x => (x.id === p.id ? { ...x, promo: true, promoReason: '오래됨' } : x)), c, 'demo')).toEqual(buildLooks(all, c, 'demo'))
  })
  it('모르는 수량은 null로 두고, 현재 수량이 0일 때만 판매를 막는다', () => {
    const p = seedProducts()[0]!; expect([p.startQty, p.nowQty, p.receivedAt, p.trialStart]).toEqual([null, null, '', ''])
    expect([sellable(p), sellable({ ...p, nowQty: 0 }), sellable({ ...p, nowQty: 1 })]).toEqual([true, false, true]); expect(complete({ id: 'x' }).nowQty).toBeNull()
  })
})
