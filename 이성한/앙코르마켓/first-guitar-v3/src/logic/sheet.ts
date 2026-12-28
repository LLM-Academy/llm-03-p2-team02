import type { Cond, Data } from '../types.ts'
import { verdict } from './budget.ts'
import type { Candidate } from './pick.ts'
import { soldOut, usable, wanted } from './pick.ts'
import { SHIP } from './review.ts'
import { day, states } from './state.ts'
import { ENV, HAND, HUE, KIND, LIKED, PLAY, ROUTE, TYPE, won } from './words.ts'

/** 준비서에 기본으로 넣는 질문 수. 매장이 짧게 읽을 수 있게 하고, 나머지는 손님이 골라 넣는다 */
export const FIRST = 5
/** 중요한 것부터. 아직 모르는 것만 묻는다 */
export function questions(x: Candidate, c: Cond, d: Data, now: number): string[] {
  const q: string[] = [], s = states(x.offer, d.settings, now), sure = (k: string) => s.find(i => i.key === k)?.sure, store = d.stores.find(v => v.id === x.offer.storeId)
  if (!sure('storeStock')) q.push(soldOut(x.offer) ? '온라인에서 품절로 나옵니다. 부산 매장에 남은 실물이 있나요? 없으면 언제 들어오나요?' : `${x.option.name} 색상의 실물이 부산 매장에 있나요?`)
  if (!sure('onDisplay') || !sure('demoReady')) q.push('제가 가는 날 직접 쳐 볼 수 있나요? 예약이 필요한가요?')
  q.push(x.bill.lines[0]!.state === 'ask' ? '부산 매장 판매가는 얼마인가요?' : `온라인가는 ${won(x.bill.lines[0]!.amount)}입니다. 부산 매장 판매가도 같은가요?`)
  if (x.offer.includes.some(i => i.maybe.length || /미확인/.test(i.name))) q.push(`구성품에 정확히 무엇이 들어 있나요? (${x.offer.includes.map(i => i.name.replace(/\(.*미확인\)/, '')).join(', ')})`)
  if (c.setup) q.push('셋업에 드는 비용은 모두 얼마인가요? 줄 교체비가 따로 있나요?')
  if (x.model.type === 'electric' && c.route === 'store') q.push('제 연습 환경이면 앰프, 헤드폰 앰프, 컴퓨터 연결 가운데 무엇이 맞을까요?')
  if (c.hand === null) q.push('왼손용과 오른손용 중 어느 쪽으로 시작하는 게 좋을까요?')
  if (x.bill.twice.length) q.push(`이미 있는 ${x.bill.twice.join(', ')} 없이 살 수도 있나요?`)
  if (soldOut(x.offer)) q.push('기다리는 동안 볼 만한 비슷한 가격의 다른 모델이 있나요?')
  q.push('구매 뒤 줄 높이 조정과 수리는 어디서, 얼마 동안 받을 수 있나요?')
  if (!x.model.year && !x.offer.year) q.push('몇 년도에 나온 제품인가요?')
  if (!store?.demo.text) q.push('시연할 때 앰프 연결이나 시간 제한이 있나요?')
  return q
}
/** 예산, 연주 목적, 가진 장비, 보고 싶은 기타, 물어볼 것 순서. 비용은 그 뒤에 짧게 적는다 */
export function sheet(x: Candidate, c: Cond, d: Data, now: number, asks: string[] = questions(x, c, d, now).slice(0, FIRST)): string {
  const store = d.stores.find(s => s.id === x.offer.storeId), b = x.bill, sold = soldOut(x.offer), st = states(x.offer, d.settings, now), sale = st.find(s => s.key === 'onSale')!, told = st.filter(s => s.told), real = st.filter(s => s.key !== 'onSale' && s.sure), part = (s: string[]) => b.lines.filter(l => s.includes(l.state)).map(l => l.label).join(', ')
  return [
    sold ? '[첫 기타 입고 문의]' : '[첫 기타 상담 준비서]', ...(usable(d, x.model, x.offer) ? [] : ['※ 팀이 원문과 대조하기 전의 자료로 만든 미리보기입니다.']),
    `1. 예산: ${won(b.cap)} (기타와 연습 장비 모두)`,
    `2. 연주: ${wanted(c).map(p => PLAY[p]).join(', ') || '상담하고 싶어요'} / ${[...c.music, c.artists.trim() && c.artists.trim() + (c.liked.length ? `의 ${c.liked.map(l => LIKED[l]).join(', ')}` : '')].filter(Boolean).join(', ') || '음악은 정하지 않음'}`,
    `   ${TYPE[c.type]}, ${c.hand ? HAND[c.hand] : '방향은 상담'}, ${c.env ? ENV[c.env].split(' (')[0] : '연습할 곳은 정하지 않음'}${x.model.type === 'electric' ? `, ${ROUTE[c.route]}` : ''}`,
    `3. 가진 장비: ${c.owned.map(k => KIND[k]).join(', ') || '없음'}`,
    `4. 보고 싶은 기타: ${x.model.brand} ${x.model.name}, 색상 ${x.option.name}${x.option.finish && x.option.tone ? ` (마감 ${x.option.finish})` : ''}${x.offer.color !== x.option.name ? ` (판매 페이지 표기: ${x.offer.color})` : ''}`, ...(c.colorOnly && c.colors.length ? [`   색은 ${c.colors.map(h => HUE[h]).join(', ')}만 찾습니다`] : c.colors.length ? [`   좋아하는 색: ${c.colors.map(h => HUE[h]).join(', ')} (다른 색도 볼 수 있음)`] : []), `   ${x.offer.url}`,
    '5. 여쭤볼 것', ...asks.map(q => `   - ${q}`), '',
    `[참고] 온라인 자료 (${day(now)} 작성)`,
    `- 이 색상의 온라인 상태: ${sale.text}, ${SHIP(x.offer)}${sold ? '. 바로 살 수 있는 후보가 아님' : ''}`,
    `- 부산 매장의 재고와 시연: ${real.map(s => `${s.text} (${s.why})`).join(', ') || '확인 필요'}`, ...told.map(s => `- ${s.text} (손님이 들은 내용)`),
    `- 알려진 소계 ${won(b.known)}: ${b.lines.filter(l => l.state === 'add').map(l => `${l.label} ${won(l.amount)}`).join(', ') || '아직 없음'}`,
    ...(part(['included']) ? [`- 구성에 포함: ${part(['included'])}`] : []), ...(b.pending.length ? [`- 아직 모르는 비용: ${b.pending.filter(p => p.key !== 'review' && p.key !== 'told').map(p => p.label).join(', ') || '자료 대조 전'}`] : []), ...(b.told ? [`- 손님이 들은 추가 비용: ${won(b.told)}`] : []),
    `- ${verdict(b)}`, '',
    `${store?.name ?? '매장'}에 보내는 질문이며 문의 접수나 예약이 아닙니다.`,
  ].join('\n')
}
