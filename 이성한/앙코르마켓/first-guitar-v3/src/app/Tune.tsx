import type { AreaId, Cond, Data, Env, Hand, Hue, Kind, Liked, Route } from '../types.ts'
import { Chips, entries } from '../bits.tsx'
import { EXTRAS, advice } from '../logic/budget.ts'
import { clashes } from '../logic/clash.ts'
import { parseMoney } from '../logic/money.ts'
import { brandsWith } from '../logic/pick.ts'
import { AREA, ENV, HUE, KIND, LIKED, MUSIC, PLAY, ROUTE, TYPE, won } from '../logic/words.ts'
import { Head, LINES } from './Head.tsx'
import { Knob } from './Knob.tsx'
import { Strings } from './Strings.tsx'
import { short, type Kept } from './store.ts'
import { pluck } from './sound.ts'

const HOW = { strum: '여러 줄을 한꺼번에', finger: '한 줄씩 뜯으며', clean: '짧게 끊는 박자', drive: '굵고 찌그러진 소리', lead: '한 음씩 앞으로' }
const NEED: Record<Route, string> = { amp: '앰프, 케이블이 필요함', headphone: '헤드폰 앰프, 헤드폰이 필요함', interface: '오디오 인터페이스, 케이블, 헤드폰이 필요함', store: '장비 비용은 아직 더하지 않음' }
type P = { k: Kept; put: (x: Partial<Kept>) => void; data: Data }
/** 부딪히는 조건이 어느 줄의 일인지. 웹 판의 네 묶음을 여섯 줄로 옮긴다 */
export const lineOf = (part: number) => [0, 1, 2, 4][part]!

