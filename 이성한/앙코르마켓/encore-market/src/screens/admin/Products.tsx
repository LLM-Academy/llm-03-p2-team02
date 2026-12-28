import { useState, type FormEvent } from 'react'
import { Art } from '../../components/Art'
import { Mark, Sheet, Twice } from '../../components/Bits'
import { onStage } from '../../data/lineup'
import { themes } from '../../data/seed'
import { COLORS, KINDS, safeUrl, sellable, STYLES } from '../../logic/recommend'
import { productsCsv } from '../../logic/stats'
import { LOCK_TEXT, type StockPatch } from '../../logic/trial'
import type { Kind, Product, Status } from '../../types'
import type { Encore } from '../../useEncore'
import { Csv, today } from './Parts'

const STATUS: Record<Status, string> = { on: '판매 중', out: '품절', check: '재고 확인 필요' }
/** 저장 공간을 아끼려고 사진을 줄인다 */
export async function shrink(f: Blob): Promise<string> {
  const b = await createImageBitmap(f), k = Math.min(1, 520 / Math.max(b.width, b.height)), c = document.createElement('canvas')
  c.width = Math.round(b.width * k); c.height = Math.round(b.height * k)
  const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .76)
}
const qty = (n: number | null) => (n === null ? '미입력' : `${n}개`)

export function Products({ e, next = false, start }: { e: Encore; next?: boolean; start?: string }) {
  const src = e.source, list = e.raw.filter(p => p.source === src), can = (id: string) => { const p = src === 'demo' ? list.find(x => x.id === id) : e.products.find(x => x.id === id); return !!p && sellable(p) }, shown = list.filter(onStage), rest = list.filter(p => !onStage(p))
  const [form, setForm] = useState<Product | null>(() => e.raw.find(p => p.id === start) ?? null), memo = (id: string) => e.plans.find(m => m.productId === id)?.text, noted = list.filter(p => memo(p.id))
  const lock = !!e.trial && src === 'real'
  const blank = (): Product => ({ id: '', storeId: 'S1', source: src, name: '', kind: 'tote', price: 0, color: '검정', material: '', size: '', use: '', styles: [], themes: [], status: src === 'demo' ? 'on' : 'check', checkedAt: '', buyUrl: '', promo: false, promoReason: '', trialStart: '', startQty: null, nowQty: null, receivedAt: '', story: '' })
  const rows = (l: Product[]) => <ul className="stock">{l.map(p => <li key={p.id} className={can(p.id) ? '' : 'dim'}><Art p={p} /><div><b>{p.name}</b><small>{p.id}, {p.color}, {p.material}</small><small>수량: 시작 {qty(p.startQty)}, 현재 {qty(p.nowQty)}</small>{p.promo && <span className="mark real">판매 촉진 대상</span>}</div>
      <label>가격<input id={'price-' + p.id} type="number" inputMode="numeric" min={100} step={100} defaultValue={p.price} key={p.price} disabled={lock} onBlur={x => { const n = Math.round(+x.target.value); if (n > 0 && n !== p.price) e.saveProduct({ ...p, price: n }); else x.target.value = String(p.price) }} onKeyDown={x => { if (x.key === 'Enter') x.currentTarget.blur() }} /></label>
      <label>판매 상태<select id={'st-' + p.id} value={p.status} onChange={x => e.changeStock(p.id, { status: x.target.value as Status, ...(p.source === 'real' ? { checkedAt: today() } : {}) })}>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <button type="button" className="btn line" aria-label={`${p.name} ${lock ? '재고 고치기' : '고치기'}`} onClick={() => setForm(p)}>{lock ? '재고 고치기' : '고치기'}</button></li>)}</ul>
  return <>
    {next && <section className="noted"><h2>메모를 보고 다음 구성 수정</h2>
      <p>상품을 고쳐서 「넣을 기획전」이나 판매 상태를 바꾸면 고객이 다음에 만드는 조합부터 달라집니다. 새 상품은 아래 「상품 추가」로 넣습니다.</p>
      {noted.length ? <ul>{noted.map(p => <li key={p.id}><div><b>{p.name}</b><p>{memo(p.id)}</p><small>지금 넣은 기획전: {p.themes.map(t => themes.find(x => x.id === t)?.name).join(', ')}</small></div><button type="button" className="btn" aria-label={`${p.name} 구성 고치기`} onClick={() => setForm(p)}>{lock ? '재고 고치기' : '구성 고치기'}</button></li>)}</ul> : <p className="empty">아직 메모가 없습니다. 「반응 확인」에서 상품을 열고 메모를 적어 주세요.</p>}</section>}
    <header className="bar2"><h2>{src === 'demo' ? '시연 상품' : '실제 상품'} {list.length}개</h2><button type="button" className="btn" disabled={lock} onClick={() => setForm(blank())}>상품 추가</button></header>
    <p className="hint">판매 촉진 대상은 분석에서 따로 볼 수 있게 표시할 뿐, 추천 순서에는 쓰지 않습니다.{(list.length < 20 || list.length > 30) && ' 첫 시험은 상품 20~30개를 기준으로 합니다.'}</p>
    {lock && <p className="alert">{LOCK_TEXT} 판매 상태, 현재 수량, 재고 확인일은 지금도 바꿀 수 있고 이력이 남습니다.</p>}
    {!list.length && <p className="empty">아직 등록한 상품이 없습니다.</p>}
    {src === 'demo' && <p className="hint">고객 화면에는 사진이 있는 상품 {shown.length}개만 냅니다. 선정 목록은 상품 데이터와 따로 관리합니다.</p>}
    {shown.length > 0 && rows(shown)}
    {rest.length > 0 && <details className="quiet"><summary>시연 화면에 내지 않는 상품 {rest.length}개</summary><p className="hint">사진이 준비되지 않아 고객 화면에서만 뺐습니다. 상품 정보와 지난 기록은 그대로 있습니다. 사진을 넣으면 다시 나옵니다.</p>{rows(rest)}</details>}
    <Csv name={src === 'demo' ? '시연상품' : '실제상품'} n={list.length} make={() => productsCsv(list)} />
    {src === 'demo' && <div className="row"><Twice label="시연 상품 처음으로" sure="한 번 더 누르면 되돌립니다" act={e.resetDemo} /></div>}
    {form && lock && <StockEditor p={form} close={() => setForm(null)} save={x => { e.changeStock(form.id, x); setForm(null) }} />}
    {form && !lock && <Editor p={form} memo={memo(form.id)} storeUrl={e.realStore.buyUrl} close={() => setForm(null)}
      save={n => { e.saveProduct(n); setForm(null) }}
      remove={() => { e.removeProduct(form.id); setForm(null) }} />}</>
}

