import { describe, expect, it } from 'vitest'
import { seedProducts } from '../data/seed'
import type { LogEvent, Look, Trial } from '../types'
import { reasonsCsv, reasonStats } from './reasons'
import { inspect } from './recommend'
import { canRemove, KEEP_ONE, removeItem, REMOVE_VERSION, UNLOCK_FIRST, whyKeep } from './remove'
import { conditionsCsv, eventsCsv, groupStat, swapStats } from './stats'
import { takeConditions } from './trial'

const all = seedProducts(), by = (n: string) => all.find(p => p.name === n)!
const cap = by('검정 볼캡'), scarf = by('빨간 반다나'), look: Look = { ids: [cap.id, scarf.id], locked: null }
const ev = (o: Partial<LogEvent>): LogEvent => ({ id: 'e1', visitorId: 'v', sessionId: 's', at: '2026-12-28T00:00:00.000Z', mode: 'demo', trialId: null, group: 'B', type: 'combo_remove', screen: 'looks', productIds: [cap.id], productNames: [cap.name], lookId: scarf.id, theme: 'rock', color: '검정', style: '캐주얼', budget: 30000, ...o })

describe('조합에서 상품 빼기', () => {
  it('볼캡을 빼면 반다나 8,000원만 남고 원래 조합과 상품은 그대로다', () => {
    const was = JSON.stringify([all, look]), r = removeItem(all, look, cap.id, 30000)!
    expect(r.record).toEqual({ beforeIds: [cap.id, scarf.id], afterIds: [scarf.id], beforeTotal: 26000, afterTotal: 8000 })
    expect(inspect(all, r.look, 30000)).toMatchObject({ total: 8000, ok: true }); expect(JSON.stringify([all, look])).toBe(was)
  })
  it('마지막 상품과 고정한 상품은 빼지 않고, 고정을 풀면 뺀다', () => {
    const one: Look = { ids: [scarf.id], locked: scarf.id }, locked: Look = { ...look, locked: cap.id }
    expect([whyKeep(one, scarf.id), whyKeep(locked, cap.id), whyKeep(locked, scarf.id)]).toEqual([KEEP_ONE, UNLOCK_FIRST, null])
    expect([removeItem(all, one, scarf.id, 30000), removeItem(all, locked, cap.id, 30000)]).toEqual([null, null])
    expect(removeItem(all, locked, scarf.id, 30000)!.look).toEqual({ ids: [cap.id], locked: cap.id })
    expect(removeItem(all, { ...locked, locked: null }, cap.id, 30000)!.look.ids).toEqual([scarf.id])
  })
  it('남은 상품이 품절이면 막고, 지워진 상품이 섞이면 총액을 지어내지 않는다', () => {
    const r = removeItem(all, look, cap.id, 30000)!
    expect(inspect(all.map(p => (p.id === scarf.id ? { ...p, status: 'out' as const } : p)), r.look, 30000).ok).toBe(false)
    expect(removeItem(all.filter(p => p.id !== cap.id), look, cap.id, 30000)!.record).toMatchObject({ beforeTotal: null, afterTotal: 8000 })
  })
  it('교체 집계와 교체 이유 CSV에는 들어가지 않고 이용 기록 CSV에서 구분된다', () => {
    const swap = ev({ id: 'e0', type: 'combo_swap', productIds: [scarf.id, cap.id], askVersion: 'swap-reason-1' }), del = ev(removeItem(all, look, cap.id, 30000)!.record)
    expect(reasonStats([swap, del], [])).toEqual(reasonStats([swap], [])); expect(swapStats([swap, del])).toEqual(swapStats([swap])); expect(reasonsCsv([swap, del], [])).toBe(reasonsCsv([swap], []))
    expect(groupStat([swap, del], 'B').actions).toMatchObject({ combo_swap: 1, combo_remove: 1 })
    const [head, a, b] = eventsCsv([swap, del]).trim().split('\r\n').map(r => r.split(','))
    expect(head!.slice(-5)).toEqual(['행동코드', '빼기전조합', '뺀뒤조합', '빼기전총액', '뺀뒤총액']); expect(a!.slice(-5)).toEqual(['combo_swap', '', '', '', ''])
    expect(b!.slice(-5)).toEqual(['combo_remove', `${cap.id}+${scarf.id}`, scarf.id, '26000', '8000']); expect([b![4], b![7]]).toEqual(['시연', '상품 빼기'])
  })
  it('이 기능 전에 시작한 시험에는 나오지 않고, 새 시험은 버전을 남긴다', () => {
    const now = takeConditions([], ''), old = { ...now, removeVersion: undefined }, t = (conditions?: Trial['conditions']): Trial => ({ id: 'T', startedAt: 'a', endedAt: null, conditions })
    expect([canRemove(null), canRemove(t(now)), canRemove(t(old)), canRemove(t())]).toEqual([true, true, false, false]); expect(now.removeVersion).toBe(REMOVE_VERSION)
    expect(conditionsCsv([t()]).trim().split('\r\n').map(r => r.split(',').length)).toEqual([23, 23])
  })
})
