import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Cond, Data } from '../types.ts'
import { Fail, WHY, ask, packed, type Server } from '../api.ts'
import { parseMoney } from '../logic/money.ts'
import { clashes } from '../logic/clash.ts'
import { brandsWith, brandsWithout, storesIn, wanted } from '../logic/pick.ts'
import { AREA, ENV, HAND, HUE, KIND, LIKED, PLAY, ROUTE, TYPE, won } from '../logic/words.ts'
import type { Draft, DraftKey, Fix, Session } from '../saved.ts'
import { Page, Sheet, Wait } from '../bits.tsx'
import { Budget, PARTS, Part } from './Input.tsx'

type Row = { key: string; field: DraftKey; label: string; to: string; apply: Partial<Cond> }
/** AI 초안 가운데 손님이 고른 것과 다른 것만 제안으로 보여 준다 */
const names = (ids: string[]) => ids.map(i => packed.brands.find(b => b.id === i)?.name ?? i).join(', ')
export function rows(s: Session): Row[] {
  const d = s.asked?.draft, c = s.cond, out: Row[] = []; if (!d) return out
  const m = d.budgetQuote ? parseMoney(d.budgetQuote) : null
  if (m?.ok && m.amount !== c.budget) out.push({ key: '총예산', field: 'budgetQuote', label: `적어 주신 「${d.budgetQuote}」`, to: won(m.amount), apply: { budget: m.amount } })
  if (d.type && d.type !== c.type) out.push({ key: '종류', field: 'type', label: '기타 종류', to: TYPE[d.type], apply: { type: d.type } })
  if (d.hand && d.hand !== c.hand) out.push({ key: '방향', field: 'hand', label: '방향', to: HAND[d.hand], apply: { hand: d.hand } })
  const play = d.play.filter(p => !c.play.includes(p)); if (play.length) out.push({ key: '연주', field: 'play', label: '하고 싶은 연주 추가', to: play.map(p => PLAY[p]).join(', '), apply: { play: [...c.play, ...play] } })
  if (d.env && d.env !== c.env) out.push({ key: '환경', field: 'env', label: '연습할 곳', to: ENV[d.env], apply: { env: d.env } })
  if (d.route && d.route !== c.route && (d.type ?? c.type) !== 'acoustic') out.push({ key: '연습 경로', field: 'route', label: '일렉 소리를 듣는 방법', to: ROUTE[d.route], apply: { route: d.route } })
  const own = d.owned.filter(k => !c.owned.includes(k)); if (own.length) out.push({ key: '보유', field: 'owned', label: '이미 가진 것 추가', to: own.map(k => KIND[k]).join(', '), apply: { owned: [...c.owned, ...own] } })
  const liked = d.liked.filter(k => !c.liked.includes(k)); if (liked.length) out.push({ key: '좋아하는 점', field: 'liked', label: '그 음악에서 좋아하는 점 추가', to: liked.map(k => LIKED[k]).join(', '), apply: { liked: [...c.liked, ...liked] } })
  const areas = (d.areas ?? []).filter(a => !c.areas.includes(a)); if (areas.length) out.push({ key: '권역', field: 'areas', label: '갈 수 있는 곳 추가', to: areas.map(a => AREA[a]).join(' / '), apply: { areas: [...c.areas, ...areas] } })
  const brands = (d.brands ?? []).filter(b => !c.brands.includes(b)); if (brands.length) out.push({ key: '브랜드', field: 'brands', label: '좋아하는 브랜드 추가', to: names(brands), apply: { brands: [...c.brands, ...brands] } })
  const colors = (d.colors ?? []).filter(h => !c.colors.includes(h)); if (colors.length) out.push({ key: '색', field: 'colors', label: '좋아하는 색 추가', to: colors.map(h => HUE[h]).join(', '), apply: { colors: [...c.colors, ...colors] } })
  if (d.colorRule === 'only' && !c.colorOnly && c.colors.length) out.push({ key: '색 조건', field: 'colorRule', label: '색을 꼭 지킬지', to: '이 색만 보기', apply: { colorOnly: true } })
  return out.filter(r => !s.skip?.includes(r.key + ':' + r.to))
}
const SAY: { [K in DraftKey]: (d: Draft) => string } = { type: d => (d.type ? TYPE[d.type] : ''), hand: d => (d.hand ? HAND[d.hand] : ''), play: d => d.play.map(p => PLAY[p]).join(', '), env: d => (d.env ? ENV[d.env] : ''), route: d => (d.route ? ROUTE[d.route] : ''), owned: d => d.owned.map(k => KIND[k]).join(', '), areas: d => (d.areas ?? []).map(a => AREA[a]).join(' / '), brands: d => names(d.brands ?? []), colors: d => (d.colors ?? []).map(h => HUE[h]).join(', '), colorRule: d => (d.colorRule === 'only' ? '이 색만 보기' : d.colorRule === 'prefer' ? '다른 색도 보기' : ''), budgetQuote: d => d.budgetQuote ?? '', liked: d => d.liked.map(k => LIKED[k]).join(', ') }
export function Confirm({ s, put, data, server, done }: { s: Session; put: (x: Partial<Session>) => void; data: Data; server: Server | null; done: () => void }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null), [reply, setReply] = useState<Record<string, string>>({}), [wrong, setWrong] = useState<string | null>(null), [say, setSay] = useState(''), stop = useRef<AbortController | null>(null), [open, setOpen] = useState<number | null>(null), c = s.cond, set = (x: Partial<Cond>) => put({ cond: { ...c, ...x } })
  const run = async (answers: Session['answers'], fixes: Fix[] = s.fixes ?? []) => {
    const a = new AbortController(); stop.current = a; setBusy(true); setErr(null)
    try { const asked = await ask({ cond: c, budgetText: s.budgetText, text: s.text, answers, fixes }, a.signal); if (stop.current === a) { put({ asked, answers, fixes: fixes.map(f => f.now === undefined ? { ...f, now: SAY[f.field](asked.draft) || '비워 둠' } : f) }); setReply({}); setWrong(null); setSay('') } }
    catch (e) { if (stop.current === a) setErr(e instanceof Fail ? e.code : 'failed') } finally { if (stop.current === a) setBusy(false) }
  }
  useEffect(() => { if (server && !s.asked) void run(s.answers); return () => { stop.current?.abort(); stop.current = null } }, [])
  const Line = ({ n, label, children }: { n: number; label: string; children: ReactNode }) => <div><dt>{label}</dt><dd>{children}</dd><button type="button" className="link" aria-label={label + ' 고치기'} onClick={() => setOpen(n)}>고치기</button></div>
  const quote = (f: DraftKey) => s.asked?.basis?.find(b => b.field === f)?.quote, far = c.areas.length > 0 && !storesIn(c, data).length
  const sug = rows(s), qs = s.asked?.questions ?? [], guessed = !c.play.length && wanted(c).length > 0, qm = s.asked?.draft.budgetQuote ? parseMoney(s.asked.draft.budgetQuote) : null
  return <Page id="confirm" narrow art="a2" say="고친 뒤 확정하면 이 조건으로 찾습니다" title={<>이 조건이 맞나요?</>}>
    {!server && <div className="note"><b>AI 없이 진행하는 중</b><p>서버가 연결되지 않아 직접 고른 조건만 씁니다. 후보와 예산 검사는 그대로 됩니다.</p></div>}
    {server?.mock && <div className="note mock"><b>점검용 가짜 응답입니다. AI의 답이 아닙니다.</b></div>}
    {busy && <Wait text="AI가 적어 주신 내용을 정리하고 있습니다" stop={() => { stop.current?.abort(); stop.current = null; setBusy(false); setErr('stopped') }} />}
    {err && <div className="note warn" role="alert"><b>{WHY[err] ?? WHY.failed}</b><p>직접 고른 조건으로 그대로 확정하면 됩니다.</p>{err !== 'auth' && <button type="button" className="btn line" onClick={() => void run(s.answers)}>AI로 다시 정리하기</button>}</div>}
    {s.asked && !busy && <section className="stack"><h2>{s.asked.call.mock ? '가짜 응답이 정리한 초안' : 'AI가 정리한 초안'}</h2>{s.asked.summary && <p>{s.asked.summary}</p>}
      {sug.length > 0 && <ul className="sugg">{sug.map(r => <li key={r.key} className="guess"><div><small>{r.label}</small><b>{r.to}</b>{quote(r.field) && <small>「{quote(r.field)}」에서 읽었습니다</small>}</div><div className="row"><button type="button" className="btn line" aria-expanded={wrong === r.key} onClick={() => { setWrong(wrong === r.key ? null : r.key); setSay('') }}>아니에요</button><button type="button" className="btn" onClick={() => { set(r.apply); if (r.apply.budget) put({ budgetText: won(r.apply.budget), cond: { ...c, ...r.apply } }) }}>반영</button></div>
        {wrong === r.key && <div className="stack full"><label className="field full">어떻게 고칠까요?<small>AI가 이 말을 읽고 다시 정리합니다.</small><input type="text" maxLength={200} value={say} onChange={e => setSay(e.target.value)} /></label><div className="row"><button type="button" className="btn" disabled={!say.trim()} onClick={() => void run(s.answers, [...(s.fixes ?? []), { field: r.field, label: r.label.replace(' 추가', ''), was: r.to, say: say.trim() }])}>고쳐서 다시 정리하기</button><button type="button" className="btn line" onClick={() => { put({ skip: [...(s.skip ?? []), r.key + ':' + r.to] }); setWrong(null) }}>이 항목은 빼기</button></div></div>}</li>)}</ul>}
      {(s.fixes ?? []).some(f => f.now) && <div className="note fixed"><b>고쳐 주신 것</b><ul className="why">{s.fixes!.filter(f => f.now).map((f, i) => <li key={i}>{f.label}: {f.was} → {f.now}<small>「{f.say}」</small></li>)}</ul></div>}
      {qm && !qm.ok && !c.budget && <p className="bad">적어 주신 「{s.asked.draft.budgetQuote}」은 단위나 범위가 분명하지 않습니다. 아래 총예산에 다시 적어 주세요.</p>}
      {qs.length > 0 && <div className="stack full">{qs.map(q => <label key={q.ask} className="field full">{q.kind !== 'missing' && <em className="tag">{{ conflict: '서로 안 맞는 조건', artist: '좋아하는 점 확인', vague: '표현 확인' }[q.kind]}</em>}{q.ask}<small>{q.why}</small><input type="text" maxLength={300} value={reply[q.ask] ?? ''} onChange={e => setReply({ ...reply, [q.ask]: e.target.value })} /></label>)}
        <button type="button" className="btn line" disabled={!Object.values(reply).some(v => v.trim())} onClick={() => void run([...s.answers, ...qs.filter(q => reply[q.ask]?.trim()).map(q => ({ ask: q.ask, answer: reply[q.ask]! }))])}>답을 넣어 다시 정리하기</button></div>}</section>}
    {clashes(c).map(x => <div key={x.text} className="note warn clash"><b>조건이 서로 안 맞을 수 있습니다</b><p>{x.text}</p><button type="button" className="btn line" onClick={() => setOpen(x.part)}>이 조건 고치기</button></div>)}
    {c.artists.trim() && !c.liked.length && !qs.some(q => q.kind === 'artist') && <div className="note"><b>「{c.artists.trim()}」의 무엇이 좋으세요?</b><p>이름만으로는 기타를 고르지 않습니다. 소리, 연주하는 방식, 생김새 가운데 알려 주시면 매장에 그대로 전합니다.</p><button type="button" className="btn line" onClick={() => setOpen(0)}>고르기</button></div>}
    {brandsWithout(data, s.text + ' ' + s.answers.map(a => a.answer).join(' ')).map(b => <div key={b.id} className="note"><b>후보로 나오지 않는 브랜드: {b.ko} {b.name}</b><p>이 브랜드의 모델 자료를 아직 등록하지 않았습니다. 지금 비교할 수 있는 브랜드는 {brandsWith(data).map(x => x.name).join(', ')}입니다.</p></div>)}
    <dl className="spec lines">
      <Line n={0} label="음악">{[...c.music, c.artists.trim() && c.artists.trim() + (c.liked.length ? `의 ${c.liked.map(l => LIKED[l]).join(', ')}` : '')].filter(Boolean).join(', ') || '비워 둠'}</Line>
      <Line n={0} label="연주">{wanted(c).map(p => PLAY[p]).join(', ') || '비워 둠'}{guessed && <p className="hint">고른 음악에서 짐작했습니다. 다르면 고쳐 주세요.</p>}</Line>
      <Line n={1} label="총예산">{c.budget ? won(c.budget) : <span className="bad">아직 없음</span>}</Line>
      <Line n={1} label="가진 것">{c.owned.map(k => KIND[k]).join(', ') || '없음'}</Line>
      <Line n={1} label="함께 살 것">{c.buy.filter(k => !c.owned.includes(k)).map(k => KIND[k]).join(', ') || '고르지 않음'}</Line>
      <Line n={2} label="기타">{TYPE[c.type]}, {c.hand ? HAND[c.hand] : '방향은 상담'}</Line>
      <Line n={2} label="색">{c.colors.length ? `${c.colors.map(h => HUE[h]).join(', ')}${c.colorOnly ? '만 보기' : ' 좋아함, 다른 색도 보기'}` : '정하지 않음'}</Line>
      <Line n={2} label="브랜드">{c.brands.length ? `${names(c.brands)} 먼저` : '정하지 않음'}</Line>
      <Line n={3} label="연습">{c.env ? ENV[c.env] : '비워 둠'}{c.type !== 'acoustic' && <>, 일렉이면 {ROUTE[c.route]}</>}</Line>
      <Line n={3} label="갈 수 있는 곳">{c.areas.map(a => AREA[a]).join(' / ') || '정하지 않음'}</Line>
    </dl>
    {far && <div className="note warn"><b>고르신 권역에는 등록된 매장이 없습니다</b><p>지금 등록된 곳은 {data.stores.map(v => `${v.name}(${v.station})`).join(', ')}뿐입니다. 이대로 찾으면 후보를 내지 않습니다.</p><button type="button" className="btn" onClick={() => set({ areas: [...c.areas, ...data.stores.map(v => v.area)] })}>{data.stores[0]?.station}까지 갈 수 있어요</button></div>}
    {!c.budget && <Budget text={s.budgetText} amount={c.budget} set={(budgetText, budget) => put({ budgetText, cond: { ...c, budget } })} />}
    {open !== null && <Sheet title={PARTS[open]![0] + ' 고치기'} close={() => setOpen(null)}><div className="parts"><Part n={open} s={s} put={put} data={data} server={!!server} /></div><button type="button" className="btn wide" onClick={() => setOpen(null)}>고친 조건 보기</button></Sheet>}
    <div className="next">{sug.length > 0 && !busy && <p className="hint">「반영」을 누르지 않은 초안 {sug.length}개는 쓰지 않습니다.</p>}<div><button type="button" className="btn wide" disabled={!c.budget || busy} onClick={done}>{c.budget ? '확정하고 후보 찾기' : '총예산을 적어 주세요'}</button></div></div>
  </Page>
}
