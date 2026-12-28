import { Twice } from '../../components/Bits'
import { sellable } from '../../logic/recommend'
import { GROUP_NAME, type Ready } from '../../logic/stats'
import type { Encore } from '../../useEncore'
import { Conditions } from './Conditions'

export function TrialPanel({ e }: { e: Encore }) {
  const real = e.products.filter(p => p.source === 'real'), on = real.filter(sellable), promo = on.filter(p => p.promo), need = real.filter(p => p.promo && (!p.trialStart || p.startQty === null || p.nowQty === null))
  const checks: Ready[] = [
    { must: true, ok: !!e.realStore.name, text: '참여 매장의 이름을 등록했습니다' },
    { must: true, ok: on.length >= 2, text: `판매할 수 있는 실제 상품이 2개 이상입니다 (지금 ${on.length}개)` },
    { must: true, ok: on.length > 0 && on.every(p => p.photo), text: `판매 중인 상품에 모두 실제 사진이 있습니다 (사진 없음 ${on.filter(p => !p.photo).length}개)` },
    { must: true, ok: promo.length > 0, text: `판매 촉진 대상 상품이 있습니다 (지금 ${promo.length}개)` },
    { must: false, ok: real.length >= 20 && real.length <= 30, text: `상품이 20~30개입니다 (지금 ${real.length}개)` },
    { must: false, ok: real.length > 0 && !need.length, text: `판매 촉진 상품의 시험 시작일과 수량을 적었습니다 (미입력 ${need.length}개)` },
    { must: false, ok: !!e.realStore.contact, text: '문의 채널을 등록했습니다' }]
  const go = checks.every(c => c.ok || !c.must)
  return <>
    <h2>{e.trial ? '비교 시험이 진행 중입니다' : '비교 시험 준비'}</h2>
    <div className="ab"><div><b>A</b><p>{GROUP_NAME.A}</p></div><div><b>B</b><p>{GROUP_NAME.B}</p></div></div>
    <p>음악 테마, 옷과 예산 질문, 조합 화면을 모두 포함한 <b>전체 제시 방식의 차이</b>를 보는 시험입니다. 결과가 달라도 음악 자체의 효과라고 말할 수 없습니다.</p>
    <p className="hint">두 화면은 같은 실제 상품, 사진, 가격과 판매 상태를 씁니다. 예산은 같은 금액에서 시작합니다. A는 상품 하나의 가격을, B는 조합의 합계를 예산과 비교합니다. 상품 교체, 빼기, 교체 이유 질문은 B에만 있으며, 빼기와 질문은 이 기능이 생긴 뒤에 시작하는 시험부터 나옵니다.</p>
    {e.trial ? <>
      <p className="ok">시작 {new Date(e.trial.startedAt).toLocaleString('ko-KR')}. 이 브라우저는 지금 <b>{e.group}</b> 그룹입니다.</p>
      <div className="row"><a className="btn" href="#home">참가자 화면 열기</a><button type="button" className="btn ice" onClick={() => { e.nextVisitor(); location.hash = 'home' }}>다음 참가자</button><Twice label="시험 끝내기" sure="한 번 더 누르면 끝납니다" act={e.endTrial} /></div>
      <p className="hint">같은 브라우저는 새로고침해도 같은 그룹을 유지합니다. 「다음 참가자」는 기기 한 대를 여러 사람이 돌려 쓸 때만 눌러 주세요. 새 익명 구분값을 만들고 그룹을 다시 무작위로 정합니다.</p>
      <Conditions e={e} t={e.trial} /></>
      : <><ul className="checks">{checks.map(c => <li key={c.text} className={c.ok ? 'yes' : c.must ? 'no' : 'may'}><b>{c.ok ? '됨' : c.must ? '필요' : '권장'}</b>{c.text}</li>)}</ul>
        <p className="hint">시작하면 상품 구성, 가격, 분류, 촉진 대상을 그대로 보관하고 잠급니다. 시험 중에는 판매 상태와 수량만 바꿀 수 있습니다.</p>
        <button type="button" className="btn wide" disabled={!go} onClick={() => e.startTrial(() => { location.hash = 'home' })}>{go ? '시험 시작하기' : '「필요」 항목을 먼저 채워 주세요'}</button>
        <fieldset className="mode"><legend>시험 전에 화면 미리 보기</legend><div className="row">{(['A', 'B'] as const).map(g => <button key={g} type="button" className="btn line" aria-pressed={e.session.preview === g} onClick={() => { e.patch({ preview: g, looks: [], picked: null, single: null }); location.hash = 'home' }}>{g} 화면 보기</button>)}</div><p className="hint">미리보기와 시연 기록은 시험 결과에 들어가지 않습니다.</p></fieldset></>}
  </>
}
