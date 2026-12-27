import { useState } from 'react'
import type { Source } from '../types'
import type { Encore } from '../useEncore'
import { Analysis } from './admin/Analysis'
import { Make } from './admin/Make'
import { Products } from './admin/Products'
import { Sales } from './admin/Sales'
import { StoreForm } from './admin/StoreForm'
import { TrialPanel } from './admin/TrialPanel'

/** 점주가 일하는 순서. next는 상품 화면을 메모와 함께 다시 연 것이고, guest는 고객 화면으로 나간다 */
const STEPS = [['products', '상품 선정', '팔 상품과 재고 확인'], ['make', '기획전 준비', '음악 테마에 넣고 소개'], ['guest', '고객 화면 보기', '고객이 비교하고 교체'], ['stats', '반응 확인', '교체와 이유 보고 메모'], ['next', '다음 구성 수정', '메모 보고 상품 고치기']] as const
const MORE = { store: '매장', trial: '비교 시험', sales: '판매 확인' }
type Tab = Exclude<(typeof STEPS)[number][0], 'guest'> | keyof typeof MORE
/** app: 휴대폰 앱에서는 비교 시험과 기획전 만들기를 빼고 연다. 앱은 화면이 달라 웹의 A/B 비교와 섞으면 안 되고, 인터넷 권한이 없어 AI에 물을 수 없다 */
export function Admin({ e, app = false, show, guest }: { e: Encore; app?: boolean; show?: (id: string) => void; guest?: () => void }) {
  const [tab, setTab] = useState<Tab>('products'), [edit, setEdit] = useState<string>(), src = e.source
  const to = (t: Tab, id?: string) => { setEdit(id); setTab(t) }, steps = STEPS.filter(([k]) => (k !== 'guest' || guest) && !(app && k === 'make'))
  const mode = (s: Source) => e.patch({ source: s, looks: [], picked: null, single: null })
  const pick = <fieldset className="mode"><legend>고객 화면에 보여 줄 데이터</legend><div className="row">{(['demo', 'real'] as const).map(s => <button key={s} type="button" className="btn line" aria-pressed={src === s} disabled={!!e.trial} onClick={() => mode(s)}>{s === 'demo' ? '시연 데이터' : '실제 판매 데이터'}</button>)}</div>
        <p className="hint">{e.trial ? '시험 중에는 실제 데이터만 씁니다. 시험을 끝내면 바꿀 수 있습니다.' : src === 'demo' ? '가상의 상품과 가격입니다.' : '매장이 제공하고 사용을 허락한 상품만 넣어 주세요.'} 두 데이터는 한 화면에 섞이지 않습니다.</p></fieldset>
  return <><section className="top"><div className="wrap"><h1>기획전 <i>운영</i></h1><p className="plate">상품, 통계, 판매 기록은 모두 <b>지금 이 {app ? '앱' : '브라우저'}에만</b> 저장됩니다. 다른 기기와 합쳐지지 않고, 로그인과 공용 DB는 아직 연결되지 않았습니다.</p></div></section>
    <div className="wrap sheetlike admin">
      <div className="flow" role="group" aria-label="업무 순서">{steps.map(([k, name, hint], i) => <button key={k} type="button" aria-label={name} aria-pressed={k === 'guest' ? undefined : tab === k} onClick={() => (k === 'guest' ? guest!() : to(k))}><small>{i + 1}</small><b>{name}</b><span>{hint}</span></button>)}</div>
      <div className="tabs" role="group" aria-label="그 밖의 관리">{(Object.keys(MORE) as (keyof typeof MORE)[]).filter(t => !app || t !== 'trial').map(t => <button key={t} type="button" className="btn line" aria-pressed={tab === t} onClick={() => to(t)}>{MORE[t]}</button>)}</div>
      {tab === 'make' && <><Make key={src} e={e} show={show} toStore={() => to('store')} />{pick}</>}
      {(tab === 'products' || tab === 'next') && <><Products key={src + tab} e={e} next={tab === 'next'} start={edit} />{pick}</>}
      {tab === 'store' && <StoreForm e={e} />}{tab === 'trial' && <TrialPanel e={e} />}{tab === 'stats' && <Analysis e={e} fix={id => to('next', id)} />}{tab === 'sales' && <Sales e={e} />}
    </div></>
}
