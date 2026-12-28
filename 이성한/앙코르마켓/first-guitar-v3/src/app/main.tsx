import { StrictMode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './app.css'
import { packed } from '../api.ts'
import { Sheet } from '../bits.tsx'
import { Cut, calm } from '../Motion.tsx'
import { pick } from '../logic/pick.ts'
import { day } from '../logic/state.ts'
import { withReplies } from '../saved.ts'
import type { Cond } from '../types.ts'
import { Brands } from '../screens/Brands.tsx'
import { Setlist } from './Setlist.tsx'
import { Stage } from './Stage.tsx'
import { Strings } from './Strings.tsx'
import { Tune } from './Tune.tsx'
import { empty, fill, useKept, type Inquiry, type Kept, type Quotes } from './store.ts'
import { mute, muted, quiet, strum, tick } from './sound.ts'

type Tab = 'home' | 'tune' | 'show' | 'gig' | 'tour'
const TABS: [Tab, string, string][] = [['tune', '조율', 'M12 3v18M7 3v18M17 3v18M4 8h6M9 14h6M14 10h6'], ['show', '후보', 'M12 3l7 15H5zM3 21h18'], ['gig', '셋리스트', 'M5 3h14v18H5zM8 8h8M8 12h8M8 16h5'], ['tour', '둘러보기', 'M12 21C6 15 4 11 4 7c0-3 4-4 8-4s8 1 8 4c0 4-2 8-8 14z']]
const Link = ({ to, children }: { to: string; children: string }) => <a href={to} target="_blank" rel="noreferrer">{children}</a>

function App() {
  const [tab, setTab] = useState<Tab>('home'), [n, setN] = useState(0), [k, setK] = useKept<Kept>('kept', empty, fill), [inq, setInq] = useKept<Record<string, Inquiry>>('inquiries', {}), [quotes, setQuotes] = useKept<Quotes>('quotes', {}), [now, setNow] = useState(Date.now), [cut, setCut] = useState(0), [info, setInfo] = useState(false), [off, setOff] = useState(muted)
  const data = useMemo(() => withReplies(packed, inq), [inq]), put = (x: Partial<Kept>) => setK(o => ({ ...o, ...x })), trail = useRef<[Tab, number][]>([])
  const go = (t: Tab, m = n) => { if (t === tab && m === n) return; trail.current = t === 'home' ? [] : [...trail.current, [tab, n] as [Tab, number]].slice(-30); setTab(t); setN(m); setNow(Date.now()) }
  // 휴대폰의 뒤로 가기: 열린 창, 앞 화면, 첫 화면 순서로 닫고 첫 화면에서는 앱을 나간다
  useEffect(() => { (window as { guitarBack?: () => boolean }).guitarBack = () => { const d = [...document.querySelectorAll('dialog[open]')].pop(); if (d) { d.dispatchEvent(new Event('cancel', { cancelable: true })); return true } const p = trail.current.pop(); if (!p) return false; setTab(p[0]); setN(p[1]); return true } })
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 60_000), h = () => { if (document.hidden) quiet(); else setNow(Date.now()) }; document.addEventListener('visibilitychange', h); return () => { clearInterval(t); document.removeEventListener('visibilitychange', h) } }, [])
  useLayoutEffect(() => { document.documentElement.dataset.scene = tab === 'tune' ? 'input' : tab === 'gig' ? 'visit' : tab === 'home' ? 'home' : 'results'; scrollTo({ top: 0, behavior: 'instant' }); document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true }) }, [tab, n])
  const gate = useMemo(() => { if (!k.cond.budget) return true; const r = pick(k.cond, data, now, false, quotes); return !r.list.length && !r.sold.length && r.unreviewed > 0 }, [k.cond, data, quotes, now])
  /** 사람이 대조한 후보가 있으면 그것만, 없으면 단추에 적은 대로 대조 전 자료로 찾는다 */
  const find = (use?: Cond) => { const cond = use ?? k.cond; if (!cond.budget) return; const t = Date.now(); let r = pick(cond, data, t, false, quotes), preview = false; if (!r.list.length && !r.sold.length && r.unreviewed) { preview = true; r = pick(cond, data, t, true, quotes) }
    put({ cond, chosen: null, found: { at: t, cond, preview, offers: r.list.map(x => ({ id: x.offer.id })), sold: r.sold.map(x => x.offer.id), nowhere: r.nowhere, out: r.out.map(o => ({ name: `${o.model.brand} ${o.model.name}`, why: o.why })) } }); strum({ drive: cond.type === 'electric' }); setCut(c => c + 1); go('show') }
  const tint = (from: string, to: string) => setK(o => ({ ...o, chosen: o.chosen === from ? to : o.chosen, found: o.found && { ...o.found, offers: o.found.offers.map(p => (p.id === from ? { id: to, was: from } : p)) } }))
  const stale = !!k.found && JSON.stringify(k.found.cond) !== JSON.stringify(k.cond), begun = k.tuned.length > 0, firstLoose = [0, 1, 2, 3, 4, 5].find(i => !k.tuned.includes(i)) ?? 6, start = () => go('tune', firstLoose)
  const sound = <button type="button" className="ico" aria-label={off ? '소리 켜기' : '소리 끄기'} onClick={() => { mute(!off); setOff(!off) }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" />{off ? <path d="M17 9l5 6M22 9l-5 6" /> : <path d="M17 8c2 2 2 6 0 8M20 5c4 4 4 10 0 14" />}</svg></button>
  return <>
    {cut > 0 && !calm() && <Cut key={cut} scene="input" word="후보" />}
    <header className="hat"><button type="button" className="logo" aria-label="encore 처음으로" onClick={() => go('home')}>enc<svg viewBox="0 0 40 40" aria-hidden="true"><g fill="none" stroke="currentColor"><circle cx="20" cy="20" r="17" strokeWidth="6" /><circle cx="20" cy="20" r="9.5" strokeWidth="2.6" /></g><circle cx="20" cy="20" r="4" fill="currentColor" /></svg>re</button>{sound}<button type="button" className="ico" aria-label="안내와 출처" onClick={() => setInfo(true)}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7v.5" /></svg></button></header>
    <main className={'t-' + tab}>
      {tab === 'home' && <section className="first"><i className="body" aria-hidden="true" /><h1 tabIndex={-1}><span>부산에서</span>첫 기타<br />고르기</h1><Strings all={start} from={.3} to={.7} /><div className="go"><p aria-hidden="true">줄을 옆으로 쓸어 보세요</p><button type="button" className="btn wide" onClick={() => { strum(); start() }}>{begun ? '이어서 조율하기' : '조율 시작'}</button>{begun && <button type="button" className="link" onClick={() => { put(empty); go('tune', 0) }}>새로 시작하기</button>}</div></section>}
      {tab === 'tune' && <Tune n={n} go={m => go('tune', m)} k={k} put={put} data={data} find={() => find()} gate={gate} />}
      {tab === 'show' && <Stage found={k.found} stale={stale} data={data} now={now} quotes={quotes} tint={tint} redo={() => find()} tune={m => go('tune', m)} choose={id => { put({ chosen: id }); tick(); go('gig') }} widen={() => find({ ...k.cond, areas: [...new Set([...k.cond.areas, ...data.stores.map(v => v.area)])] })} />}
      {tab === 'gig' && <Setlist key={k.chosen} id={k.chosen} found={k.found} stale={stale} data={data} now={now} flip={(k.chosen && k.flip[k.chosen]) || []} setFlip={f => k.chosen && put({ flip: { ...k.flip, [k.chosen]: f } })} quotes={quotes} setQuotes={setQuotes} inq={(k.chosen && inq[k.chosen]) || { opened: [] }} setInq={f => k.chosen && setInq(a => ({ ...a, [k.chosen!]: f(a[k.chosen!] ?? { opened: [] }) }))} back={() => go('show')} />}
      {tab === 'tour' && <Brands data={data} now={now} use={x => { put({ cond: { ...k.cond, ...x }, tuned: [...new Set([...k.tuned, 2, 3, 5])] }); go('tune', k.cond.budget ? 6 : 0) }} />}
    </main>
    {tab !== 'home' && <nav className="tabs1" aria-label="화면">{TABS.map(([t, name, d]) => <button key={t} type="button" aria-current={t === tab ? 'page' : undefined} onClick={() => { tick(); go(t, t === 'tune' ? firstLoose : n) }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>{name}</button>)}</nav>}
    {info && <Sheet title="안내와 출처" close={() => setInfo(false)}><p>앙코르 마켓, 부산에서 첫 기타 고르기. 고른 내용은 이 휴대폰에만 저장되고 밖으로 보내지 않습니다.</p><p>후보는 AI가 아니라 정해 둔 규칙으로 고릅니다. 가격과 판매 상태는 {day(packed.offers[0]?.price.check?.at ?? now)}에 옮긴 자료이고, 7일이 지난 가격은 「확인 필요」로 바뀝니다. 매장과 제휴한 앱이 아닙니다.</p><p>줄 소리는 앱이 계산해 만든 소리입니다. 후보 기타의 소리가 아닙니다.</p>
      <p className="hint">사진: <Link to="https://commons.wikimedia.org/wiki/File:1960_Gibson_ES-335TD.jpg">1960 Gibson ES-335TD</Link>, Lightburst, <Link to="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</Link> / <Link to="https://commons.wikimedia.org/wiki/File:1965_Fender_Jazzmaster_body_(by_Vacant_Fever).jpg">1965 Fender Jazzmaster</Link>, VACANT FEVER, <Link to="https://creativecommons.org/licenses/by-sa/2.0/">CC BY-SA 2.0</Link> / <Link to="https://commons.wikimedia.org/wiki/File:Gibson_Les_Paul_Special_1998_Spearmint.jpg">1998 Gibson Les Paul Special</Link>, A Gibson Man, <Link to="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</Link>. 배경을 지우고 흑백과 한 색 그림으로 바꿨습니다. 화면 연출에 쓴 사진이며 후보 상품이나 특정 뮤지션의 악기가 아닙니다. Fender, Gibson과 관련이 없습니다.</p></Sheet>}
  </>
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
