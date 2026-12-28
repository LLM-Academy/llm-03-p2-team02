import { useEffect, useState } from 'react'
import type { Cond, Data, Quote, StateKey, Store } from '../types.ts'
import { again, soldOut } from '../logic/pick.ts'
import { SHIP, reviewed } from '../logic/review.ts'
import { parseMoney } from '../logic/money.ts'
import { FIRST, questions, sheet } from '../logic/sheet.ts'
import { day, fresh, states } from '../logic/state.ts'
import { STATE, won } from '../logic/words.ts'
import type { Inquiry, Quotes } from '../saved.ts'
import { Chips, Page } from '../bits.tsx'
import { BillTable } from './Results.tsx'
import { Changed, Colors, Shot } from './Color.tsx'

const when = (at: string) => new Date(at).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })
export function Visit({ offerId, was, tint, preview, cond, more, mock, stale, data, now, quotes, setQuotes, inq, setInq, back }: { offerId: string | null; was?: string; tint: (id: string) => void; preview: boolean; cond: Cond | null; more: string[]; mock: boolean; stale: boolean; data: Data; now: number; quotes: Quotes; setQuotes: (f: (q: Quotes) => Quotes) => void; inq: Inquiry; setInq: (f: (i: Inquiry) => Inquiry) => void; back: () => void }) {
  const [said, setSaid] = useState(''), [who, setWho] = useState(''), [txt, setTxt] = useState(''), [facts, setFacts] = useState<Partial<Record<StateKey, 'yes' | 'no'>>>({}), [on, setOn] = useState(''), [tried, setTried] = useState<'y' | 'n'>('n'), [got, setGot] = useState(''), [qa, setQa] = useState(''), [qk, setQk] = useState<Quote['kind']>('setup'), [qw, setQw] = useState(''), [flip, setFlip] = useState<string[]>([])
  // 다른 색을 고르면 적던 답과 금액을 비운다. 앞 색의 답이 옮겨 붙지 않는다
  useEffect(() => { setSaid(''); setWho(''); setTxt(''); setFacts({}); setOn(''); setTried('n'); setGot(''); setQa(''); setQw(''); setFlip([]) }, [offerId])
  const x = offerId && cond ? again(offerId, cond, data, now, quotes) : null
  if (!x || !cond) return <Page id="none" narrow title={<>먼저 기타를 골라 주세요</>}><button type="button" className="btn wide" onClick={back}>후보로 돌아가기</button></Page>
  const store = data.stores.find(s => s.id === x.offer.storeId)!, base = questions(x, cond, data, now), all = [...base, ...more], first = [...base.slice(0, FIRST), ...more.slice(0, 1)], asks = all.filter(m => first.includes(m) !== flip.includes(m)), text = sheet(x, cond, data, now, asks), sold = soldOut(x.offer), mine = quotes[x.offer.id] ?? [], q = parseMoney(qa), ttl = data.settings.ttlDays, stamp = () => new Date().toISOString()
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setSaid('복사했습니다. 문의 창에 붙여 넣으세요.') }
    catch { const t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; document.body.append(t); t.select(); const ok = document.execCommand('copy'); t.remove(); setSaid(ok ? '복사했습니다. 문의 창에 붙여 넣으세요.' : '복사가 막혀 있습니다. 아래 글을 길게 눌러 복사하세요.') }
  }
  const open = (label: string) => setInq(i => ({ ...i, opened: [...i.opened, { label, at: stamp() }].slice(-20) }))
  return <Page id="visit" art="a4" say={`${store.name}에 물어볼`} title={sold ? <>입고 문의 준비서</> : <>상담 준비서</>} lead={<div className="row"><span className="plate">{x.model.brand} {x.model.name}</span><button type="button" className="btn line" onClick={back}>다른 후보 보기</button></div>}>
    {stale && <div className="note warn"><b>이전 조건으로 만든 준비서입니다</b><button type="button" className="btn line" onClick={back}>후보 화면에서 다시 찾기</button></div>}
    {sold && <div className="note warn"><b>온라인 품절 상품입니다</b><p>바로 살 수 있는 후보가 아닙니다. 준비서는 매장에 남은 실물과 입고 일정을 묻는 내용입니다.</p></div>}
    <section className="hue"><Shot x={x} data={data} preview={preview} /><div className="stack"><Colors x={x} data={data} now={now} cond={cond} preview={preview} pick={tint} /><Changed x={x} was={was} data={data} now={now} back={tint} /><p className="hint">색을 바꾸면 아래의 가격, 상태, 준비서가 함께 바뀝니다. 매장에서 들은 답과 비용은 색마다 따로 적습니다.</p></div></section>
    {x.bill.status === 'over' && <p className="verdict over">다시 계산하니 총예산을 넘습니다. 비용을 확인하세요.</p>}
    <div className="todo"><section className="ticket"><b className="nth">1</b><h2>준비서 복사</h2><p>예산, 연주, 가진 장비, 보고 싶은 기타, 물어볼 것을 짧게 적었습니다.</p><button type="button" className="btn wide" onClick={() => void copy()}>준비서 복사하기</button><p role="status" className="read">{said}</p>
      <details className="added"><summary>물어볼 것 고르기 ({asks.length}/{all.length})</summary><p className="hint">켠 것만 준비서에 들어갑니다. 매장이 읽기 쉽게 5개 안팎을 권합니다.</p><Chips<string> name="asks" all={all.map(m => [m, m])} hint={Object.fromEntries(more.map(m => [m, mock ? '가짜 응답이 더한 질문' : 'AI가 더한 질문']))} on={asks} pick={v => setFlip(all.filter(m => first.includes(m) !== v.includes(m)))} /></details>
      <details><summary>준비서 내용 보기</summary><pre className="paper" tabIndex={0}>{text}</pre></details></section>
      <Place nth="2" store={store} areas={cond.areas} data={data} now={now} open={open} />
    <section className="stack"><b className="nth">3</b><h2>진행 적어 두기</h2><p className="hint">한 일만 직접 적습니다. 앞 단계를 했다고 다음 단계로 넘어가지 않습니다. 이 기기에만 저장되고 통계로 모으지 않습니다. 이름과 연락처는 적지 마세요.</p>
      <ol className="asks">
        <li><h3>링크 열기<em>{inq.opened.length ? `${inq.opened.length}번 열어 봄` : '아직'}</em></h3></li>
        <li><h3>내가 보냄<em className={inq.sentAt ? 'on' : ''}>{inq.sentAt ? `${when(inq.sentAt)} 보냄` : '아직'}</em></h3>{inq.sentAt ? <button type="button" className="link" onClick={() => setInq(({ sentAt: _, ...i }) => i)}>잘못 눌렀어요</button> : <button type="button" className="btn line small" onClick={() => setInq(i => ({ ...i, sentAt: stamp() }))}>매장에 문의를 보냈어요</button>}</li>
        <li><h3>매장이 받아서 답함<em className={inq.reply ? 'on' : ''}>{inq.reply ? `${when(inq.reply.at)} 적음` : '확인 안 됨'}</em></h3>
          {inq.reply ? <><p>{inq.reply.by}: {inq.reply.text}</p><button type="button" className="link" onClick={() => setInq(({ reply: _, ...i }) => i)}>답변 기록 지우기</button></> : <details><summary>매장에서 들은 답 적기</summary><div className="stack"><p className="hint">화면에 「사용자 전달」로 표시합니다. 매장의 공식 확인과 섞지 않습니다.</p>
            <label className="field">답해 준 사람의 역할<small>예: 전화 받은 직원</small><input type="text" maxLength={30} value={who} onChange={e => setWho(e.target.value)} /></label><label className="field">답한 내용<textarea maxLength={300} value={txt} onChange={e => setTxt(e.target.value)} /></label>
            {(['storeStock', 'onDisplay', 'demoReady'] as StateKey[]).map(k => <div key={k} className="stack"><b>{STATE[k]}</b><Chips<'yes' | 'no' | 'none'> name={'r' + k} one all={[['yes', '네'], ['no', '아니요'], ['none', '못 들음']]} on={[facts[k] ?? 'none']} pick={([v]) => setFacts(f => { const { [k]: _, ...rest } = f; return v === 'none' ? rest : { ...rest, [k]: v } })} /></div>)}
            <button type="button" className="btn small" disabled={!who.trim() || !txt.trim()} onClick={() => setInq(i => ({ ...i, reply: { by: who.trim(), at: stamp(), text: txt.trim(), facts } }))}>들은 대로 저장</button></div></details>}</li>
        <li><h3>방문과 시연<em className={inq.visit ? 'on' : ''}>{inq.visit ? `${inq.visit.on} 방문, ${inq.visit.tried ? '쳐 봄' : '쳐 보지 않음'}` : '아직'}</em></h3>
          {inq.visit ? <button type="button" className="link" onClick={() => setInq(({ visit: _, ...i }) => i)}>방문 기록 지우기</button> : <details><summary>다녀온 날 적기</summary><div className="stack"><label className="field">다녀온 날<input type="date" value={on} onChange={e => setOn(e.target.value)} /></label><Chips<'y' | 'n'> name="tried" one all={[['y', '이 기타를 쳐 봤어요'], ['n', '못 쳐 봤어요']]} on={[tried]} pick={([v]) => setTried(v!)} /><button type="button" className="btn small" disabled={!on} onClick={() => setInq(i => ({ ...i, visit: { at: stamp(), on, tried: tried === 'y' } }))}>방문으로 저장</button></div></details>}</li>
        <li><h3>구매<em className={inq.bought ? 'on' : ''}>{inq.bought ? `${inq.bought.on} 구매` : '아직'}</em></h3>
          {inq.bought ? <button type="button" className="link" onClick={() => setInq(({ bought: _, ...i }) => i)}>구매 기록 지우기</button> : <details><summary>산 날 적기</summary><div className="stack"><label className="field">산 날<input type="date" value={got} onChange={e => setGot(e.target.value)} /></label><button type="button" className="btn small" disabled={!got} onClick={() => setInq(i => ({ ...i, bought: { at: stamp(), on: got } }))}>구매로 저장</button></div></details>}</li></ol></section></div>
    <div className="duo facts">
    <section className="stack"><h2>이 기타의 지금 상태</h2><p className="hint">온라인 판매는 판매 페이지에서, 매장 재고와 시연은 매장의 답에서만 정합니다.</p><dl className="spec st">{states(x.offer, data.settings, now).map(s => <div key={s.key}><dt>{STATE[s.key]}</dt><dd className={s.told ? 'told' : s.sure ? '' : 'un'}><b>{s.text}</b><small>{s.why}</small></dd></div>)}
      <div><dt>온라인 출고</dt><dd><b>{SHIP(x.offer)}</b><small>{x.offer.ship?.check ? `${day(x.offer.ship.check.at)} 판매 페이지, 부산 매장 재고가 아님` : '확인한 기록이 없습니다'}</small></dd></div>
      <div><dt>시연 조건</dt><dd className={store.demo.text && fresh(store.demo.check, ttl.storeInfo, now) ? '' : 'un'}><b>{store.demo.text && fresh(store.demo.check, ttl.storeInfo, now) ? store.demo.text : '확인 필요'}</b><small>{store.demo.check ? `${day(store.demo.check.at)} · ${store.demo.check.by}` : '확인한 기록이 없습니다'}</small></dd></div></dl></section>
    <section className="stack"><h2>비용</h2><BillTable b={x.bill} />
      {mine.map((m, i) => <p key={i}>{m.label} {won(m.amount)} (들은 값, {m.by}) <button type="button" className="link" onClick={() => setQuotes(a => ({ ...a, [x.offer.id]: mine.filter((_, j) => j !== i) }))}>지우기</button></p>)}
      <details><summary>매장에서 들은 추가 비용 적기</summary><div className="stack"><p className="hint">「사용자 전달 비용」으로 따로 보여 주고, 알려진 소계에는 넣지 않습니다.</p><Chips<Quote['kind']> name="qk" one all={[['setup', '셋업'], ['other', '그 밖의 비용']]} on={[qk]} pick={([k]) => setQk(k!)} />
        <label className="field">금액<input type="text" value={qa} maxLength={20} placeholder="예: 3만원" onChange={e => setQa(e.target.value)} /></label>{!q.ok && q.why !== 'empty' && <p className="bad">단위까지 적어 주세요. 예: 3만원</p>}{q.ok && <p className="read">{won(q.amount)}</p>}
        <label className="field">답해 준 사람의 역할<input type="text" maxLength={30} value={qw} onChange={e => setQw(e.target.value)} /></label>
        <button type="button" className="btn small" disabled={!q.ok || !qw.trim()} onClick={() => { if (q.ok) { setQuotes(a => ({ ...a, [x.offer.id]: [...mine, { kind: qk, label: qk === 'setup' ? '셋업' : '추가 비용', amount: q.amount, by: qw.trim(), at: stamp() }] })); setQa('') } }}>들은 비용으로 저장</button></div></details></section>
    <section className="stack"><h2>셋업과 사후관리</h2><dl className="spec st">{store.services.map(v => <div key={v.id}><dt>{v.label}</dt><dd><b>{v.fee.kind === 'fixed' && v.check?.via === 'store' && fresh(v.check, ttl.service, now) ? won(v.fee.amount!) : v.fee.kind === 'start' ? `시작 공임 ${won(v.fee.amount!)}부터 (확정 견적 아님)` : '확정된 비용 없음'}</b><small>{v.text}</small>{v.headerPrice === 0 && <small>상품 제목의 0원은 무료라는 뜻으로 보지 않았습니다.</small>}{v.check?.src && <small><a href={v.check.src} target="_blank" rel="noreferrer">원문</a> ({day(v.check.at)}{fresh(v.check, ttl.service, now) ? '' : ', 기한 지남'})</small>}</dd></div>)}</dl></section></div>
  </Page>
}
/** 매장 안내. 첫 화면과 상담 준비에서 함께 쓴다 */
export function Place({ store, areas, data, now, open, nth }: { nth?: string; store: Store; areas: Cond['areas']; data: Data; now: number; open?: (label: string) => void }) {
  const links = <div className="links">{store.channels.map(c => <a key={c.label} className="btn line" href={c.url} {...(c.kind === 'tel' ? {} : { target: '_blank', rel: 'noreferrer' })} onClick={() => open?.(c.label)}>{c.label}</a>)}</div>
  return <section className="stack">{nth && <b className="nth">{nth}</b>}<h2>{nth ? '매장에 보내기' : store.name}</h2>{nth && <><p>문의 창을 열고 붙여 넣으세요.</p>{links}<h3>{store.name}</h3></>}<p>{store.address}<br /><span className="hint">{store.way}<br />{store.hours}</span></p>
    <p className="hint">{fresh(store.check, data.settings.ttlDays.storeInfo, now) ? `매장 안내 원문을 ${day(store.check!.at)}에 옮김` : '확인 기한이 지났습니다. 가기 전에 영업시간을 확인하세요'}, {reviewed('stores', store) ? `팀 대조 ${store.review!.by}` : '팀 대조 전'}<br />이 서비스와 제휴한 매장이 아닙니다.</p>
    {areas.length > 0 && !areas.includes(store.area) && <p className="note">고르신 권역 밖의 매장입니다. 고르신 권역에는 등록된 매장이 없습니다.</p>}
    {!nth && links}
    <p className="hint">링크는 매장의 원문을 여는 용도입니다. 여기 적힌 내용과 자동으로 맞춰지지 않습니다.</p></section>
}
