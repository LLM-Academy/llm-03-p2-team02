import { StrictMode, useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { createRoot } from 'react-dom/client'
import { Art } from './components/Art'
import { Credit } from './components/Credit'
import { shotOf, shots, styleRef } from './data/shots'
import { Like, Mark, Sheet } from './components/Bits'
import { Intro, calm } from './components/Motion'
import { feature } from './data/lineup'
import { themeOf } from './data/seed'
import { KINDS, sellable, won } from './logic/recommend'
import { About } from './screens/About'
import { Admin } from './screens/Admin'
import { Buy } from './screens/Buy'
import { Home } from './screens/Home'
import { List } from './screens/List'
import { Likes } from './screens/Likes'
import { Looks } from './screens/Looks'
import { Pick } from './screens/Pick'
import { useEncore } from './useEncore'
import './fonts.css'
import './styles.css'

const VIEWS = ['home', 'pick', 'looks', 'buy', 'likes', 'admin', 'about'] as const
type View = (typeof VIEWS)[number]
const read = (): View => VIEWS.find(v => v === location.hash.slice(1)) ?? 'home'

function App() {
  const e = useEncore(), listing = e.group === 'A', [view, setView] = useState<View>(read), [open, setOpen] = useState<string | null>(null), [credits, setCredits] = useState(false)
  const [intro, setIntro] = useState(() => read() === 'home' && !calm()), endIntro = useCallback(() => setIntro(false), [])
  const main = useRef<HTMLElement>(null)
  const theme = view === 'home' ? 'rock' : e.session.cond.theme
  useEffect(() => { const f = () => { setView(read()); setOpen(null); scrollTo({ top: 0, behavior: 'instant' }); main.current?.focus({ preventScroll: true }) }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  const where = listing && (view === 'home' || view === 'pick' || view === 'looks') ? 'list' : view
  useEffect(() => {
    if (!e.ready || !e.group || !['home', 'looks', 'list'].includes(where)) return
    const f = () => { if (!document.hidden) e.logOnce('screen_view', where) }
    f(); document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f)
  }, [e.ready, e.mode, e.group, e.visitor.id, where])
  // 가림막 뒤의 상품이 '본 것'으로 기록되지 않도록 목록 화면과 비교 시험에서는 여는 장면을 틀지 않는다
  const opening = intro && e.ready && where === 'home' && e.mode !== 'trial'
  const go = (v: View) => { location.hash = v }
  const detail = (id: string) => { const p = e.products.find(x => x.id === id); if (p) { setOpen(id); e.log('detail_view', where, [p.id]) } }
  const item = e.products.find(p => p.id === open), shot = item && shotOf(item), mock = (k: string) => (item?.source === 'demo' ? `${k} (시연용)` : k), src = e.source
  return <>
    <svg className="sr" aria-hidden="true"><path id="ring" d="M100 126.5a26.5 26.5 0 1 1 .01 0" /><filter id="cloth" x="-12%" y="-12%" width="124%" height="130%" colorInterpolationFilters="sRGB">
      <feGaussianBlur in="SourceAlpha" stdDeviation="6" result="b" /><feDiffuseLighting in="b" surfaceScale="7" diffuseConstant="1.15" lightingColor="#fff" result="l"><feDistantLight azimuth="235" elevation="50" /></feDiffuseLighting>
      <feComposite in="SourceGraphic" in2="l" operator="arithmetic" k1="1.12" k2=".06" k3="0" k4="0" result="lit" /><feComposite in="lit" in2="SourceAlpha" operator="in" result="body" />
      <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="4" /><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.5 0 0 0 -.62" /><feComposite in2="SourceAlpha" operator="in" result="grain" />
      <feGaussianBlur in="SourceAlpha" stdDeviation="5" /><feOffset dx="3" dy="8" /><feComponentTransfer result="sh"><feFuncA type="linear" slope=".26" /></feComponentTransfer>
      <feMerge><feMergeNode in="sh" /><feMergeNode in="body" /><feMergeNode in="grain" /></feMerge></filter></svg>
    <header className="site"><a href="#home" aria-label="encore market">enc<svg viewBox="0 0 40 40" aria-hidden="true"><g fill="none" stroke="currentColor"><circle cx="20" cy="20" r="17" strokeWidth="6" /><circle cx="20" cy="20" r="9.5" strokeWidth="2.6" /></g><circle cx="20" cy="20" r="4" fill="currentColor" /></svg>re</a><nav aria-label="메뉴"><a href="#likes" aria-current={view === 'likes' ? 'page' : undefined}>찜 {e.products.filter(p => p.source === src && e.session.likes.includes(p.id)).length}</a><a href="#admin" aria-current={view === 'admin' ? 'page' : undefined}>{e.mode === 'trial' ? '매장 관리' : '점주용 운영'}</a></nav></header>
    <p className={'ribbon ' + src}>{e.mode === 'demo' ? `${view === 'admin' ? '점주용 화면, ' : ['pick', 'looks', 'buy', 'likes'].includes(view) ? '고객용 화면, ' : ''}시연 데이터: 상품, 가격, 매장은 모두 가상입니다` : e.mode === 'trial' ? '화면 비교 시험 중: 이름 없이 누른 기록만 이 브라우저에 저장합니다' : '실제 상품 미리보기: 기록은 시험 결과에 들어가지 않습니다'}</p>
    {e.warn && <div className="alert toast" role="alert"><p>{e.warn}</p><button type="button" className="btn line" onClick={e.closeWarn}>닫기</button></div>}
    {opening && <Intro done={endIntro} />}
    <main ref={main} tabIndex={-1} style={{ '--wait': opening ? '2.2s' : '.25s' } as CSSProperties}>{e.ready && e.group && <>
      {where === 'list' && <List e={e} detail={p => detail(p.id)} buy={p => { e.patch({ single: p.id, picked: null }); go('buy') }} />}
      {where === 'home' && <Home e={e} open={t => { e.setCond(e.mode === 'demo' && t === feature.theme ? { theme: t, color: feature.color, style: feature.style, budget: feature.budget } : { theme: t }); go('pick') }} />}
      {where === 'pick' && <Pick e={e} done={() => { e.run(); go('looks') }} />}
      {where === 'looks' && <Looks e={e} detail={p => detail(p.id)} edit={() => go('pick')} buy={i => { e.patch({ picked: i, single: null }); go('buy') }} />}
      {view === 'buy' && <Buy e={e} back={() => go(listing ? 'home' : 'looks')} />}
      {view === 'likes' && <Likes e={e} detail={p => detail(p.id)} />}
      {view === 'about' && <About />}
      {view === 'admin' && <Admin e={e} show={setOpen} guest={listing ? undefined : () => { if (e.mode === 'demo') e.setCond({ theme: feature.theme, color: feature.color, style: feature.style, budget: feature.budget }); go(e.mode === 'demo' ? 'pick' : 'home') }} />}</>}</main>
    <footer className="wrap">앙코르 마켓 프로토타입. 상품과 기록은 이 브라우저에만 저장됩니다. 주문과 결제는 매장에서 이루어집니다.{src === 'demo' && <><br />상품 사진은 샘플이고 가격, 소재, 크기는 시연용으로 정한 값입니다. <button type="button" className="credits" onClick={() => setCredits(true)}>사진 출처</button></>}</footer>
    {credits && <Sheet title="사진 출처" close={() => setCredits(false)}><p>시연용 샘플 사진이며 매장이 파는 물건이 아닙니다. 사진을 찍은 사람이나 사이트가 앙코르 마켓을 추천하거나 보증하지 않습니다.</p>
      <ul className="credit">{Object.entries(shots).map(([id, s]) => <li key={id}><img src={s.src} alt="" /><span><b>{e.raw.find(p => p.id === id)?.name ?? id}</b><Credit s={s} /></span></li>)}<li><img src={styleRef.shot.src} alt="" /><span><b>스타일 참고 이미지</b><Credit s={styleRef.shot} /></span></li></ul></Sheet>}
    {item && <Sheet title={item.name} close={() => setOpen(null)}><div className={'bigpic t-' + theme}><Art p={item} alt /><Mark s={item.source} /></div>
      <div className="sum"><strong>{won(item.price)}</strong><span>{item.source === 'demo' && '시연용으로 정한 가격, '}{sellable(item) ? '판매 중' : '지금은 살 수 없습니다'}</span></div>
      {item.story && <p className="story">{item.story}</p>}
      <dl className="spec">{[['종류', KINDS[item.kind].label], ['색', item.color], [mock('소재'), item.material], [mock('크기'), item.size], ['용도', item.use], ['스타일', item.styles.join(', ')], ...(listing ? [] : [['기획전', item.themes.map(t => themeOf(t).name).join(', ')]]), ['매장', e.store.name || '참여 매장']].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {!item.photo && item.source === 'demo' && <p className="hint">{shot ? <>비슷한 물건을 찍은 샘플 사진이며 매장 상품이 아닙니다. 사진으로는 소재와 크기를 확인할 수 없습니다. 사진: <Credit s={shot} /></> : '사진 대신 넣은 그림입니다.'}</p>}<Like p={item} on={e.session.likes.includes(item.id)} act={p => e.toggleLike(p, where)} /></Sheet>}
  </>
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
