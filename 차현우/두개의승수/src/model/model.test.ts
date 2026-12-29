import { expect, test } from 'vitest'
import { demoModel, expectedPa } from './demoModel.ts'
import { compare, reason, wins } from './explain.ts'
import { validate } from './validate.ts'
import { analyzePlayers } from './index.ts'

const P = (name: string, lastPa: number, per600: number) => demoModel({ name, lastPa, per600 })
test('기획안 예시: 600타석 3.7승 → 490타석 3.0승', () => {
  const r = P('가', 600, 3.7)
  expect(r.expectedPa).toBeCloseTo(490, 9); expect(r.winsIfSame).toBeCloseTo(3.7, 9); expect(r.winsExpected).toBeCloseTo(3.7 * 490 / 600, 9); expect(wins(r.winsExpected)).toBe('3.0')
})
test('예상 타석은 0 아래로 내려가지 않는다', () => { expect(expectedPa(10)).toBe(0); expect(expectedPa(17)).toBeCloseTo(0.28, 9) })
test('음수와 -0.0 표시', () => { expect(wins(P('가', 600, -1.2).winsIfSame)).toBe('−1.2'); expect(wins(-0.04)).toBe('0.0'); expect(wins(-0)).toBe('0.0') })
test('같은 입력은 같은 결과, 다른 입력은 다른 결과', async () => {
  const i = { a: { name: '가', lastPa: 500, per600: 2 }, b: { name: '나', lastPa: 400, per600: 2 } }
  expect(await analyzePlayers(i)).toEqual(await analyzePlayers(i))
  expect((await analyzePlayers({ ...i, a: { ...i.a, per600: 3 } })).a.winsExpected).not.toBe((await analyzePlayers(i)).a.winsExpected)
})
test('입력 검사', () => {
  expect(Object.keys(validate({ name: ' ', pa: '', per600: '' }).errors)).toEqual(['name', 'pa', 'per600'])
  for (const pa of ['0', '-5', '801', '52.5', 'abc', '1e2', '1,2']) expect(validate({ name: '가', pa, per600: '1' }).errors.pa, pa).toBeTruthy()
  for (const w of ['--1', '3승', 'NaN', 'Infinity', '37', '.']) expect(validate({ name: '가', pa: '500', per600: w }).errors.per600, w).toBeTruthy()
  expect(validate({ name: '가', pa: '500', per600: '−0.5' }).value).toEqual({ name: '가', lastPa: 500, per600: -0.5 })
})
test('비교 문장', () => {
  const c = (a: [number, number], b: [number, number], n = '나') => compare({ a: P('가', ...a), b: P(n, ...b) })
  expect(c([600, 3.7], [380, 4.8]).text).toMatch(/모두 가 쪽이.*600타석이라면 나 쪽이 높아/)
  expect(c([600, 3], [600, 3]).text).toContain('0.1승에 못 미칩니다')
  expect(c([600, 3], [150, 12.4]).text).toContain('순서가 바뀝니다')
  expect(c([600, -2], [300, -2]).same.lead).toBe('b')
  expect(c([600, 3], [500, 2], '가').names).toEqual({ a: '가 (A)', b: '가 (B)' })
})
test('설명 문장에 부상·건강 표현이 없다', () => {
  for (const r of [P('가', 600, 3), P('가', 600, -3), P('가', 600, 0), P('가', 10, 3)]) expect(reason(r)).not.toMatch(/부상|건강|위험/)
})
