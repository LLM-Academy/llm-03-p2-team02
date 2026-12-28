import { useState } from 'react'
import type { Data, Quote, StateKey } from '../types.ts'
import { Chips, Sheet } from '../bits.tsx'
import { parseMoney } from '../logic/money.ts'
import { again, soldOut } from '../logic/pick.ts'
import { FIRST, questions, sheet } from '../logic/sheet.ts'
import { day, states } from '../logic/state.ts'
import { SHIP } from '../logic/review.ts'
import { STATE, won } from '../logic/words.ts'
import { BillTable } from '../screens/Results.tsx'
import { Place } from '../screens/Visit.tsx'
import type { Found, Inquiry, Quotes } from './store.ts'
import { phone, pluck, tick } from './sound.ts'

type P = { id: string | null; found: Found | null; stale: boolean; data: Data; now: number; flip: string[]; setFlip: (f: string[]) => void; quotes: Quotes; setQuotes: (f: (q: Quotes) => Quotes) => void; inq: Inquiry; setInq: (f: (i: Inquiry) => Inquiry) => void; back: () => void }
const stamp = () => new Date().toISOString()
/** 매장에 물어볼 것을 무대 바닥에 붙이는 셋리스트처럼 적는다. 누르면 줄을 그어 뺀다 */
export function Setlist({ id, found, stale, data, now, flip, setFlip, quotes, setQuotes, inq, setInq, back }: P) {
  const [said, setSaid] = useState(''), [open, setOpen] = useState<'text' | 'reply' | 'visit' | 'bought' | 'cost' | 'state' | null>(null)
  const x = id && found ? again(id, found.cond, data, now, quotes) : null
  if (!x || !found) return <div className="blank"><b>셋리스트가 비었습니다</b><p>후보에서 기타를 고르면 매장에 물어볼 것을 적어 드립니다.</p><button type="button" className="btn wide" onClick={back}>후보로 가기</button></div>
  const c = found.cond, store = data.stores.find(s => s.id === x.offer.storeId)!, all = questions(x, c, data, now), first = all.slice(0, FIRST), asks = all.filter(q => first.includes(q) !== flip.includes(q)), text = sheet(x, c, data, now, asks), sold = soldOut(x.offer), mine = quotes[x.offer.id] ?? []
  const copy = async () => { let ok = phone?.copy(text) ?? false; if (!ok) try { await navigator.clipboard.writeText(text); ok = true } catch { ok = false } if (ok) { tick(); setSaid('복사했습니다. 문의 창에 붙여 넣으세요.') } else { setSaid('복사가 막혀 있습니다. 글을 길게 눌러 복사하세요.'); setOpen('text') } }
  const share = async () => { if (phone) { if (!phone.share(text)) void copy(); return } if (navigator.share) { try { await navigator.share({ text }) } catch { /* 손님이 닫음 */ } } else void copy() }
  const Step = ({ name, done, say, act, undo }: { name: string; done: boolean; say: string; act: () => void; undo: () => void }) => <li className={done ? 'done' : ''}><i aria-hidden="true" /><div><b>{name}</b><small>{say}</small></div>{done ? <button type="button" className="link" onClick={undo}>지우기</button> : <button type="button" className="btn line small" onClick={act}>적기</button>}</li>
  return <div className="gig">
    {stale && <div className="note warn"><b>조건을 바꾸기 전의 셋리스트입니다</b><button type="button" className="btn line" onClick={back}>후보에서 다시 찾기</button></div>}
    <section className="paper1"><u /><u /><header><p>{sold ? '입고 문의' : 'SET LIST'}</p><h1 tabIndex={-1}>{x.model.name}</h1><p>{x.model.brand}, {x.option.name}{x.bill.known > 0 && `, 온라인 ${won(x.bill.lines[0]!.amount)}`}</p></header>
      <ol>{all.map((q, i) => { const on = asks.includes(q); return <li key={q}><button type="button" aria-pressed={on} onClick={() => { setFlip(flip.includes(q) ? flip.filter(f => f !== q) : [...flip, q]); pluck(i % 6) }}><b>{on ? asks.indexOf(q) + 1 : ''}</b><span>{q}</span></button></li> })}</ol>
      <p className="end">누르면 넣고 뺍니다. 지금 {asks.length}개, 매장이 읽기 쉽게 5개 안팎을 권합니다.</p></section>
    <div className="send"><button type="button" className="btn wide" onClick={() => void share()}>카톡이나 문자로 보내기</button><div><button type="button" className="btn line" onClick={() => void copy()}>복사</button><button type="button" className="btn line" onClick={() => setOpen('text')}>보낼 글 보기</button></div><p role="status" className="read">{said}</p></div>
    <Place store={store} areas={c.areas} data={data} now={now} open={label => setInq(i => ({ ...i, opened: [...i.opened, { label, at: stamp() }].slice(-20) }))} />
    <section className="stack"><h2>어디까지 했나요</h2><ul className="steps1">
      <Step name="문의를 보냄" done={!!inq.sentAt} say={inq.sentAt ? day(inq.sentAt) : '보낸 뒤에 적으세요'} act={() => { setInq(i => ({ ...i, sentAt: stamp() })); tick() }} undo={() => setInq(({ sentAt: _, ...i }) => i)} />
      <Step name="매장의 답" done={!!inq.reply} say={inq.reply ? `${inq.reply.by}: ${inq.reply.text}` : '아직 확인 안 됨'} act={() => setOpen('reply')} undo={() => setInq(({ reply: _, ...i }) => i)} />
      <Step name="방문과 시연" done={!!inq.visit} say={inq.visit ? `${inq.visit.on}, ${inq.visit.tried ? '쳐 봄' : '쳐 보지 않음'}` : '아직'} act={() => setOpen('visit')} undo={() => setInq(({ visit: _, ...i }) => i)} />
      <Step name="구매" done={!!inq.bought} say={inq.bought ? inq.bought.on : '아직'} act={() => setOpen('bought')} undo={() => setInq(({ bought: _, ...i }) => i)} /></ul>
      <p className="hint">이 휴대폰에만 저장됩니다. 이름과 연락처는 적지 마세요.</p></section>
    <div className="folds"><button type="button" onClick={() => setOpen('state')}>이 기타의 지금 상태</button><button type="button" onClick={() => setOpen('cost')}>비용과 들은 금액</button></div>
    {open === 'text' && <Sheet title="보낼 글" close={() => setOpen(null)}><pre className="paper">{text}</pre></Sheet>}
    {open === 'state' && <Sheet title="지금 상태" close={() => setOpen(null)}><dl className="spec st">{states(x.offer, data.settings, now).map(s => <div key={s.key}><dt>{STATE[s.key]}</dt><dd className={s.told ? 'told' : s.sure ? '' : 'un'}><b>{s.text}</b><small>{s.why}</small></dd></div>)}<div><dt>온라인 출고</dt><dd><b>{SHIP(x.offer)}</b></dd></div></dl></Sheet>}
    {open === 'reply' && <Reply close={() => setOpen(null)} save={r => setInq(i => ({ ...i, reply: r }))} />}
    {open === 'visit' && <When title="다녀온 날" tried close={() => setOpen(null)} save={(on, tried) => setInq(i => ({ ...i, visit: { at: stamp(), on, tried } }))} />}
    {open === 'bought' && <When title="산 날" close={() => setOpen(null)} save={on => setInq(i => ({ ...i, bought: { at: stamp(), on } }))} />}
    {open === 'cost' && <Sheet title="비용" close={() => setOpen(null)}><BillTable b={x.bill} />{mine.map((m, i) => <p key={i}>{m.label} {won(m.amount)} (들은 값, {m.by}) <button type="button" className="link" onClick={() => setQuotes(a => ({ ...a, [x.offer.id]: mine.filter((_, j) => j !== i) }))}>지우기</button></p>)}<Told save={q => setQuotes(a => ({ ...a, [x.offer.id]: [...mine, q] }))} /></Sheet>}
  </div>
}
function Reply({ close, save }: { close: () => void; save: (r: NonNullable<Inquiry['reply']>) => void }) {
  const [by, setBy] = useState(''), [text, setText] = useState(''), [facts, setFacts] = useState<Partial<Record<StateKey, 'yes' | 'no'>>>({})
  return <Sheet title="매장에서 들은 답" close={close}><p className="hint">「사용자 전달」로 표시하고, 매장의 공식 확인과 섞지 않습니다.</p><label className="field">답해 준 사람의 역할<input type="text" maxLength={30} value={by} placeholder="예: 전화 받은 직원" onChange={e => setBy(e.target.value)} /></label><label className="field">답한 내용<textarea maxLength={300} value={text} onChange={e => setText(e.target.value)} /></label>
    {(['storeStock', 'onDisplay', 'demoReady'] as StateKey[]).map(k => <fieldset key={k} className="three"><legend>{STATE[k]}</legend><Chips<'yes' | 'no' | 'none'> name={'r' + k} one all={[['yes', '네'], ['no', '아니요'], ['none', '못 들음']]} on={[facts[k] ?? 'none']} pick={([v]) => setFacts(f => { const { [k]: _, ...rest } = f; return v === 'none' ? rest : { ...rest, [k]: v } })} /></fieldset>)}
    <button type="button" className="btn wide" disabled={!by.trim() || !text.trim()} onClick={() => { save({ by: by.trim(), at: stamp(), text: text.trim(), facts }); close() }}>들은 대로 저장</button></Sheet>
}
function When({ title, tried, close, save }: { title: string; tried?: boolean; close: () => void; save: (on: string, tried: boolean) => void }) {
  const [on, setOn] = useState(''), [did, setDid] = useState<'y' | 'n'>('n')
  return <Sheet title={title} close={close}><label className="field">날짜<input type="date" value={on} onChange={e => setOn(e.target.value)} /></label>{tried && <Chips<'y' | 'n'> name="tried" one all={[['y', '이 기타를 쳐 봤어요'], ['n', '못 쳐 봤어요']]} on={[did]} pick={([v]) => setDid(v!)} />}<button type="button" className="btn wide" disabled={!on} onClick={() => { save(on, did === 'y'); close() }}>저장</button></Sheet>
}
function Told({ save }: { save: (q: Quote) => void }) {
  const [a, setA] = useState(''), [by, setBy] = useState(''), [kind, setKind] = useState<Quote['kind']>('setup'), q = parseMoney(a)
  return <div className="stack full"><h3>매장에서 들은 추가 비용</h3><p className="hint">따로 보여 주고, 알려진 소계에는 넣지 않습니다.</p><Chips<Quote['kind']> name="qk" one all={[['setup', '셋업'], ['other', '그 밖의 비용']]} on={[kind]} pick={([k]) => setKind(k!)} /><label className="field full">금액<input type="text" value={a} maxLength={20} placeholder="예: 3만원" onChange={e => setA(e.target.value)} /></label>{!q.ok && q.why !== 'empty' && <p className="bad">단위까지 적어 주세요. 예: 3만원</p>}<label className="field full">답해 준 사람의 역할<input type="text" maxLength={30} value={by} onChange={e => setBy(e.target.value)} /></label><button type="button" className="btn wide" disabled={!q.ok || !by.trim()} onClick={() => { if (q.ok) { save({ kind, label: kind === 'setup' ? '셋업' : '추가 비용', amount: q.amount, by: by.trim(), at: stamp() }); setA('') } }}>들은 비용 저장</button></div>
}
