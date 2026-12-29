import type { Pair, PlayerResult, Side } from './types.ts'

/** 소수점 첫째 자리 표시. 계산값은 건드리지 않고 '-0.0'은 '0.0'으로 쓴다. */
export const wins = (n: number) => {
  const s = Math.abs(n).toFixed(1)
  return n < 0 && s !== '0.0' ? '−' + s : s
}
export const pa = (n: number) => String(Math.round(n))

/** 한 선수의 두 숫자가 왜 다른지. 부상이나 건강을 뜻하지 않는다. */
export function reason(r: PlayerResult): string {
  const a = pa(r.lastPa), b = pa(r.expectedPa)
  if (r.expectedPa === 0) return `작년 ${a}타석은 이 식으로 계산하면 예상 타석이 0이 되어, 출전량을 반영한 승수도 0이 됩니다.`
  if (r.per600 === 0) return `예상 타석은 ${a}에서 ${b}로 줄지만, 타석당 기여가 0이라 두 승수는 같습니다.`
  const drop = `예상 타석이 작년 ${a}에서 ${b}로 줄어`
  return r.per600 > 0
    ? `${drop}, 같은 실력이라도 승리를 보탤 기회가 그만큼 적어집니다.`
    : `${drop}, 음수인 타석당 기여가 쌓이는 폭도 그만큼 작아집니다.`
}

export interface Gap { lead: Side | null; size: number }
/** 0.05승 미만은 소수 첫째 자리에서 0.0이므로 같은 것으로 본다 */
const gap = (a: number, b: number): Gap => ({ lead: Math.abs(a - b) < 0.05 ? null : a > b ? 'a' : 'b', size: Math.abs(a - b) })
export const labels = (r: Pair<PlayerResult>): Pair<string> =>
  r.a.name === r.b.name ? { a: `${r.a.name} (A)`, b: `${r.b.name} (B)` } : { a: r.a.name, b: r.b.name }

export function compare(r: Pair<PlayerResult>) {
  const same = gap(r.a.winsIfSame, r.b.winsIfSame), next = gap(r.a.winsExpected, r.b.winsExpected), rate = gap(r.a.per600, r.b.per600)
  const n = labels(r), out: string[] = []
  if (!same.lead && !next.lead) out.push('작년만큼 뛰든 예상 출전량을 반영하든 두 선수의 차이는 0.1승에 못 미칩니다.')
  else if (same.lead && same.lead === next.lead) {
    const d = +next.size.toFixed(1) - +same.size.toFixed(1)
    out.push(`두 출전 조건 모두 ${n[same.lead]} 쪽이 많습니다. ` + (d === 0
      ? '출전량을 바꿔도 차이는 거의 그대로입니다.'
      : `작년만큼 뛸 때 ${wins(same.size)}승이던 차이가 예상 출전량을 반영하면 ${wins(next.size)}승으로 ${d < 0 ? '줄어듭니다' : '벌어집니다'}.`))
  } else if (same.lead && next.lead) out.push(`출전 조건에 따라 순서가 바뀝니다. 작년만큼 뛰면 ${n[same.lead]} 쪽이, 예상 출전량을 반영하면 ${n[next.lead]} 쪽이 많습니다.`)
  else if (same.lead) out.push(`작년만큼 뛸 때는 ${n[same.lead]} 쪽이 ${wins(same.size)}승 많지만, 예상 출전량을 반영하면 차이가 0.1승에 못 미칩니다.`)
  else out.push(`작년만큼 뛸 때는 차이가 0.1승에 못 미치지만, 예상 출전량을 반영하면 ${n[next.lead!]} 쪽이 ${wins(next.size)}승 많습니다.`)
  if (rate.lead && next.lead && rate.lead !== next.lead) out.push(`같은 600타석이라면 ${n[rate.lead]} 쪽이 높아, 순위를 가른 것은 타석 수입니다.`)
  // 표시한 숫자끼리 빼면 0.1이 어긋나 보일 수 있다
  const off = (x: number, y: number, g: Gap) => Math.abs(Math.abs(+x.toFixed(1) - +y.toFixed(1)) - +g.size.toFixed(1)) > 0.05
  const rounded = off(r.a.winsIfSame, r.b.winsIfSame, same) || off(r.a.winsExpected, r.b.winsExpected, next)
  return { same, next, names: n, text: out.join(' '), rounded }
}