/** 시험 중에는 재고만 고친다 */
function StockEditor({ p, save, close }: { p: Product; save: (x: StockPatch) => void; close: () => void }) {
  const [status, setStatus] = useState(p.status), [n, setN] = useState(p.nowQty === null ? '' : String(p.nowQty)), [day, setDay] = useState(p.checkedAt), [err, setErr] = useState('')
  return <Sheet title={`${p.name} 재고 고치기`} close={close}><form className="edit" noValidate onSubmit={x => { x.preventDefault()
    if (n !== '' && (!Number.isInteger(+n) || +n < 0)) return setErr('수량은 0 이상의 정수로 적거나 비워 두세요.')
    if (status === 'on' && !day) return setErr('판매 중으로 두려면 재고 확인일을 적어 주세요.')
    save({ status, nowQty: n === '' ? null : +n, checkedAt: day }) }}>
    <p className="hint">바꾸기 전후 값과 시각이 시험 이력에 남습니다.</p>
    <label>판매 상태<select id="k-status" value={status} onChange={x => setStatus(x.target.value as Status)}>{Object.entries(STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
    <label>현재 수량<input id="k-qty" type="number" inputMode="numeric" min={0} value={n} placeholder="모르면 비워 두기" onChange={x => setN(x.target.value)} /></label>
    <label>재고 확인일<input id="k-day" type="date" max={today()} value={day} onChange={x => setDay(x.target.value)} /></label>
    {err && <p className="alert" role="alert">{err}</p>}<button className="btn wide">재고 저장</button></form></Sheet>
}

function Editor({ p, memo, storeUrl, save, close, remove }: { p: Product; memo: string | undefined; storeUrl: string; save: (p: Product) => void; close: () => void; remove: () => void }) {
  const [v, set] = useState(p), [err, setErr] = useState(''), [ok, setOk] = useState(!!p.id)
  const up = (x: Partial<Product>) => set(o => ({ ...o, ...x })), real = v.source === 'real'
  const flip = <T,>(l: T[], x: T) => (l.includes(x) ? l.filter(y => y !== x) : [...l, x])
  const submit = (ev: FormEvent) => {
    ev.preventDefault()
    const n = { ...v, name: v.name.trim(), material: v.material.trim(), size: v.size.trim(), use: v.use.trim(), buyUrl: v.buyUrl.trim(), promoReason: v.promoReason.trim(), story: v.story.trim() }
    if (!n.name || !n.material || !n.size || !n.use) return setErr('이름, 소재, 크기, 용도를 모두 적어 주세요. 추천 이유에 쓰입니다.')
    if (!(n.price > 0)) return setErr('가격을 1원 이상으로 적어 주세요.')
    if (!n.styles.length || !n.themes.length) return setErr('스타일과 기획전을 하나 이상 골라 주세요.')
    if ([n.startQty, n.nowQty].some(q => q !== null && (!Number.isInteger(q) || q < 0))) return setErr('수량은 0 이상의 정수로 적거나 비워 두세요.')
    if (n.promo && !n.promoReason) return setErr('매장이 이 상품을 고른 이유를 적어 주세요.')
    if (real && (n.buyUrl ? !safeUrl(n.buyUrl) : !safeUrl(storeUrl))) return setErr('http로 시작하는 구매 주소를 적거나, 매장 정보에 구매 채널을 먼저 등록해 주세요.')
    if (real && !ok) return setErr('매장의 사용 허락을 확인해 주세요.')
    if (real && n.status === 'on' && !n.checkedAt) return setErr('판매 중으로 두려면 재고 확인일을 적어 주세요.')
    save(n)
  }
  const text = (k: 'name' | 'material' | 'size' | 'use', label: string, hint: string) => <label>{label}<input id={'f-' + k} value={v[k]} placeholder={hint} onChange={x => up({ [k]: x.target.value })} /></label>
  const num = (k: 'startQty' | 'nowQty', label: string) => <label>{label}<input id={'f-' + k} type="number" inputMode="numeric" min={0} value={v[k] ?? ''} placeholder="모르면 비워 두기" onChange={x => up({ [k]: x.target.value === '' ? null : +x.target.value })} /></label>
  const date = (k: 'trialStart' | 'receivedAt' | 'checkedAt', label: string, max?: string) => <label>{label}<input id={'f-' + k} type="date" max={max} value={v[k]} onChange={x => up({ [k]: x.target.value })} /></label>
  return <Sheet title={p.id ? '상품 고치기' : '상품 추가'} close={close}><form className="edit" onSubmit={submit} noValidate>
    {memo && <p className="why"><b>다음 기획전 메모</b><br />{memo}</p>}<Mark s={v.source} /><div className="editpic"><Art p={v} /><label className="btn line">{v.photo ? '사진 바꾸기' : '사진 넣기'}<input id="f-photo" type="file" accept="image/*" onChange={async x => { const f = x.target.files?.[0]; if (f) try { up({ photo: await shrink(f) }) } catch { setErr('이 사진은 열 수 없습니다. JPG나 PNG를 골라 주세요.') } }} /></label></div>
    {real && !v.photo && <p className="hint">시험을 시작하려면 판매 중인 모든 상품에 실제 사진이 있어야 합니다.</p>}
    {text('name', '상품명', '')}
    <label>종류<select id="f-kind" value={v.kind} onChange={x => up({ kind: x.target.value as Kind })}>{Object.entries(KINDS).map(([k, o]) => <option key={k} value={k}>{o.label}</option>)}</select></label>
    <label>가격(원)<input id="f-price" type="number" inputMode="numeric" value={v.price || ''} onChange={x => up({ price: Math.round(+x.target.value) })} /></label>
    <label>색<select id="f-color" value={v.color} onChange={x => up({ color: x.target.value as Product['color'] })}>{COLORS.map(c => <option key={c}>{c}</option>)}</select></label>
    {text('material', '소재', '예: 캔버스')}{text('size', '크기', '예: 가로 36cm')}{text('use', '용도', '예: 겉옷까지 넣기')}
    <label>소개글 (고객에게 보입니다, 없으면 비워 두기)<textarea id="f-story" rows={2} maxLength={120} value={v.story} onChange={x => up({ story: x.target.value })} /></label>
    <label>판매 상태<select id="f-status" value={v.status} onChange={x => up({ status: x.target.value as Status })}>{Object.entries(STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
    <fieldset><legend>어울리는 스타일</legend>{STYLES.map(s => <label key={s.id} className="chk"><input type="checkbox" checked={v.styles.includes(s.id)} onChange={() => up({ styles: flip(v.styles, s.id) })} />{s.id}</label>)}</fieldset>
    <fieldset><legend>넣을 기획전</legend>{themes.map(t => <label key={t.id} className="chk"><input type="checkbox" checked={v.themes.includes(t.id)} onChange={() => up({ themes: flip(v.themes, t.id) })} />{t.name}</label>)}</fieldset>
    <fieldset className="edit"><legend>판매 촉진 정보 (관리자만 봅니다)</legend><label className="chk"><input id="f-promo" type="checkbox" checked={v.promo} onChange={x => up({ promo: x.target.checked })} />판매 촉진 대상입니다</label>
      {v.promo && <label>매장이 고른 이유<textarea id="f-promoReason" rows={2} value={v.promoReason} onChange={x => up({ promoReason: x.target.value })} /></label>}
      {date('trialStart', '시험 시작일')}{num('startQty', '시작 수량')}{num('nowQty', '현재 수량')}{date('receivedAt', '입고일 (알 때만)', today())}<p className="hint">모르는 날짜와 수량은 비워 두세요. 현재 수량이 0이면 고객 화면에서 빠집니다.</p></fieldset>
    {real && <><label>상품 구매 주소<input id="f-url" type="url" value={v.buyUrl} placeholder={storeUrl ? '비우면 매장 구매 채널로 연결' : 'https://'} onChange={x => up({ buyUrl: x.target.value })} /></label>{date('checkedAt', '재고 확인일', today())}<label className="chk"><input id="f-ok" type="checkbox" checked={ok} onChange={x => setOk(x.target.checked)} />매장이 상품 정보와 사진 사용을 허락했습니다</label></>}
    {err && <p className="alert" role="alert">{err}</p>}
    <button className="btn wide">저장</button>{p.id && <Twice label="상품 삭제" sure="한 번 더 누르면 삭제합니다" act={remove} />}
  </form></Sheet>
}
