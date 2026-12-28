import { StrictMode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './all.css'
import { Fail, chose, decide, explore, packed, start, type Server } from './api.ts'
import { pick } from './logic/pick.ts'
import { emptySession, fillSaved, fillSession, useSaved, withReplies, type Inquiry, type Quotes, type Saved, type Session } from './saved.ts'
import type { Cond, Photo } from './types.ts'
import { apply, type Row } from './logic/ledger.ts'
import { Cut, Intro, calm } from './Motion.tsx'
import { Sheet } from './bits.tsx'
import { Home } from './screens/Home.tsx'
import { Input } from './screens/Input.tsx'
import { Confirm, rows } from './screens/Confirm.tsx'
import { Results } from './screens/Results.tsx'
import { Place, Visit } from './screens/Visit.tsx'
import { Team } from './screens/Team.tsx'
import { Brands } from './screens/Brands.tsx'

type Step = 'home' | 'input' | 'confirm' | 'results' | 'visit' | 'team' | 'brands'
const STEPS: [Step, string][] = [['input', '조건'], ['confirm', '확정'], ['results', '후보'], ['visit', '상담']]
const at = (): Step => { const h = location.hash.slice(1); return h === 'team' || h === 'brands' || STEPS.some(s => s[0] === h) ? (h as Step) : 'home' }

function App() {
  const [step, setStep] = useState<Step>(at), [raw, setBase] = useState(packed), [server, setServer] = useState<Server | null>(null), [ready, setReady] = useState(false), [now, setNow] = useState(Date.now)
  const [s, setS] = useSaved<Session>('session', emptySession, fillSession), [past, setPast] = useSaved<Saved[]>('history', [], h => h.map(fillSaved)), [inq, setInq] = useSaved<Record<string, Inquiry>>('inquiries', {}), [quotes, setQuotes] = useSaved<Quotes>('quotes', {}), [rows1, setRows] = useSaved<Row[]>('review', []), [pics, setPics] = useSaved<Photo[]>('photos', [])
  // 서버에 저장할 수 없으면 이 브라우저에 적어 둔 대조를 얹어 쓴다
  const local = useMemo(() => (server?.team ? apply(raw, []) : apply({ ...raw, photos: [...raw.photos, ...pics.filter(p => !raw.photos.some(o => o.id === p.id) && raw.options.some(o => o.id === p.optionId))] }, rows1)), [raw, rows1, pics, server]), base = local.data
  const [intro, setIntro] = useState(() => at() === 'home' && !calm()), endIntro = useCallback(() => setIntro(false), []), opening = intro && step === 'home', [place, setPlace] = useState(false), [cut, setCut] = useState(0)
  const [busy, setBusy] = useState(false), stop = useRef<AbortController | null>(null), data = useMemo(() => withReplies(base, inq), [base, inq])
  const put = (x: Partial<Session>) => setS(o => ({ ...o, ...x })), go = (t: Step) => { location.hash = t === 'home' ? '' : t }
  useEffect(() => { void start().then(r => { setBase(r.data); setServer(r.server); setReady(true) }); const h = () => { setStep(at()); setNow(Date.now()); setPlace(false); setCut(n => n + 1) }, t = setInterval(() => setNow(Date.now()), 60_000); addEventListener('hashchange', h); return () => { removeEventListener('hashchange', h); clearInterval(t) } }, [])

  /** 코드가 먼저 거르고, AI는 그 안에서만 고른다. AI가 실패하면 코드의 순서를 쓴다 */
  const find = async (preview: boolean, use?: Cond) => {
    const cond = use ?? s.cond; if (use) put({ cond: use }); if (!cond.budget) return
    const t = Date.now(), r = pick(cond, data, t, preview, quotes), changed = rows(s).map(x => x.key)
    setNow(t); go('results'); if (server) void decide({ cond, callId: s.asked?.call.id ?? null, changed, corrected: (s.fixes ?? []).map(f => `${f.label}: ${f.was} → ${f.now ?? '반영 안 됨'}`), preview })
    let ai: Awaited<ReturnType<typeof explore>> | null = null, aiFail: string | null = null
    if (server && r.list.length) { const a = new AbortController(); stop.current = a; setBusy(true); try { ai = await explore(cond, preview, s.asked?.call.id ?? null, a.signal) } catch (e) { aiFail = e instanceof Fail ? e.code : 'failed' } finally { if (stop.current === a) { setBusy(false); stop.current = null } } }
    const all = pick(cond, data, t, preview, quotes, 12).list, chosen = ai?.picks.flatMap(p => { const x = all.find(i => i.model.id === p.model); return x ? [{ offerId: x.offer.id, model: x.model.id, color: x.option.name, known: x.bill.known, fits: p.fits, misses: p.misses, ask: p.ask }] : [] }) ?? []
    const saved: Saved = { id: String(t), at: new Date(t).toISOString(), cond, preview, version: base.settings.version, by: chosen.length ? 'ai' : 'code', call: chosen.length ? ai!.call : null, aiFail, picks: chosen.length ? chosen : r.list.map(x => ({ offerId: x.offer.id, model: x.model.id, color: x.option.name, known: x.bill.known, fits: [], misses: [] })), sold: r.sold.map(x => x.offer.id), nowhere: r.nowhere, steps: chosen.length ? ai!.steps : [], out: r.out.map(o => ({ id: o.model.id, name: `${o.model.brand} ${o.model.name}`, why: o.why })), unreviewed: r.unreviewed }
    put({ result: saved, chosen: null }); if (saved.picks.length || saved.sold!.length) setPast(h => [saved, ...h].slice(0, 10))
  }
  /** 색을 바꾸면 그 판매 옵션으로 갈아탄다. 견적과 매장의 답은 판매 옵션마다 따로 저장되어 섞이지 않는다 */
  const tint = (from: string, to: string) => setS(o => ({ ...o, chosen: o.chosen === from ? to : o.chosen, result: o.result && { ...o.result, picks: o.result.picks.map(p => ((p.now ?? p.offerId) === from ? { ...p, was: from, now: to, color: data.options.find(i => i.id === data.offers.find(f => f.id === to)?.optionId)?.name } : p)) } }))
  const res = s.result, stale = !!res && JSON.stringify(res.cond) !== JSON.stringify(s.cond), can: Record<Step, boolean> = { home: true, team: true, brands: true, input: true, confirm: true, results: !!res || busy, visit: !!s.chosen }
  useLayoutEffect(() => { document.documentElement.dataset.scene = step === 'team' || step === 'brands' ? 'results' : step }, [step])
  if (!ready) return <main aria-busy="true" />
  const scene = step === 'team' || step === 'brands' ? 'results' : step
  const start1 = (x?: Partial<Cond>) => { if (x) put({ cond: { ...s.cond, ...x } }); go('input') }
  return <>
    <header className="site"><a href="#" aria-label="encore 처음으로">enc<svg viewBox="0 0 40 40" aria-hidden="true"><g fill="none" stroke="currentColor"><circle cx="20" cy="20" r="17" strokeWidth="6" /><circle cx="20" cy="20" r="9.5" strokeWidth="2.6" /></g><circle cx="20" cy="20" r="4" fill="currentColor" /></svg>re</a>
      <nav aria-label="단계">{STEPS.map(([k, label]) => <button key={k} type="button" aria-current={k === step ? 'step' : undefined} disabled={!can[k]} onClick={() => go(k)}>{label}</button>)}</nav></header>
    {server?.mock && <p className="ribbon">점검용 서버: 설명은 가짜 응답입니다</p>}
    {opening && <Intro done={endIntro} />}
    {cut > 0 && !calm() && <Cut key={cut} scene={scene} word={{ home: '처음', input: '음악', confirm: '확정', results: '후보', visit: '상담', team: '자료', brands: '색상' }[step]} />}
    <main tabIndex={-1}>
    {step === 'home' && <Home data={base} all={data} past={past} now={now} going={!!s.cond.budget || s.cond.music.length > 0} start={start1} fresh={() => { put(emptySession); go('input') }} show={p => { put({ result: p, chosen: null }); go('results') }} place={() => setPlace(true)} />}
    {place && base.stores[0] && <Sheet title="쳐 보러 갈 곳" close={() => setPlace(false)}><Place store={base.stores[0]} areas={[]} data={base} now={now} /></Sheet>}
    {step === 'input' && <Input s={s} put={put} data={data} server={!!server} next={() => { put({ asked: null, answers: [], fixes: [], skip: [] }); go('confirm') }} />}
    {step === 'confirm' && <Confirm s={s} put={put} data={data} server={server} done={() => void find(false)} />}
    {step === 'results' && <Results saved={res} cur={s.cond} data={data} now={now} quotes={quotes} server={server} busy={busy} stop={() => stop.current?.abort()} redo={() => void find(res?.preview ?? false)} preview={() => void find(true)} tint={tint} choose={id => { put({ chosen: id }); if (server) void chose(id, res?.call?.id ?? null); go('visit') }} tour={() => go('brands')} input={() => go('input')} widen={() => void find(res?.preview ?? false, { ...(res?.cond ?? s.cond), areas: [...new Set([...(res?.cond ?? s.cond).areas, ...data.stores.map(v => v.area)])] })} />}
    {step === 'visit' && <Visit tint={to => { if (s.chosen) tint(s.chosen, to); if (server) void chose(to, null) }} preview={!!res?.preview} offerId={s.chosen} was={res?.picks.find(p => (p.now ?? p.offerId) === s.chosen)?.was} cond={res?.cond ?? null} more={res?.picks.find(p => p.offerId === s.chosen)?.ask ?? []} mock={!!res?.call?.mock} stale={stale} data={data} now={now} quotes={quotes} setQuotes={setQuotes} inq={(s.chosen && inq[s.chosen]) || { opened: [] }} setInq={f => s.chosen && setInq(a => ({ ...a, [s.chosen!]: f(a[s.chosen!] ?? { opened: [] }) }))} back={() => go('results')} />}
    {step === 'brands' && <Brands data={data} now={now} use={x => { put({ cond: { ...s.cond, ...x } }); go('input') }} />}
    {step === 'team' && <Team data={base} setData={setBase} server={server} now={now} rows={rows1} setRows={setRows} pics={pics} setPics={setPics} skipped={local.skipped} />}
  </main>
  <footer className="wrap"><details><summary>안내와 사진 출처</summary>앙코르 마켓, 부산에서 첫 기타 고르기. 고른 내용은 이 기기의 브라우저에 저장됩니다. 수요 통계로 모으지 않습니다. AI를 쓰면 적은 글이 Claude API로 보내지고, AI가 정리한 조건과 오류가 서버를 켠 컴퓨터에 기록됩니다.<br />사진: <a href="https://commons.wikimedia.org/wiki/File:1960_Gibson_ES-335TD.jpg" target="_blank" rel="noreferrer">1960 Gibson ES-335TD</a>, Lightburst, <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a> / <a href="https://commons.wikimedia.org/wiki/File:1965_Fender_Jazzmaster_body_(by_Vacant_Fever).jpg" target="_blank" rel="noreferrer">1965 Fender Jazzmaster</a>, VACANT FEVER, <a href="https://creativecommons.org/licenses/by-sa/2.0/" target="_blank" rel="noreferrer">CC BY-SA 2.0</a> / <a href="https://commons.wikimedia.org/wiki/File:Gibson_Les_Paul_Special_1998_Spearmint.jpg" target="_blank" rel="noreferrer">1998 Gibson Les Paul Special</a>, A Gibson Man, <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noreferrer">CC BY-SA 3.0</a>. 배경을 지우고 흑백과 한 색 그림으로 바꿨습니다. 화면 연출에 쓴 사진이며 후보 상품이나 특정 뮤지션의 악기가 아닙니다. Fender, Gibson과 관련이 없습니다.<br /><a className="credits" href="#brands">브랜드와 색상 둘러보기</a> <a className="credits" href="#team">팀 자료 확인</a></details></footer></>
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
