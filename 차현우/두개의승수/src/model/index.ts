import { demoModel } from './demoModel.ts'
import type { Pair, PlayerInput, PlayerResult } from './types.ts'

/**
 * ★ 실제 모델 연결 위치
 * 검증된 Python 모델이나 API가 준비되면 이 함수 안만 바꾼다. 예:
 *   const r = await fetch('/api/analyze', { method: 'POST', body: JSON.stringify(input) })
 *   if (!r.ok) throw new Error('분석 서버 오류'); return await r.json()
 * 오류를 던지면 화면은 입력을 그대로 둔 채 안내 문구를 보여 준다.
 */
export async function analyzePlayers(input: Pair<PlayerInput>): Promise<Pair<PlayerResult>> {
  return { a: demoModel(input.a), b: demoModel(input.b) }
}
