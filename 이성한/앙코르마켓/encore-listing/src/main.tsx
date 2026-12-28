import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import samplePic from './sample.webp'
import { addLog, applyAnalysis, approve, blocked, BY, confirm, confirmTyped, facts, FIELDS, finalText, finished, key, KEYS, KINDS, listCsv, MAX_ITEMS, missing, MUST, newItem, PHOTO_TEXT, problems, question, readCopy, setCopy, setFact, setPhoto, show, state, sure, table, template, unconfirm, unknown, valid, type By, type Call, type F, type Item } from './logic'
import './style.css'

/** 원본 앙코르 마켓(encore.v2.)의 저장 이름을 쓰지 않는다 */
const STORE = 'encore.register.v1.items'
interface Data { items: Item[]; next: number }
const load = (): Data => { try { const x = JSON.parse(localStorage.getItem(STORE) ?? 'null') as Data | null; return x && Array.isArray(x.items) ? x : { items: [], next: 1 } } catch { return { items: [], next: 1 } } }
const now = () => new Date().toISOString(), id = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`
const when = (s: string) => new Date(s).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
type Link = 'checking' | 'on' | 'mock' | 'file' | 'down' | 'auth' | 'credit' | 'busy' | 'network' | 'failed'
const WHY: Record<string, string> = {
  file: '파일로 열어 AI를 쓸 수 없습니다. 직접 입력으로 끝까지 진행할 수 있습니다.', down: 'AI 서버가 꺼져 있습니다. 직접 입력으로 진행할 수 있습니다.', auth: 'AI 로그인 정보가 없거나 맞지 않습니다. 직접 입력으로 진행할 수 있습니다.',
  credit: 'AI 계정의 잔액이 부족합니다. 직접 입력으로 진행할 수 있습니다.', busy: 'AI가 지금 바쁩니다. 잠시 뒤 다시 누르거나 직접 입력해 주세요.', network: 'AI 회사에 연결하지 못했습니다. 직접 입력으로 진행할 수 있습니다.',
  refused: 'AI가 답하지 않았습니다. 사진이나 메모를 바꾸거나 직접 입력해 주세요.', answer: 'AI의 답이 정해 둔 모양과 달라 쓰지 않았습니다. 다시 누르거나 직접 입력해 주세요.', request: 'AI에 보낼 수 없는 내용입니다. 사진이나 메모를 확인해 주세요.', failed: 'AI를 쓰지 못했습니다. 직접 입력으로 진행할 수 있습니다.',
}
const isWeb = location.protocol.startsWith('http')
async function health(): Promise<Link> {
  if (!isWeb) return 'file'
  try { const r = await fetch('/api/health', { signal: AbortSignal.timeout(30_000) }), x = (await r.json()) as { mock?: boolean; error?: string }; return r.ok ? (x.mock ? 'mock' : 'on') : ((x.error && x.error in WHY ? x.error : 'failed') as Link) } catch { return 'down' }
}
async function ask(job: string, input: unknown): Promise<{ answer: unknown; call: Call }> {
  let r: Response
  try { r = await fetch(`/api/${job}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(input) }) } catch { throw new Error('down') }
  const x = (await r.json().catch(() => ({}))) as { answer?: unknown; call?: Call; error?: string }
  if (!r.ok || !x.call) throw new Error(x.error ?? 'failed')
  return { answer: x.answer, call: x.call }
}
/** 긴 쪽을 줄여 JPG로 저장한다. encore-market의 shrink에서 가져와, 라벨과 흠이 보이도록 크기만 키웠다 */
async function shrink(f: Blob) {
  const b = await createImageBitmap(f), k = Math.min(1, 1024 / Math.max(b.width, b.height)), c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(b.width * k)); c.height = Math.max(1, Math.round(b.height * k))
  const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .8)
}
function download(name: string, text: string) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000) }
async function clip(t: string) {
  try { await navigator.clipboard.writeText(t); return true } catch { const x = document.createElement('textarea'); x.value = t; document.body.append(x); x.select(); const ok = document.execCommand('copy'); x.remove(); return ok }
}
/** 팀이 쓴 예시 답. 가상 예시 상품에만 쓰며 AI의 답이 아니다 */
const SAMPLE = { photo: 'ok', found: [{ field: 'name', value: '검정 볼캡', from: 'memo' }, { field: 'kind', value: '모자', from: 'photo' }, { field: 'color', value: '검정', from: 'photo' }, { field: 'price', value: '25000', from: 'memo' }], questions: [{ field: 'material', text: '모자 안쪽 라벨에 적힌 소재가 무엇인가요?' }, { field: 'size', text: '머리둘레를 어디까지 조절할 수 있나요?' }, { field: 'condition', text: '새 상품인가요, 사용한 상품인가요?' }, { field: 'defect', text: '챙과 안쪽 띠에 얼룩이나 눌린 자국이 있나요? 없으면 「없음」이라고 적어 주세요.' }] }

