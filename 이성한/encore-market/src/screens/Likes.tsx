import { Art } from '../components/Art'
import { Like } from '../components/Bits'
import { sellable, won } from '../logic/recommend'
import type { Product } from '../types'
import type { Encore } from '../useEncore'

export function Likes({ e, detail }: { e: Encore; detail: (p: Product) => void }) {
  const l = e.products.filter(p => p.source === e.source && e.session.likes.includes(p.id)), kept = e.raw.filter(p => p.source === e.source && e.session.likes.includes(p.id)).length - l.length
  return <><section className="top"><div className="wrap"><h1>{l.length ? <>찜한 <i>물건</i></> : '아직 찜한 물건이 없습니다'}</h1>{!l.length && <p>상품을 누르면 찜할 수 있습니다.</p>}</div></section>
    {l.length > 0 && <ul className="wrap likes">{l.map(p => <li key={p.id}><button type="button" className="pic" aria-label={`${p.name} 자세히 보기`} onClick={() => detail(p)}><Art p={p} /></button><h2>{p.name}</h2><p>{won(p.price)}{sellable(p) ? '' : ', 지금은 판매 불가'}</p><Like p={p} on act={x => e.toggleLike(x, 'likes')} /></li>)}</ul>}{kept > 0 && <p className="wrap hint">전에 찜한 상품 {kept}개는 사진이 없어 이번 시연 화면에 나오지 않습니다. 찜은 지우지 않고 그대로 두었습니다.</p>}</>
}
