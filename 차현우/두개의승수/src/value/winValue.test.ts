import { expect, test } from 'vitest'
import { B, LOTTE, MAX_WINS, goods, perFan, fansPerGame, gate, lift, seasonFans, shopPerGame, winRate } from './winValue.ts'

test('조사노트와 같은 값: 1승 = 관중 7,134명, 입장 수입 1.20억(0.53~2.22), 굿즈 +0.32억', () => {
  expect(Math.round(seasonFans(1).mid)).toBe(7134)
  expect(gate(1).mid.toFixed(2)).toBe('1.20'); expect(gate(1).lo.toFixed(2)).toBe('0.53'); expect(gate(1).hi.toFixed(2)).toBe('2.22')
  expect(perFan.goods).toBe(4439); expect(goods(1).mid.toFixed(2)).toBe('0.32'); expect(goods(1).mid).toBeCloseTo(seasonFans(1).mid * 4439 / 1e8, 9)
  expect(Math.round(fansPerGame(3).mid)).toBe(303)
})
test('0승이면 모두 0, 승률은 64승 77패에서 시작', () => {
  expect(seasonFans(0).mid).toBe(0); expect(shopPerGame(0, 5, 15000).mid).toBe(0); expect(winRate(0)).toBeCloseTo(0.454, 3); expect(winRate(7)).toBeGreaterThan(0.5)
})
test('가게 매출 = 경기당 추가 관중 × 방문 비율 × 객단가', () => {
  expect(shopPerGame(3, 10, 20000).mid).toBeCloseTo(fansPerGame(3).mid * 0.1 * 20000, 6)
})
test('화면의 최대 승수에서도 구간 위쪽이 가장 작은 좌석 수(22,669석)를 넘지 않는다', () => {
  expect(LOTTE.avg * (1 + lift(MAX_WINS, B.hi))).toBeLessThan(22669)
})
