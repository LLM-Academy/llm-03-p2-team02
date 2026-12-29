export type Side = 'a' | 'b'
/** 화면 입력란의 글자 그대로. 오류가 나도 지우지 않는다. */
export interface Draft { name: string; pa: string; per600: string }
/** 검사를 통과해 숫자로 바뀐 입력 */
export interface PlayerInput { name: string; lastPa: number; per600: number }
/** 화면이 받는 결과. 실제 모델로 바꿔도 이 모양만 지키면 화면은 고칠 필요가 없다. */
export interface PlayerResult extends PlayerInput {
  /** 예상 타석 수 */
  expectedPa: number
  /** 작년 출전량을 유지할 때의 예상 기여승수 */
  winsIfSame: number
  /** 예상 출전량을 반영한 기여승수 */
  winsExpected: number
}
export type Pair<T> = Record<Side, T>
