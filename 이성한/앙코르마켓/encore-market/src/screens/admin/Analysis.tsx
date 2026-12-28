import { useState } from 'react'
import { Twice } from '../../components/Bits'
import { conditionsCsv, EVENT_NAME, eventsCsv, GROUP_NAME, groupStat, MODE_NAME, productLabel, productStats, stockCsv, trialEvents } from '../../logic/stats'
import { canRemove } from '../../logic/remove'
import type { EventType, LogEvent } from '../../types'
import type { Encore } from '../../useEncore'
import { Conditions } from './Conditions'
import { Csv } from './Parts'
import { ReasonCsv, Swaps } from './Swaps'

const pct = (r: number | null) => (r === null ? '계산하지 않음' : (r * 100).toFixed(1) + '%')
export function Analysis({ e, fix }: { e: Encore; fix: (id: string) => void }) {
  const last = e.trials[e.trials.length - 1], [pick, setPick] = useState(last?.id ?? (e.source === 'demo' ? 'demo' : 'preview')), [promo, setPromo] = useState(false)
  const isTrial = pick !== 'demo' && pick !== 'preview', mine = (x: LogEvent) => (isTrial ? x.mode === 'trial' && x.trialId === pick : x.mode === pick)
  const ev = isTrial ? trialEvents(e.events, pick) : e.events.filter(mine), stat = { A: groupStat(ev, 'A'), B: groupStat(ev, 'B') }
  const trial = e.trials.find(t => t.id === pick), blind = isTrial && !trial?.conditions, label = (id: string) => productLabel(id, trial, ev, e.raw), name = (id: string) => label(id).name
  const rows = productStats(ev).filter(r => blind || !promo || label(r.id).promo)
  return <>
    <h2>고객 반응 확인</h2><p>고객이 무엇을 왜 바꿨는지 보고, 다음 기획전에서 바꿀 점을 상품마다 적어 두세요.</p>
    <label className="lab">볼 기록<select id="pick-log" value={pick} onChange={x => setPick(x.target.value)}>{[...e.trials].reverse().map(t => <option key={t.id} value={t.id}>시험 {new Date(t.startedAt).toLocaleString('ko-KR')}{t.endedAt ? '' : ' (진행 중)'}</option>)}<option value="demo">시연 기록 (시험 결과 아님)</option><option value="preview">실제 상품 미리보기 기록 (시험 결과 아님)</option></select></label>
    {!isTrial && <p className="alert">{MODE_NAME[pick as 'demo' | 'preview']} 기록입니다. 시험 결과가 아닙니다.</p>}
    <p className="hint">이 브라우저에 저장된 기록만 보입니다. 다른 기기의 기록은 합쳐지지 않습니다. 익명 방문 구분값은 실제 사람 수와 다를 수 있습니다. 한 사람이 브라우저를 바꾸면 여러 개로, 여러 사람이 한 브라우저를 쓰면 하나로 셉니다.</p>
    <Swaps key={pick} e={e} ev={ev} trial={trial} source={pick === 'demo' ? 'demo' : 'real'} name={name} fix={(pick === 'demo') === (e.source === 'demo') ? fix : undefined} />
    <h3>화면 이용 횟수</h3>
    {trial && <Conditions e={e} t={trial} />}
    {!ev.length ? <p className="empty">아직 기록이 없습니다</p> : <>
      <div className="groups">{(['A', 'B'] as const).map(g => { const s = stat[g]; return <section key={g}><h3>{g}. {GROUP_NAME[g]}</h3>{!s.visitors ? <p>아직 기록이 없습니다</p> : <dl>
        <div><dt>화면을 본 방문 구분값</dt><dd>{s.visitors}</dd></div>
        <div><dt>상세를 본 방문 구분값</dt><dd>{s.detail}<small>{pct(s.detailRate)}</small></dd></div>
        <div><dt>구매 연결을 누른 방문 구분값</dt><dd>{s.buy}<small>{pct(s.buyRate)}</small></dd></div></dl>}</section> })}</div>
      <p className="hint">비율은 화면을 본 방문 구분값으로 나눴고, 같은 구분값의 반복 행동은 한 번만 셉니다. 전체 제시 방식을 비교한 값이며, 인원이 적으면 차이가 우연일 수 있습니다.</p>
      <h3>행동 횟수</h3><div className="scroll"><table><thead><tr><th>행동</th><th>A</th><th>B</th></tr></thead><tbody>{(Object.keys(EVENT_NAME) as EventType[]).map(t => <tr key={t}><th scope="row">{EVENT_NAME[t]}</th>{t === 'combo_remove' && !canRemove(trial) ? <td colSpan={2}>이 시험에는 없던 기능</td> : <><td>{stat.A.actions[t]}</td><td>{stat.B.actions[t]}</td></>}</tr>)}</tbody></table></div>
      <p className="hint">노출은 한 세션의 같은 화면에서 상품마다 한 번만 셉니다. 나머지는 누를 때마다 셉니다. 교체와 빼기는 B 화면에만 있는 기능이며 따로 셉니다.</p>
      <h3>상품별 횟수</h3><label className="chk"><input id="only-promo" type="checkbox" checked={promo && !blind} disabled={blind} onChange={x => setPromo(x.target.checked)} />판매 촉진 대상만 보기{isTrial ? blind ? ' (당시 기록이 없어 쓸 수 없음)' : ' (시험 시작 당시 기준)' : ' (지금 상품 정보 기준)'}</label>
      {!rows.length ? <p>아직 기록이 없습니다</p> : <div className="scroll"><table><thead><tr><th rowSpan={2}>상품</th><th colSpan={2}>노출</th><th colSpan={2}>상세</th><th colSpan={2}>구매 연결</th></tr><tr>{[0, 1, 2].flatMap(i => ['A', 'B'].map(g => <th key={i + g}>{g}</th>))}</tr></thead><tbody>{rows.map(r => <tr key={r.id}><th scope="row">{name(r.id)}</th>{(['impression', 'detail_view', 'buy_click'] as const).flatMap(k => (['A', 'B'] as const).map(g => <td key={k + g}>{r[g][k]}</td>))}</tr>)}</tbody></table></div>}
      </>}
    {ev.length > 0 && <><div className="row"><Twice label="이 기록 지우기" sure="한 번 더 누르면 지웁니다" act={() => e.removeEvents(mine)} /></div><p className="hint">지금 고른 기록과 그 교체 이유 응답만 지웁니다. 메모는 남습니다.</p></>}
    <ReasonCsv e={e} />
    <h3>모든 이용 기록 내보내기</h3><Csv name="이용기록" n={e.events.length} make={() => eventsCsv(e.events)} /><p className="hint">시연, 미리보기, 시험 기록이 함께 들어가며 「기록구분」 칸으로 나눌 수 있습니다. 상품을 뺀 행동은 「행동코드」가 combo_remove입니다.</p>
    <h3>시험 조건과 재고 이력 내보내기</h3><Csv name="시험조건" n={e.trials.reduce((n, t) => n + (t.conditions?.products.length ?? 1), 0)} make={() => conditionsCsv(e.trials)} /><Csv name="재고변경이력" n={e.stockLog.length} make={() => stockCsv(e.stockLog)} /></>
}
