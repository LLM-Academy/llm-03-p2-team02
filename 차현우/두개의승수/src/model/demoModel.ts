import type { PlayerInput, PlayerResult } from './types.ts'

/**
 * 두 개의 승수. 실력(600타석 기준 예상 타격 기여승수)에 출전량을 곱한다.
 * 실력 값은 선수를 고르면 scripts/build_data.py가 FanGraphs WAR 방식 중 계산 가능한 부분(RE24 타격, 구장·포지션·나이 보정, Marcel 예측)으로 계산한 값이 들어오고,
 * 직접 써넣을 수도 있다. 수비 실력·주루 점수와 80% 범위는 아직 없고, 2027년 결과로 확인된 예측이 아니다.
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
