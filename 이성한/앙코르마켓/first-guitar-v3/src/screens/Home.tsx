import { useEffect, useRef, useState } from 'react'
import type { Cond, Data } from '../types.ts'
import type { Saved } from '../saved.ts'
import { again } from '../logic/pick.ts'
import { day } from '../logic/state.ts'
import { Glass, calm } from '../Glass.tsx'
import { Ink } from '../Motion.tsx'
import { Band } from './Band.tsx'
import { brief } from './Results.tsx'
const SHOWN = ['Gibson ES-335', 'Fender Jazzmaster', 'Gibson Les Paul Special']

export function Home({ data, all, past, now, going, start, fresh, show, place }: { data: Data; all: Data; past: Saved[]; now: number; going: boolean; start: (x?: Partial<Cond>) => void; fresh: () => void; show: (p: Saved) => void; place: () => void }) {
  const hold = useRef(false), stage = useRef<HTMLElement>(null), store = data.stores[0], n = (t: string) => data.models.filter(m => m.type === t).length, up = () => { hold.current = false }, [turn, setTurn] = useState(0), body = useRef<HTMLDivElement>(null)
  useEffect(() => { const io = new IntersectionObserver(l => l.forEach(x => { if (x.isIntersecting) { x.target.classList.add('seen'); io.unobserve(x.target) } }), { threshold: .12 }); body.current?.querySelectorAll('.plate').forEach(e => io.observe(e)); return () => io.disconnect() }, [])
  return <>
    <section ref={stage} className="stage" onPointerDown={e => { if (e.button === 0 && !(e.target as HTMLElement).closest('button')) hold.current = true }} onPointerUp={up} onPointerCancel={up} onPointerLeave={up} onContextMenu={e => e.preventDefault()}>
      <Glass hold={hold} done={() => start()} level={h => stage.current?.style.setProperty('--h', h.toFixed(3))} turn={setTurn} />
      <p className="shown" key={turn}>{SHOWN[turn]}</p>
      <div className="corners" aria-hidden="true"><i /><i /><i /><i /></div>
      <h1><span>부산에서</span> <b>첫 기타 고르기</b></h1>
      <div className="doors"><p>좋아하는 음악과 총예산으로 좁히고, 매장에 가져갈 상담 준비서를 만듭니다.</p><div className="row"><button type="button" className="btn hot" onClick={() => { if (calm() || stage.current?.classList.contains('nogl')) start(); else hold.current = true }}>{going ? '이어서 고르기' : '시작하기'}</button>{going && <button type="button" className="btn line" onClick={fresh}>새로 시작하기</button>}</div><small>화면을 누르고 있으면 조각이 맞춰집니다</small></div></section>
    <div className="plates" ref={body}>
      <button type="button" className="plate p1" onClick={() => start({ type: 'electric', play: ['drive'] })}><i className="lit" aria-hidden="true" /><span>거친 리프부터</span><b>일렉</b><small>{n('electric')}종에서 찾기</small></button>
      <button type="button" className="plate p2" onClick={() => start({ type: 'acoustic', play: ['strum'] })}><Ink /><svg className="waves" viewBox="0 0 600 600" preserveAspectRatio="none" aria-hidden="true">{Array.from({ length: 6 }, (_, i) => <path key={i} style={{ animationDelay: `${-i * .37}s` }} d={`M0 ${120 + i * 72}Q150 ${120 + i * 72 - 46 + i * 5} 300 ${120 + i * 72}T600 ${120 + i * 72}`} />)}</svg><span>노래하며 치는</span><b>통기타</b><small>{n('acoustic')}종에서 찾기</small></button>
      {store && <button type="button" className="plate p3" onClick={place}><svg className="cross" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 22H100M50 0V100M22 8V36M78 8V36" /></svg><i className="pin" /><span>{store.station}, 쳐 보러 갈 곳</span><b>{store.name}</b><small>매장 정보 보기</small></button>}
      <a className="plate p4" href="#brands"><Ink at="a2" /><span>색상까지 비교하는</span><b>브랜드</b><small>{data.models.length}종 둘러보기</small></a></div>
    <Band />
    {past.length > 0 && <section className="wrap page past"><div><h2>지난 결과</h2><ul>{past.map(p => <li key={p.id}><div><b>{[...p.picks.map(k => k.offerId), ...(p.picks.length ? [] : p.sold ?? [])].map(id => again(id, p.cond, all, now)?.model.name ?? '빠진 모델').join(', ')}</b><small>{day(p.at)}, {brief(p.cond)}</small></div><button type="button" className="btn line" onClick={() => show(p)}>보기</button></li>)}</ul></div></section>}
  </>
}
