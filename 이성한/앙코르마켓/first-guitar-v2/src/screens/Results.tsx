import { useState } from 'react'
import type { Cond, Data, Proof } from '../types.ts'
import { WHY, type Server } from '../api.ts'
import { verdict, type Bill } from '../logic/budget.ts'
import { again, soldOut, usable, type Candidate, type Reason } from '../logic/pick.ts'
import { fieldsOf, proofOf } from '../logic/review.ts'
import { day, stateOf } from '../logic/state.ts'
import { AREA, ENV, HAND, ROUTE, TYPE, won } from '../logic/words.ts'
import type { Quotes, Saved } from '../saved.ts'
import { Plan } from '../Guitar.tsx'
import { Page, Sheet, Wait } from '../bits.tsx'

export const brief = (c: Cond) => [c.budget && won(c.budget), c.type === 'any' ? '종류는 비교 중' : TYPE[c.type], c.hand && HAND[c.hand], c.env && ENV[c.env].split(' (')[0], c.type !== 'acoustic' && ROUTE[c.route]].filter(Boolean).join(', ')
export const BillTable = ({ b, short }: { b: Bill; short?: boolean }) => <div className="stack full"><table className="bill"><tbody>{b.lines.map(l => <tr key={l.key} className={l.state}><td>{l.label}<small>{l.detail}</small></td><td>{{ add: won(l.amount), owned: '보유', included: '포함', ask: '확인 필요', option: '선택' }[l.state]}</td></tr>)}<tr className="sum"><td>알려진 소계<small>온라인가 기준. 부산 매장 판매가는 따로 확인</small></td><td>{won(b.known)}</td></tr>{b.told > 0 && <tr className="told"><td>사용자 전달 비용<small>매장에서 들은 값. 공식 확인이 아니라 소계에 넣지 않음</small></td><td>{won(b.told)}</td></tr>}</tbody></table>
  {b.options.length > 0 && <details><summary>선택 장비 {b.options.length}개 (소계에 없음)</summary><ul className="why q">{b.options.map(o => <li key={o.key}>{o.label}<small>{o.detail}{o.upTo ? `. 따로 사면 ${won(o.upTo)}` : ''}</small></li>)}</ul><p className="hint">조건의 「함께 살 것」에서 고르면 소계에 더합니다.</p></details>}
  {!short && <p className={'verdict ' + b.status}>{verdict(b)}</p>}
  {b.pending.length > 0 && <details><summary>남은 확인 비용 {b.pending.length}건</summary><ul className="why q">{b.pending.map(p => <li key={p.key}>{p.label}<small>{p.detail}{p.upTo ? `. 따로 사면 ${won(p.upTo)}` : ''}</small></li>)}</ul></details>}
  {b.twice.length > 0 && <p className="note">이미 가진 {b.twice.join(', ')}이 구성에 또 들어 있습니다. 빼고 살 수 있는지 물어보세요.</p>}</div>