const STEPS = ['사진과 메모', '부족한 정보 확인', '판매글 검토', '결과 활용']
function App() {
  const [data, setData] = useState(load), [open, setOpen] = useState<string | null>(null), [step, setStep] = useState(0), [link, setLink] = useState<Link>('checking'), [busy, setBusy] = useState<string | null>(null), [say, setSay] = useState(''), [full, setFull] = useState(false), main = useRef<HTMLElement>(null), text = useRef('')
  const look = () => { setLink('checking'); void health().then(setLink) }
  useEffect(look, [])
  useEffect(() => { const t = JSON.stringify(data); if (t === text.current) return; try { if (text.current || data.items.length) localStorage.setItem(STORE, t); text.current = t; setFull(false) } catch { setFull(true) } }, [data])
  // 다른 탭에서 고치면 그 내용을 이어받는다
  useEffect(() => { const f = (e: StorageEvent) => { if (e.key === STORE) { const d = load(); text.current = JSON.stringify(d); setData(d) } }; addEventListener('storage', f); return () => removeEventListener('storage', f) }, [])
  const item = data.items.find(i => i.id === open) ?? null
  const edit = (k: string, f: (i: Item) => Item) => setData(d => ({ ...d, items: d.items.map(i => (i.id === k ? f(i) : i)) }))
  const go = (n: number) => { setStep(n); setSay(''); main.current?.focus(); scrollTo(0, 0) }
  const add = (i: Item) => { setData(d => ({ items: [...d.items, { ...i, no: d.next }], next: d.next + 1 })); setOpen(i.id); go(0) }
  const example = async () => { try { const at = now(), i = newItem(id(), 0, at); add({ ...i, sample: true, photo: await shrink(await (await fetch(samplePic)).blob()), memo: '검정 볼캡. 챙이 평평함. 25,000원', log: [{ at, who: '프로그램', what: '가상 예시 상품을 만듦' }] }) } catch { setSay('예시 사진을 읽지 못했습니다.') } }
  const ready = link === 'on' || link === 'mock'
  const run = async (i: Item, job: 'analyze' | 'write') => {
    if (busy) return
    setBusy(job); setSay(''); const sent = key(i)
    try {
      const { answer, call } = await ask(job, job === 'analyze' ? { photo: i.photo, memo: i.memo, given: Object.fromEntries(KEYS.filter(k => i.f[k].src === 'seller' || i.f[k].ok).map(k => [k, i.f[k].v])) } : { facts: facts(i), unknown: unknown(i) }), by: By = call.mock ? 'mock' : 'ai', at = now()
      if (job === 'analyze') { if (!applyAnalysis(i, answer, by, at, call)) throw new Error('answer'); edit(i.id, x => (x.photo === i.photo && x.memo === i.memo ? applyAnalysis(x, answer, by, at, call)! : x)); go(1) }
      else { const c = readCopy(sent, answer, by, call); if (!c) throw new Error('answer'); edit(i.id, x => addLog({ ...x, copy: c, done: null }, at, BY[by], '판매글 초안 작성')) }
    } catch (e) { const c = e instanceof Error ? e.message : 'failed', m = WHY[c] ?? WHY.failed!; edit(i.id, x => addLog(x, now(), '프로그램', `AI 호출 실패: ${m}`)); setSay(m) } finally { setBusy(null) }
  }
  return <>
    <header><button className="logo" onClick={() => { setOpen(null); go(0) }}><svg width="26" height="30" viewBox="0 0 26 30" aria-hidden="true"><path d="M13 1 24 9v20H2V9z" fill="#ee6238" /><circle cx="13" cy="10" r="2.6" fill="#161616" /><path d="M7 18h12M7 23h8" stroke="#161616" strokeWidth="2" /></svg>앙코르 마켓 상품등록 준비 도우미</button>{item && <button className="back" onClick={() => { setOpen(null); go(0) }}>처음 화면</button>}</header>
    <div className={`ai ${link}`} role="status">{link === 'checking' ? 'AI 연결을 확인하고 있습니다.' : link === 'on' ? '실제 AI에 연결되어 있습니다.' : link === 'mock' ? '점검용 가짜 응답 서버입니다. 나오는 내용은 AI의 답이 아닙니다.' : WHY[link]}{!ready && link !== 'checking' && link !== 'file' && <button onClick={look}>다시 확인</button>}</div>
    {item && <nav className="steps" aria-label="작업 순서">{STEPS.map((s, n) => <button key={s} aria-current={n === step ? 'step' : undefined} onClick={() => go(n)}><small>{n + 1}단계</small>{s}</button>)}</nav>}
    <main ref={main} tabIndex={-1}>
      {full && <p className="note bad" role="alert">브라우저의 저장 공간이 부족해 방금 바꾼 내용을 저장하지 못했습니다. 끝난 작업을 CSV로 받은 뒤 지워 주세요.</p>}
      {say && <p className="note bad" role="alert">{say}</p>}
      {!item ? <List data={data} open={(k, n) => { setOpen(k); go(n) }} add={() => add(newItem(id(), 0, now()))} example={() => void example()} remove={k => setData(d => ({ ...d, items: d.items.filter(i => i.id !== k) }))} />
        : <Editor key={item.id + step} i={item} step={step} go={go} home={() => { setOpen(null); go(0) }} link={link} ready={ready} busy={busy} edit={f => edit(item.id, f)} run={job => void run(item, job)} />}
    </main>
    <footer>이 앱이 만드는 것은 상품등록 준비자료입니다. 쇼핑몰에 자동으로 등록하지 않고, 법에서 정한 표시사항을 모두 갖췄는지 확인하지 않습니다. 작업은 이 브라우저에만 저장됩니다. 예시 사진: Giorgio Trovato, <a href="https://unsplash.com/photos/a6PIHHL7d4I" target="_blank" rel="noreferrer">Unsplash</a></footer>
  </>
}
const Tag = ({ s }: { s: string }) => <span className={`tag ${s === '확인 마침' ? 'ok' : s === '다시 확인 필요' ? 'no' : ''}`}>{s}</span>
const stepOf = (i: Item) => (i.done ? 3 : i.copy ? 2 : i.seen || KEYS.some(k => i.f[k].ok) ? (missing(i).length ? 1 : 2) : 0)
const exportCsv = (l: Item[]) => download(`상품등록준비_${new Date().toLocaleDateString('sv-SE')}.csv`, listCsv(l))

