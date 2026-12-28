import type { Cond, Data } from '../types.ts'
import { photoSrc } from '../api.ts'
import { colorsOf, soldOut, type Candidate } from '../logic/pick.ts'
import { photoOf } from '../logic/photo.ts'
import { reviewed } from '../logic/review.ts'
import { priceNow } from '../logic/state.ts'
import { HAND, PERMIT, won } from '../logic/words.ts'
import type { Photo } from '../types.ts'

export const Credit = ({ p }: { p: Photo }) => <small className="credit">사진: <a href={p.page} target="_blank" rel="noreferrer">{p.author}</a>{p.license && <>, {p.licenseUrl ? <a href={p.licenseUrl} target="_blank" rel="noreferrer">{p.license}</a> : p.license}</>}{p.note && <><br />{p.note}</>}</small>
/** 그 모델, 색상, 방향의 사진만 보여 준다. 없으면 다른 그림으로 채우지 않고 원문을 연다 */
export function Shot({ x, data, preview, children }: { x: Candidate; data: Data; preview: boolean; children?: React.ReactNode }) {
  const { photo, asked } = photoOf(data, x.option.id, x.model.hand), show = photo && (preview || reviewed('photos', photo)) ? photo : null
  return <figure className={'shot' + (show ? '' : ' none')}>{show ? <><img src={photoSrc(show.file!)} alt={`${x.model.brand} ${x.model.name}, ${x.option.name}, ${HAND[x.model.hand]}`} /><figcaption>{!reviewed('photos', show) && <b>사진도 팀 대조 전입니다. </b>}<Credit p={show} /></figcaption></>
    : <div><b>사진 준비 중</b><p>{x.option.name}<br />{photo ? '사진을 사람이 아직 대조하지 않았습니다' : asked ? `제조사 사진은 ${PERMIT[asked.permission]}` : '쓸 수 있는 사진을 찾지 못했습니다'}</p><p className="row">{asked && <a href={asked.page} target="_blank" rel="noreferrer">제조사 원문에서 보기</a>}<a href={x.offer.url} target="_blank" rel="noreferrer">판매 페이지에서 보기</a></p></div>}{children}</figure>
}
/** 매장이 파는 색상 옵션을 고른다. 제조사 목록에만 있는 색은 고를 수 없게 따로 적는다 */
export function Colors({ x, data, now, cond, preview, pick }: { x: Candidate; data: Data; now: number; cond: Cond; preview: boolean; pick: (id: string) => void }) {
  const { sale, makerOnly, hidden } = colorsOf(x, data, preview, cond)
  return <fieldset className="colors"><legend>판매 페이지의 색상</legend><div className="opts">{sale.map(({ offer, option }) => { const p = priceNow(offer, now).amount; return <label key={offer.id} className="chip"><input type="radio" name={'color-' + x.model.id} checked={offer.id === x.offer.id} onChange={() => pick(offer.id)} /><span><b>{option.name}</b><small>{p ? won(p) : '가격 확인 필요'}, {soldOut(offer) ? '온라인 품절' : offer.states.onSale.value === 'yes' ? '온라인 판매 중' : '확인 필요'}</small></span></label> })}</div>
    {hidden > 0 && <p className="hint">「이 색만」 조건에 맞지 않는 색 {hidden}개는 뺐습니다.</p>}
    {makerOnly.length > 0 && <p className="hint">제조사 목록에만 있고 등록된 판매 페이지에는 없는 색: {makerOnly.map(o => o.name).join(', ')}</p>}</fieldset>
}
