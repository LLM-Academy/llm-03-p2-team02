/**
 * 1승의 가치. 숫자는 모두 송성민의 조사노트(송성민/research/롯데 1승의 가치/, 2026-12-29)에서 옮겼다.
 * 식: log(평균 관중) = 구단 효과 + 연도 효과 + b × 승률  (10개 구단 8개 시즌, 80건)
 * 관중까지가 계산이고, 굿즈 매출은 "늘어난 관중도 지금만큼 산다"는 가정, 가게 매출은 가설이다.
 * 관중 1명당 금액, 구단 매출, 홈경기 날 상권 자료는 정효림의 mvp_data.json을 그대로 읽는다 (읽기만).
 */
import { clubRevenue, gameDayCrowd, perFan, tradeArea } from '../../../../정효림/사직_데이터/mvp_data.json'
export { clubRevenue, gameDayCrowd, perFan, tradeArea }
// 1승과_관중_계산.mjs의 A(그해 승률만) 결과. 노트에는 0.74 (0.33~1.36)로 반올림해 적혀 있다
export const B = { mid: 0.7375, lo: 0.3274, hi: 1.3554 } // 90% 구간
/** 롯데 2026년 기준값. 입장 수입은 억 원 */
export const LOTTE = { wins: 64, decided: 141, att: 1_360_401, avg: 19_161, games: 71, gate: 229.7, seats: 23_200 }
export const MAX_WINS = 15

/** 조건을 바꿔도 b가 0보다 큰지 (조사노트 표) */
export const SPECS = [
  { name: '기본 (80건)', b: 0.74, lo: 0.33, hi: 1.36 },
  { name: '롯데 빼고 (72건)', b: 0.69, lo: 0.24, hi: 1.32 },
  { name: '2023~2026년만 (40건)', b: 0.81, lo: 0.42, hi: 1.25 },
  { name: '2016~2019년만 (40건)', b: 0.88, lo: 0.40, hi: 1.39 },
  { name: '구단 구분 없이 (참고, 부풀려짐)', b: 1.50, lo: 0.84, hi: 2.09 },
]
/** 롯데만: 승률과 관중/리그 평균 (1승과_관중_계산.mjs 마지막 줄 출력). left는 이름표를 왼쪽에 둘 점 */
export const LOTTE_YEARS = [
  { y: 2016, wp: 0.458, ratio: 1.02, left: true }, { y: 2017, wp: 0.563, ratio: 1.24 }, { y: 2018, wp: 0.479, ratio: 1.12 }, { y: 2019, wp: 0.340, ratio: 0.93 },
  { y: 2023, wp: 0.472, ratio: 1.09 }, { y: 2024, wp: 0.471, ratio: 1.15, left: true }, { y: 2025, wp: 0.478, ratio: 1.21 }, { y: 2026, wp: 0.454, ratio: 1.08, left: true },
]

/** n승을 더 이기면 관중이 몇 배 늘어나는가 (0.05 = 5%) */
export const lift = (wins: number, b: number) => Math.exp(b * wins / LOTTE.decided) - 1
export type Range = { mid: number; lo: number; hi: number }
const range = (wins: number, base: number): Range => ({ mid: base * lift(wins, B.mid), lo: base * lift(wins, B.lo), hi: base * lift(wins, B.hi) })

export const seasonFans = (w: number) => range(w, LOTTE.att)
export const fansPerGame = (w: number) => range(w, LOTTE.avg)
export const gate = (w: number) => range(w, LOTTE.gate)
/** 굿즈 매출(억 원): 늘어난 관중 × 관중 1명당 굿즈 금액 */
export const goods = (w: number) => times(seasonFans(w), perFan.goods / 1e8)
export const winRate = (w: number) => (LOTTE.wins + w) / LOTTE.decided

/** 가게 매출(가설): 늘어난 관중 100명 중 per100명이 와서 한 사람이 spend원을 쓴다고 볼 때. 결과는 원 */
export const shopPerGame = (w: number, per100: number, spend: number): Range => {
  const f = fansPerGame(w), k = per100 / 100 * spend
  return { mid: f.mid * k, lo: f.lo * k, hi: f.hi * k }
}
export const times = (r: Range, k: number): Range => ({ mid: r.mid * k, lo: r.lo * k, hi: r.hi * k })

export const num = (n: number) => Math.round(n).toLocaleString('ko-KR')
export const eok = (n: number) => n.toFixed(n < 10 ? 2 : 1) + '억 원'
/** 원 → 읽기 쉬운 단위 */
export const won = (n: number) => n >= 1e8 ? (n / 1e8).toFixed(2) + '억 원' : n >= 1e4 ? num(n / 1e4) + '만 원' : num(n) + '원'
