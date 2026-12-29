import type { Draft, PlayerInput } from './types.ts'

export type Errors = Partial<Record<keyof Draft, string>>
export const MAX_PA = 800, MIN_WINS = -10, MAX_WINS = 20
const NUM = /^[-+]?(\d+(\.\d+)?|\.\d+)$/
/** 휴대전화 자판의 긴 빼기 기호와 천 단위 쉼표를 받아 준다 */
const clean = (s: string) => s.trim().replace(/[−–－]/g, '-').replace(/,(?=\d{3}(\D|$))/g, '')

export function validate(d: Draft): { errors: Errors; value: PlayerInput | null } {
  const errors: Errors = {}, name = d.name.trim(), pa = clean(d.pa), w = clean(d.per600)
  if (!name) errors.name = '선수 이름을 입력해 주세요.'
  if (!pa) errors.pa = '작년 타석 수를 입력해 주세요.'
  else if (!NUM.test(pa)) errors.pa = '숫자만 입력해 주세요. 예: 520'
  else if (!Number.isInteger(+pa) || +pa < 1 || +pa > MAX_PA) errors.pa = `타석 수는 1부터 ${MAX_PA} 사이의 정수로 입력해 주세요.`
  if (!w) errors.per600 = '600타석 기준 예상 타격 기여승수를 입력해 주세요.'
  else if (!NUM.test(w)) errors.per600 = '숫자만 입력해 주세요. 음수와 소수도 됩니다. 예: 3.7, -0.5'
  else if (+w < MIN_WINS || +w > MAX_WINS) errors.per600 = `${MIN_WINS}부터 ${MAX_WINS} 사이로 입력해 주세요. 소수점을 빠뜨리지 않았는지 확인해 주세요.`
  return { errors, value: Object.keys(errors).length ? null : { name, lastPa: +pa, per600: +w } }
}
