import { Art } from '../components/Art'
import { Disc } from '../components/Encore'
import { Slides, follow, rest } from '../components/Motion'
import { feature } from '../data/lineup'
import { themes } from '../data/seed'
import { outfit, sellable } from '../logic/recommend'
import type { Theme, ThemeId } from '../types'
import type { Encore } from '../useEncore'

export function Home({ e, open }: { e: Encore; open: (t: ThemeId) => void }) {
  const list = e.products.filter(p => p.source === e.source && sellable(p)), demo = e.mode === 'demo', star = (t: Theme) => demo && t.id === feature.theme, name = (t: Theme) => (star(t) ? feature.title : t.name)
  return <>
    <section className="hero"><div className="wrap"><div>
      <h1>공연에 입고<br />갈 <i>옷은</i><br />이미 <i>있으니까</i></h1>
      {demo ? <><p className="plate">부산 소규모 매장의 상품을 공연용 소품 기획전으로 소개합니다. 입을 옷과 예산을 고르면 그 안에서 더할 소품 한두 개를 보여 드립니다.</p>
        <div className="feature"><p>대표 기획전</p><h2>{feature.title}</h2><p>{outfit(feature)}에 더할 소품</p><button type="button" className="btn pill" disabled={!list.some(p => p.themes.includes(feature.theme))} onClick={() => open(feature.theme)}>대표 기획전 보기</button></div></>
        : <p className="plate">가진 옷에 더할 소품 한두 개만 고르세요. {e.store.name || '참여 매장'}의 물건으로, 정한 예산 안에서 조합을 만들어 드립니다.</p>}</div>
      <Slides ready={t => list.some(p => p.themes.includes(t))} open={open} name={name} /></div></section>
    <div className="wrap posters">{themes.map(t => {
      const items = list.filter(p => p.themes.includes(t.id)), title = name(t), cut = title.lastIndexOf(' '), tiles = items.slice(0, demo ? 4 : 3)
      return <article key={t.id} className={'poster p-' + t.id}>
        <div className={'shot v-' + t.id + (items.length ? ' live' : '')} onPointerMove={follow} onPointerLeave={rest} onClick={() => { if (items.length) open(t.id) }}>
          <button type="button" className="btn pill" disabled={!items.length}>{items.length ? `상품 ${items.length}개로 조합하기` : '판매 중인 상품이 없습니다'}</button></div>
        <div className="cap"><Disc /><p className="say">{star(t) ? `대표 기획전, ${t.name}` : t.intro}</p><h2>{title.slice(0, cut)} <i>{title.slice(cut + 1)}</i></h2><p>{star(t) ? `${outfit(feature)}에 더할 소품. 예산은 다음 화면에서 바꿀 수 있습니다` : t.basis}</p>
          <div className={'strip' + (tiles.length > 3 ? ' four' : '')}>{tiles.map(p => <span key={p.id} className="tile"><Art p={p} /></span>)}</div></div>
      </article>})}</div>
    <ol className="steps" aria-label="이용 순서"><li>옷 색 고르기</li><li>예산 정하기</li><li>조합 받기</li></ol>
  </>
}
