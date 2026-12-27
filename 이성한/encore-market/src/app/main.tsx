import { StrictMode, useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { Art, HEX } from '../components/Art'
import { Ask, type Asked } from '../components/Ask'
import { Like, Mark, Seen, Sheet } from '../components/Bits'
import { Credit } from '../components/Credit'
import { Bag, Disc } from '../components/Encore'
import { calm } from '../components/Motion'
import { feature, titleOf } from '../data/lineup'
import { themeOf, themes } from '../data/seed'
import { shotOf, shots, styleRef } from '../data/shots'
import { ASK_VERSION, canAsk } from '../logic/reasons'
import { advise, brief, inspect, josa, KINDS, lookId, outfit, OUTFIT_COLORS, reasons, sellable, stale, STYLES, swapOptions, won } from '../logic/recommend'
import { Admin } from '../screens/Admin'
import { Likes } from '../screens/Likes'
import { MAX, MIN } from '../screens/Pick'
import type { Look, Product, ThemeId } from '../types'
import { useEncore, type Encore } from '../useEncore'
import { Dial } from './Dial'
import * as sound from './sound'
import bag from '../art/bag.webp'
import bagBack from '../art/bagback.webp'
import '../fonts.css'
import '../styles.css'
import './app.css'

const VIEWS = ['home', 'pick', 'looks', 'buy', 'likes', 'admin'] as const
type View = (typeof VIEWS)[number]
const read = (): View => VIEWS.find(v => v === location.hash.slice(1)) ?? 'home'
const go = (v: View) => { location.hash = v }
const SHORT: Record<ThemeId, string> = { rock: '록', indie: '인디', city: '시티팝' }
const MUTE = 'encore.app.mute'
const Arm = ({ on }: { on: boolean }) => <svg className={'a-arm' + (on ? ' on' : '')} viewBox="0 0 90 190" aria-hidden="true"><circle cx="66" cy="24" r="18" fill="#d9d1c0" stroke="#1f1c17" strokeWidth="2" /><path d="M66 24V118L36 160" fill="none" stroke="#1f1c17" strokeWidth="9" strokeLinejoin="round" /><path d="M66 24V118L36 160" fill="none" stroke="#f4efe3" strokeWidth="5" strokeLinejoin="round" /><rect x="22" y="152" width="20" height="28" rx="4" transform="rotate(36 32 166)" fill="#ee6238" stroke="#1f1c17" strokeWidth="2" /><circle cx="66" cy="24" r="6" fill="#1f1c17" /></svg>

/** 켤 때: 사이트의 인트로처럼 LP가 담긴 에코백이 내려오고, 가방의 LP가 튀어나와 화면을 채우면 첫 화면이 된다. 누르면 넘어간다 */
function Opening({ done, settled, theme }: { done: () => void; settled: () => void; theme: ThemeId }) {
  // 그림이 준비된 다음에 움직이기 시작한다. 느린 휴대폰에서 빈 화면만 보이고 지나가지 않게 한다
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let live = true
    const pics = [bag, bagBack].map(src => { const i = new Image(); i.src = src; return i.decode().catch(() => undefined) })
    void Promise.race([Promise.all(pics), new Promise(r => setTimeout(r, 2500))]).then(() => requestAnimationFrame(() => requestAnimationFrame(() => { if (live) setReady(true) })))
    addEventListener('keydown', done); return () => { live = false; removeEventListener('keydown', done) }
  }, [done])
  useEffect(() => { if (!ready) return; const a = setTimeout(settled, 1300), t = setTimeout(done, 4500); return () => { clearTimeout(a); clearTimeout(t) } }, [ready, done, settled])
  return <div className={'intro a-intro to-' + theme + (ready ? '' : ' wait')} aria-hidden="true" onClick={done} onAnimationEnd={x => { if (x.target === x.currentTarget) done() }}><b>앙코르</b><Bag /><b>마켓</b><p>부산 작은 매장의 공연용 소품 기획전</p></div>
}
/** 재생 막대를 파형으로 그린다. 진한 부분이 예산 가운데 쓴 돈이고, 음악이 나오면 소리에 맞춰 움직인다 */
const BARS = 46
function Wave({ part, on, label, seed }: { part: number; on: boolean; label: string; seed: number }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const bars = [...box.current!.children] as HTMLElement[]; bars.forEach(b => { b.style.transform = '' })
    if (!on || calm()) return
    let id = 0, last = 0
    const draw = (t: number) => { id = requestAnimationFrame(draw); if (t - last < 40) return; last = t; if (sound.listen()) bars.forEach((b, i) => { b.style.transform = `scaleY(${(.45 + sound.level(2 + Math.floor(Math.abs(i - BARS / 2) * 1.6)) * 1.1).toFixed(2)})` }) }
    id = requestAnimationFrame(draw); return () => cancelAnimationFrame(id)
  }, [on, seed])
  return <div className="a-wave" ref={box} role="img" aria-label={label}>{Array.from({ length: BARS }, (_, i) => <i key={i} className={(i + .5) / BARS <= part ? 'in' : ''} style={{ height: 28 + 60 * Math.abs(Math.sin(i * .55 + seed) * Math.cos(i * .21 + seed * 2)) + '%' }} />)}</div>
}

