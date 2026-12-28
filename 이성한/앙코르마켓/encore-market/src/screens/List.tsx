import { Bag } from '../components/Encore'
import { useState } from 'react'
import { Art } from '../components/Art'
import { Like, Mark, Seen } from '../components/Bits'
import { KINDS, sellable, won } from '../logic/recommend'
import type { Product } from '../types'
import type { Encore } from '../useEncore'
import { MAX, MIN } from './Pick'

/** 비교 화면 A: 같은 상품을 종류별 일반 목록으로 보여 준다 */
export function List({ e, detail, buy }: { e: Encore; detail: (p: Product) => void; buy: (p: Product) => void }) {
  const [slot, setSlot] = useState('전체'), [cheap, setCheap] = useState(false), budget = e.session.cond.budget
  const all = e.products.filter(p => p.source === e.source && sellable(p)), slots = ['전체', ...new Set(all.map(p => KINDS[p.kind].slot))]
  const list = all.filter(p => p.price <= budget && (slot === '전체' || KINDS[p.kind].slot === slot))
  if (cheap) list.sort((a, b) => a.price - b.price)
  const low = all.length ? Math.min(...all.map(p => p.price)) : 0
  return <><section className="top v-all"><div className="wrap"><div><p className="say">{e.store.name || '참여 매장'}</p><h1>패션 소품<br /><i>모아</i> 보기</h1></div><div className="shot" aria-hidden="true"><Bag /></div></div></section>
    <div className="wrap sheetlike filters">
      <div><label className="lab" htmlFor="budget-a">예산 <b>{won(budget)}</b>까지</label><input id="budget-a" type="range" aria-valuetext={won(budget)} min={MIN} max={MAX} step={1000} value={budget} onChange={x => e.setCond({ budget: +x.target.value })} /></div>
      <div className="row">{slots.map(s => <button key={s} type="button" className="btn line" aria-pressed={slot === s} onClick={() => setSlot(s)}>{s}</button>)}<button type="button" className="btn line" aria-pressed={cheap} onClick={() => setCheap(!cheap)}>낮은 가격순</button></div></div>
    <div className="wrap">
      {!list.length ? <div className="empty"><h2>조건에 맞는 상품이 없습니다</h2><p>{all.length ? '예산을 올리거나 다른 종류를 골라 보세요.' : '지금 판매 중인 상품이 없습니다.'}</p>{all.length > 0 && <button type="button" className="btn" onClick={() => { setSlot('전체'); if (low > budget) e.setCond({ budget: low }) }}>{low > budget ? `예산을 ${won(low)}으로 올리기` : '모든 종류 보기'}</button>}</div>
        : <ul className="likes">{list.map(p => <Seen tag="li" key={p.id} id={p.id} onSeen={() => e.logOnce('impression', 'list', p.id)}>
          <button type="button" className="pic" aria-label={`${p.name} 자세히 보기`} onClick={() => detail(p)}><Art p={p} /></button><Mark s={p.source} /><h2>{p.name}</h2><p>{won(p.price)}</p>
          <div className="row"><Like p={p} on={e.session.likes.includes(p.id)} act={x => e.toggleLike(x, 'list')} /><button type="button" className="btn" aria-label={`${p.name} 매장에서 사기`} onClick={() => buy(p)}>사러 가기</button></div></Seen>)}</ul>}
    </div></>
}
