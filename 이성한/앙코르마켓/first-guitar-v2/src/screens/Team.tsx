import { useEffect, useState } from 'react'
import type { Data, Gear, Model, Offer, StateKey, Store, Via } from '../types.ts'
import { Fail, logs, save, type Log, type Server } from '../api.ts'
import { parseMoney } from '../logic/money.ts'
import { SALE, SHIP, fieldsOf, proofOf, reviewed, sign, sourceOf, type Kinds } from '../logic/review.ts'
import { day, stateOf } from '../logic/state.ts'
import { STATE, won } from '../logic/words.ts'
import { Chips, Page } from '../bits.tsx'
import { Src } from './Results.tsx'

type Item = Model | Offer | Gear | Store
/** 원문을 열고, 항목을 하나씩 짚은 뒤에만 이름을 남길 수 있다. 여러 개를 한꺼번에 끝내는 버튼은 두지 않는다 */
function Row({ k, item, name, by, off, mark, undo }: { k: Kinds; item: Item; name: string; by: string; off: boolean; mark: () => void; undo: () => void }) {
  const [seen, setSeen] = useState<string[]>([]), [opened, setOpened] = useState(false), src = sourceOf(k, item), f = fieldsOf(k, item), done = reviewed(k, item), left = f.length - seen.length
  return <article aria-label={name}><div><b>{name}</b><p className={done ? 'read' : 'hint'}>{done ? `${item.review!.by}, ${day(item.review!.at)} 대조` : src ? '대조 전' : '원문을 찾지 못해 대조할 수 없음'}</p></div>
    {done ? <button type="button" className="link" disabled={off} onClick={undo}>대조 취소</button> : src && <details><summary>원문과 맞춰 보기</summary><div className="stack">
      <a className="btn line" href={src} target="_blank" rel="noreferrer" onClick={() => setOpened(true)}>원문 열기</a>
      <ul className="ticks">{f.map(x => { const p = proofOf(item, x.key); return <li key={x.key}><label><input type="checkbox" disabled={!opened} checked={seen.includes(x.key)} onChange={() => setSeen(s => s.includes(x.key) ? s.filter(i => i !== x.key) : [...s, x.key])} /><span>{x.label}<b>{x.value}</b><Src p={p} link={!!p && p.src !== src} /></span></label></li> })}</ul>
      <p className="hint">{!opened ? '먼저 원문을 여세요.' : left ? `아직 ${left}개를 짚지 않았습니다. 원문과 다르면 표시하지 말고 자료를 고치세요.` : !by ? '위에 이름을 적어 주세요.' : '모두 짚었습니다.'}</p>
      <button type="button" className="btn small" disabled={off || !by || !opened || left > 0} onClick={mark}>원문과 같음을 확인</button></div></details>}</article>
}
/** 팀이 원문과 맞춰 보고 이름을 남기는 곳. 사장님이 매일 쓰는 화면이 아니다 */
export function Team({ data, setData, server, now }: { data: Data; setData: (d: Data) => void; server: Server | null; now: number }) {
  const [who, setWho] = useState(''), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false), can = !!server?.team, by = who.trim(), core = data.settings.core
  const put = async (next: Data) => { setBusy(true); setMsg(''); try { setData((await save(next)).data); setMsg('저장했습니다.') } catch (e) { setMsg(e instanceof Fail ? e.code === 'changed' ? '다른 곳에서 먼저 고쳤습니다. 새로고침해 주세요.' : e.list.join(' / ') || '저장하지 못했습니다.' : '저장하지 못했습니다.') } finally { setBusy(false) } }
  const change = (k: Kinds, id: string, f: (x: Item) => Item) => void put({ ...data, [k]: (data[k] as Item[]).map(x => x.id === id ? f(x) : x) } as Data)
  const row = (k: Kinds, x: Item, name: string) => <Row key={x.id + JSON.stringify(fieldsOf(k, x))} k={k} item={x} name={name} by={by} off={!can || busy} mark={() => change(k, x.id, i => sign(k, i, by, new Date().toISOString()))} undo={() => change(k, x.id, i => ({ ...i, review: null }))} />
  const model = (m: Model) => row('models', m, `${m.brand} ${m.name}`), offer = (o: Offer) => <div key={o.id} className="full">{row('offers', o, o.title)}<Edit o={o} data={data} now={now} off={!can || !by || busy} save={n => change('offers', o.id, () => n)} by={by} /></div>
  const main: [Kinds, Item][] = [...data.models.filter(m => core.models.includes(m.id)).map(m => ['models', m] as [Kinds, Item]), ...data.offers.filter(o => core.offers.includes(o.id)).map(o => ['offers', o] as [Kinds, Item]), ...data.stores.map(s => ['stores', s] as [Kinds, Item])], n = main.filter(([k, x]) => reviewed(k, x)).length
  return <Page id="team" narrow say="손님에게 보이기 전에 사람이 맞춰 보는 곳" title={<>팀 자료 확인</>}><div className="team stack">
    {!can && <p className="note">서버를 켠 컴퓨터에서 열었을 때만 저장할 수 있습니다. 지금은 보기만 됩니다.</p>}
    <label className="field">확인하는 사람<small>직접 원문을 본 팀원의 이름. 공개 저장소에 올라가니 별명도 됩니다</small><input type="text" maxLength={20} value={who} onChange={e => setWho(e.target.value)} /></label><p role="status" className="read">{msg}</p>
    <h2>먼저 맞춰 볼 것 {n}/{main.length}</h2><p className="hint">기타 한 종의 모델 사양과 판매 조건을 모두 맞추면, 그 기타가 바로 정식 후보로 나옵니다. 모두 할 필요는 없습니다.</p>
    {data.models.filter(m => core.models.includes(m.id)).map(m => <section key={m.id} className="stack full"><h3>{m.name}</h3>{model(m)}{data.offers.filter(o => o.modelId === m.id && core.offers.includes(o.id)).map(offer)}</section>)}
    <section className="stack full"><h3>매장</h3>{data.stores.map(s => row('stores', s, s.name))}</section>
    <section className="stack full"><h3>부속품과 장비</h3><p className="hint">비용에 들어가는 것만 맞추면 됩니다. 남아 있으면 「확인할 비용」으로 표시됩니다.</p>{data.gear.map(g => row('gear', g, g.name))}</section>
    <Logs on={can} />
    <details><summary>나머지 모델과 판매 조건</summary><div className="stack">{data.models.filter(m => !core.models.includes(m.id)).map(model)}{data.offers.filter(o => !core.offers.includes(o.id)).map(offer)}</div></details>
  </div></Page>
}
function Edit({ o, data, now, off, save, by }: { o: Offer; data: Data; now: number; off: boolean; save: (o: Offer) => void; by: string }) {
  const [p, setP] = useState(''), [k, setK] = useState<StateKey>('storeStock'), [v, setV] = useState<'yes' | 'no'>('yes'), [w, setW] = useState(''), m = parseMoney(p), at = new Date(now).toISOString(), online = { at, by, via: 'online' as const, src: o.url }
  const via: Via = k === 'onSale' ? 'online' : 'store'
  /** 사람이 원문을 다시 보고 고친 값이라, 이미 마친 대조에도 새 값을 적는다 */
  const proof = (key: string, quote: string) => ({ ...o.proof, [key]: { src: o.url, quote, at, by } })
  const seen = (key: string, value: string) => (reviewed('offers', o) ? { ...o.review!, seen: { ...o.review!.seen, [key]: value } } : null)
  return <details><summary>가격과 상태 고치기</summary><div className="stack">
    <p className="hint">{(Object.keys(STATE) as StateKey[]).map(s => `${STATE[s]}: ${stateOf(s, o.states[s], data.settings, now).text}`).join(' / ')} / 출고: {SHIP(o)}</p>
    <label className="field">다시 확인한 온라인 가격<input type="text" value={p} placeholder="예: 212,500원" onChange={e => setP(e.target.value)} /></label>{p && !m.ok && <p className="bad">단위까지 적어 주세요.</p>}
    <button type="button" className="btn line small" disabled={off || !m.ok} onClick={() => m.ok && save({ ...o, price: { amount: m.amount, check: online }, review: seen('price', won(m.amount)), proof: proof('price', won(m.amount)) })}>오늘 가격으로 저장</button>
    <div className="row">{(['now', 'wait'] as const).map(s => { const n: Offer = { ...o, ship: { value: s, check: online } }; return <button key={s} type="button" className="btn line small" disabled={off} onClick={() => save({ ...n, review: seen('ship', SHIP(n)), proof: proof('ship', SHIP(n)) })}>{SHIP(n)}로 저장</button> })}</div>
    <Chips<StateKey> name={o.id + 'k'} one all={Object.entries(STATE) as [StateKey, string][]} on={[k]} pick={([x]) => setK(x!)} /><Chips<'yes' | 'no'> name={o.id + 'v'} one all={[['yes', '네'], ['no', '아니요']]} on={[v]} pick={([x]) => setV(x!)} />
    {via === 'store' && <label className="field">답해 준 매장 사람<small>매장이 직접 확인해 준 것만 적습니다. 이름 대신 역할을 적으세요</small><input type="text" maxLength={30} value={w} onChange={e => setW(e.target.value)} /></label>}
    <button type="button" className="btn line small" disabled={off || (via === 'store' && !w.trim())} onClick={() => { const f = { value: v, check: via === 'store' ? { at, by: `${w.trim()} (매장), 기록 ${by}`, via, src: null } : online }; save({ ...o, states: { ...o.states, [k]: f }, review: k === 'onSale' ? seen('sale', SALE(f)) : o.review, ...(k === 'onSale' ? { proof: proof('sale', SALE(f)) } : {}) }) }}>상태 저장</button></div></details>
}
/** AI 호출과 사람의 수정을 팀이 검토하는 곳. 손님 화면에는 나오지 않는다 */
function Logs({ on }: { on: boolean }) {
  const [l, setL] = useState<Log | null>(null); useEffect(() => { if (on) void logs().then(setL).catch(() => undefined) }, [on])
  const at = (t: string) => new Date(t).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' })
  return <section className="stack full"><h2>AI 실행 기록</h2>{!l ? <p className="hint">서버를 켠 컴퓨터에서 보입니다.</p> : <><p className={l.real ? 'read' : 'hint'}>{l.mock ? '점검용 서버의 가짜 응답 기록입니다. 실제 AI 기록이 아닙니다.' : `실제 AI 성공 ${l.real}건, 실제 AI 실패 ${l.failed}건.`}</p>
    {l.rows.map((r, i) => <details key={i}><summary>{at(r.at)} {r.title}</summary><dl className="spec">{r.lines.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></details>)}</>}</section>
}
