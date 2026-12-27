import { useState } from 'react'
import type { Source } from '../types'
import type { Encore } from '../useEncore'
import { Analysis } from './admin/Analysis'
import { Products } from './admin/Products'
import { Sales } from './admin/Sales'
import { StoreForm } from './admin/StoreForm'
import { TrialPanel } from './admin/TrialPanel'

const TABS = { products: '상품', store: '매장', trial: '비교 시험', stats: '분석', sales: '판매 확인' }
/** app: 휴대폰 앱에서는 비교 시험을 빼고 연다. 앱은 화면이 달라 웹의 A/B 비교와 섞으면 안 된다 */
export function Admin({ e, app = false }: { e: Encore; app?: boolean }) {
  const [tab, setTab] = useState<keyof typeof TABS>('products'), src = e.source
  const mode = (s: Source) => e.patch({ source: s, looks: [], picked: null, single: null })
  return <><section className="top"><div className="wrap"><h1>매장 <i>관리</i></h1><p className="plate">상품, 통계, 판매 기록은 모두 <b>지금 이 {app ? '앱' : '브라우저'}에만</b> 저장됩니다. 다른 기기와 합쳐지지 않고, 로그인과 공용 DB는 아직 연결되지 않았습니다.</p></div></section>
    <div className="wrap sheetlike admin">
      <div className="tabs" role="group" aria-label="관리 메뉴">{(Object.keys(TABS) as (keyof typeof TABS)[]).filter(t => !app || t !== 'trial').map(t => <button key={t} type="button" className="btn line" aria-pressed={tab === t} onClick={() => setTab(t)}>{TABS[t]}</button>)}</div>
      {tab === 'products' && <><fieldset className="mode"><legend>손님 화면에 보여 줄 데이터</legend><div className="row">{(['demo', 'real'] as const).map(s => <button key={s} type="button" className="btn line" aria-pressed={src === s} disabled={!!e.trial} onClick={() => mode(s)}>{s === 'demo' ? '시연 데이터' : '실제 판매 데이터'}</button>)}</div>
        <p className="hint">{e.trial ? '시험 중에는 실제 데이터만 씁니다. 시험을 끝내면 바꿀 수 있습니다.' : src === 'demo' ? '가상의 상품과 가격입니다.' : '매장이 제공하고 사용을 허락한 상품만 넣어 주세요.'} 두 데이터는 한 화면에 섞이지 않습니다.</p></fieldset><Products key={src} e={e} /></>}
      {tab === 'store' && <StoreForm e={e} />}{tab === 'trial' && <TrialPanel e={e} />}{tab === 'stats' && <Analysis e={e} />}{tab === 'sales' && <Sales e={e} />}
    </div></>
}
