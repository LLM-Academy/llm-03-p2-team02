import { expect, test } from 'vitest'
import { OUTER, reach, tone } from './Ballpark.tsx'

test('관중석은 어느 방향에서도 경기장 바깥에 자리가 남는다', () => {
  for (let a = 0; a < 360; a += .5) { expect(reach(a)).toBeGreaterThan(200); expect(OUTER - reach(a)).toBeGreaterThan(100) }
})
test('전광판 자리는 비우고, 구역 색은 좌우 내야가 같다', () => {
  expect(tone(4.5, 2)).toBe(''); expect(tone(355.5, 2)).toBe(''); expect(tone(4.5, 0)).toBe('olive')
  expect(tone(180, 2)).toBe('red'); expect(tone(90, 0)).toBe(tone(270, 0)); expect(tone(229.5, 0)).toBe('teal'); expect(tone(130.5, 0)).toBe('amber')
})
