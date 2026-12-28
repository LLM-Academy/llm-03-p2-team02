import { useEffect, useState } from 'react'
import { Art } from '../../components/Art'
import { Sheet } from '../../components/Bits'
import { checkLink, LINK_TEXT, type Link } from '../../data/ai'
import { newId } from '../../data/repository'
import samples from '../../data/samples.json'
import { themeOf, themes } from '../../data/seed'
import { shotOf } from '../../data/shots'
import { COLORS, KINDS, safeUrl, sellable, STYLES } from '../../logic/recommend'
import { aiCsv, aiStats, BY, RESULT, shown, applySuggestion, blocked, draftOf, FIELDS, fieldsOf, MAX_DRAFTS, newDraft, readSuggestion, STORY_MAX, toCheck, type Field } from '../../logic/suggest'
import { LOCK_TEXT } from '../../logic/trial'
import type { Color, Draft, DraftValues, Kind, Product } from '../../types'
import type { Encore } from '../../useEncore'
import { Csv, today } from './Parts'
import { shrink } from './Products'

const sampleOf = (d: Draft) => (d.source === 'demo' && d.productId ? readSuggestion((samples as Record<string, unknown>)[d.productId], themes.map(t => t.id)) : null)
const picOf = (p: Product) => p.photo ?? shotOf(p)?.src
const flip = <T,>(l: T[], x: T) => (l.includes(x) ? l.filter(y => y !== x) : [...l, x])

