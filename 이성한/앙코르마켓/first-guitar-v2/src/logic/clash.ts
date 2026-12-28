import type { Cond } from '../types.ts'
/** 고른 조건끼리 부딪히는 것. AI가 없어도 알려 준다. part는 고칠 조건 묶음의 번호 */
export function clashes(c: Cond): { text: string; part: number }[] {
  const out: { text: string; part: number }[] = [], quiet = c.env === 'quiet'
  if (quiet && c.type === 'acoustic') out.push({ text: '소리를 내기 어려운 곳인데 통기타를 고르셨습니다. 통기타는 소리를 줄이기 어렵습니다. 연습할 곳이나 종류를 다시 볼까요?', part: 3 })
  if (quiet && c.type !== 'acoustic' && c.route === 'amp') out.push({ text: '소리를 내기 어려운 곳인데 앰프로 연습한다고 하셨습니다. 헤드폰으로 들을 방법이 필요하지 않나요?', part: 3 })
  if (c.type === 'acoustic' && c.play.includes('drive')) out.push({ text: '거칠고 강한 리프를 고르셨는데 종류는 통기타입니다. 그 소리는 보통 일렉에서 냅니다. 어느 쪽이 더 중요한가요?', part: 2 })
  if (c.buy.some(k => c.owned.includes(k))) out.push({ text: '이미 가진 것과 함께 살 것에 같은 물건이 있습니다. 가진 것은 비용에 넣지 않습니다.', part: 1 })
  return out
}
