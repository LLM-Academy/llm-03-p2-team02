import { beforeEach, describe, expect, it } from 'vitest'
import { shared } from '../data/repository'
import type { LogEvent, Trial } from '../types'
import { ASK_VERSION, canAsk, reasonsCsv, reasonStats } from './reasons'
import { eventsCsv, trialEvents } from './stats'

const box = new Map<string, string>()
Object.assign(globalThis, { localStorage: { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v) } })
const swap = (id: string, o: Partial<LogEvent> = {}): LogEvent => ({ id, visitorId: 'v', sessionId: 's', at: '2026-12-27T00:00:00.000Z', mode: 'demo', trialId: null, group: 'B', type: 'combo_swap', screen: 'looks', productIds: ['P1', 'P2'], productNames: ['가', '나'], lookId: 'P2+P3', theme: 'rock', color: '검정', style: '캐주얼', budget: 30000, askVersion: ASK_VERSION, fromSellable: true, ...o })
beforeEach(() => box.clear())

describe('교체 이유', () => {
  it('교체 하나에 먼저 고른 답 하나만 남고, 다른 교체에는 붙지 않는다', async () => {
    await shared.addEvent(swap('a')); await shared.addEvent(swap('b', { productIds: ['P2', 'P1'] }))
    await Promise.all([shared.addReason('a', 'price')]); await shared.addReason('a', 'price'); await shared.addReason('a', 'design')
    const r = await shared.load('reasons'); expect(r.map(x => [x.eventId, x.reason])).toEqual([['a', 'price']])
    const s = reasonStats(await shared.loadEvents(), [...r, { eventId: 'a', reason: 'other', at: '' }]); expect(s.map(x => [x.id, x.answered, x.silent, x.reasons.price, x.reasons.other])).toEqual([['P1', 1, 0, 1, 0], ['P2', 0, 1, 0, 0]])
  })
  it('없는 교체, 교체가 아닌 기록, 질문하지 않은 교체의 답은 받지 않는다', async () => {
    await shared.addEvent(swap('old', { askVersion: undefined })); await shared.addEvent(swap('x', { type: 'buy_click' }))
    for (const id of ['old', 'x', 'none']) await shared.addReason(id, 'price')
    expect(await shared.load('reasons')).toEqual([])
    expect(reasonStats(await shared.loadEvents(), [{ eventId: 'old', reason: 'price', at: '' }])[0]).toMatchObject({ swaps: 1, asked: 0, answered: 0, silent: 0, notAsked: 1 })
  })
  it('시연, 미리보기, 다른 시험의 답은 시험 집계에 들어가지 않는다', () => {
    const l = [swap('d'), swap('p', { mode: 'preview' }), swap('t', { mode: 'trial', trialId: 'T1' }), swap('u', { mode: 'trial', trialId: 'T2' })]
    expect(reasonStats(trialEvents(l, 'T1'), l.map(e => ({ eventId: e.id, reason: 'own' as const, at: '' })))[0]).toMatchObject({ swaps: 1, answered: 1 })
  })
  it('질문 버전이 없는 예전 시험에서는 묻지 않는다', async () => {
    const old: Trial = { id: 'T', startedAt: '', endedAt: null, conditions: { ruleVersion: 'look-rules-1', startBudget: 40000, products: [] } }
    expect([canAsk(null), canAsk(old), canAsk({ ...old, conditions: undefined })]).toEqual([true, false, false])
    await shared.startTrial(); expect(canAsk((await shared.load('trials'))[0]!)).toBe(true)
  })
  it('CSV는 교체마다 한 줄이고 응답 기록이 없는 칸은 비운다', () => {
    const rows = reasonsCsv([swap('a'), swap('b'), swap('c', { askVersion: undefined, fromSellable: undefined, productNames: undefined })], [{ eventId: 'a', reason: 'hard', at: 'T' }]).trim().split('\r\n').map(x => x.split(','))
    expect(rows.length).toBe(4); expect(rows.every(r => r.length === rows[0]!.length)).toBe(true)
    expect(rows[1]!.slice(-5)).toEqual(['예', '예', ASK_VERSION, '사용하기 불편해 보여요', 'T']); expect(rows[2]!.slice(-2)).toEqual(['', '']); expect(rows[3]!.slice(-5)).toEqual(['', '아니요', '', '', ''])
    expect(eventsCsv([swap('a')]).split('\r\n')[0]!.startsWith('\ufeff이벤트ID,익명방문구분값,세션ID,시각,기록구분,시험ID,실험그룹,행동,화면,상품ID,당시상품명,조합ID,테마,옷색상,스타일,예산')).toBe(true)
  })
  it('기록을 지우면 그 답만 지우고 메모는 남는다', async () => {
    await shared.addEvent(swap('a')); await shared.addEvent(swap('b', { mode: 'preview' })); await shared.addReason('a', 'price'); await shared.addReason('b', 'other')
    await shared.savePlan({ productId: 'P1', productName: '가', source: 'demo', text: '함께 보여 줄 상품 바꾸기' }); await shared.removeEvents(e => e.mode === 'demo')
    expect((await shared.load('reasons')).map(r => r.eventId)).toEqual(['b']); expect((await shared.load('plans')).length).toBe(1)
  })
  it('메모는 시험 중에도 저장되고 상품과 시험 기록을 바꾸지 않는다', async () => {
    await shared.startTrial(); const was = [box.get('encore.v2.trials'), box.get('encore.v2.products')]
    for (const text of ['하나', '둘']) await shared.savePlan({ productId: 'P1', productName: '가', source: 'demo', text })
    expect((await shared.load('plans')).map(p => p.text)).toEqual(['둘']); expect([box.get('encore.v2.trials'), box.get('encore.v2.products')]).toEqual(was)
    await shared.savePlan({ productId: 'P1', productName: '가', source: 'demo', text: '' }); expect(await shared.load('plans')).toEqual([])
  })
})
