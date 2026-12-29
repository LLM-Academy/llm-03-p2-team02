import type { PlayerInput, PlayerResult } from './types.ts'

/**
 * 시연용 계산. 검증된 예측 모델이 아니다.
 * 기획안의 최근 3년 가중치(5:4:3), 평균 회귀, 나이 보정, 80% 범위는 여기에 없다.
 * 사용자가 넣은 '600타석 기준 예상 타격 기여승수'가 그 자리를 대신한다.
 */
export const BASE_PA = 600
export const PA_SLOPE = 0.84      // 기획안 3장, 2026년 타자 예상 타석 식
export const PA_INTERCEPT = -14

export const expectedPa = (lastPa: number) => Math.max(0, PA_SLOPE * lastPa + PA_INTERCEPT)

export function demoModel(p: PlayerInput): PlayerResult {
  const perPa = p.per600 / BASE_PA
  const next = expectedPa(p.lastPa)
  return { ...p, expectedPa: next, winsIfSame: perPa * p.lastPa, winsExpected: perPa * next }
}
