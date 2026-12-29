import { expect, test } from 'vitest'
import { PLAYERS } from '../data/players.ts'
import { check, read } from './read.ts'

test('문장에 나온 순서대로 A, B를 채운다', async () => {
  const r = await read('황성빈 빼고 전민재 넣으면 어때?', PLAYERS)
  expect([r.ok, r.a?.name, r.b?.name]).toEqual([true, '황성빈', '전민재'])
})
test('한 명뿐이거나 세 명이면 채우지 않고 되묻는다', async () => {
  const one = await read('레이예스는 어때', PLAYERS); expect([one.ok, one.a?.name, one.b]).toEqual([false, '레이예스', undefined])
  const three = await read('레이예스 전민재 황성빈', PLAYERS); expect([three.ok, three.a, three.b]).toEqual([false, undefined, undefined])
  expect((await read('홍길동과 임꺽정', PLAYERS)).ok).toBe(false); expect((await read('  ', PLAYERS)).ok).toBe(false)
})
test('모델이 지어낸 이름과 자료에 없는 이름은 버린다', () => {
  expect(check('황성빈이랑 비교', ['황성빈', '김도영'], PLAYERS).b).toBeUndefined()   // 김도영은 자료에 있지만 문장에 없다
  expect(check('황성빈이랑 홍길동', ['황성빈', '홍길동'], PLAYERS).ok).toBe(false)
})
test('자료: 이름이 겹치지 않고, 롯데 선수와 이적 현황이 들어 있다', () => {
  expect(PLAYERS.length).toBeGreaterThan(140); expect(PLAYERS.find(p => p.name === '박민')?.team).toBe('LG'); expect(new Set(PLAYERS.map(p => p.name)).size).toBe(PLAYERS.length)
  expect(PLAYERS.find(p => p.name === '윤동희')).toMatchObject({ team: '롯데', pa: 308 })
  expect(PLAYERS.find(p => p.name === '구자욱')).toMatchObject({ team: 'SSG', move: 'FA 이적: 삼성 → SSG, 8년 최대 308억' })
  expect(PLAYERS.every(p => p.pa >= 100 && p.per600 > -5 && p.per600 < 10)).toBe(true)
})
