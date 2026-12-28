import { useEffect, useRef, useState } from 'react'
import type { Data } from '../types.ts'
import { Sheet } from '../bits.tsx'
import { verdict } from '../logic/budget.ts'
import { again, soldOut, usable, type Candidate, type Reason } from '../logic/pick.ts'
import { photoOf } from '../logic/photo.ts'
import { fieldsOf, proofOf, reviewed } from '../logic/review.ts'
import { day, stateOf } from '../logic/state.ts'
import { AREA, HAND, TYPE, won } from '../logic/words.ts'
import { BillTable, Src, brief } from '../screens/Results.tsx'
import { Changed, Colors, Shot } from '../screens/Color.tsx'
import type { Found, Quotes } from './store.ts'
import { tick } from './sound.ts'

/** 제조사 사양의 픽업 배치나 바디 종류를 기호로 적은 것. 상품의 생김새가 아니다 */
const Mark = ({ x }: { x: Candidate }) => <div className="mark1" role="img" aria-label={x.model.pickups ? `픽업 배치 ${x.model.pickups}` : TYPE[x.model.type]}>{x.model.pickups ? [...x.model.pickups].map((p, i) => <i key={i} className={p} />) : x.model.type === 'acoustic' ? <i className="O" /> : null}</div>
/** 총예산 가운데 어디까지 알고, 어디부터 모르는지 */
export const Meter = ({ x }: { x: Candidate }) => { const b = x.bill, p = Math.min(1, b.known / (b.cap || 1)); return <div className={'meter' + (b.status === 'over' ? ' over' : '')}><div aria-hidden="true"><i style={{ width: p * 100 + '%' }} />{b.pending.length > 0 && b.status !== 'over' && <u />}</div><p><span>알려진 소계 {b.known ? won(b.known) : '없음'}</span><span>총예산 {won(b.cap)}</span></p></div> }
const Why = ({ x, list, no }: { x: Candidate; list: Reason[]; no?: boolean }) => <ul className={'why' + (no ? ' no' : '')}>{list.map(r => { const s = x.model.spec.find(i => i.id === r.fact); return <li key={r.text}>{r.text}{s && <small>{s.label}: {s.value}</small>}</li> })}</ul>

