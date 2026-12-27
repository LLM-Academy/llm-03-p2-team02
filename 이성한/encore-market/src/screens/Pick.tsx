import { HEX } from '../components/Art'
import { titleOf } from '../data/lineup'
import { themeOf } from '../data/seed'
import { OUTFIT_COLORS, STYLES, won } from '../logic/recommend'
import type { Encore } from '../useEncore'

export const MIN = 5000, MAX = 80000
export function Pick({ e, done }: { e: Encore; done: () => void }) {
  const c = e.session.cond, t = themeOf(c.theme)
  return <><section className={'top v-' + t.id}><div className="wrap"><div><p className="say">{titleOf(t, c, e.mode === 'demo')}</p><h1>그날 뭐<br /><i>입고</i> 가세요?</h1></div><div className="shot" aria-hidden="true" /></div></section>
    <form className="sheetlike wrap" onSubmit={ev => { ev.preventDefault(); done() }}>
      <fieldset><legend>입을 옷에서 가장 많이 보이는 색</legend><div className="swatches">{OUTFIT_COLORS.map(k =>
        <label key={k}><input type="radio" name="color" checked={c.color === k} onChange={() => e.setCond({ color: k })} /><i style={{ background: HEX[k] }} /><span>{k}</span></label>)}</div></fieldset>
      <fieldset><legend>옷의 스타일</legend><div className="styles">{STYLES.map(s =>
        <label key={s.id}><input type="radio" name="style" checked={c.style === s.id} onChange={() => e.setCond({ style: s.id })} /><span><b>{s.id}</b>{s.hint}</span></label>)}</div></fieldset>
      <fieldset><legend>소품에 더 쓸 총예산</legend>
        <output className="money" htmlFor="budget">{won(c.budget)}</output>
        <input id="budget" type="range" aria-label="총예산" aria-valuetext={won(c.budget)} min={MIN} max={MAX} step={1000} value={c.budget} onChange={ev => e.setCond({ budget: +ev.target.value })} />
        <div className="row">{[15000, 30000, 50000].map(n => <button key={n} type="button" className="btn line" aria-pressed={c.budget === n} onClick={() => e.setCond({ budget: n })}>{won(n)}</button>)}</div>
        <p className="hint">상품 가격을 모두 더한 금액입니다. 배송비는 매장에서 확인해 주세요.</p></fieldset>
      <button className="btn wide">조합 보기</button>
    </form></>
}
