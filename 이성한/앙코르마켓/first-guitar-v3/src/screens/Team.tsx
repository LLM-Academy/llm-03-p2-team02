import { useEffect, useState } from 'react'
import type { Data, Offer, Photo, StateKey, Via } from '../types.ts'
import { Fail, bring, logs, photoSrc, save, type Log, type Server } from '../api.ts'
import { parseMoney } from '../logic/money.ts'
import { APP, apply, open as openFile, pack, row as ledgerRow, split, type Applied, type Row as LedgerRow } from '../logic/ledger.ts'
import { KINDS, PRICE, SALE, SHIP, fieldsOf, proofOf, reviewed, seenOf, sign, sourceOf, type Item, type Kinds } from '../logic/review.ts'
import { day, stateOf } from '../logic/state.ts'
import { STATE, won } from '../logic/words.ts'
import { Chips, Page } from '../bits.tsx'
import { fits } from '../saved.ts'
import { AddPhoto } from './AddPhoto.tsx'
import { Credit } from './Color.tsx'

type Mark = (ticks: Record<string, string>, wrong: Record<string, string>, lack: Record<string, string>) => Promise<boolean>
/** 저장된 값과 원문의 글을 나란히 두고 하나씩 짚는다. 짚은 것만 저장하고, 한꺼번에 끝내는 버튼은 두지 않는다 */
function Row({ k, item, name, by, off, mark, undo }: { k: Kinds; item: Item; name: string; by: string; off: boolean; mark: Mark; undo: (() => void) | null }) {
  const [ticks, setTicks] = useState<Record<string, string>>({}), [wrong, setWrong] = useState<Record<string, string>>({}), [lack, setLack] = useState<Record<string, string>>({}), [opened, setOpened] = useState<string[]>([]), main = sourceOf(k, item), f = fieldsOf(k, item), done = reviewed(k, item), old = seenOf(k, item), bad = Object.keys(item.review?.wrong ?? {}).length, thin = Object.keys(item.review?.lack ?? {}).length
  const open = (src: string) => setOpened(o => [...o, src]), n = f.filter(x => old.includes(x.key) || ticks[x.key]).length, news = Object.keys(ticks).length + [...Object.values(wrong), ...Object.values(lack)].filter(v => v.trim()).length, empty = [...Object.values(wrong), ...Object.values(lack)].some(v => !v.trim())
  return <article aria-label={name}><div><b>{name}</b><p className={done ? 'read' : bad || thin ? 'bad' : 'hint'}>{done ? `${item.review!.by}, ${day(item.review!.at)} 대조 끝남` : !main ? '원문을 찾지 못해 대조할 수 없음' : `${old.length}/${f.length} 확인${bad ? `, 원문과 다른 것 ${bad}개` : ''}${thin ? `, 원문이 부족한 것 ${thin}개` : ''}${item.review ? ` (${item.review.by})` : ''}`}</p></div>
    {main && <details><summary>{done ? '대조한 내용 보기' : '원문과 맞춰 보기'}</summary><div className="stack">
      <ul className="pair">{f.map(x => { const p = proofOf(item, x.key), src = p?.src ?? main, seen = old.includes(x.key), on = seen || !!ticks[x.key], no = x.key in wrong, short = x.key in lack, was = item.review?.wrong?.[x.key], few = item.review?.lack?.[x.key], can = opened.includes(src)
        return <li key={x.key} className={no || was || short || few ? 'bad2' : on ? 'yes' : ''}><b>{x.label}</b><div className="two2"><div><small>저장된 값</small><b>{x.value}</b></div><div><small>원문에서 옮긴 글</small>{p?.quote ? `「${p.quote}」` : '옮겨 둔 글이 없습니다. 원문에서 직접 찾아 주세요.'}{p && <small>{day(p.at)}, {p.by}</small>}</div></div>
          {was && !no && !ticks[x.key] && <p className="bad">원문과 다름: {was}</p>}{few && !short && !ticks[x.key] && <p className="bad">원문 부족: {few}</p>}
          <div className="row"><a className="btn line small" href={src} target="_blank" rel="noreferrer" onClick={() => open(src)}>원문 열기</a>
            {seen ? <span className="read">확인함 {item.review?.ticks?.[x.key] ? day(item.review.ticks[x.key]!) : ''}</span> : <><label className="tick"><input type="checkbox" disabled={!can || no || short} checked={!!ticks[x.key]} onChange={() => setTicks(({ [x.key]: had, ...t }) => (had ? t : { ...t, [x.key]: new Date().toISOString() }))} />원문과 같음</label>
              <button type="button" className="link" disabled={!can || short || !!ticks[x.key]} aria-expanded={no} onClick={() => setWrong(({ [x.key]: had, ...w }) => (had !== undefined ? w : { ...w, [x.key]: '' }))}>{no ? '다름 취소' : '달라요'}</button>
              <button type="button" className="link" disabled={!can || no || !!ticks[x.key]} aria-expanded={short} onClick={() => setLack(({ [x.key]: had, ...w }) => (had !== undefined ? w : { ...w, [x.key]: '' }))}>{short ? '부족 취소' : '원문 부족'}</button></>}</div>
          {no && <label className="field full">원문에는 무엇이라고 되어 있나요?<input type="text" maxLength={200} value={wrong[x.key]} onChange={e => setWrong({ ...wrong, [x.key]: e.target.value })} /></label>}
          {short && <label className="field full">무엇이 없거나 분명하지 않나요?<input type="text" maxLength={200} value={lack[x.key]} onChange={e => setLack({ ...lack, [x.key]: e.target.value })} /></label>}</li> })}</ul>
      {!done && <><p className="hint">{!by ? '위에 이름을 적어 주세요.' : !opened.length && !news ? '항목마다 원문을 연 뒤에 짚을 수 있습니다.' : `${n}/${f.length}개를 짚었습니다. 남은 것은 미완료로 둡니다.`}</p>
        <button type="button" className="btn small" disabled={off || !by || !news || empty} onClick={() => void mark(ticks, wrong, lack).then(ok => { if (ok) { setTicks({}); setWrong({}); setLack({}) } })}>짚은 항목 저장</button></>}
      {item.review && undo && <button type="button" className="link" disabled={off} onClick={undo}>대조 취소</button>}</div></details>}</article>
}
/** 팀이 원문과 맞춰 보고 이름을 남기는 곳. 사장님이 매일 쓰는 화면이 아니다 */
export function Team({ data, setData, server, now, rows, setRows, pics, setPics, skipped }: { pics: Photo[]; setPics: (f: (p: Photo[]) => Photo[]) => void; data: Data; setData: (d: Data) => void; server: Server | null; now: number; rows: LedgerRow[]; setRows: (f: (r: LedgerRow[]) => LedgerRow[]) => void; skipped: Applied['skipped'] }) {
  const [who, setWho] = useState(''), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false), [no, setNo] = useState<Applied['skipped']>([]), [hit, setHit] = useState<LedgerRow[]>([]), can = !!server?.team, by = who.trim(), core = data.settings.core
  const why = (e: unknown) => (e instanceof Fail ? e.code === 'changed' ? '다른 곳에서 먼저 고쳤습니다. 새로고침해 주세요.' : e.list.join(' / ') || '저장하지 못했습니다.' : e instanceof Error ? e.message : '저장하지 못했습니다.')
  const put = async (next: Data) => { setBusy(true); setMsg(''); try { setData((await save(next)).data); setMsg('서버의 자료 파일에 저장했습니다.'); return true } catch (e) { setMsg(why(e)); return false } finally { setBusy(false) } }
  const change = (k: Kinds, id: string, f: (x: Item) => Item) => put({ ...data, [k]: (data[k] as Item[]).map(x => x.id === id ? f(x) : x) } as Data)
  const others = (all: LedgerRow[], r: { kind: Kinds; id: string }) => all.filter(x => !(x.kind === r.kind && x.id === r.id))
  const mark = (k: Kinds, x: Item): Mark => async (ticks, wrong, lack) => {
    const next = sign(k, x, by, new Date().toISOString(), ticks, wrong, lack)
    if (can) return change(k, x.id, () => next)
    const r = ledgerRow(k, next), t = apply(data, [r]); if (t.skipped[0]) { setMsg(t.skipped[0].why); return false }
    setRows(a => [...others(a, r), r]); setMsg('이 브라우저에 저장했습니다. 내보내기로 팀에 전해 주세요.'); return true
  }
  const undo = (k: Kinds, x: Item) => (can ? () => void change(k, x.id, i => ({ ...i, review: null })) : rows.some(r => r.kind === k && r.id === x.id) ? () => { setRows(a => others(a, { kind: k, id: x.id })); setMsg('이 브라우저의 대조를 지웠습니다.') } : null)
  const give = () => { const at = new Date().toISOString(), a = document.createElement('a'), u = URL.createObjectURL(new Blob([JSON.stringify(pack(data, at, pics), null, 2)], { type: 'application/json' })); a.href = u; a.download = `첫기타_검수결과_${day(at)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); setMsg('검수 결과를 파일로 내보냈습니다.') }
  const take = async (file: File | undefined) => {
    if (!file) return; setNo([]); setHit([]); setMsg('')
    try { const f = openFile(await file.text()), more = f.photos!.filter(p => p?.id && !data.photos.some(o => o.id === p.id)), base = { ...data, photos: [...data.photos, ...more.map(p => ({ ...p, review: null }))] }, { free, hit, same } = split(base, f.rows)
      if (!can && more.length && !fits('photos', [...pics, ...more])) throw new Error('브라우저에 사진을 저장할 자리가 모자랍니다. 서버 화면에서 가져와 주세요.')
      const r = can ? await bring(free, data, { photos: more }) : apply(base, free); if (can) setData(r.data); else { if (more.length) setPics(p => [...p, ...more]); setRows(a => [...r.used.reduce(others, a), ...r.used]) }
      setNo(r.skipped); setHit(hit); setMsg([`검수 기록 ${r.used.length}건을 가져왔습니다.`, more.length ? `사진 기록 ${more.length}건을 더했습니다.` : '', r.skipped.length ? `${r.skipped.length}건은 받지 않았습니다.` : '', same ? `${same}건은 이미 같은 기록입니다.` : '', hit.length ? `${hit.length}건은 지금 기록과 달라 그대로 두었습니다. 아래에서 골라 주세요.` : '', f.version !== data.settings.version ? `자료 판이 다른 파일입니다 (파일 ${f.version}, 지금 ${data.settings.version}).` : ''].filter(Boolean).join(' ')) } catch (e) { setMsg(why(e)) }
  }
  /** 지금 기록을 가져온 기록으로 바꾼다. 사람이 하나씩 고를 때만 부른다 */
  const swap = async (r: LedgerRow) => { try { const t = can ? await bring([r], data, { replace: true }) : apply(data, [r]); if (t.skipped[0]) { setMsg(t.skipped[0].why); return } if (can) setData(t.data); else setRows(a => [...others(a, r), r]); setHit(h => h.filter(x => x !== r)); setMsg('가져온 기록으로 바꿨습니다.') } catch (e) { setMsg(why(e)) } }
  const addPhoto = async (p: Photo) => { if (can) return put({ ...data, photos: [...data.photos, p] }); if (!fits('photos', [...pics, p])) { setMsg('브라우저에 저장할 자리가 모자랍니다. 서버 화면에서 넣어 주세요.'); return false } setPics(a => [...a, p]); setMsg('사진 기록을 이 브라우저에 저장했습니다. 검수 결과와 함께 내보낼 수 있습니다.'); return true }
  const row = (k: Kinds, x: Item, name: string) => <Row key={x.id + JSON.stringify(fieldsOf(k, x))} k={k} item={x} name={name} by={by} off={busy} mark={mark(k, x)} undo={undo(k, x)} />
  const label = (id: string) => { const m = data.models.find(x => x.id === id); return m ? `${m.brand} ${m.name}` : id }, color = (id: string) => data.options.find(o => o.id === id)
  const offer = (o: Offer) => <div key={o.id} className="full">{row('offers', o, `판매: ${o.title}, ${color(o.optionId)?.name ?? o.color}`)}{can && <Edit o={o} data={data} now={now} off={!by || busy} save={n => void change('offers', o.id, () => n)} by={by} />}</div>
  const option = (id: string) => { const o = color(id); return o && row('options', o, `색상: ${label(o.modelId)}, ${o.name}`) }
  const photos = data.photos.map(p => { const o = color(p.optionId); return <div key={p.id} className="full">{row('photos', p, `사진: ${o ? `${label(o.modelId)}, ${o.name}` : p.optionId}`)}{(p.file || p.image) && p.permission === 'allowed' && <figure className="shot small"><img src={photoSrc(p)} loading="lazy" alt="" /><figcaption><Credit p={p} /></figcaption></figure>}{pics.some(i => i.id === p.id) && <button type="button" className="link" onClick={() => { setPics(a => a.filter(i => i.id !== p.id)); setRows(a => others(a, { kind: 'photos', id: p.id })) }}>이 브라우저에 더한 사진 지우기</button>}</div> })
  const first = data.offers.filter(o => core.offers.includes(o.id)), main: [Kinds, Item][] = [...data.models.filter(m => core.models.includes(m.id)).map(m => ['models', m] as [Kinds, Item]), ...data.options.filter(o => first.some(x => x.optionId === o.id)).map(o => ['options', o] as [Kinds, Item]), ...first.map(o => ['offers', o] as [Kinds, Item]), ...data.stores.map(s => ['stores', s] as [Kinds, Item])], n = main.filter(([k, x]) => reviewed(k, x)).length, left = [...skipped, ...no]
  return <Page id="team" narrow say="손님에게 보이기 전에 사람이 맞춰 보는 곳" title={<>팀 자료 확인</>}><div className="team stack">
    <p className="note">{can ? '서버를 켠 컴퓨터입니다. 저장하면 data 폴더의 자료 파일에 바로 남습니다.' : '지금은 이 브라우저에만 저장됩니다. 다른 사람과 합치려면 내보낸 파일을 서버를 켠 컴퓨터에서 가져오세요.'} 여기 기록은 팀이 원문과 맞춰 본 것이며, 매장의 공식 확인이 아닙니다.<small>화면 {APP}, 자료 판 {data.settings.version}</small></p>
    <label className="field">확인하는 사람<small>직접 원문을 본 팀원의 이름. 공개 저장소에 올라가니 별명도 됩니다</small><input type="text" maxLength={20} value={who} onChange={e => setWho(e.target.value)} /></label>
    <div className="row"><button type="button" className="btn line" disabled={!pics.length && !KINDS.some(k => (data[k] as Item[]).some(x => x.review))} onClick={give}>검수 결과 내보내기</button><label className="btn line file">검수 결과 가져오기<input type="file" accept="application/json,.json" onChange={e => { void take(e.target.files?.[0]); e.target.value = '' }} /></label></div>
    <p role="status" className="read">{msg}</p>
    {hit.length > 0 && <section className="stack full clashes"><h2>지금 기록과 다른 것 {hit.length}건</h2><ul className="pair">{hit.map(r => { const x = (data[r.kind] as Item[]).find(i => i.id === r.id)!, say = (v: LedgerRow['review']) => `${v.by}, ${day(v.at)}, 같음 ${Object.keys(v.seen ?? {}).length} / 다름 ${Object.keys(v.wrong ?? {}).length} / 부족 ${Object.keys(v.lack ?? {}).length}`; return <li key={r.kind + r.id}><b>{r.id}</b><div className="two2"><div><small>지금 기록</small>{x.review ? say(x.review) : '없음'}</div><div><small>가져온 기록</small>{say(r.review)}</div></div><div className="row"><button type="button" className="btn line small" onClick={() => setHit(h => h.filter(i => i !== r))}>지금 기록 두기</button><button type="button" className="btn line small" onClick={() => void swap(r)}>가져온 기록으로 바꾸기</button></div></li> })}</ul></section>}
    {left.length > 0 && <details open><summary>쓰지 않은 검수 기록 {left.length}건</summary><ul className="why no">{left.map((x, i) => <li key={i}>{x.id}<small>{x.why}</small></li>)}</ul></details>}
    <h2>먼저 맞춰 볼 것 {n}/{main.length}</h2><p className="hint">기타 한 종의 모델, 색상, 판매 조건을 모두 맞추면 그 기타가 정식 후보로 나옵니다. 모두 할 필요는 없습니다. 일부만 짚고 저장해도 됩니다.</p>
    {data.models.filter(m => core.models.includes(m.id)).map(m => <section key={m.id} className="stack full"><h3>{m.name}</h3>{row('models', m, `모델: ${m.brand} ${m.name}`)}{first.filter(o => o.modelId === m.id).map(o => <div key={o.id} className="full">{option(o.optionId)}{offer(o)}</div>)}</section>)}
    <section className="stack full"><h3>매장</h3>{data.stores.map(s => row('stores', s, s.name))}</section>
    <section className="stack full"><h3>사진</h3><p className="hint">사용 허락과 모델, 색상, 방향이 모두 맞는 사진만 손님에게 보입니다. 허락을 확인하지 못한 사진은 원문 주소만 적혀 있습니다.</p><AddPhoto data={data} by={by} off={busy} add={addPhoto} />{photos}</section>
    <section className="stack full"><h3>부속품과 장비</h3><p className="hint">비용에 들어가는 것만 맞추면 됩니다. 남아 있으면 「확인할 비용」으로 표시됩니다.</p>{data.gear.map(g => row('gear', g, g.name))}</section>
    <Logs on={can} />
    <details><summary>브랜드 {data.brands.length}개</summary><div className="stack"><p className="hint">쇼핑몰에 이름이 있다는 기록입니다. 지금 판다거나 부산 매장에 있다는 뜻이 아닙니다. 모델 자료가 없으면 후보로 나오지 않습니다.</p>{data.brands.map(b => row('brands', b, `브랜드: ${b.name}, 등록한 모델 ${data.models.filter(m => m.brandId === b.id).length}개`))}</div></details>
    <details><summary>나머지 모델, 색상, 판매 조건</summary><div className="stack">{data.models.filter(m => !core.models.includes(m.id)).map(m => row('models', m, `모델: ${m.brand} ${m.name}`))}{data.options.filter(o => !first.some(x => x.optionId === o.id)).map(o => <div key={o.id} className="full">{option(o.id)}</div>)}{data.offers.filter(o => !core.offers.includes(o.id)).map(offer)}</div></details>
  </div></Page>
}
function Edit({ o, data, now, off, save, by }: { o: Offer; data: Data; now: number; off: boolean; save: (o: Offer) => void; by: string }) {
  const [p, setP] = useState(''), [k, setK] = useState<StateKey>('storeStock'), [v, setV] = useState<'yes' | 'no'>('yes'), [w, setW] = useState(''), m = parseMoney(p), at = new Date(now).toISOString(), online = { at, by, via: 'online' as const, src: o.url }
  const via: Via = k === 'onSale' ? 'online' : 'store'
  /** 사람이 원문을 다시 보고 고친 값이라, 이미 마친 대조에도 새 값을 적는다 */
  const proof = (key: string, quote: string) => ({ ...o.proof, [key]: { src: o.url, quote, at, by } })
  const said = (s: string) => `옵션 「${o.color}」 ${s}`, seen = (key: string, value: string) => (reviewed('offers', o) ? { ...o.review!, seen: { ...o.review!.seen, [key]: value }, ticks: { ...o.review!.ticks, [key]: at } } : null)
  return <details><summary>가격과 상태 고치기</summary><div className="stack">
    <p className="hint">{(Object.keys(STATE) as StateKey[]).map(s => `${STATE[s]}: ${stateOf(s, o.states[s], data.settings, now).text}`).join(' / ')} / 출고: {SHIP(o)}</p>
    <label className="field">다시 확인한 온라인 가격<input type="text" value={p} placeholder="예: 212,500원" onChange={e => setP(e.target.value)} /></label>{p && !m.ok && <p className="bad">단위까지 적어 주세요.</p>}
    <button type="button" className="btn line small" disabled={off || !m.ok} onClick={() => m.ok && save({ ...o, price: { amount: m.amount, check: online }, review: seen('price', PRICE({ ...o, price: { amount: m.amount, check: online } })), proof: proof('price', said(won(m.amount))) })}>오늘 가격으로 저장</button>
    <div className="row">{(['now', 'wait'] as const).map(s => { const n: Offer = { ...o, ship: { value: s, check: online } }; return <button key={s} type="button" className="btn line small" disabled={off} onClick={() => save({ ...n, review: seen('ship', SHIP(n)), proof: proof('ship', SHIP(n)) })}>{SHIP(n)}로 저장</button> })}</div>
    <Chips<StateKey> name={o.id + 'k'} one all={Object.entries(STATE) as [StateKey, string][]} on={[k]} pick={([x]) => setK(x!)} /><Chips<'yes' | 'no'> name={o.id + 'v'} one all={[['yes', '네'], ['no', '아니요']]} on={[v]} pick={([x]) => setV(x!)} />
    {via === 'store' && <label className="field">답해 준 매장 사람<small>매장이 직접 확인해 준 것만 적습니다. 이름 대신 역할을 적으세요</small><input type="text" maxLength={30} value={w} onChange={e => setW(e.target.value)} /></label>}
    <button type="button" className="btn line small" disabled={off || (via === 'store' && !w.trim())} onClick={() => { const f = { value: v, check: via === 'store' ? { at, by: `${w.trim()} (매장), 기록 ${by}`, via, src: null } : online }; save({ ...o, states: { ...o.states, [k]: f }, review: k === 'onSale' ? seen('sale', SALE(f)) : o.review, ...(k === 'onSale' ? { proof: proof('sale', said(SALE(f))) } : {}) }) }}>상태 저장</button></div></details>
}
/** AI 호출과 사람의 수정을 팀이 검토하는 곳. 손님 화면에는 나오지 않는다 */
function Logs({ on }: { on: boolean }) {
  const [l, setL] = useState<Log | null>(null); useEffect(() => { if (on) void logs().then(setL).catch(() => undefined) }, [on])
  const at = (t: string) => new Date(t).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' })
  return <section className="stack full"><h2>AI 실행 기록</h2>{!l ? <p className="hint">서버를 켠 컴퓨터에서 보입니다.</p> : <><p className={l.real ? 'read' : 'hint'}>{l.mock ? '점검용 서버의 가짜 응답 기록입니다. 실제 AI 기록이 아닙니다.' : `실제 AI 성공 ${l.real}건, 실제 AI 실패 ${l.failed}건.`}</p>
    {l.rows.map((r, i) => <details key={i}><summary>{at(r.at)} {r.title}</summary><dl className="spec">{r.lines.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></details>)}</>}</section>
}