/** 기획전 준비 화면. 사진을 올리면 AI가 제안하고, 점주가 승인한 것만 고객 화면에 나온다 */
export function Make({ e, show, toStore }: { e: Encore; show?: (id: string) => void; toStore: () => void }) {
  const src = e.source, list = e.drafts.filter(d => d.source === src), fresh = list.filter(d => d.state === 'new'), lock = !!e.trial && src === 'real', busy = e.asking.length > 0, records = e.aiLog.filter(x => x.source === src && x.proposed && x.by !== 'sample')
  const [link, setLink] = useState<Link>('checking'), [choose, setChoose] = useState(false), [say, setSay] = useState(''), look = () => { setLink('checking'); checkLink().then(setLink) }
  useEffect(() => { let live = true; checkLink().then(l => { if (live) setLink(l) }); return () => { live = false } }, [])
  const room = MAX_DRAFTS - list.length, ready = link === 'on' || link === 'mock', ex = ready || link === 'checking' ? [] : fresh.filter(sampleOf), stats = aiStats(e.aiLog.filter(x => x.source === src))
  const add = async (files: File[]) => {
    const ok: Draft[] = []; let bad = 0
    for (const f of files.slice(0, room)) try { ok.push(newDraft(newId(), src, await shrink(f), new Date().toISOString())) } catch { bad++ }
    if (ok.length) e.editDrafts(l => [...l, ...ok])
    setSay([bad && `열 수 없는 사진 ${bad}장은 뺐습니다. JPG나 PNG를 골라 주세요.`, files.length > room && `한 번에 ${MAX_DRAFTS}점까지 올릴 수 있어 나머지는 뺐습니다.`].filter(Boolean).join(' '))
  }
  const again = async (p: Product) => { setChoose(false); try { const d = draftOf(newId(), p, await shrink(await (await fetch(picOf(p)!)).blob()), new Date().toISOString()); e.editDrafts(l => [...l, d]); setSay('') } catch { setSay('이 상품의 사진을 읽지 못했습니다.') } }
  const mine = e.raw.filter(p => p.source === src && picOf(p) && !list.some(d => d.productId === p.id)), live = e.products.filter(p => p.source === src && sellable(p))
  return <section className="make">
    <h2>음악 테마 기획전 준비</h2>
    <p>음악은 기획전을 묶는 주제입니다. 고객에게 보여 줄 조합은 점주가 넣은 상품 중에서 색, 스타일, 예산 규칙으로 고릅니다.</p>
    <h3>지금 고객에게 보이는 기획전</h3>
    <ul className="live-list">{themes.map(t => { const l = live.filter(p => p.themes.includes(t.id)); return <li key={t.id}><b>{t.name} ({l.length}개)</b>{l.length ? <div className="row">{l.map(p => show ? <button key={p.id} type="button" className="btn line" aria-label={`${p.name} 고객 화면 보기`} onClick={() => show(p.id)}>{p.name}{p.story && ', 소개글 있음'}</button> : <span key={p.id}>{p.name}</span>)}</div> : <span className="hint">아직 상품이 없습니다</span>}</li> })}</ul>
    <h3>사진으로 상품 소개 준비하기 (선택)</h3>
    <p>기존 소품의 사진을 올려 넣을 기획전과 소개글을 적습니다. AI에 연결한 때에만 초안을 제안받을 수 있고, 점주가 <b>승인한 것만</b> 고객 화면에 나옵니다.</p>
    <div className="row" role="status"><b>{LINK_TEXT[link]}</b>{!ready && link !== 'checking' && link !== 'file' && <button type="button" className="btn line" onClick={look}>다시 확인</button>}</div>
    {link === 'on' && <p className="hint">제안을 받으면 사진과 적은 상품 정보가 AI 회사(Anthropic)로 전송됩니다. 사람 얼굴이나 연락처가 나온 사진은 올리지 마세요. 가격은 보내지 않습니다.</p>}
    {lock ? <p className="alert">{LOCK_TEXT}</p> : <>
      <div className="row"><label className="btn filebtn">사진 올리기<input id="m-photo" type="file" accept="image/*" multiple disabled={room < 1} onChange={x => { const f = [...(x.target.files ?? [])]; x.target.value = ''; void add(f) }} /></label>
        <button type="button" className="btn line" disabled={room < 1 || !mine.length} onClick={() => setChoose(true)}>등록한 상품에서 고르기</button><span className="hint">한 장에 한 점씩, {MAX_DRAFTS}점까지</span></div>
      {say && <p className="alert" role="alert">{say}</p>}
      {fresh.length > 0 && <div className="row">{ready && <button type="button" className="btn" disabled={busy} onClick={() => void e.askAi(fresh)}>{busy ? `제안을 받는 중, ${e.asking.length}점 남음` : `${link === 'mock' ? '가짜 응답 받기' : 'AI 제안 받기'} (${fresh.length}점)`}</button>}
        {ex.length > 0 && <button type="button" className="btn" onClick={() => ex.forEach(d => e.editDraft(d.id, x => applySuggestion(x, sampleOf(x)!, 'sample')))}>예시 제안으로 흐름 보기 ({ex.length}점)</button>}
        {ex.length > 0 && <span className="hint">예시는 팀이 미리 쓴 글이며 AI의 답이 아닙니다.</span>}</div>}
      <ul className="drafts">{list.map(d => <Card key={d.id} e={e} d={d} waiting={e.asking.includes(d.id)} toStore={toStore} />)}</ul></>}
    <h3>제안을 얼마나 그대로 썼나</h3>
    {stats.approved + stats.held ? <><dl className="nums">{[['AI 제안을 승인', stats.approved], ['그중 고치지 않음', stats.asIs], ['AI 제안을 쓰지 않음', stats.held]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>{stats.fields.length > 0 && <p>자주 고친 항목: {stats.fields.map(x => `${FIELDS[x.f]} ${x.n}번`).join(', ')}</p>}</> : <p>아직 AI 제안을 승인하거나 쓰지 않은 기록이 없습니다.</p>}
    <p className="hint">직접 적어 승인한 {stats.manual}점과 예시 제안 {stats.sample}점, 점검용 가짜 응답은 AI 제안에 넣지 않습니다. 고치지 않았다고 해서 제안이 정확했다는 뜻은 아닙니다.</p>
    {records.length > 0 && <details className="cond"><summary>제안과 승인 내용 비교 {records.length}건</summary><ul className="log">{[...records].reverse().map(x => { const all = fieldsOf({ productId: x.again ? x.productId : null }), edits = all.filter(f => x.changed.includes(f)); return <li key={x.id}><time dateTime={x.at}>{new Date(x.call?.at ?? x.at).toLocaleString('ko-KR')}</time><b>{x.productName || '이름 없음'}, {RESULT[x.result]}</b><span>{BY[x.by!]}{x.call && `, ${x.call.model}`}. {all.map(f => `${FIELDS[f]}: ${shown(x.proposed!, f)}`).join(' / ')}{x.final && <><br /><b>{edits.length ? `사람이 고친 것: ${edits.map(f => `${FIELDS[f]} 「${shown(x.proposed!, f)}」 → 「${shown(x.final!, f)}」`).join(', ')}` : '고치지 않고 승인'}</b></>}</span></li> })}</ul></details>}
    <Csv name="제안기록" n={e.aiLog.length} make={() => aiCsv(e.aiLog)} />
    {choose && <Sheet title="다시 소개할 상품 고르기" close={() => setChoose(false)}><p className="hint">이름, 종류, 색, 소재, 가격은 등록한 그대로 두고 스타일, 기획전, 소개글만 새로 제안받습니다.</p><div className="opts">{mine.map(p => <button key={p.id} type="button" onClick={() => void again(p)}><Art p={p} /><b>{p.name}</b></button>)}</div></Sheet>}
  </section>
}

function Card({ e, d, waiting, toStore }: { e: Encore; d: Draft; waiting: boolean; toStore: () => void }) {
  const [err, setErr] = useState(''), [ok, setOk] = useState(false), real = d.source === 'real', v = d.v, old = d.productId ? e.raw.find(p => p.id === d.productId) : null, need = toCheck(d), who = v.name || '새 상품'
  const up = (x: Partial<DraftValues>) => { setErr(''); e.editDraft(d.id, o => ({ ...o, v: { ...o.v, ...x }, checked: [...new Set([...o.checked, ...(Object.keys(x) as Field[])])] })) }
  const flag = (f: Field) => need.includes(f) && <span className="need">확인 필요<button type="button" aria-label={`${FIELDS[f]} 확인함`} onClick={() => e.editDraft(d.id, o => ({ ...o, checked: [...o.checked, f] }))}>확인함</button></span>
  const text = (k: 'name' | 'material' | 'use', hint: string) => <div><label htmlFor={`d-${k}-${d.id}`}>{FIELDS[k]}</label>{flag(k)}<input id={`d-${k}-${d.id}`} value={v[k]} placeholder={hint} maxLength={40} onChange={x => up({ [k]: x.target.value })} /></div>
  const approve = () => {
    const no = d.productId && !old ? '이 상품은 목록에서 지워졌습니다. 「쓰지 않기」를 눌러 주세요.' : blocked(d) ?? (real && !ok ? '사진 사용과 오늘 재고를 확인해 주세요.' : null)
    if (no) return setErr(no)
    const more = { styles: v.styles, themes: v.themes, story: v.story.trim(), promo: d.promo, promoReason: d.promo ? old?.promoReason || '오래 남아 다시 소개' : old?.promoReason ?? '' }
    if (old) return e.settle(d, { ...old, ...more, ...(real ? { checkedAt: today() } : {}) })
    if (real && !safeUrl(e.realStore.buyUrl)) return setErr('고객이 살 수 있는 주소가 없습니다. 「매장」에서 구매 채널을 먼저 등록해 주세요.')
    e.settle(d, { id: '', storeId: 'S1', source: d.source, name: v.name.trim(), kind: v.kind!, color: v.color!, material: v.material.trim(), size: v.size.trim(), use: v.use.trim(), price: d.price, status: 'on', checkedAt: real ? today() : '', buyUrl: '', photo: d.photo, trialStart: '', startQty: null, nowQty: null, receivedAt: '', ...more })
  }
  const price = !d.productId && <div><label htmlFor={'d-price-' + d.id}>가격(원)</label><input id={'d-price-' + d.id} type="number" inputMode="numeric" min={1} value={d.price || ''} onChange={x => { const n = Math.round(+x.target.value); setErr(''); e.editDraft(d.id, o => ({ ...o, price: n })) }} /></div>
  const promo = <label className="chk full"><input type="checkbox" checked={d.promo} onChange={x => { const on = x.target.checked; e.editDraft(d.id, o => ({ ...o, promo: on })) }} />안 팔리고 오래 남은 상품입니다</label>
  const hold = <button type="button" className="btn line" aria-label={`${who} ${d.state === 'ready' ? '쓰지 않기' : '빼기'}`} disabled={waiting} onClick={() => (d.state === 'ready' ? e.settle(d, null) : e.editDrafts(l => l.filter(x => x.id !== d.id)))}>{d.state === 'ready' ? '쓰지 않기' : '빼기'}</button>
  return <li aria-label={who}><img className="shotpic" src={d.photo} alt={`${who} 사진`} />
    {d.state === 'new' ? <div className="edit">{d.productId ? <h3 className="full">{who}</h3> : <>{price}{text('name', '아는 것만 (선택)')}{text('material', '확인한 소재만 (선택)')}</>}{promo}{waiting && <p className="full" role="status">AI가 사진을 보고 있습니다</p>}{d.error && <p className="alert full" role="alert">{d.error}</p>}
      <div className="row full"><button type="button" className="btn line" disabled={waiting} onClick={() => e.editDraft(d.id, o => ({ ...o, state: 'ready', error: '' }))}>직접 적기</button>{hold}</div></div>
      : <div className="edit"><div className="full"><span className={'mark' + (d.by === 'ai' ? ' real' : '')}>{d.by === 'ai' ? 'AI 제안' : d.by === 'mock' ? '점검용 가짜 응답, AI의 답 아님' : d.by === 'sample' ? '팀이 쓴 예시, AI의 답 아님' : '직접 입력'}</span>{d.productId && <h3>{who}</h3>}</div>
        {d.suggestion && <p className="why full">{d.suggestion.why || '이유를 받지 못했습니다.'}{!d.suggestion.themes.length && <b> 어울리는 기획전이 없다고 했습니다.</b>}</p>}
        {!d.productId && <>{text('name', '예: 검정 볼캡')}{price}
          <div><label htmlFor={'d-kind-' + d.id}>종류</label>{flag('kind')}<select id={'d-kind-' + d.id} value={v.kind ?? ''} onChange={x => up({ kind: (x.target.value || null) as Kind | null })}><option value="">고르기</option>{Object.entries(KINDS).map(([k, o]) => <option key={k} value={k}>{o.label}</option>)}</select></div>
          <div><label htmlFor={'d-color-' + d.id}>색</label>{flag('color')}<select id={'d-color-' + d.id} value={v.color ?? ''} onChange={x => up({ color: (x.target.value || null) as Color | null })}><option value="">고르기</option>{COLORS.map(c => <option key={c}>{c}</option>)}</select></div>
          {text('material', '점주가 확인한 소재')}<div><label htmlFor={'d-size-' + d.id}>크기</label><input id={'d-size-' + d.id} value={v.size} placeholder="예: 가로 36cm" maxLength={40} onChange={x => { const size = x.target.value; setErr(''); e.editDraft(d.id, o => ({ ...o, v: { ...o.v, size } })) }} /></div>{text('use', '예: 겉옷까지 넣기')}</>}
        <fieldset><legend>기획전{flag('themes')}</legend>{themes.map(t => <label key={t.id} className="chk"><input type="checkbox" checked={v.themes.includes(t.id)} onChange={() => up({ themes: flip(v.themes, t.id) })} />{themeOf(t.id).name}</label>)}</fieldset>
        <fieldset><legend>어울리는 스타일{flag('styles')}</legend>{STYLES.map(s => <label key={s.id} className="chk"><input type="checkbox" checked={v.styles.includes(s.id)} onChange={() => up({ styles: flip(v.styles, s.id) })} />{s.id}</label>)}</fieldset>
        <div className="full"><label htmlFor={'d-story-' + d.id}>고객이 읽을 소개글</label>{flag('story')}<textarea id={'d-story-' + d.id} rows={3} maxLength={STORY_MAX} value={v.story} onChange={x => up({ story: x.target.value })} /></div>{promo}
        {real && <label className="chk full"><input type="checkbox" checked={ok} onChange={x => { setErr(''); setOk(x.target.checked) }} />사진과 정보를 써도 되고, 오늘 재고를 확인했습니다</label>}
        {err && <p className="alert full" role="alert">{err}{err.includes('「매장」') && <button type="button" className="btn line" onClick={toStore}>매장 열기</button>}</p>}
        <div className="row full"><button type="button" className="btn" aria-label={`${who} 승인하고 공개`} onClick={approve}>승인하고 공개</button>{hold}</div></div>}</li>
}