function List({ data, open, add, example, remove }: { data: Data; open: (id: string, step: number) => void; add: () => void; example: () => void; remove: (id: string) => void }) {
  const [sure, setSure] = useState<string | null>(null), room = data.items.length < MAX_ITEMS
  const row = (i: Item) => { const n = i.f.name.v || `이름 없는 상품 ${i.no}`, un = unknown(i); return <li key={i.id}>{i.photo ? <img src={i.photo} alt="" /> : <span className="ph" />}<div><h3>{n}</h3><p className="row"><Tag s={state(i)} />{i.sample && <span className="tag ai-t">가상 예시</span>}<span className="hint">{when(i.edited)}</span></p>{un.length > 0 && <p className="hint">미확인: {un.map(k => FIELDS[k]).join(', ')}</p>}</div>
    <div className="row"><button className="btn" aria-label={`${n} ${i.done ? '결과 보기' : '이어서 하기'}`} onClick={() => open(i.id, stepOf(i))}>{i.done ? '결과 보기' : '이어서 하기'}</button>{sure === i.id ? <><button className="btn" onClick={() => remove(i.id)}>정말 지우기</button><button className="btn" onClick={() => setSure(null)}>그대로 두기</button></> : <button className="btn" aria-label={`${n} 지우기`} onClick={() => setSure(i.id)}>지우기</button>}</div></li> }
  const part = (t: string, l: Item[], none: string) => <section aria-label={t} className="part"><h2>{t} <span className="hint">{l.length}건</span></h2>{l.length ? <ul className="items">{[...l].reverse().map(row)}</ul> : <p className="none">{none}</p>}</section>
  return <><section className="start"><div><h1>상품 사진으로 판매자료 준비하기</h1><p className="lead">사진과 아는 정보만 넣으세요. 부족한 정보를 물어보고, 확인한 내용으로 판매글과 상품 정보표를 만듭니다.</p></div>
    <div className="row"><button className="btn hot big" disabled={!room} onClick={add}>새 상품 준비하기</button><button className="btn" disabled={!room} onClick={example}>가상 예시로 둘러보기</button>{!room && <span className="hint">한 번에 {MAX_ITEMS}건까지 둘 수 있습니다.</span>}</div></section>
    {part('작성 중인 상품', data.items.filter(i => !finished(i)), '작성 중인 상품이 없습니다. 하던 작업은 자동으로 임시저장되어 여기에 나옵니다.')}
    {part('확인을 마친 상품', data.items.filter(finished), '모든 정보를 확인하고 최종 승인한 상품이 여기에 나옵니다.')}
    {data.items.length > 0 && <div><button className="btn" onClick={() => exportCsv(data.items)}>상품 목록 CSV 받기</button><p className="hint" style={{ marginTop: 8 }}>CSV는 팀이 아직 확정하지 않은 공통 형식 초안입니다. 특정 쇼핑몰의 업로드 규격과 맞는지는 확인하지 않았습니다.</p></div>}</>
}

