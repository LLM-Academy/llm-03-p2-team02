import { useState } from 'react'
import type { Cond, Data, Model, Offer, Option, Photo } from '../types.ts'
import { photoSrc } from '../api.ts'
import { colorsOf, soldOut, type Candidate } from '../logic/pick.ts'
import { photoOf } from '../logic/photo.ts'
import { reviewed } from '../logic/review.ts'
import { priceNow } from '../logic/state.ts'
import { HAND, PERMIT, won } from '../logic/words.ts'

export const Credit = ({ p }: { p: Photo }) => <small className="credit">사진: <a href={p.page} target="_blank" rel="noreferrer">{p.author}</a>{p.license && <>, {p.licenseUrl ? <a href={p.licenseUrl} target="_blank" rel="noreferrer">{p.license}</a> : p.license}</>}{p.note && <><br />{p.note}</>}</small>
type What = { model: Model; option: Option; offer: Offer | null }
/** 마감과 색을 나눠 적을 수 있을 때만 적는다 */
export const Finish = ({ o }: { o: Option }) => o.finish ? <small>마감 {o.finish}{o.tone ? `, 색 ${o.tone}` : '. 색 이름은 따로 적혀 있지 않음'}</small> : null
/** 그 모델, 색상, 방향의 사진만 보여 준다. 없거나 받지 못하면 다른 그림으로 채우지 않고 원문을 연다 */
export function Shot({ x: { model, option, offer }, data, preview }: { x: What; data: Data; preview: boolean }) {
  const { photo, asked } = photoOf(data, option.id, model.hand), show = photo && (preview || reviewed('photos', photo)) ? photo : null, [lost, setLost] = useState(''), ok = show && lost !== show.id
  const none = (why: string, page?: string) => <div><b>사진 준비 중</b><p>{option.name}<br />{why}</p><p className="row">{page && <a href={page} target="_blank" rel="noreferrer">제조사 원문에서 보기</a>}{offer && <a href={offer.url} target="_blank" rel="noreferrer">판매 페이지에서 보기</a>}{!page && !offer && model.check?.src && <a href={model.check.src} target="_blank" rel="noreferrer">제조사 원문에서 보기</a>}</p></div>
  return <figure className={'shot' + (ok ? '' : ' none')}>{ok ? <><img key={show.id} src={photoSrc(show)} loading="lazy" decoding="async" referrerPolicy="no-referrer" alt={`${model.brand} ${model.name}, ${option.name}, ${HAND[model.hand]}`} onError={() => setLost(show.id)} /><figcaption>{!reviewed('photos', show) && <b>사진도 팀 대조 전입니다. </b>}<Credit p={show} /></figcaption></>
    : show ? none('사진을 불러오지 못했습니다', show.page) : none(photo ? '사진을 사람이 아직 대조하지 않았습니다' : asked ? (asked.permission === 'allowed' ? '사진의 모델, 색상, 방향을 아직 확인하지 못했습니다' : `제조사 사진은 ${PERMIT[asked.permission]}`) : '쓸 수 있는 사진을 찾지 못했습니다', (photo ?? asked)?.page)}</figure>
}
/** 매장이 파는 색상 옵션을 고른다. 제조사 목록에만 있는 색은 고를 수 없게 따로 적는다 */
export function Colors({ x, data, now, cond, preview, pick }: { x: Candidate; data: Data; now: number; cond: Cond; preview: boolean; pick: (id: string) => void }) {
  const { sale, makerOnly, hidden } = colorsOf(x, data, preview, cond)
  return <fieldset className="colors"><legend>판매 페이지의 색상</legend><div className="opts">{sale.map(({ offer, option }) => { const p = priceNow(offer, now).amount; return <label key={offer.id} className="chip"><input type="radio" name={'color-' + x.model.id} checked={offer.id === x.offer.id} onChange={() => pick(offer.id)} /><span><b>{option.name}</b><small>{p ? won(p) : '가격 확인 필요'}, {soldOut(offer) ? '온라인 품절' : offer.states.onSale.value === 'yes' ? '온라인 판매 중' : '확인 필요'}</small></span></label> })}</div>
    <p className="hint">{x.option.finish && <><Finish o={x.option} />. </>}{x.option.maker === 'no' ? '제조사 색상 목록에는 없는 이름입니다.' : x.option.maker === null ? '제조사 색상 목록과 맞춰 보지 못했습니다.' : ''}</p>
    {hidden > 0 && <p className="hint">「이 색만」 조건에 맞지 않는 색 {hidden}개는 뺐습니다.</p>}
    {makerOnly.length > 0 && <p className="hint">카탈로그 참고 (제조사 목록에만 있고 등록된 판매 페이지에는 없음): {makerOnly.map(o => o.name).join(', ')}. 원하면 매장에 물어보세요.</p>}</fieldset>
}
/** 색을 바꿔 가격이나 상태가 달라졌으면 무엇이 달라졌는지 말하고 되돌릴 수 있게 한다 */
export function Changed({ x, was, data, now, back }: { x: Candidate; was?: string; data: Data; now: number; back: (id: string) => void }) {
  const old = was && was !== x.offer.id ? data.offers.find(o => o.id === was) : null, name = old && data.options.find(o => o.id === old.optionId)?.name; if (!old || !name) return null
  const a = priceNow(old, now).amount, b = priceNow(x.offer, now).amount, why = [a && b && a !== b ? `온라인가가 ${won(a)}에서 ${won(b)}으로 ${b > a ? '올라갑니다' : '내려갑니다'}` : !a !== !b ? '한쪽 색은 확인한 가격이 없습니다' : '', soldOut(x.offer) ? '이 색은 온라인에서 품절입니다' : '', x.bill.status === 'over' ? '이 색으로는 총예산을 넘습니다' : ''].filter(Boolean)
  return why.length ? <div className="note warn changed" role="status"><b>「{name}」에서 「{x.option.name}」 색으로 바꿨습니다</b><p>{why.join('. ')}. 이 색으로 갈지 다시 골라 주세요.</p><button type="button" className="btn line small" onClick={() => back(old.id)}>「{name}」 색으로 돌아가기</button></div> : null
}
