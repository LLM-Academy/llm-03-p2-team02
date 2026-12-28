import { useState } from 'react'
import type { Data, Hue, Model, Option } from '../types.ts'
import { bodies, brandsWith, soldOut } from '../logic/pick.ts'
import { proofOf, reviewed } from '../logic/review.ts'
import { day, priceNow, stateOf } from '../logic/state.ts'
import { CATALOG, HAND, HUE, TYPE, won } from '../logic/words.ts'
import { Cards, Page, entries } from '../bits.tsx'
import type { Cond } from '../types.ts'
import { Finish, Shot } from './Color.tsx'
import { Src } from './Results.tsx'

/** 모델 하나를 색상별로 본다. 제조사 색과 매장이 파는 색을 한 목록에 두되 상태를 나눠 적는다 */
function One({ m, hues, data, now, use }: { m: Model; hues: Hue[]; data: Data; now: number; use: (m: Model, o: Option) => void }) {
  const all = data.options.filter(o => o.modelId === m.id), hit = all.filter(o => !hues.length || o.hues.some(h => hues.includes(h))), offersOf = (o: Option) => data.offers.filter(f => f.optionId === o.id).sort((a, b) => Number(a.pack) - Number(b.pack))
  const [id, setId] = useState<string | null>(null), option = hit.find(o => o.id === id) ?? hit.find(o => offersOf(o).some(f => !soldOut(f))) ?? hit[0]
  if (!option) return null
  const sale = offersOf(option), first = sale.find(f => !soldOut(f)) ?? sale[0] ?? null, st = (k: 'onSale' | 'storeStock' | 'demoReady') => (first ? stateOf(k, first.states[k], data.settings, now) : null)
  const checked = reviewed('models', m) && reviewed('options', option) && !!first && reviewed('offers', first)
  return <article className="look tour" aria-label={`${m.brand} ${m.name}`}>
    <div className="lookpic"><Shot x={{ model: m, option, offer: first }} data={data} preview />{!checked && <span className="mark">팀 대조 전</span>}</div>
    <div className="id"><h2>{m.name}</h2><p className="hint">{m.brand}, {TYPE[m.type]}, {HAND[m.hand]}{m.pickups ? `, 픽업 ${m.pickups}` : ''}</p></div>
    <fieldset className="colors"><legend>색상</legend><div className="opts">{hit.map(o => { const s = offersOf(o), f = s.find(i => !soldOut(i)) ?? s[0], p = f && priceNow(f, now).amount; return <label key={o.id} className="chip"><input type="radio" name={'tour-' + m.id} checked={o === option} onChange={() => setId(o.id)} /><span><b>{o.name}</b><small>{!f ? '카탈로그 참고, 매장 문의' : soldOut(f) ? '온라인 품절' : p ? won(p) : '가격 확인 필요'}</small></span></label> })}</div></fieldset>
    <div className="sum"><span>{!first ? '온라인가' : `온라인가 (${first.pack ? '패키지' : '기타만'})${soldOut(first) ? ', 품절 전 가격' : ''}`}</span><strong className={first && soldOut(first) ? 'past-price' : ''}>{first && priceNow(first, now).amount ? won(priceNow(first, now).amount!) : '판매 확인 없음'}</strong><p><Finish o={option} />{sale.length > 1 && sale.map(f => <small key={f.id}>{f.title}: {priceNow(f, now).amount ? won(priceNow(f, now).amount!) : '가격 확인 필요'}</small>)}</p></div>
    <dl className="spec stages">
      <div><dt>제조사 목록</dt><dd className={option.maker === 'yes' ? '' : 'un'}><b>{option.maker === 'yes' ? '색상 있음' : option.maker === 'no' ? '이 이름은 없음' : '확인 안 됨'}</b><Src p={proofOf(option, 'maker')} link /></dd></div>
      <div><dt>온라인 판매</dt><dd className={st('onSale')?.sure ? '' : 'un'}><b>{st('onSale')?.text ?? '등록된 판매 페이지에 없음'}</b>{first && <small><a href={first.url} target="_blank" rel="noreferrer">판매 페이지</a></small>}</dd></div>
      <div><dt>팀 대조</dt><dd className={checked ? '' : 'un'}><b>{checked ? '끝남' : '아직'}</b></dd></div>
      <div><dt>부산 재고</dt><dd className={st('storeStock')?.sure ? '' : 'un'}><b>{st('storeStock')?.text ?? '매장에 확인 필요'}</b></dd></div>
      <div><dt>시연 준비</dt><dd className={st('demoReady')?.sure ? '' : 'un'}><b>{st('demoReady')?.text ?? '매장에 확인 필요'}</b></dd></div></dl>
    <button type="button" className="btn wide" onClick={() => use(m, option)}>이 브랜드와 색으로 조건 넣기</button></article>
}
/** 브랜드에서 모델, 색상으로 내려가며 본다. 이름만 있는 브랜드는 따로 두고 추천에 쓰지 않는다 */
export function Brands({ data, now, use }: { data: Data; now: number; use: (x: Partial<Cond>) => void }) {
  const [b, setB] = useState('all'), [t, setT] = useState<'any' | 'electric' | 'acoustic'>('any'), [hues, setHues] = useState<Hue[]>([]), [q, setQ] = useState(''), [long, setLong] = useState(false), full = brandsWith(data), names = new Set(full.map(x => x.name.toLowerCase())), src = data.catalog.source
  const models = data.models.filter(m => (b === 'all' || m.brandId === b) && (t === 'any' || m.type === t) && data.options.some(o => o.modelId === m.id && (!hues.length || o.hues.some(h => hues.includes(h)))))
  const index = bodies(data).filter(x => !names.has(x.name.toLowerCase())), more = data.brands.filter(x => !full.includes(x) && !index.some(i => i.name.toLowerCase() === x.name.toLowerCase())), key = q.trim().toLowerCase(), found = index.filter(x => !key || x.name.toLowerCase().includes(key) || x.ko.includes(key) || x.rows.some(r => r.raw.toLowerCase().includes(key)))
  const rest = entries(CATALOG).filter(([k]) => k !== 'guitar').map(([k, label]) => ({ k, label, rows: data.catalog.rows.filter(r => r.kind === k) })).filter(g => g.rows.length)
  const count = (id: string) => { const m = data.models.filter(x => x.brandId === id), f = data.offers.filter(o => m.some(x => x.id === o.modelId)), sure = (k: 'storeStock' | 'demoReady') => f.filter(o => o.states[k].value === 'yes' && o.states[k].check?.via === 'store' && stateOf(k, o.states[k], data.settings, now).sure).length; return [['색인에 이름', data.catalog.rows.some(r => r.brandId === id) ? '있음' : '없음'], ['판매 페이지 옵션', `${f.length}개`], ['팀이 대조한 모델', `${m.filter(x => reviewed('models', x)).length}/${m.length}`], ['매장이 확인한 재고', `${sure('storeStock')}개`], ['시연 준비 확인', `${sure('demoReady')}개`]] as const }
  return <Page id="brands" art="a3" say="등록한 자료를 색상까지 둘러보는 곳" title={<>브랜드와 색상</>}>
    <div className="parts filters"><fieldset><legend>브랜드</legend><Cards<string> name="tb" one all={[['all', '모두'], ...full.map(x => [x.id, `${x.ko} ${x.name}`] as [string, string])]} hint={Object.fromEntries(full.map(x => [x.id, `모델 ${data.models.filter(m => m.brandId === x.id).length}종`]))} on={[b]} pick={([v]) => setB(v!)} /></fieldset>
      <fieldset><legend>종류</legend><Cards<'any' | 'electric' | 'acoustic'> name="tt" one all={[['any', '모두'], ['electric', TYPE.electric], ['acoustic', TYPE.acoustic]]} on={[t]} pick={([v]) => setT(v!)} /></fieldset>
      <fieldset><legend>색 계열</legend><Cards<Hue> name="th" all={entries(HUE)} on={hues} pick={setHues} /></fieldset></div>
    {b !== 'all' && <dl className="spec stages">{count(b).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
    <h2>모델 {models.length}종</h2>
    {models.length ? <div className="looks">{(long ? models : models.slice(0, 3)).map(m => <One key={m.id} m={m} hues={hues} data={data} now={now} use={(x, o) => use({ type: x.type, hand: x.hand, brands: [x.brandId], colors: o.hues, colorOnly: false })} />)}</div> : <p className="note">고른 조건에 맞는 모델이 등록되어 있지 않습니다.</p>}
    {!long && models.length > 3 && <button type="button" className="btn line" onClick={() => setLong(true)}>모델 {models.length - 3}종 더 보기</button>}
    <section className="stack full"><h2>브랜드 자료만 있음 {index.length + more.length}개</h2><p className="hint">모델 자료가 없어 추천에 나오지 않습니다. {src.name}의 분류 이름을 옮긴 것이고, 지난 상품이나 빈 분류가 섞여 있을 수 있습니다. 지금 판다는 뜻이 아닙니다. <a href={src.url} target="_blank" rel="noreferrer">원문</a> ({day(src.at)})</p>
      <label className="field full">브랜드 찾기<input type="text" value={q} maxLength={40} onChange={e => setQ(e.target.value)} /></label>
      <ul className="index">{found.map(x => <li key={x.name}><b>{x.name}</b><small>{[x.ko, ...x.rows.filter(r => r.raw !== x.name).map(r => `원문 표기 ${r.raw}`), ...new Set(x.rows.map(r => r.note).filter(Boolean))].filter(Boolean).join('. ')}</small></li>)}{!key && more.map(x => <li key={x.id}><b>{x.name}</b><small>{x.listing}</small></li>)}</ul>{!found.length && <p className="hint">색인에 없는 이름입니다.</p>}</section>
    <details><summary>기타 본체가 아닌 이름 {rest.reduce((s, g) => s + g.rows.length, 0)}개</summary><div className="stack"><p className="hint">베이스는 원문의 분류이고, 나머지는 AI가 나눈 초안이라 틀릴 수 있습니다.</p>{rest.map(g => <div key={g.k}><h3>{g.label} {g.rows.length}</h3><p className="hint">{g.rows.map(r => r.raw).join(', ')}</p></div>)}</div></details>
  </Page>
}
