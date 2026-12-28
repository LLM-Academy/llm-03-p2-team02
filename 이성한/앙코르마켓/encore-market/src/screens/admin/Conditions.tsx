import { themeOf } from '../../data/seed'
import { KINDS, won } from '../../logic/recommend'
import { FIELD_NAME, stockValue } from '../../logic/stats'
import type { Trial } from '../../types'
import type { Encore } from '../../useEncore'

/** 시험 시작 당시 조건과 재고 변경 이력. 읽기만 한다 */
export function Conditions({ e, t }: { e: Encore; t: Trial }) {
  const c = t.conditions, log = e.stockLog.filter(x => x.trialId === t.id)
  return <div className="cond">
    {!c ? <p className="alert">이 시험은 시작 당시 조건을 보관하기 전에 시작했습니다. 당시 상품과 가격을 확인할 수 없습니다.{!t.endedAt && ' 시험을 끝내고 새 시험을 시작해 주세요.'}</p>
      : <details><summary>시험 시작 당시 조건: 상품 {c.products.length}개, 촉진 대상 {c.products.filter(p => p.promo).length}개</summary>
        <p className="hint">시험 ID {t.id}. 추천 규칙 {c.ruleVersion}, 초기 예산 {won(c.startBudget)}, 교체 이유 질문 {c.askVersion ?? '없음'}, 상품 빼기 {c.removeVersion ?? '없음'}. 이 기록은 고칠 수 없습니다.</p>
        <ul className="log">{c.products.map(p => <li key={p.id}><b>{p.name}, {won(p.price)}</b><span>{KINDS[p.kind].label}, {p.color}, {p.styles.join('/')}, {p.themes.map(x => themeOf(x).name).join('/')}{p.promo && `. 촉진 대상: ${p.promoReason}`}{!p.sellable && '. 시작할 때 판매 불가'}</span></li>)}</ul></details>}
    <details><summary>시험 중 재고 변경 {log.length}건</summary>{!log.length ? <p>아직 기록이 없습니다</p> : <ul className="log">{[...log].reverse().map(x => <li key={x.id}><time dateTime={x.at}>{new Date(x.at).toLocaleString('ko-KR')}</time><b>{x.productName}</b><span>{FIELD_NAME[x.field]}: {stockValue(x, x.from)} → {stockValue(x, x.to)}</span></li>)}</ul>}</details>
  </div>
}
