import { useState } from 'react'
import { Art } from '../components/Art'
import { Mark } from '../components/Bits'
import { inspect, lookId, sellable, stale, won } from '../logic/recommend'
import type { Encore } from '../useEncore'

export function Buy({ e, back }: { e: Encore; back: () => void }) {
  const { looks, picked, single, cond } = e.session, { source, store } = e
  const look = single ? { ids: [single], locked: null } : picked === null || stale(e.session) ? undefined : looks[picked]
  const [sent, setSent] = useState<string[]>([])
  if (!look) return <section className="top"><div className="wrap"><h1>고른 상품이 없습니다</h1><button type="button" className="btn" onClick={back}>상품 보러 가기</button></div></section>
  const s = inspect(e.products, look, cond.budget)
  const go = (id: string) => { const p = e.products.find(x => x.id === id); if (!p || !sellable(p) || !s.ok) return; e.log('buy_click', 'buy', [p.id], single ? null : lookId(look)); setSent(l => [...new Set([...l, id])]) }
  return <><section className="top"><div className="wrap"><p>{store.address}</p><h1>{store.name || '참여 매장'}에서<br /><i>마저</i> 사기</h1>{store.intro && <p className="plate">{store.intro}</p>}</div></section>
    <div className="wrap sheetlike">
      <div className="sum block"><span>상품 {s.items.length}개 총액</span><strong>{won(s.total)}</strong><span>총예산 {won(cond.budget)}</span></div>
      {!s.ok && <p className="alert" role="alert">그사이 판매 상태나 가격이 바뀌었습니다. 돌아가서 다른 상품을 골라 주세요.</p>}
      <ul className="buys">{s.items.map(p => <li key={p.id}><Art p={p} alt /><div><Mark s={p.source} /><h2>{p.name}</h2><p>{won(p.price)}</p><p className="hint">{p.source === 'real' ? `재고 확인일 ${p.checkedAt}${p.nowQty === null ? '' : `, 남은 수량 ${p.nowQty}개`}` : '가상 상품이라 가격과 재고도 가상입니다. 사진은 샘플입니다.'}</p>
        {p.source === 'real' && s.ok ? <a className="btn wide" href={p.buyUrl} target="_blank" rel="noopener noreferrer" onClick={() => go(p.id)}>매장 구매 페이지 열기</a>
          : <button type="button" className="btn wide" disabled={!s.ok} onClick={() => go(p.id)}>매장 구매 페이지 열기</button>}
        {sent.includes(p.id) && <p role="status" className="ok">{p.source === 'demo' ? '시연이라 이동하지 않았습니다. 실제 상품이면 여기서 매장의 판매 페이지가 열립니다.' : '매장 페이지를 열었습니다.'}</p>}</div></li>)}</ul>
      <p className="hint">결제, 배송, 교환과 환불은 매장이 맡습니다. 마지막 재고와 가격은 매장 페이지에서 확인해 주세요. {source === 'demo' && '이 매장은 가상입니다.'}</p>
      {store.contact && <p><b>매장 문의</b> {store.contact}</p>}
      <button type="button" className="btn line" onClick={back}>돌아가기</button>
    </div></>
}