/** 1. 기획전을 레코드처럼 넘겨 고른다 */
function Crate({ e, start, fresh }: { e: Encore; start: (t: ThemeId) => void; fresh: boolean }) {
  const list = e.products.filter(p => p.source === e.source && sellable(p)), demo = e.mode === 'demo', row = useRef<HTMLDivElement>(null)
  const [n, set] = useState(() => Math.max(0, themes.findIndex(t => t.id === e.session.cond.theme))), now = themes[n]!, can = list.some(p => p.themes.includes(now.id))
  const show = (i: number, smooth = true) => { const el = row.current?.children[i] as HTMLElement | undefined; if (el && row.current) row.current.scrollTo({ left: el.offsetLeft - (row.current.clientWidth - el.offsetWidth) / 2, behavior: smooth && !calm() ? 'smooth' : 'instant' }) }
  useEffect(() => { show(n, false) }, [])
  const near = () => { const r = row.current!, mid = r.scrollLeft + r.clientWidth / 2; let b = 0, d = 1e9; [...r.children].forEach((c, i) => { const x = c as HTMLElement, k = Math.abs(x.offsetLeft + x.offsetWidth / 2 - mid); if (k < d) { d = k; b = i } }); if (b !== n) set(b) }
  return <section className={'a-page a-crate w-' + now.id + (fresh ? ' a-in' : '')}>
    <p className="a-word" aria-hidden="true" key={now.id}><span>{(SHORT[now.id] + ' ').repeat(8)}</span></p>
    <h1>어떤 <i>공연</i><br />가세요?</h1>
    <div className="a-row" ref={row} onScroll={near}>{themes.map((t, i) => { const star = demo && t.id === feature.theme, title = star ? feature.title : t.name, cut = title.lastIndexOf(' '), items = list.filter(p => p.themes.includes(t.id)).slice(0, 4)
      return <article key={t.id} className={'a-sleeve p-' + t.id + (i === n ? ' on' : '')} onClick={() => (i === n ? can && start(t.id) : show(i))}>
        <div className="a-jacket"><div className={'a-lp' + (i === n ? ' live' : '')}><Disc /></div><div className={'shot v-' + t.id} />{star && <b className="a-star">대표<br />기획전</b>}</div>
        <h2>{title.slice(0, cut)} <i>{title.slice(cut + 1)}</i></h2><p>{star ? `${outfit(feature)}에 더할 소품` : t.basis}</p>
        <div className="a-strip">{items.map(p => <span key={p.id}><Art p={p} /></span>)}</div></article> })}</div>
    <div className="a-tabs" role="group" aria-label="기획전">{themes.map((t, i) => <button key={t.id} type="button" aria-pressed={i === n} onClick={() => show(i)}>{SHORT[t.id]}</button>)}</div>
    <button type="button" className="btn wide a-go" disabled={!can} onClick={() => start(now.id)}>{can ? '이 판 틀기' : '판매 중인 상품이 없습니다'}</button>
  </section>
}