const HINT: Partial<Record<F, string>> = { name: '예: 검정 볼캡', price: '숫자만. 예: 25000', material: '라벨에 적힌 대로', size: '예: M, 총장 68cm', condition: '예: 새 상품, 두 번 입음', defect: '살펴보고 없으면 「없음」' }
function Input({ i, k, edit, hint }: { i: Item; k: F; edit: (f: (i: Item) => Item) => void; hint?: ReactNode }) {
  const v = i.f[k].v, up = (x: string) => edit(o => setFact(o, k, x, now()))
  return <label>{FIELDS[k]}{hint}{k === 'kind' ? <select value={v} onChange={e => up(e.target.value)}><option value="">고르기</option>{KINDS.map(x => <option key={x}>{x}</option>)}</select>
    : <input value={v} inputMode={k === 'price' ? 'numeric' : undefined} maxLength={k === 'price' ? 9 : 100} placeholder={HINT[k]} onChange={e => up(k === 'price' ? e.target.value.replace(/\D/g, '') : e.target.value)} />}</label>
}
function Editor({ i, step, go, home, link, ready, busy, edit, run }: { i: Item; step: number; go: (n: number) => void; home: () => void; link: Link; ready: boolean; busy: string | null; edit: (f: (i: Item) => Item) => void; run: (job: 'analyze' | 'write') => void }) {
  const [err, setErr] = useState(''), [read, setRead] = useState(false), [rest, setRest] = useState(false), [copied, setCopied] = useState(''), need = missing(i), un = unknown(i), stale = !!i.copy && i.copy.key !== key(i), typed = KEYS.filter(k => i.f[k].src === 'seller' && !i.f[k].ok && valid(k, i.f[k].v))
  const aiName = link === 'mock' ? '가짜 응답으로' : 'AI로', secret = link === 'on' && <p className="hint">누르면 사진, 메모, 적은 상품 정보가 AI 회사(Anthropic)로 전송됩니다. 사람 얼굴이나 연락처가 나온 사진은 넣지 마세요.</p>
  const file = async (f?: File) => { if (!f) return; try { const p = await shrink(f); setErr(''); edit(o => setPhoto(o, p, now())) } catch { setErr('열 수 없는 사진입니다. JPG나 PNG를 골라 주세요.') } }
  const badge = i.sample && <p className="note">가상 예시 상품입니다. 실제로 파는 상품이 아니고, 사진은 샘플입니다.</p>
  if (step === 0) return <>
    <div><h1>사진과 아는 정보를 넣어 주세요</h1><p className="lead">모르는 정보는 비워 두세요. 다음 화면에서 무엇이 빠졌는지 알려 줍니다.</p></div>{badge}
    <div className="side"><section style={{ display: 'grid', gap: 12 }}>{i.photo ? <img className="pic" src={i.photo} alt="올린 상품 사진" /> : <div className="nopic">상품 한 점이 나온 사진을 넣어 주세요</div>}
      <div className="row"><span className="btn">{i.photo ? '사진 바꾸기' : '사진 넣기'}<input type="file" accept="image/*" aria-label="상품 사진" onChange={e => { const f = e.target.files?.[0]; void file(f); e.target.value = '' }} /></span>{i.photo && <button className="btn" onClick={() => edit(o => setPhoto(o, null, now()))}>빼기</button>}</div>{err && <p className="note bad" role="alert">{err}</p>}</section>
      <section className="box"><label>짧은 메모<span className="hint">아는 것을 편하게 적으면 항목별로 나눠 줍니다.</span><textarea value={i.memo} maxLength={500} placeholder="예: 검정 볼캡, 25,000원, 안쪽에 작은 얼룩" onChange={e => { const memo = e.target.value; edit(o => ({ ...o, memo, edited: now() })) }} /></label>
        <h2>이미 정확히 아는 정보</h2><div className="two">{KEYS.filter(k => k !== 'color').map(k => <Input key={k} i={i} k={k} edit={edit} />)}</div></section></div>
    <div className="row"><button className="btn hot" disabled={!ready || !!busy || (!i.photo && !i.memo.trim())} onClick={() => run('analyze')}>{busy === 'analyze' ? '사진과 메모를 정리하는 중입니다' : `${aiName} 정리하고 질문 받기`}</button>
      {i.sample && !ready && <button className="btn hot" onClick={() => { edit(o => applyAnalysis(o, SAMPLE, 'sample', now())!); go(1) }}>팀이 쓴 예시 답으로 보기</button>}<button className="btn" disabled={!!busy} onClick={() => go(1)}>직접 확인하러 가기</button><button className="btn" onClick={home}>임시저장하고 나가기</button></div>{secret}</>
  if (step === 1) return <>
    <div><h1>{need.length ? `${need.length}가지를 더 확인해 주세요` : un.length ? '판매글을 만들 수 있습니다' : '모든 정보를 확인했습니다'}</h1><p className="lead">{need.length ? `판매글을 만들려면 필요합니다: ${need.map(k => FIELDS[k]).join(', ')}. 지금 닫아도 임시저장되어 이어서 할 수 있습니다.` : un.length ? `아직 모르는 정보: ${un.map(k => FIELDS[k]).join(', ')}. 판매글에는 미확인으로 적힙니다.` : '확인한 내용만 판매글에 쓰입니다.'}</p></div>{badge}
    {i.seen && PHOTO_TEXT[i.seen.photo] && <p className="note bad" role="alert">{PHOTO_TEXT[i.seen.photo]} <button className="btn" onClick={() => go(0)}>사진 바꾸러 가기</button></p>}
    {i.done === null && i.copy && stale && <p className="note bad">판매글을 만든 뒤 정보가 바뀌었습니다. 확인을 마치고 판매글을 다시 읽어 주세요.</p>}
    <div className="side"><section style={{ display: 'grid', gap: 12 }}>{i.photo ? <img className="pic" src={i.photo} alt="올린 상품 사진" /> : <div className="nopic">사진 없음</div>}{i.memo && <p className="box flat"><b>내 메모</b>{i.memo}</p>}{i.seen && <p className="hint">정리한 곳: {BY[i.seen.by]}{i.seen.call && `, ${i.seen.call.model}, ${when(i.seen.call.at)}`}</p>}
      {i.seen && i.seen.dropped.length > 0 && <details className="box flat"><summary>프로그램이 쓰지 않은 제안 {i.seen.dropped.length}개</summary><ul>{i.seen.dropped.map(x => <li key={x} className="hint">{x}</li>)}</ul></details>}</section>
      <section className="box">{typed.length > 0 && <div className="row"><button className="btn" onClick={() => edit(o => confirmTyped(o, now()))}>직접 적은 {typed.length}개 모두 확인</button><span className="hint">AI 제안은 하나씩 확인합니다.</span></div>}
        <ul className="facts">{KEYS.map(k => { const x = i.f[k], q = !x.ok && question(i, k), from = !x.v ? '추가 확인 필요' : x.src === 'seller' ? '판매자가 입력한 정보' : `${x.src === 'photo' ? '사진을' : '메모를'} 바탕으로 한 ${x.by === 'ai' ? 'AI' : BY[x.by!]} 제안`; return <li key={k} aria-label={FIELDS[k]}>
          <div className="top"><span className="row"><span className={`tag ${!x.v ? 'no' : x.src === 'seller' ? '' : 'ai-t'}`}>{from}</span>{x.ok && <span className="tag ok">확인함</span>}</span>{!MUST.includes(k) && <span className="hint">몰라도 진행할 수 있음</span>}</div>
          {q && <p>{q}</p>}<div className="in"><Input i={i} k={k} edit={edit} />{x.ok ? <button className="btn" aria-label={`${FIELDS[k]} 확인 취소`} onClick={() => edit(o => unconfirm(o, k, now()))}>확인 취소</button> : <button className="btn" aria-label={`${FIELDS[k]} 확인`} disabled={!valid(k, x.v)} onClick={() => edit(o => confirm(o, k, now()))}>맞습니다</button>}</div>
          {k === 'price' && valid(k, x.v) && <p className="hint">{show(k, x.v)}</p>}</li> })}</ul></section></div>
    <div className="row"><button className="btn hot" disabled={need.length > 0} onClick={() => go(2)}>판매글 만들러 가기</button><button className="btn" onClick={home}>임시저장하고 나가기</button></div></>
  if (step === 2) {
    if (need.length) return <><div><h1>먼저 사실을 확인해 주세요</h1><p className="lead">{need.map(k => FIELDS[k]).join(', ')}을(를) 확인해야 판매글을 만들 수 있습니다.</p></div>{i.copy && <p className="note bad">앞서 만든 판매글은 남아 있습니다. 확인을 마치면 다시 읽고 승인할 수 있습니다.</p>}<div><button className="btn hot" onClick={() => go(1)}>정보 확인으로 가기</button></div></>
    const c = i.copy, bad = c ? problems(i, c) : [], field = (k: 'title' | 'intro' | 'notice', t: string, n: number, hint?: string) => <label>{t}{hint && <span className="hint">{hint}</span>}{k === 'title' ? <input value={c![k]} maxLength={n} onChange={e => { const v = e.target.value; setRead(false); edit(o => setCopy(o, { [k]: v }, now())) }} /> : <textarea value={c![k]} maxLength={n} onChange={e => { const v = e.target.value; setRead(false); edit(o => setCopy(o, { [k]: v }, now())) }} />}</label>
    const makers = <div className="row"><button className={`btn ${c ? '' : 'hot'}`} disabled={!ready || !!busy} onClick={() => { setRead(false); run('write') }}>{busy === 'write' ? '판매글을 쓰는 중입니다' : `${aiName} ${c ? '다시 쓰기' : '초안 쓰기'}`}</button><button className={`btn ${!c && !ready ? 'hot' : ''}`} disabled={!!busy} onClick={() => { setRead(false); edit(o => addLog({ ...o, copy: template(o), done: null }, now(), '판매자', '기본 문장으로 직접 쓰기 시작')) }}>{c ? '기본 문장으로 바꾸기' : '기본 문장으로 직접 쓰기'}</button>{c && <span className="hint">지금 글을 새 글로 바꿉니다.</span>}</div>
    if (!c) return <><div><h1>확인한 정보로 판매글을 만듭니다</h1><p className="lead">확인하지 않은 정보는 AI에 보내지 않고 글에도 쓰지 않습니다.</p></div>{badge}<section className="box"><table><tbody>{KEYS.map(k => <tr key={k}><th>{FIELDS[k]}</th><td>{sure(i, k) ? show(k, i.f[k].v) : <span className="tag no">미확인</span>}</td></tr>)}</tbody></table></section>{makers}{secret}</>
    return <><div><h1>{i.done ? un.length ? '검토 중인 판매글입니다' : '최종 승인한 판매글입니다' : '읽고 고친 뒤 승인해 주세요'}</h1><p className="lead">초안 작성: {BY[c.by]}{c.call && `, ${c.call.model}`}{c.edited && ', 판매자가 고침'}. 정보표와 상태·하자는 확인한 값을 그대로 넣습니다.</p></div>{badge}
      {stale && <p className="note bad" role="alert">이 글을 만든 뒤 상품 정보가 바뀌었습니다. 이전 승인은 풀렸습니다. 새로 쓰거나, 바뀐 정보와 맞는지 다시 읽고 승인해 주세요.</p>}
      {bad.length > 0 && <div className="note bad" role="alert"><b>승인하기 전에 고쳐 주세요</b><ul>{bad.map(x => <li key={x}>{x}</li>)}</ul></div>}
      <div className="two"><section className="box"><h2>문장 고치기</h2>{field('title', '상품명', 60)}{field('intro', '상품 소개', 400)}{field('notice', '상태·하자 안내에 덧붙일 말', 300, '비워 두어도 됩니다')}</section><section className="box"><h2>구매자에게 보일 글</h2><pre>{finalText(i)}</pre></section></div>
      {i.done ? <div className="row"><span className="tag ok">{when(i.done.at)} {un.length ? '검토 중으로 저장함' : '최종 승인함'}</span><button className="btn hot" onClick={() => go(3)}>결과 쓰러 가기</button></div> : <section className="box"><label className="chk"><input type="checkbox" checked={read} onChange={e => { setErr(''); setRead(e.target.checked) }} />글을 끝까지 읽었고 실제 상품과 맞습니다</label>{un.length > 0 && <label className="chk"><input type="checkbox" checked={rest} onChange={e => { setErr(''); setRest(e.target.checked) }} />{un.map(k => FIELDS[k]).join(', ')}은(는) 아직 모릅니다. 미확인으로 적고 검토 중인 자료로 저장합니다</label>}{err && <p className="note bad" role="alert">{err}</p>}
        <div><button className="btn hot" onClick={() => { const no = blocked(i, read, rest); if (no) return setErr(no); edit(o => approve(o, read, rest, now())); go(3) }}>{un.length ? '검토 중인 자료로 저장하기' : '최종 승인하기'}</button></div></section>}{makers}{secret}</>
  }
  return <><div><h1>{finished(i) ? '상품등록 준비자료를 완성했습니다' : i.done ? '검토 중인 상품등록 준비자료입니다' : '아직 승인한 판매글이 없습니다'}</h1><p className="lead">{finished(i) ? '아래 글과 정보는 최종 승인한 그대로입니다. 정보를 바꾸면 승인이 풀려 다시 확인해야 합니다.' : i.done ? `아직 모르는 정보: ${un.map(k => FIELDS[k]).join(', ')}. 모두 확인하고 다시 승인하면 완성됩니다.` : stale ? '승인한 뒤 정보가 바뀌어 다시 확인해야 합니다.' : '판매글을 승인하면 복사할 수 있습니다. 하던 작업은 임시저장되어 있습니다.'}</p></div>{badge}
    {i.done && un.length > 0 && <div><button className="btn" onClick={() => go(1)}>남은 정보 확인하기</button></div>}
    {!i.done && <div><button className="btn hot" onClick={() => go(need.length ? 1 : 2)}>{need.length ? '정보 확인으로 가기' : '판매글로 가기'}</button></div>}
    <div className="two"><section className="box"><h2>판매글</h2>{i.done ? <><pre id="final">{i.done.text}</pre><div className="row"><button className="btn hot" onClick={() => void clip(i.done!.text).then(ok => setCopied(ok ? '복사했습니다.' : '복사하지 못했습니다. 글을 끌어서 복사해 주세요.'))}>판매글 복사하기</button><span role="status">{copied}</span></div></> : <p className="hint">승인 전에는 복사할 수 없습니다.</p>}</section>
      <section className="box"><h2>상품 정보표</h2><table><tbody>{[[FIELDS.name, sure(i, 'name') ? i.f.name.v : '미확인'] as const, ...table(i), ...(['condition', 'defect'] as const).map(k => [FIELDS[k], sure(i, k) ? i.f[k].v : '미확인'] as const)].map(([a, b]) => <tr key={a}><th>{a}</th><td>{b === '미확인' ? <span className="tag no">미확인</span> : b}</td></tr>)}</tbody></table><h2>미확인 항목</h2>{un.length ? <ul>{un.map(k => <li key={k}><b>{FIELDS[k]}</b>: {i.f[k].v ? '적은 값이 있지만 확인하지 않았습니다' : question(i, k)}</li>)}</ul> : <p>없습니다.</p>}</section></div>
    <section className="box flat"><div className="row"><button className="btn" onClick={() => exportCsv([i])}>이 상품 CSV 받기</button><span className="hint">팀이 아직 확정하지 않은 공통 형식 초안입니다. 특정 쇼핑몰의 업로드 규격은 확인하지 않았습니다.</span></div></section>
    <details className="box"><summary>작업 기록 {i.log.length}건</summary><ul className="log">{[...i.log].reverse().map((l, n) => <li key={n}>{when(l.at)} · <b>{l.who}</b> · {l.what}</li>)}</ul></details></>
}
createRoot(document.getElementById('root')!).render(<App />)
