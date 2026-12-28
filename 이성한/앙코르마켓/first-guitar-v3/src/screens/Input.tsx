import { useState } from 'react'
import type { AreaId, Cond, Data, Env, Hand, Hue, Kind, Liked, Route } from '../types.ts'
import { parseMoney } from '../logic/money.ts'
import { EXTRAS, advice } from '../logic/budget.ts'
import { AREA, ENV, HUE, KIND, LIKED, MUSIC, PLAY, ROUTE, TYPE, won } from '../logic/words.ts'
import { brandsWith } from '../logic/pick.ts'
import type { Session } from '../saved.ts'
import { Cards, Chips, Page, entries } from '../bits.tsx'

const MIN = 100000, MAX = 1500000
export function Budget({ text, set, amount }: { text: string; set: (t: string, n: number | null) => void; amount: number | null }) {
  const m = parseMoney(text), put = (t: string) => { const r = parseMoney(t); set(t, r.ok ? r.amount : null) }
  return <div className="stack full"><output className={'money' + (m.ok && amount ? '' : ' none')}>{m.ok && amount ? won(amount) : m.ok || m.why === 'empty' ? '얼마까지 쓸까요?' : '금액 확인 필요'}</output>
    <div className="gauge" style={{ '--v': (Math.min(MAX, Math.max(MIN, amount ?? MIN)) - MIN) / (MAX - MIN) } as React.CSSProperties}><input type="range" aria-label="총예산 조절" aria-valuetext={amount ? won(amount) : '정하지 않음'} min={MIN} max={MAX} step={10000} value={Math.min(MAX, Math.max(MIN, amount ?? MIN))} onChange={e => put(won(+e.target.value))} /><p aria-hidden="true"><span>10만</span><span>150만</span></p></div>
    {(m.ok || !m.choices.length) && <div className="row">{[300000, 400000, 600000].map(n => <button key={n} type="button" className="btn line" aria-pressed={amount === n} onClick={() => put(won(n))}>{won(n)}</button>)}</div>}
    <label className="field full">직접 적기<small>단위를 함께 적어 주세요.</small><input type="text" value={text} maxLength={30} placeholder="예: 40만원" onChange={e => put(e.target.value)} aria-describedby="money" /></label>
    <div id="money" role="status">{m.ok && amount ? <p className="read">{won(amount)}으로 계산합니다</p> : !m.ok && m.why !== 'empty' && <div className="stack"><p className="bad">{{ unit: '단위를 확인해 주세요. 어느 금액인가요?', range: '범위로는 검사할 수 없습니다. 넘지 않을 금액 하나를 정해 주세요.', small: '만원보다 큰 금액을 적어 주세요.', unreadable: '금액을 읽지 못했습니다. 「40만원」처럼 적어 주세요.' }[m.why]}</p>
      {m.choices.length > 0 && <div className="row">{m.choices.map(n => <button type="button" key={n} className="btn" onClick={() => put(won(n))}>{won(n)}</button>)}</div>}</div>}</div></div>
}
const HOW = { strum: '노래에 맞춰 여러 줄을 한꺼번에', finger: '한 줄씩 뜯으며', clean: '짧게 끊어 치는 박자', drive: '굵고 찌그러진 소리로', lead: '한 음씩 앞으로 나서게' }
export const PARTS = [['음악', '어떤 음악을 치고 싶으세요?', '여러 개 골라도 됩니다'], ['예산', '모두 합쳐 얼마까지 쓸까요?', '기타와 연습 장비, 부속품까지 합한 금액'], ['기타', '어떤 기타를 찾으세요?', '모르면 그대로 두세요'], ['연습', '어디서 연습하세요?', '필요한 장비가 달라집니다']] as const
type Props = { s: Session; put: (x: Partial<Session>) => void; data: Data; server: boolean }
/** 조건 한 묶음. 입력 화면과 확정 화면의 고치기 창에서 함께 쓴다 */
export function Part({ n, s, put, data, server }: Props & { n: number }) {
  const c = s.cond, set = (x: Partial<Cond>) => put({ cond: { ...c, ...x } }), none = c.areas.filter(a => !data.stores.some(v => v.area === a))
  if (n === 0) return <><fieldset><legend>좋아하는 음악</legend><Cards<string> name="music" all={MUSIC.map(m => [m, m])} on={c.music} pick={music => set({ music })} /></fieldset>
    <fieldset><legend>하고 싶은 연주</legend><Cards name="play" hint={HOW} all={entries(PLAY)} on={c.play} pick={play => set({ play })} /></fieldset>
    <label className="field">따라 하고 싶은 뮤지션이나 곡 (선택)<input type="text" maxLength={120} value={c.artists} onChange={e => set({ artists: e.target.value })} /></label>
    {c.artists.trim() && <fieldset><legend>그 음악의 무엇이 좋으세요?</legend><p className="hint">이름만 보고 기타를 정하지 않습니다. 같은 기타를 사도 같은 소리가 난다는 보장은 없습니다.</p><Chips<Liked> name="liked" all={entries(LIKED)} on={c.liked} pick={liked => set({ liked })} /></fieldset>}</>
  if (n === 1) return <><Budget text={s.budgetText} amount={c.budget} set={(budgetText, budget) => put({ budgetText, cond: { ...c, budget } })} />
    <fieldset><legend>이미 가지고 있는 것</legend><p className="hint">고른 것은 비용에 더하지 않습니다.</p><Chips name="owned" all={entries(KIND)} on={c.owned} pick={owned => set({ owned })} /></fieldset>
    <fieldset><legend>함께 살 것 (선택)</legend><p className="hint">꼭 사야 하는 것은 아닙니다. 고른 것만 소계에 더합니다.</p><Chips<Kind> name="buy" hint={Object.fromEntries(EXTRAS.map(k => [k, advice(k, c)]))} all={EXTRAS.filter(k => !c.owned.includes(k)).map(k => [k, KIND[k]])} on={c.buy} pick={buy => set({ buy })} /></fieldset></>
  if (n === 2) return <><fieldset><legend>종류</legend><Cards name="type" one hint={{ electric: '소리를 내려면 연습 장비가 필요함', acoustic: '꺼내서 바로 칠 수 있음', any: '둘 다 비교' }} all={entries(TYPE)} on={[c.type]} pick={([type]) => set({ type: type! })} /></fieldset>
    <fieldset><legend>어느 손으로 칠까요</legend><Cards<Hand | 'ask'> name="hand" one all={[['right', '오른손용'], ['left', '왼손용이 필요해요'], ['ask', '상담하고 정할게요']]} on={[c.hand ?? 'ask']} pick={([h]) => set({ hand: h === 'ask' ? null : (h as Hand) })} /></fieldset>
    <fieldset><legend>좋아하는 색 (선택)</legend><Chips<Hue> name="color" all={entries(HUE) } hint={Object.fromEntries(entries(HUE).filter(([k]) => !data.options.some(o => o.hues.includes(k))).map(([k]) => [k, '등록된 색 없음']))} on={c.colors} pick={colors => set({ colors, colorOnly: colors.length ? c.colorOnly : false })} />
      <p className="hint">고르지 않으면 색은 상관없는 것으로 봅니다. 묶음은 찾기 쉽게 나눈 것이고, 후보에는 제조사의 색 이름을 그대로 적습니다.</p>
      {c.colors.length > 0 && <Cards<'like' | 'only'> name="colorOnly" one hint={{ like: '다른 색도 함께 보여 줌', only: '이 색이 아니면 후보에서 뺌' }} all={[['like', '이 색이면 더 좋아요'], ['only', '이 색만 볼래요']]} on={[c.colorOnly ? 'only' : 'like']} pick={([v]) => set({ colorOnly: v === 'only' })} />}</fieldset>
    <fieldset><legend>좋아하는 브랜드 (선택)</legend><Chips<string> name="brand" all={brandsWith(data).map(b => [b.id, `${b.ko} ${b.name}`])} on={c.brands} pick={brands => set({ brands })} /><p className="hint">모델 자료를 등록한 브랜드만 고를 수 있습니다. 고르면 먼저 보여 주고, 다른 브랜드도 함께 비교합니다. <a href="#brands">브랜드와 색상 둘러보기</a></p></fieldset></>
  return <><fieldset><legend>연습할 곳</legend><Cards<Env> name="env" one hint={{ quiet: '밤이나 공동주택' }} all={entries(ENV).map(([k, v]) => [k, v.split(' (')[0]!])} on={c.env ? [c.env] : []} pick={([env]) => set({ env: env! })} /></fieldset>
    {c.type !== 'acoustic' && <fieldset><legend>일렉 소리는 어떻게 들을까요</legend><p className="hint">고른 방법에 필요한 장비만 예산에 넣습니다.</p><Cards<Route> name="route" one all={entries(ROUTE)} on={[c.route]} pick={([route]) => set({ route: route! })} /></fieldset>}
    <details className="more" open={server || c.areas.length > 0}><summary>더 알려 주기 (선택)</summary><div className="parts">
      <fieldset><legend>갈 수 있는 곳</legend><Chips<AreaId> name="area" all={entries(AREA)} on={c.areas} pick={areas => set({ areas })} />
        {none.length > 0 && <p className="hint">{none.map(a => AREA[a]).join(' / ')}에는 등록된 매장이 없습니다. 이 권역만 고르면 후보를 내지 않습니다. 지금 볼 수 있는 곳은 {data.stores.map(v => `${v.name}(${v.district}, ${v.station})`).join(', ')}입니다.</p>}</fieldset>
      <fieldset><legend>셋업</legend><p className="hint">줄 높이와 음을 맞추는 일입니다. 처음 칠 때 손이 덜 아픈지에 영향을 줍니다.</p><Chips<'y' | 'n'> name="setup" one all={[['y', '셋업 비용도 알아볼래요'], ['n', '이번에는 빼 주세요']]} on={[c.setup ? 'y' : 'n']} pick={([v]) => set({ setup: v === 'y' })} /></fieldset>
      <label className="field">더 하고 싶은 말<small>{server ? 'AI가 읽고 조건을 정리합니다. 이름이나 연락처는 적지 마세요.' : '지금은 AI 없이 직접 고르는 방식으로 진행합니다.'}</small><textarea maxLength={600} value={s.text} onChange={e => put({ text: e.target.value })} /></label></div></details></>
}
export function Input({ next, ...p }: Props & { next: () => void }) {
  const [n, setN] = useState(0), money = parseMoney(p.s.budgetText), bad = !money.ok && money.why !== 'empty', last = n === PARTS.length - 1, [, title, say] = PARTS[n]!
  return <div className="split"><Page id={'input' + n} art="a1" say={say} title={title} lead={<div className="tabs" role="group" aria-label="조건 묶음">{PARTS.map(([label], i) => <button key={label} type="button" aria-current={i === n ? 'true' : undefined} onClick={() => setN(i)}>{label}</button>)}</div>}>
    <div className="parts"><Part n={n} {...p} /></div>
    <div className="next">{bad && n !== 1 && <p className="bad">예산 금액을 먼저 확인해 주세요.</p>}<div>{n > 0 && <button type="button" className="btn line" onClick={() => setN(n - 1)}>이전</button>}
      {last ? <button type="button" className="btn wide" disabled={bad} onClick={next}>조건 정리하기</button> : <button type="button" className="btn wide" disabled={bad && n === 1} onClick={() => setN(n + 1)}>다음: {PARTS[n + 1]![0]}</button>}</div></div>
  </Page></div>
}