/** 2. 옷 색은 라벨, 예산은 둘레 다이얼 */
function Tune({ e, done }: { e: Encore; done: () => void }) {
  const c = e.session.cond, step = (d: number) => e.setCond({ budget: Math.max(MIN, Math.min(MAX, c.budget + d)) })
  return <section className={'a-page a-tune w-' + c.theme}>
    <p className="say">{titleOf(themeOf(c.theme), c, e.mode === 'demo')}</p>
    <div className="a-deck"><i className="a-lamp" /><i className="a-screw" /><Dial value={c.budget} set={n => e.setCond({ budget: n })} color={c.color} /><Arm on={false} /></div>
    <div className="a-money"><button type="button" aria-label="예산 1,000원 내리기" disabled={c.budget <= MIN} onClick={() => step(-1000)}>−</button><output htmlFor="budget"><small>모두 합쳐</small><b>{won(c.budget)}</b></output><button type="button" aria-label="예산 1,000원 올리기" disabled={c.budget >= MAX} onClick={() => step(1000)}>+</button></div>
    <div className="a-panel"><fieldset><legend>입을 옷 색</legend><div className="a-colors">{OUTFIT_COLORS.map(k => <label key={k}><input type="radio" name="color" checked={c.color === k} onChange={() => e.setCond({ color: k })} /><i style={{ background: HEX[k] }} /><span>{k}</span></label>)}</div></fieldset>
      <fieldset><legend>옷 스타일</legend><div className="a-styles">{STYLES.map(s => <label key={s.id}><input type="radio" name="style" checked={c.style === s.id} onChange={() => e.setCond({ style: s.id })} /><span>{s.id}</span></label>)}</div></fieldset>
      <p className="a-line">{outfit(c)}에 더할 소품</p>
      <button type="button" className="btn wide a-go" onClick={done}>소품 보기</button></div>
  </section>
}