export function Stage({ found, stale, data, now, quotes, tint, choose, redo, tune, widen }: { found: Found | null; stale: boolean; data: Data; now: number; quotes: Quotes; tint: (from: string, to: string) => void; choose: (id: string) => void; redo: () => void; tune: (n: number) => void; widen: () => void }) {
  const [at, setAt] = useState(0), [open, setOpen] = useState<'unknown' | 'spec' | 'others' | 'bill' | 'vs' | 'out' | null>(null), rail = useRef<HTMLDivElement>(null)
  useEffect(() => { setAt(0); rail.current?.scrollTo({ left: 0 }) }, [found?.at])
  if (!found) return <div className="blank"><b>아직 무대가 비었습니다</b><p>여섯 줄을 맞추면 후보가 여기에 섭니다.</p><button type="button" className="btn wide" onClick={() => tune(0)}>조율하러 가기</button></div>
  const c = found.cond, get = (id: string) => again(id, c, data, now, quotes, found.preview), list = found.offers.flatMap(o => { const x = get(o.id); return x ? [{ x, was: o.was }] : [] }), sold = found.sold.flatMap(id => get(id) ?? []), cur = list[Math.min(at, list.length - 1)], x = cur?.x
  const store = data.stores[0], st = (y: Candidate, k: 'onSale' | 'storeStock') => stateOf(k, y.offer.states[k], data.settings, now), packs = x ? x.others.filter(o => o.offer.pack !== x.offer.pack) : [], pic = x && (() => { const { photo } = photoOf(data, x.option.id, x.model.hand); return photo && (found.preview || reviewed('photos', photo)) })()
  const slide = (e: React.UIEvent<HTMLDivElement>) => { const el = e.currentTarget, w = (el.firstElementChild as HTMLElement | null)?.offsetWidth ?? 1, i = Math.round(el.scrollLeft / (w + 10)); if (i !== at && i < list.length) { setAt(i); tick() } }
  return <div className="show">
    {stale && <div className="note warn" role="alert"><b>조건을 바꾸기 전의 결과입니다</b><button type="button" className="btn small" onClick={redo}>바뀐 조건으로 다시 찾기</button></div>}
    {found.nowhere ? <div className="blank"><b>갈 수 있는 매장이 없습니다</b><p>{c.areas.map(a => AREA[a]).join(' / ')}에는 등록된 매장이 없습니다. 억지로 다른 곳을 권하지 않았습니다.</p><button type="button" className="btn wide" onClick={widen}>{store?.station}까지 갈 수 있어요</button></div>
      : !x ? <div className="blank"><b>맞는 후보가 없습니다</b><p>억지로 맞추지 않았습니다. 빠진 이유를 보고 한 줄만 다시 맞춰 보세요.</p><button type="button" className="btn wide" onClick={() => tune(1)}>예산 줄 다시 맞추기</button></div>
      : <><div className="rail" ref={rail} onScroll={slide}>{list.map(({ x: y }, i) => <article key={y.model.id} className={`poster c${i}`} aria-label={y.model.name} onClick={() => { const el = rail.current?.children[i] as HTMLElement; el?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }) }}>
          <div className="tags">{!usable(data, y.model, y.offer) && <span>팀 대조 전</span>}<span>{y.model.type === 'acoustic' ? '통기타' : TYPE.electric}</span></div><Mark x={y} />
          <p>{y.model.brand}</p><h2>{y.model.name}</h2><strong>{y.bill.known ? won(y.bill.known) : '가격 확인 필요'}<small>알려진 소계</small></strong></article>)}</div>
        <div className="under"><div className="dots" aria-hidden="true">{list.map((_, i) => <i key={i} className={i === at ? 'on' : ''} />)}</div>{list.length > 1 && <button type="button" className="btn line" onClick={() => setOpen('vs')}>나란히 비교</button>}<button type="button" className="btn line" onClick={() => tune(6)}>조건 바꾸기</button></div>
        <div className="detail" key={x.model.id}>
          <Meter x={x} /><p className={x.bill.status === 'over' ? 'bad' : 'hint'}>{verdict(x.bill)}</p>
          {pic ? <Shot x={x} data={data} preview={found.preview} /> : <p className="nopic"><b>사진 준비 중</b><a href={x.offer.url} target="_blank" rel="noreferrer">판매 페이지에서 보기</a></p>}
          <Colors x={x} data={data} now={now} cond={c} preview={found.preview} pick={to => tint(x.offer.id, to)} />
          <Changed x={x} was={cur!.was} data={data} now={now} back={to => tint(x.offer.id, to)} />
          <div className="reason"><h3>맞는 점</h3>{x.fits.length ? <Why x={x} list={x.fits} /> : <p className="hint">고른 조건만으로는 말할 근거가 없습니다.</p>}<h3>아쉬운 점</h3>{x.misses.length ? <Why x={x} no list={x.misses} /> : <p className="hint">자료에서 찾은 것은 없습니다. 무게와 손에 닿는 느낌은 직접 확인하세요.</p>}</div>
          <dl className="spec two"><div><dt>온라인</dt><dd>{st(x, 'onSale').text}{x.offer.ship?.value === 'wait' && !soldOut(x.offer) && <small>재고 입고 후 출고</small>}</dd></div><div><dt>부산 매장</dt><dd className={st(x, 'storeStock').sure ? '' : 'un'}><b>{st(x, 'storeStock').text}</b></dd></div></dl>
          <div className="folds"><button type="button" onClick={() => setOpen('bill')}>비용 내역</button><button type="button" onClick={() => setOpen('unknown')}>확인 안 된 것 {x.unknown.length}</button><button type="button" onClick={() => setOpen('spec')}>사양과 출처</button>{packs.length > 0 && <button type="button" onClick={() => setOpen('others')}>다른 구성 {packs.length}</button>}</div></div>
        <div className="foot"><button type="button" className="btn wide" onClick={() => choose(x.offer.id)}>{soldOut(x.offer) ? '이 색의 입고 문의 준비' : '이 기타로 셋리스트 쓰기'}</button></div></>}
    <div className="tail">
      {sold.length > 0 && <section className="stack"><h2>온라인 품절</h2><p className="hint">조건에는 맞지만 품절이라 후보에서 뺐습니다. 매장에 남은 실물이 있는지는 매장만 압니다.</p><ul className="past">{sold.map(y => <li key={y.offer.id}><div><b>{y.model.brand} {y.model.name}</b><small>품절 전 온라인가 {y.offer.price.amount ? won(y.offer.price.amount) : '미확인'}{y.offer.states.onSale.check && `, ${day(y.offer.states.onSale.check.at)} 확인`}</small></div><button type="button" className="btn line" onClick={() => choose(y.offer.id)}>입고 문의</button></li>)}</ul></section>}
      {found.out.length > 0 && <button type="button" className="link" onClick={() => setOpen('out')}>빠진 모델과 이유 {found.out.length}개</button>}
      <p className="hint">{brief(c)}. {day(found.at)}에 찾음.{found.preview && ' 가격과 구성은 공식 페이지에서 옮겼고, 사람이 원문과 맞춰 보기 전입니다.'}</p></div>
    {open === 'out' && <Sheet title="빠진 모델과 이유" close={() => setOpen(null)}><ul className="why no">{found.out.map(o => <li key={o.name}>{o.name}<small>{o.why}</small></li>)}</ul></Sheet>}
    {open === 'vs' && <Sheet title="나란히 비교" close={() => setOpen(null)}><div className="vs"><table><thead><tr><td />{list.map(({ x: y }, i) => <th key={y.model.id} scope="col" className={'c' + i}>{y.model.name}</th>)}</tr></thead><tbody>{([['소계', y => (y.bill.known ? won(y.bill.known) : '확인 필요')], ['남는 예산', y => (y.bill.left < 0 ? '넘음' : won(y.bill.left))], ['모르는 비용', y => `${y.bill.pending.length}건`], ['종류', y => (y.model.type === 'acoustic' ? '통기타' : '일렉')], ['픽업', y => y.model.pickups ?? '없음'], ['방향', y => HAND[y.model.hand]], ['색', y => y.option.name], ['온라인', y => st(y, 'onSale').text.replace('온라인에서 ', '')], ['부산 매장', y => st(y, 'storeStock').text]] as [string, (y: Candidate) => string][]).map(([name, f]) => <tr key={name}><th scope="row">{name}</th>{list.map(({ x: y }) => <td key={y.model.id}>{f(y)}</td>)}</tr>)}</tbody></table></div><p className="hint">남는 예산은 알려진 비용만 뺀 값입니다. 모르는 비용이 더해질 수 있습니다.</p></Sheet>}
    {x && open === 'bill' && <Sheet title="비용 내역" close={() => setOpen(null)}><BillTable b={x.bill} /></Sheet>}
    {x && open === 'unknown' && <Sheet title="확인 안 된 것" close={() => setOpen(null)}><ul className="why q">{x.unknown.map(u => <li key={u}>{u}</li>)}</ul></Sheet>}
    {x && open === 'others' && <Sheet title="다른 구성" close={() => setOpen(null)}>{packs.map(o => <div key={o.offer.id} className="stack"><h3>{o.offer.title}</h3><p className="hint">{o.offer.color}, {stateOf('onSale', o.offer.states.onSale, data.settings, now).text}</p><BillTable b={o.bill} /><button type="button" className="btn" onClick={() => choose(o.offer.id)}>{soldOut(o.offer) ? '입고 문의 준비' : '이 구성으로 셋리스트 쓰기'}</button></div>)}</Sheet>}
    {x && open === 'spec' && <Sheet title="사양과 출처" close={() => setOpen(null)}><h3>판매 상품</h3><p className="hint">온라인 판매 조건이며 부산 매장의 재고와 판매가가 아닙니다.</p><dl className="spec">{fieldsOf('offers', x.offer).map(f => <div key={f.key}><dt>{f.label}</dt><dd>{f.value}<Src p={proofOf(x.offer, f.key)} /></dd></div>)}</dl><h3>제조사 모델</h3>{x.model.spec.length ? <dl className="spec">{x.model.spec.map(f => <div key={f.id}><dt>{f.label}</dt><dd>{f.value}<Src p={proofOf(x.model, f.id)} /></dd></div>)}</dl> : <p>제조사 사양 원문을 찾지 못했습니다.</p>}{x.model.note && <p className="note">{x.model.note}</p>}<p className="hint">{x.model.check?.src && <><a href={x.model.check.src} target="_blank" rel="noreferrer">제조사 원문</a>, </>}<a href={x.offer.url} target="_blank" rel="noreferrer">판매 페이지 원문</a></p></Sheet>}
  </div>
}