function Budget({ k, put }: P) {
  const c = k.cond, m = parseMoney(k.budgetText), set = (t: string) => { const r = parseMoney(t); put({ budgetText: t, cond: { ...c, budget: r.ok ? r.amount : null } }) }
  return <><Knob value={c.budget} set={n => set(won(n))} />
    <div className="quick">{[30, 40, 60].map(n => <button key={n} type="button" className="btn line" aria-pressed={c.budget === n * 10000} onClick={() => set(won(n * 10000))}>{n}만원</button>)}</div>
    <label className="field">직접 적기<input type="text" value={k.budgetText} maxLength={30} placeholder="예: 40만원" onChange={e => set(e.target.value)} /></label>
    {!m.ok && m.why !== 'empty' && <div className="stack" role="status"><p className="bad">{{ unit: '단위를 확인해 주세요. 어느 금액인가요?', range: '넘지 않을 금액 하나를 정해 주세요.', small: '만원보다 큰 금액을 적어 주세요.', unreadable: '「40만원」처럼 적어 주세요.' }[m.why]}</p>{m.choices.length > 0 && <div className="row">{m.choices.map(n => <button type="button" key={n} className="btn" onClick={() => set(won(n))}>{won(n)}</button>)}</div>}</div>}
    <p className="hint">기타와 연습 장비, 부속품까지 합한 금액입니다.</p>
    <fieldset><legend>이미 가진 것</legend><Chips name="owned" all={entries(KIND)} on={c.owned} pick={owned => put({ cond: { ...c, owned } })} /></fieldset>
    <fieldset><legend>함께 살 것</legend><p className="hint">꼭 사야 하는 것은 아닙니다. 고른 것만 더합니다.</p><Chips<Kind> name="buy" hint={Object.fromEntries(EXTRAS.map(x => [x, advice(x, c)]))} all={EXTRAS.filter(x => !c.owned.includes(x)).map(x => [x, KIND[x]])} on={c.buy} pick={buy => put({ cond: { ...c, buy } })} /></fieldset></>
}
function Ask({ n, ...p }: P & { n: number }) {
  const { k, put, data } = p, c = k.cond, set = (x: Partial<Cond>) => put({ cond: { ...c, ...x } })
  if (n === 0) return <><Chips<string> name="music" big all={MUSIC.map(m => [m, m.replace('(funk)', '')])} on={c.music} pick={music => set({ music })} />
    <fieldset><legend>하고 싶은 연주</legend><Chips name="play" hint={HOW} all={entries(PLAY)} on={c.play} pick={play => set({ play })} /></fieldset>
    <label className="field">따라 하고 싶은 뮤지션이나 곡<input type="text" maxLength={120} value={c.artists} placeholder="안 적어도 됩니다" onChange={e => set({ artists: e.target.value })} /></label>
    {c.artists.trim() && <fieldset><legend>그 음악의 무엇이 좋으세요?</legend><p className="hint">이름만 보고 기타를 정하지 않습니다. 매장에 그대로 전합니다.</p><Chips<Liked> name="liked" all={entries(LIKED)} on={c.liked} pick={liked => set({ liked })} /></fieldset>}</>
  if (n === 1) return <Budget {...p} />
  if (n === 2) return <div className="kinds">{([['electric', TYPE.electric, '소리를 들으려면 연습 장비가 필요함'], ['acoustic', '어쿠스틱', '통기타. 꺼내서 바로 칠 수 있음'], ['any', '아직 모르겠어요', '둘 다 비교']] as const).map(([v, name, say]) => <button key={v} type="button" className={'kind ' + v} aria-pressed={c.type === v} onClick={() => { set({ type: v }); if (v !== 'any') [0, 2, 3, 4].forEach((s, i) => pluck(s, { drive: v === 'electric', wait: i * .05 })) }}>{v === 'acoustic' && <i className="hole" aria-hidden="true" />}{v === 'electric' && <i className="axe1" aria-hidden="true" />}<b>{name}</b><small>{say}</small></button>)}<p className="hint">들리는 소리는 앱이 만든 것이고, 후보 기타의 소리가 아닙니다.</p></div>
  if (n === 3) return <><div className="kinds hands">{([['left', '왼손용', '오른손으로 지판을 짚음'], ['right', '오른손용', '왼손으로 지판을 짚음']] as const).map(([v, name, say]) => <button key={v} type="button" className={'kind ' + v} aria-pressed={c.hand === v} onClick={() => set({ hand: v as Hand })}><i className="axe2" aria-hidden="true" /><b>{name}</b><small>{say}</small></button>)}</div>
    <Chips<'ask'> name="hand" one all={[['ask', '매장에서 상담하고 정할게요']]} on={c.hand ? [] : ['ask']} pick={() => set({ hand: null })} /></>
  if (n === 4) return <><Chips<Env> name="env" one all={entries(ENV).map(([v, l]) => [v, l.split(' (')[0]!])} hint={{ quiet: '밤이나 공동주택' }} on={c.env ? [c.env] : []} pick={([env]) => set({ env: env! })} />
    {c.type !== 'acoustic' && <fieldset><legend>일렉 소리는 어떻게 들을까요?</legend><p className="hint">고른 방법에 필요한 장비만 예산에 넣습니다.</p><Chips<Route> name="route" one hint={NEED} all={entries(ROUTE)} on={[c.route]} pick={([route]) => set({ route: route! })} /></fieldset>}
    <fieldset><legend>갈 수 있는 곳</legend><Chips<AreaId> name="area" all={entries(AREA)} on={c.areas} pick={areas => set({ areas })} /><p className="hint">지금 등록된 매장은 {data.stores.map(v => `${v.name}(${v.station})`).join(', ')}뿐입니다. 고르지 않으면 이 매장으로 찾습니다.</p></fieldset>
    <fieldset><legend>셋업</legend><p className="hint">줄 높이와 음을 맞추는 일입니다. 처음 칠 때 손이 덜 아픈지에 영향을 줍니다.</p><Chips<'y' | 'n'> name="setup" one all={[['y', '비용도 알아볼래요'], ['n', '이번에는 빼 주세요']]} on={[c.setup ? 'y' : 'n']} pick={([v]) => set({ setup: v === 'y' })} /></fieldset></>
  return <><div className="picks" role="group" aria-label="색 계열">{entries(HUE).map(([h, name]) => { const on = c.colors.includes(h), none = !data.options.some(o => o.hues.includes(h)); return <button key={h} type="button" aria-pressed={on} onClick={() => { const colors: Hue[] = on ? c.colors.filter(x => x !== h) : [...c.colors, h]; set({ colors, colorOnly: colors.length ? c.colorOnly : false }); pluck(5) }}><i className={'h-' + h} aria-hidden="true" /><b>{name}</b>{none && <small>등록된 색 없음</small>}</button> })}</div>
    <p className="hint">고르지 않으면 색은 상관없는 것으로 봅니다. 찾기 쉽게 나눈 묶음이고, 후보에는 제조사의 색 이름을 적습니다.</p>
    {c.colors.length > 0 && <Chips<'like' | 'only'> name="colorOnly" one hint={{ like: '다른 색도 함께', only: '아니면 후보에서 뺌' }} all={[['like', '이 색이면 더 좋아요'], ['only', '이 색만 볼래요']]} on={[c.colorOnly ? 'only' : 'like']} pick={([v]) => set({ colorOnly: v === 'only' })} />}
    <fieldset><legend>좋아하는 브랜드</legend><Chips<string> name="brand" all={brandsWith(data).map(b => [b.id, `${b.ko} ${b.name}`])} on={c.brands} pick={brands => set({ brands })} /><p className="hint">고르면 먼저 보여 주고, 다른 브랜드도 함께 비교합니다.</p></fieldset></>
}
/** n이 6이면 여섯 줄을 한 번에 확인하는 화면 */
export function Tune({ n, go, k, put, data, find, gate }: P & { n: number; go: (n: number) => void; find: () => void; /** 사람이 대조한 후보가 없어 미리보기만 되는가 */ gate: boolean }) {
  const c = k.cond, clash = clashes(c), bad = clash.map(x => lineOf(x.part)), say = short(c), m = parseMoney(k.budgetText), stuck = !m.ok && m.why !== 'empty', left = LINES.map((_, i) => i).filter(i => !k.tuned.includes(i) || (i === 1 && !c.budget)), dead = [...new Set([...left, ...bad])], ready = !!c.budget
  const next = () => { if (n === 1 && !c.budget) return; put({ tuned: [...new Set([...k.tuned, n])] }); pluck(n, { drive: c.type === 'electric' }); const rest = LINES.map((_, i) => i).filter(i => i !== n && !k.tuned.includes(i)); go(rest.length ? rest.find(i => i > n) ?? rest[0]! : 6) }
  const rest = LINES.filter((_, i) => i !== n && !k.tuned.includes(i)).length
  return <div className={'tune' + (n > 5 ? ' check' : '')}>
    <section className="deck"><Head on={n} tuned={k.tuned.filter(i => i !== 1 || c.budget)} bad={bad} say={say} pick={i => { pluck(i, { flat: !k.tuned.includes(i) }); go(i) }} />
      {n < 6 ? <div className="q"><p>{6 - n}번 줄</p><h1 tabIndex={-1}>{LINES[n]![1]}</h1></div> : <div className="q"><p>{bad.length ? '음이 부딪힙니다' : left.length ? '아직 늘어진 줄이 있어요' : '조율 끝'}</p><h1 tabIndex={-1}>{!ready ? '예산 줄부터 맞춰 주세요' : bad.length ? '이대로 칠까요?' : '줄을 쓸어 보세요'}</h1></div>}</section>
    {n < 6 ? <><div className="ask" key={n}><Ask n={n} k={k} put={put} data={data} /></div>
      <div className="foot"><button type="button" className="btn wide" disabled={n === 1 && (!c.budget || stuck)} onClick={next}>{n === 1 && !c.budget ? '금액을 정해 주세요' : rest ? '이 줄 맞추기' : '조율 끝내기'}</button></div></>
      : <><div className="ask">{clash.map(x => <div key={x.text} className="note warn"><p>{x.text}</p><button type="button" className="btn line" onClick={() => go(lineOf(x.part))}>{LINES[lineOf(x.part)]![0]} 줄 다시 맞추기</button></div>)}
        {ready ? <div className="strum"><Strings all={find} drive={c.type === 'electric'} dead={dead} from={.12} to={.88} /><span aria-hidden="true">← 옆으로 한 번에 →</span></div> : <button type="button" className="btn" onClick={() => go(1)}>예산 정하기</button>}
        {gate && ready && <p className="hint">후보 자료는 공식 페이지에서 옮겼지만, 팀이 원문과 맞춰 보기 전입니다. 가격과 구성이 틀릴 수 있습니다.</p>}</div>
        <div className="foot"><button type="button" className="btn wide" disabled={!ready} onClick={find}>{gate ? '대조 전 자료로 후보 보기' : '후보 보기'}</button></div></>}
  </div>
}