/** 항목마다 원문의 글, 옮긴 주체와 날짜를 보여 준다 */
export const Src = ({ p, link }: { p: Proof | null; link?: boolean }) => p && <small className="src">{p.quote ? <>원문 「{p.quote}」</> : '원문의 글을 옮겨 두지 못함'}<br />{day(p.at)}, {p.by}{link && <>, <a href={p.src} target="_blank" rel="noreferrer">원문</a></>}</small>
export function Results({ saved, cur, data, now, quotes, server, busy, stop, redo, preview, choose, input, widen }: { saved: Saved | null; cur: Cond; data: Data; now: number; quotes: Quotes; server: Server | null; busy: boolean; stop: () => void; redo: () => void; preview: () => void; choose: (id: string) => void; input: () => void; widen: () => void }) {
  const [open, setOpen] = useState<{ id: string; what: 'unknown' | 'spec' | 'others' } | null>(null)
  if (busy) return <Page id="busy" art="a3" title={<>후보를 찾는 중</>}><Wait text="AI가 등록된 자료를 조회하고 비교하고 있습니다" stop={stop} /></Page>
  if (!saved) return <Page id="none" narrow title={<>아직 찾은 후보가 없습니다</>}><button type="button" className="btn wide" onClick={input}>조건 고르기</button></Page>
  const old = JSON.stringify(saved.cond) !== JSON.stringify(cur), list = saved.picks.map(p => ({ p, x: again(p.offerId, saved.cond, data, now, quotes, saved.preview) })), sold = (saved.sold ?? []).flatMap(id => { const x = again(id, saved.cond, data, now, quotes, saved.preview); return x ? [x] : [] }), lack = !list.length && !sold.length && !saved.preview && saved.unreviewed > 0, moved = saved.version !== data.settings.version, at = open && list.find(l => l.p.offerId === open.id)?.x
  const fact = (x: Candidate, r: Reason) => { const s = x.model.spec.find(i => i.id === r.fact); return s ? <small>{s.label}: {s.value}</small> : null }
  const Why = ({ x, ai, own, no }: { x: Candidate; ai: Reason[]; own: Reason[]; no?: boolean }) => <ul className={'why' + (no ? ' no' : '')}>{ai.map(r => <li key={r.text}><span className="ai">{saved.call?.mock ? '가짜 응답' : 'AI 설명'}</span>{r.text}{fact(x, r)}</li>)}{own.map(r => <li key={r.text}>{r.text}{fact(x, r)}</li>)}</ul>
  return <Page id={saved.id} art="a3" say={saved.nowhere ? '억지로 다른 곳을 권하지 않았습니다' : list.length ? '매장에서 비교해 볼' : saved.preview || !saved.unreviewed ? '억지로 맞추지 않았습니다' : '아직 보여 드릴 수 없습니다'} title={saved.nowhere ? <>갈 수 있는 매장이 없습니다</> : lack ? <>먼저 대조가 필요합니다</> : list.length ? <>이 기타 {list.length}개</> : <>맞는 후보가 없습니다</>} lead={<><div className="row"><span className="plate">{brief(saved.cond)}</span><button type="button" className="btn line" onClick={input}>조건 바꾸기</button></div><p className="hint">{day(saved.at)}에 찾음. 예산과 상태는 지금 다시 계산했습니다.</p></>}>
    {old && <div className="note warn" role="alert"><b>조건을 바꾼 뒤라 이전 조건의 결과입니다</b><p>지금 조건: {brief(cur)}</p><button type="button" className="btn small" disabled={!cur.budget} onClick={redo}>바뀐 조건으로 다시 찾기</button></div>}
    {moved && !old && <div className="note warn"><b>그 뒤에 자료가 바뀌었습니다</b><button type="button" className="btn small" onClick={redo}>새 자료로 다시 찾기</button></div>}
    {saved.preview && <div className="note mock"><b>팀 대조 전 자료로 보는 미리보기</b><p>공식 페이지에서 옮겼지만 사람이 원문과 맞춰 보지 않았습니다. 가격과 구성이 틀릴 수 있습니다.</p></div>}
    {server?.mock && saved.call?.mock && <div className="note mock"><b>설명은 점검용 가짜 응답입니다. AI의 답이 아닙니다.</b></div>}
    {saved.aiFail && list.length > 0 && <div className="note"><b>{WHY[saved.aiFail] ?? WHY.failed}</b><p>정해 둔 규칙으로 후보를 골랐습니다. 예산 검사와 상태는 같습니다.</p></div>}
    {saved.nowhere && <div className="note warn"><b>{saved.cond.areas.map(a => AREA[a]).join(' / ')}에는 등록된 매장이 없습니다</b><p>이 서비스가 지금 다루는 매장은 {data.stores.map(v => `${v.name}(${v.district}, ${v.station})`).join(', ')}뿐입니다.</p><button type="button" className="btn" onClick={widen}>{data.stores[0]?.station}까지 갈 수 있어요</button></div>}
    {!list.length && !saved.preview && saved.unreviewed > 0 && <div className="note"><b>팀이 원문과 대조를 마친 모델이 부족합니다</b><p>공식 페이지에서 옮겨 두었지만 아직 대조하지 않은 모델이 {saved.unreviewed}개 있습니다.</p><button type="button" className="btn" onClick={preview}>대조 전 자료로 미리 보기</button></div>}
    {!list.length && !saved.nowhere && (saved.preview || !saved.unreviewed) && <div className="note"><b>조건을 하나만 바꿔 볼까요?</b><p>아래에서 빠진 이유를 보고 조건을 바꾸거나, 매장에 직접 물어보세요.</p></div>}
    {list.length > 0 && <div className="looks">{list.map(({ p, x }, i) => !x ? <p key={p.offerId} className="note">이 후보는 자료에서 빠졌습니다. 다시 찾아 주세요.</p> : <article key={p.offerId} className={'look cand c' + i} aria-label={x.model.name}>
      <div className="lookpic"><Plan model={x.model} />{soldOut(x.offer) ? <span className="mark">온라인 품절</span> : !usable(x.model, x.offer) && <span className="mark">팀 대조 전</span>}<small>종류를 나타낸 도면. 실물 모양과 다름</small></div>
      <div className="id"><h2>{x.model.name}</h2><p className="hint">{x.model.brand}, {TYPE[x.model.type]}, {HAND[x.model.hand]}</p></div>
      <div className="sum"><span>알려진 소계</span><strong className={x.bill.status === 'over' ? 'bad' : ''}>{x.bill.known ? won(x.bill.known) : '가격 확인 필요'}</strong><p>{verdict(x.bill)}</p></div>
      <div className="reason"><h3>맞는 점</h3><Why x={x} ai={p.fits} own={p.fits.length ? [] : x.fits} />{!p.fits.length && !x.fits.length && <p className="hint">고른 조건만으로는 말할 근거가 없습니다.</p>}
        <h3>아쉬운 점</h3><Why x={x} no ai={p.misses} own={x.misses} />{!p.misses.length && !x.misses.length && <p className="hint">자료에서 찾은 것은 없습니다. 무게와 손에 닿는 느낌은 직접 확인하세요.</p>}</div>
      <dl className="spec two"><div><dt>온라인</dt><dd>{stateOf('onSale', x.offer.states.onSale, data.settings, now).text}{x.offer.ship?.value === 'wait' && !soldOut(x.offer) && <small>재고 입고 후 출고</small>}</dd></div><div><dt>부산 매장</dt><dd className={stateOf('storeStock', x.offer.states.storeStock, data.settings, now).sure ? '' : 'un'}><b>{stateOf('storeStock', x.offer.states.storeStock, data.settings, now).text}</b></dd></div></dl>
      <button type="button" className="btn wide" onClick={() => choose(x.offer.id)}>이 기타로 상담 준비</button>
      <div className="folds"><details><summary>비용 내역</summary>{x.bill.known !== p.known && <p className="note">찾을 때의 소계는 {won(p.known)}이었습니다. 가격 확인 기한이나 확정 비용이 달라져 다시 계산했습니다.</p>}<BillTable b={x.bill} short /></details>
        <button type="button" onClick={() => setOpen({ id: p.offerId, what: 'spec' })}>사양과 출처</button><button type="button" onClick={() => setOpen({ id: p.offerId, what: 'unknown' })}>확인 안 된 것 {x.unknown.length}</button>{x.others.length > 0 && <button type="button" onClick={() => setOpen({ id: p.offerId, what: 'others' })}>다른 구성 {x.others.length}</button>}</div>
    </article>)}</div>}
    {at && open && <Sheet title={{ unknown: '확인되지 않은 것', spec: '사양과 출처', others: '같은 모델의 다른 구성' }[open.what]} close={() => setOpen(null)}>
      {open.what === 'unknown' && <ul className="why q">{at.unknown.map(u => <li key={u}>{u}</li>)}</ul>}
      {open.what === 'spec' && <><h3>판매 상품</h3><p className="hint">프리버드 상품 번호 {at.offer.sku}. 온라인 판매 조건이며 부산 매장의 재고와 판매가가 아닙니다. 연식 {at.offer.year ?? at.model.year ?? '미확인'}</p><dl className="spec">{fieldsOf('offers', at.offer).map(f => <div key={f.key}><dt>{f.label}</dt><dd>{f.value}<Src p={proofOf(at.offer, f.key)} /></dd></div>)}</dl><h3>제조사 모델</h3>{at.model.spec.length ? <dl className="spec">{at.model.spec.map(f => <div key={f.id}><dt>{f.label}</dt><dd>{f.value}<Src p={proofOf(at.model, f.id)} /></dd></div>)}</dl> : <p>제조사 사양 원문을 찾지 못했습니다.</p>}{at.model.note && <p className="note">{at.model.note}</p>}
        <p className="hint">{at.model.check?.src && <><a href={at.model.check.src} target="_blank" rel="noreferrer">제조사 원문</a> ({day(at.model.check.at)}), </>}<a href={at.offer.url} target="_blank" rel="noreferrer">판매 페이지 원문</a>{at.offer.price.check && ` (${day(at.offer.price.check.at)})`}<br />{usable(at.model, at.offer) ? `사람의 대조: ${at.model.review!.by}, ${at.offer.review!.by} (${day(at.offer.review!.at)})` : '사람의 대조 전'}</p></>}
      {open.what === 'others' && at.others.map(o => <div key={o.offer.id} className="stack"><h3>{o.offer.title}</h3><p className="hint">{o.offer.color}, {stateOf('onSale', o.offer.states.onSale, data.settings, now).text}</p><BillTable b={o.bill} /><button type="button" className="btn" onClick={() => choose(o.offer.id)}>{soldOut(o.offer) ? '입고 문의 준비' : '이 구성으로 상담 준비'}</button></div>)}</Sheet>}
    {sold.length > 0 && <section className="stack gone"><h2>온라인 품절</h2><p className="hint">조건에는 맞지만 온라인에서 품절이라 후보에서 뺐습니다. 부산 매장에 남은 실물이 있는지는 매장만 압니다.</p><ul className="past">{sold.map(x => <li key={x.offer.id}><div><b>{x.model.brand} {x.model.name}</b><small>{x.offer.title}, 품절 전 온라인가 {x.offer.price.amount ? won(x.offer.price.amount) : '미확인'}{x.offer.states.onSale.check ? `, ${day(x.offer.states.onSale.check.at)} 확인` : ''}</small></div><button type="button" className="btn line" onClick={() => choose(x.offer.id)}>입고 문의 준비</button></li>)}</ul></section>}
    {(saved.steps?.length ?? 0) > 0 && <details><summary>{saved.call?.mock ? '가짜 응답이' : 'AI가'} 조회한 자료 {saved.steps!.length}번</summary><ol className="why steps">{saved.steps!.map((t, i) => <li key={i}>{{ find_guitars: '조건에 맞는 기타 찾기', read_guitar: '기타 자료 읽기', check_store: '매장 확인 상태 보기' }[t.tool] ?? t.tool}<small>{t.found}</small></li>)}</ol></details>}
    {saved.out.length > 0 && <details><summary>빠진 모델과 이유 {saved.out.length}개</summary><ul className="why no">{saved.out.map(o => <li key={o.name}>{o.name}<small>{o.why}</small></li>)}</ul></details>}
  </Page>
}