/** 3. 조합이 곡처럼 넘어간다. 재생 막대는 예산 가운데 쓴 돈이다 */
function Player({ e, on, toggle, detail, buy }: { e: Encore; on: boolean; toggle: () => void; detail: (p: Product) => void; buy: (i: number) => void }) {
  const { cond: c, looks } = e.session, src = e.source, [n, setN] = useState(e.session.picked ?? 0), i = Math.min(n, Math.max(0, looks.length - 1)), l = looks[i]
  const [swap, setSwap] = useState<number | null>(null), [asks, setAsks] = useState<Record<number, Asked | undefined>>({}), [said, say] = useState(''), x0 = useRef(0)
  const again = (p?: Partial<typeof c>) => { setAsks({}); setN(0); e.run(p) }
  useEffect(() => { if (!looks.length || stale(e.session)) again() }, [])
  const move = (d: number) => { if (looks.length < 2) return; sound.fx('needle'); setN((i + d + looks.length) % looks.length) }
  if (!l) { const tips = advise(e.products, c, src, themes)
    return <section className={'a-page a-none w-' + c.theme}><div className="a-lp"><Disc /></div><h1>맞는 소품이<br /><i>없어요</i></h1><p>{c.color} 옷, {c.style}, {won(c.budget)}까지</p>
      {tips.length > 0 ? <div className="a-tips">{tips.map(a => <button key={a.label} type="button" className="btn" onClick={() => again(a.patch)}>{a.label}</button>)}</div> : <p>지금 판매 중인 상품이 없습니다.</p>}
      <button type="button" className="btn line" onClick={() => go('pick')}>조건 바꾸기</button></section> }
  const s = inspect(e.products, l, c.budget), q = asks[i], set = (x: Look) => e.patch({ looks: looks.map((o, j) => (j === i ? x : o)) })
  const old = swap === null ? undefined : e.raw.find(p => p.id === l.ids[swap]), options = swap === null ? [] : swapOptions(e.products, l, swap, c, src)
  const rest = swap === null ? 0 : s.items.filter(p => p.id !== l.ids[swap]).reduce((a, p) => a + p.price, 0), more = l.ids.length === 1 && s.ok && swapOptions(e.products, l, 1, c, src).length > 0
  const choose = (p: Product) => {
    if (swap === null) return
    const ids = [...l.ids], was = ids[swap]; ids[swap] = p.id; set({ ...l, ids })
    if (was) { const ask = canAsk(e.trial), id = e.log('combo_swap', 'looks', [was, p.id], lookId({ ...l, ids }), { fromSellable: !!old && sellable(old), ...(ask && { askVersion: ASK_VERSION }) }); setAsks(a => ({ ...a, [i]: ask && id ? { id, from: old?.name ?? '삭제된 상품', to: p.name, toId: p.id } : undefined })) }
    sound.fx('scratch'); say(`${josa(p.name, '을', '를')} 넣었습니다. 총액 ${won(rest + p.price)}`); setSwap(null)
  }
  const why = src === 'demo' ? s.items.map(p => `${p.name}: ${brief(p, c)}`) : reasons(s.items, c), refer = s.items.some(p => p.id === styleRef.id && shotOf(p))
  return <section className={'a-page a-player w-' + c.theme}>
    <p className="sr" role="status">{said}</p>
    <div className="a-stage" onPointerDown={x => { x0.current = x.clientX }} onPointerUp={x => { const d = x.clientX - x0.current; if (Math.abs(d) > 60) move(d < 0 ? 1 : -1) }}>
      <div className="a-lp dark" style={{ '--label': HEX[c.color] } as CSSProperties}><span className="a-swap" key={i}><Disc /></span></div><Arm on={on} />
      <div className={'a-photos n' + s.items.length} key={i}>{s.items.map(p => <Seen tag="button" key={p.id} id={p.id} onSeen={() => e.logOnce('impression', 'looks', p.id, lookId(l))} type="button" onClick={() => detail(p)} aria-label={`${p.name} 자세히 보기`}><Art p={p} /></Seen>)}</div></div>
    <div className="a-now"><h1>{outfit(c)}에 더할 소품</h1><p>{src === 'demo' ? '샘플 사진, 시연용 가격' : e.store.name}</p>
      <Wave part={s.total / c.budget} on={on} label={`예산 ${won(c.budget)} 가운데 ${won(s.total)}`} seed={i + 1 + themes.findIndex(t => t.id === c.theme)} />
      <div className="a-time"><b>{won(s.total)}</b><span>{s.overBudget ? '예산을 넘었습니다' : `예산 ${won(c.budget)}`}</span></div>
      <div className="a-keys"><button type="button" aria-label="이전 조합" disabled={looks.length < 2} onClick={() => move(-1)}><svg viewBox="0 0 24 24"><path d="M19 5v14L8 12zM5 5h2.5v14H5z" /></svg></button>
        <button type="button" className="a-play" aria-label={on ? '음악 멈추기' : '음악 틀기'} onClick={toggle}><svg viewBox="0 0 24 24">{on ? <path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z" /> : <path d="M8 4.5v15L20 12z" />}</svg></button>
        <button type="button" aria-label="다음 조합" disabled={looks.length < 2} onClick={() => move(1)}><svg viewBox="0 0 24 24"><path d="M5 5v14l11-7zM16.5 5H19v14h-2.5z" /></svg></button></div>
      <p className="a-count">조합 {i + 1} / {looks.length}</p></div>
    <div className="a-panel">
      {!s.ok && <p className="alert" role="alert">{s.overBudget ? '가격이 바뀌어 예산을 넘었습니다.' : '지금 살 수 없는 상품이 있습니다.'} <button type="button" className="btn line" onClick={() => again()}>조합 다시 만들기</button></p>}
      <ol className="a-tracks">{l.ids.map((id, k) => { const p = e.products.find(x => x.id === id), name = p?.name ?? e.raw.find(x => x.id === id)?.name ?? '삭제된 상품', lock = l.locked === id
        return <li key={id}><span className="a-no">{k + 1}</span><button type="button" className="name" disabled={!p} onClick={() => p && detail(p)}>{name}<small>{p ? won(p.price) : '지금은 나오지 않는 상품'}</small></button>
          {l.ids.length > 1 && <button type="button" className="btn line" aria-pressed={lock} aria-label={`${name} 고정`} onClick={() => set({ ...l, locked: lock ? null : id })}>{lock ? '고정됨' : '고정'}</button>}
          <button type="button" className="btn ice" disabled={lock} aria-label={`${name} 바꾸기`} onClick={() => setSwap(k)}>바꾸기</button></li> })}</ol>
      {q && l.ids.includes(q.toId) && <Ask key={q.id} q={q} done={e.reasons.some(r => r.eventId === q.id)} answer={e.answer} close={() => setAsks(a => ({ ...a, [i]: undefined }))} />}
      {more && <button type="button" className="btn line" onClick={() => setSwap(1)}>남은 예산으로 하나 더하기</button>}
      <details className="a-why"><summary>이렇게 묶은 이유</summary>{why.map(r => <p key={r}>{r}</p>)}{src === 'demo' && <p>가격과 용도는 시연용으로 정한 값입니다. 취향을 예측한 결과가 아닙니다.</p>}
        {refer && <figure className="ref"><img src={styleRef.shot.src} alt="빨간 반다나를 머리에 묶은 뒷모습" /><figcaption><b>스타일 참고 이미지</b>추천 상품이 아닌 다른 반다나를 묶은 사진입니다.<small><Credit s={styleRef.shot} /></small></figcaption></figure>}</details>
    </div>
    <div className="a-buy"><button type="button" className="btn wide a-go" disabled={!s.ok} onClick={() => buy(i)}>{won(s.total)} 매장에서 사기</button></div>
    {swap !== null && <Sheet title={old ? `${old.name} 바꾸기` : '하나 더하기'} close={() => setSwap(null)}>{options.length
      ? <><p>나머지는 그대로 두고 {won(c.budget)} 안에서 살 수 있는 상품입니다.</p><ul className="opts">{options.map(p => <Seen tag="li" key={p.id} id={p.id} onSeen={() => e.logOnce('impression', 'swap', p.id)}><button type="button" onClick={() => choose(p)}><Art p={p} /><span><b>{p.name}</b>{won(p.price)}<small>바꾸면 총액 {won(rest + p.price)}</small></span></button></Seen>)}</ul></>
      : <div className="empty"><h3>바꿀 수 있는 상품이 없습니다</h3><p>예산을 올리거나 다른 상품을 바꿔 보세요.</p><button type="button" className="btn" onClick={() => go('pick')}>조건 바꾸기</button></div>}</Sheet>}
  </section>
}

/** 4. 공연 티켓처럼 생긴 구매 화면 */
function Ticket({ e }: { e: Encore }) {
  const { looks, picked, cond: c } = e.session, l = picked === null || stale(e.session) ? undefined : looks[picked], [sent, setSent] = useState<string[]>([])
  if (!l) return <section className={'a-page a-none w-' + c.theme}><div className="a-bag"><Bag /></div><h1>고른 소품이<br /><i>없어요</i></h1><button type="button" className="btn" onClick={() => go('looks')}>소품 보러 가기</button></section>
  const s = inspect(e.products, l, c.budget)
  const open = (p: Product) => { if (!sellable(p) || !s.ok) return; e.log('buy_click', 'buy', [p.id], lookId(l)); setSent(x => [...new Set([...x, p.id])]); if (p.source === 'real') window.open(p.buyUrl, '_blank', 'noopener') }
  return <section className={'a-page a-ticket w-' + c.theme}><h1>매장에서 <i>한 번 더!</i></h1>
    <div className="a-stub"><div className={'a-print shot v-' + c.theme} /><p className="say">{titleOf(themeOf(c.theme), c, e.mode === 'demo')}</p><h2>{e.store.name || '참여 매장'}</h2><p>{e.store.address}</p>
      <ul>{s.items.map(p => <li key={p.id}><Art p={p} alt /><div><b>{p.name}</b><span>{won(p.price)}</span><button type="button" className="btn" disabled={!s.ok} aria-label={`${p.name} 매장 구매 페이지 열기`} onClick={() => open(p)}>매장 페이지 열기</button>{sent.includes(p.id) && <small role="status">{p.source === 'demo' ? '시연이라 이동하지 않았습니다. 실제 상품이면 매장의 판매 페이지가 열립니다.' : '매장 페이지를 열었습니다.'}</small>}</div></li>)}</ul>
      <div className="a-sum"><span>합계</span><strong>{won(s.total)}</strong></div></div>
    {!s.ok && <p className="alert" role="alert">그사이 판매 상태나 가격이 바뀌었습니다. 돌아가서 다시 골라 주세요.</p>}
    <p className="hint">결제, 배송, 교환과 환불은 매장이 맡습니다.{e.source === 'demo' && ' 이 매장과 상품은 가상이고 사진은 샘플입니다.'}{e.store.contact && ` 문의 ${e.store.contact}`}</p></section>
}

function Detail({ e, p, where, close }: { e: Encore; p: Product; where: string; close: () => void }) {
  const shot = shotOf(p), demo = p.source === 'demo', mock = (k: string) => (demo ? `${k} (시연용)` : k)
  return <Sheet title={p.name} close={close}><div className={'bigpic t-' + e.session.cond.theme}><Art p={p} alt /><Mark s={p.source} /></div><div className="sum"><strong>{won(p.price)}</strong><span>{demo && '시연용으로 정한 가격, '}{sellable(p) ? '판매 중' : '지금은 살 수 없습니다'}</span></div>
    <dl className="spec">{[['종류', KINDS[p.kind].label], ['색', p.color], [mock('소재'), p.material], [mock('크기'), p.size], [mock('용도'), p.use], ['스타일', p.styles.join(', ')], ['매장', e.store.name || '참여 매장']].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    {shot && <p className="hint">비슷한 물건을 찍은 샘플 사진이며 매장 상품이 아닙니다. 사진: <Credit s={shot} /></p>}<Like p={p} on={e.session.likes.includes(p.id)} act={x => e.toggleLike(x, where)} /></Sheet>
}

function App() {
  const e = useEncore(), [view, setView] = useState<View>(read), [open, setOpen] = useState<string | null>(null), [menu, setMenu] = useState(false), [credits, setCredits] = useState(false)
  const [on, setOn] = useState(false), [quiet, setQuiet] = useState(() => { try { return localStorage.getItem(MUTE) === '1' } catch { return false } }), main = useRef<HTMLElement>(null)
  const [intro, setIntro] = useState(() => read() === 'home' && !calm()), [fresh, setFresh] = useState(false), [behind, setBehind] = useState(false), under = useCallback(() => setBehind(true), []), opened = useCallback(() => { setIntro(false); setFresh(true) }, [])
  useEffect(() => { sound.mute(quiet); try { localStorage.setItem(MUTE, quiet ? '1' : '0') } catch { /* 저장이 막혀도 이번에는 쓴다 */ } }, [quiet])
  useEffect(() => { document.documentElement.classList.toggle('a-still', !on && view !== 'home') }, [on, view])
  useEffect(() => {
    const f = () => {
      const turn = () => { setView(read()); setFresh(false); setOpen(null); setMenu(false); setCredits(false) }, end = () => { scrollTo({ top: 0, behavior: 'instant' }); main.current?.focus({ preventScroll: true }) }
      // 레코드가 다음 화면의 자리로 날아간다
      if (document.startViewTransition && !calm()) document.startViewTransition(() => { flushSync(turn); end() }); else { flushSync(turn); end() }
      if (read() === 'home' || read() === 'admin') { sound.stop(); setOn(false) }
    }
    addEventListener('hashchange', f); return () => removeEventListener('hashchange', f)
  }, [])
  useEffect(() => { if (e.ready && e.group && (view === 'home' || view === 'looks')) e.logOnce('screen_view', view) }, [e.ready, e.mode, e.group, view])
  const back: Partial<Record<View, [View, string]>> = { pick: ['home', '판 고르기'], looks: ['pick', '조건'], buy: ['looks', '소품'], likes: ['home', '처음'], admin: ['home', '처음'] }, b = back[view]
  // 휴대폰의 뒤로 가기: 열린 창을 먼저 닫고, 없으면 앞 화면으로. false면 앱이 닫힌다
  useEffect(() => { (window as { encoreBack?: () => boolean }).encoreBack = () => { const d = [...document.querySelectorAll('dialog[open]')].pop(); if (d) { d.dispatchEvent(new Event('cancel', { cancelable: true })); return true } if (!b) return false; go(b[0]); return true } })
  const play = useCallback((t: ThemeId) => { setOn(true); void sound.play(t) }, []), c = e.session.cond, item = e.products.find(p => p.id === open)
  const start = (t: ThemeId) => { e.setCond(e.mode === 'demo' && t === feature.theme ? { theme: t, color: feature.color, style: feature.style, budget: feature.budget } : { theme: t }); play(t); go('pick') }
  const likes = e.products.filter(p => p.source === e.source && e.session.likes.includes(p.id)).length
  return <><svg className="sr" aria-hidden="true"><path id="ring" d="M100 126.5a26.5 26.5 0 1 1 .01 0" /><filter id="cloth" x="-12%" y="-12%" width="124%" height="130%" colorInterpolationFilters="sRGB">
      <feGaussianBlur in="SourceAlpha" stdDeviation="6" result="b" /><feDiffuseLighting in="b" surfaceScale="7" diffuseConstant="1.15" lightingColor="#fff" result="l"><feDistantLight azimuth="235" elevation="50" /></feDiffuseLighting>
      <feComposite in="SourceGraphic" in2="l" operator="arithmetic" k1="1.12" k2=".06" k3="0" k4="0" result="lit" /><feComposite in="lit" in2="SourceAlpha" operator="in" result="body" />
      <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="4" /><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.5 0 0 0 -.62" /><feComposite in2="SourceAlpha" operator="in" result="grain" />
      <feGaussianBlur in="SourceAlpha" stdDeviation="5" /><feOffset dx="3" dy="8" /><feComponentTransfer result="sh"><feFuncA type="linear" slope=".26" /></feComponentTransfer>
      <feMerge><feMergeNode in="sh" /><feMergeNode in="body" /><feMergeNode in="grain" /></feMerge></filter></svg>
    <header className={'a-head ' + (view === 'home' ? '' : view === 'likes' || view === 'admin' ? 'w-all' : 'w-' + c.theme)}>{b ? <button type="button" onClick={() => go(b[0])}>‹ {b[1]}</button> : <b role="img" aria-label="encore">enc<svg viewBox="0 0 40 40" aria-hidden="true"><g fill="none" stroke="currentColor"><circle cx="20" cy="20" r="17" strokeWidth="6" /><circle cx="20" cy="20" r="9.5" strokeWidth="2.6" /></g><circle cx="20" cy="20" r="4" fill="currentColor" /></svg>re</b>}
      <nav aria-label="메뉴">{view !== 'admin' && <button type="button" aria-pressed={!quiet} aria-label="소리" onClick={() => setQuiet(!quiet)}>{quiet ? '소리 끔' : '소리 켬'}</button>}<button type="button" onClick={() => go('likes')}>찜 {likes}</button><button type="button" aria-label="더 보기" onClick={() => setMenu(true)}>⋯</button></nav></header>
    {e.warn && <div className="alert toast" role="alert"><p>{e.warn}</p><button type="button" className="btn line" onClick={e.closeWarn}>닫기</button></div>}
    {intro && e.ready && <Opening done={opened} settled={under} theme={c.theme} />}
    <main ref={main} tabIndex={-1} inert={intro}>{e.ready && e.group && <>
      {view === 'home' && (!intro || behind) && <Crate e={e} start={start} fresh={fresh} />}
      {view === 'pick' && <Tune e={e} done={() => { e.run(); play(c.theme); go('looks') }} />}
      {view === 'looks' && <Player e={e} on={on} toggle={() => { if (on) { sound.stop(); setOn(false) } else play(c.theme) }} detail={p => { setOpen(p.id); e.log('detail_view', 'looks', [p.id]) }} buy={i => { e.patch({ picked: i, single: null }); go('buy') }} />}
      {view === 'buy' && <Ticket e={e} />}
      {view === 'likes' && <div className="a-old"><Likes e={e} detail={p => { setOpen(p.id); e.log('detail_view', 'likes', [p.id]) }} /></div>}
      {view === 'admin' && <div className="a-old"><Admin e={e} app /></div>}</>}</main>
    {item && <Detail e={e} p={item} where={view} close={() => setOpen(null)} />}
    {menu && <Sheet title="더 보기" close={() => setMenu(false)}><p>부산 소규모 매장의 상품을 공연용 소품 기획전으로 소개하는 프로토타입입니다.{e.source === 'demo' && ' 지금 보이는 상품, 가격, 매장은 모두 가상입니다.'}</p><p className="hint">음악은 이 앱이 직접 만들어 내는 소리이며 실제 곡이 아닙니다. 기록은 이 앱 안에만 저장됩니다.</p><div className="row"><button type="button" className="btn" onClick={() => go('admin')}>매장 관리</button><button type="button" className="btn line" onClick={() => { setMenu(false); setCredits(true) }}>사진 출처</button></div></Sheet>}
    {credits && <Sheet title="사진 출처" close={() => setCredits(false)}><p>시연용 샘플 사진이며 매장이 파는 물건이 아닙니다. 사진을 찍은 사람이나 사이트가 앙코르 마켓을 추천하거나 보증하지 않습니다.</p><ul className="credit">{Object.entries(shots).map(([id, s]) => <li key={id}><img src={s.src} alt="" /><span><b>{e.raw.find(p => p.id === id)?.name ?? id}</b><Credit s={s} /></span></li>)}<li><img src={styleRef.shot.src} alt="" /><span><b>스타일 참고 이미지</b><Credit s={styleRef.shot} /></span></li></ul></Sheet>}
  </>
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
