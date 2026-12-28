import { useState } from 'react'
import { planTargets, REASON_IDS, REASONS, reasonsCsv, reasonStats, type ReasonStat } from '../../logic/reasons'
import type { LogEvent, Product, Trial } from '../../types'
import type { Encore } from '../../useEncore'
import { Csv } from './Parts'

type Fix = ((id: string) => void) | undefined
function PlanMemo({ e, id, name, source, fix }: { e: Encore; id: string; name: string; source: Product['source']; fix: Fix }) {
  const old = e.plans.find(p => p.productId === id), was = old?.text ?? '', [draft, set] = useState<string | null>(null), text = draft ?? was, dirty = text.trim() !== was
  return <div className="memo"><label htmlFor={'plan-' + id}>다음 기획전에서 시험할 변경</label>
    <textarea id={'plan-' + id} rows={2} maxLength={500} value={text} onChange={x => set(x.target.value)} />
    <div className="row"><button type="button" className="btn line" disabled={!dirty} aria-label={`${name} 메모 저장`} onClick={() => e.savePlan({ productId: id, productName: name, source, text: text.trim() })}>메모 저장</button>
      <span role="status">{dirty ? '아직 저장하지 않았습니다' : old ? `${new Date(old.updatedAt).toLocaleString('ko-KR')} 저장` : ''}</span></div>
    {was && !dirty && fix && e.raw.some(p => p.id === id) && <button type="button" className="btn" aria-label={`${name} 다음 구성 수정하기`} onClick={() => fix(id)}>다음 구성 수정하기</button>}</div>
}

function Row({ s, name }: { s: ReasonStat; name: (id: string) => string }) {
  return <><dl className="nums">{[['교체된 횟수', s.swaps], ['이유를 응답한 건수', s.answered], ['응답 기록이 없는 교체', s.silent], ...(s.notAsked ? [['질문 기능이 없던 때의 교체', s.notAsked]] : [])].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    {s.answered > 0 ? <><h4>이유별 응답 (응답 {s.answered}건 중)</h4><ul className="log why2">{REASON_IDS.filter(r => s.reasons[r]).map(r => <li key={r}><span>{REASONS[r]}</span><b>{s.reasons[r]}건</b></li>)}</ul>
      <p className="hint">응답한 익명 방문 구분값은 {s.visitors}개입니다. 한 사람이 여러 번 답할 수 있어 응답 건수는 사람 수가 아닙니다.</p></> : <p>아직 이유 응답이 없습니다</p>}
    <h4>대신 선택된 상품</h4><ul className="log why2">{s.to.map(t => <li key={t.id}><span>{name(t.id)}</span><b>{t.count}번</b></li>)}</ul>
    {s.stockOut > 0 && <p className="hint">이 중 {s.stockOut}번은 이전 상품을 살 수 없게 된 상태에서 바꿨습니다.</p>}</>
}

/** 상품별 교체와 이유, 다음 기획전 메모. 메모는 상품이나 시험 조건과 따로 저장한다 */
export function Swaps({ e, ev, trial, source, name, fix }: { e: Encore; ev: LogEvent[]; trial: Trial | undefined; source: Product['source']; name: (id: string) => string; fix: Fix }) {
  const stats = reasonStats(ev, e.reasons), by = new Map(stats.map(s => [s.id, s]))
  const base = trial?.conditions?.products ?? e.raw.filter(p => p.source === source)
  const ids = planTargets(base, stats, e.plans, source), quiet = ids.filter(id => !by.has(id))
  const title = (id: string) => base.find(p => p.id === id)?.name ?? (by.has(id) ? name(id) : e.plans.find(p => p.productId === id)?.productName ?? name(id))
  return <><h3>상품별 교체와 이유</h3>
    <p className="hint">고객이 상품을 바꾼 뒤 고른 답을 그대로 모은 것입니다. 판매가 더딘 원인이 밝혀진 것은 아닙니다. 응답 기록이 없는 교체는 저장된 답이 없다는 뜻일 뿐이며, 고객이 질문을 실제로 봤는지는 확인하지 않습니다. 질문 기능이 없던 때의 교체는 따로 셉니다. 상품을 빼기만 한 행동은 여기에 넣지 않습니다.</p>
    {!stats.length ? <p>아직 기록이 없습니다</p> : <div className="swaps">{stats.map(s => <details key={s.id}><summary>{title(s.id)}<small>교체 {s.swaps}번, 응답 {s.answered}건, 응답 기록 없음 {s.silent}건{s.notAsked > 0 && `, 질문 기능 없던 때 ${s.notAsked}건`}</small></summary><Row s={s} name={name} /><PlanMemo e={e} id={s.id} name={title(s.id)} source={source} fix={fix} /></details>)}</div>}
    {quiet.length > 0 && <details className="quiet"><summary>교체 기록이 없는 상품 {quiet.length}개에 메모하기</summary><div className="swaps">{quiet.map(id => <details key={id}><summary>{title(id)}{e.plans.some(p => p.productId === id) && <small>메모 있음</small>}</summary><p>아직 기록이 없습니다</p><PlanMemo e={e} id={id} name={title(id)} source={source} fix={fix} /></details>)}</div></details>}
    <p className="hint">메모는 상품마다 하나이며 어떤 기록을 보든 같은 메모가 나옵니다. 메모만으로는 상품과 추천이 바뀌지 않습니다. 구성을 바꾸려면 「다음 구성 수정」에서 상품을 고치세요.</p></>
}
export const ReasonCsv = ({ e }: { e: Encore }) => <><h3>교체 이유 내보내기</h3><Csv name="교체이유" n={e.events.filter(x => x.type === 'combo_swap').length} make={() => reasonsCsv(e.events, e.reasons)} /><p className="hint">교체 한 건이 한 줄이며, 응답 기록이 없는 칸은 비어 있습니다. 「질문대상」은 질문을 붙이도록 만든 교체라는 뜻이며, 고객이 질문을 봤다는 뜻이 아닙니다. 시연, 미리보기, 시험은 「기록구분」 칸으로 나눌 수 있습니다.</p></>
