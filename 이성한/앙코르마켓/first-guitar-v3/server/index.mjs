// 「부산에서 첫 기타 고르기」 서버. AI 키는 환경변수에서만 읽고 화면으로 보내지 않는다.
import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { networkInterfaces } from 'node:os'
import { appendFile, copyFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import Anthropic from '@anthropic-ai/sdk'
import { MODEL, askMore, explore } from './ai.mjs'
import { pick } from '../src/logic/pick.ts'
import { validate } from '../src/logic/validate.ts'
import { newReviews } from '../src/logic/review.ts'
import { apply, split } from '../src/logic/ledger.ts'
import { toFiles } from './photos.mjs'
import { AREA, HUE, KIND, LIKED, PLAY, ROUTE, ENV } from '../src/logic/words.ts'

const PORT = Number(process.env.PORT) || 8790, HOST = process.env.HOST || '127.0.0.1', LIMIT = Number(process.env.AI_LIMIT) || 30
const lan = HOST === '127.0.0.1' ? [] : Object.values(networkInterfaces()).flat().filter(n => n && n.family === 'IPv4' && !n.internal).map(n => n.address)
const HOSTS = new Set(['localhost', '127.0.0.1', ...lan].map(h => `${h}:${PORT}`))
const ROOT = new URL('../', import.meta.url), DATA = new URL(process.env.DATA_DIR ? `file:///${process.env.DATA_DIR.replaceAll('\\', '/').replace(/\/?$/, '/')}` : 'data/', ROOT), LOGS = new URL('logs/', ROOT), PAGES = [new URL('dist/index.html', ROOT), new URL('../앙코르마켓_첫기타_v3.html', ROOT)]
const NAMES = ['catalog', 'brands', 'models', 'options', 'photos', 'offers', 'gear', 'stores', 'settings']
const client = new Anthropic({ timeout: 60_000, maxRetries: 1 })
// 진짜 Claude API로 부를 때만 real로 적는다. 가짜 응답은 파일도 따로 쓴다
const REAL = new URL(client.baseURL).host === 'api.anthropic.com', KINDNAME = REAL ? 'real' : 'mock', TAIL = REAL ? '' : '-mock'
const note = async (file, x) => { try { await mkdir(LOGS, { recursive: true }); await appendFile(new URL(file + TAIL + '.jsonl', LOGS), JSON.stringify(x) + '\n') } catch (e) { console.error('기록을 쓰지 못했습니다:', e?.message) } }
const load = async () => Object.fromEntries(await Promise.all(NAMES.map(async n => [n, JSON.parse(await readFile(new URL(n + '.json', DATA), 'utf8'))])))
const bad = () => Object.assign(new Error('request'), { code: 'request' })
let recent = []

/** AI 한 번. 성공과 실패를 모두 적는다. 손님이 적은 글은 기록하지 않는다 */
async function ai(job, run, more = {}) {
  const t = Date.now(), base = { id: randomUUID(), at: new Date(t).toISOString(), kind: KINDNAME, job, asked: MODEL, ...more }
  // 도구를 쓰면 한 번에 여러 번 부르므로 요청마다 센다
  const tick = () => { const n = Date.now(); recent = recent.filter(x => n - x < 600_000); if (recent.length >= LIMIT) throw Object.assign(new Error('limit'), { code: 'limit' }); recent.push(n) }
  try {
    const r = await run(tick)
    await note('ai-calls', { ...base, ok: true, reached: true, model: r.model, requestId: r.requestId, requestIds: r.requestIds, turns: r.turns, ms: Date.now() - t, usage: r.usage, output: r.out, dropped: r.dropped, ...(r.used ? { used: r.used } : {}) })
    return { ...r.out, dropped: r.dropped, call: { id: base.id, at: base.at, model: r.model, mock: !REAL } }
  } catch (e) {
    const code = why(e)
    await note('ai-calls', { ...base, ok: false, reached: e?.status !== undefined || code === 'refused' || code === 'answer', ms: Date.now() - t, error: code, status: e?.status ?? null, requestId: e?.requestID ?? null })
    throw e
  }
}
function why(e) {
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return 'auth'
  // 잔액 부족은 전용 오류 종류가 없어 글로 가린다
  if (e instanceof Anthropic.APIError && (e.status === 402 || /credit balance/i.test(e.message))) return 'credit'
  if (e instanceof Anthropic.RateLimitError) return 'busy'
  if (e instanceof Anthropic.APIConnectionError) return 'network'
  if (e instanceof Anthropic.APIError) return e.status >= 500 ? 'busy' : 'request'
  return e?.code ?? (/auth|api ?key|credential/i.test(String(e?.message)) ? 'auth' : 'failed')
}
const idOf = v => (typeof v === 'string' ? v.slice(0, 40) : null)
const labels = v => (Array.isArray(v) ? v : []).slice(0, 12).map(i => String(i).slice(0, 60))
const some = (v, o) => (Array.isArray(v) ? v.filter(x => typeof x === 'string' && Object.hasOwn(o, x)) : [])
/** 화면에서 온 조건을 다시 확인한다 */
function condOf(c) {
  if (!c || !Number.isInteger(c.budget) || c.budget < 10000 || c.budget > 100_000_000) throw bad()
  return {
    music: (Array.isArray(c.music) ? c.music : []).filter(x => typeof x === 'string').slice(0, 6).map(x => x.slice(0, 20)), artists: typeof c.artists === 'string' ? c.artists.slice(0, 120) : '', play: some(c.play, PLAY),
    type: ['electric', 'acoustic'].includes(c.type) ? c.type : 'any', hand: ['right', 'left'].includes(c.hand) ? c.hand : null, budget: c.budget, liked: some(c.liked, LIKED), owned: some(c.owned, KIND), buy: some(c.buy, KIND), env: Object.hasOwn(ENV, c.env) ? c.env : null, route: Object.hasOwn(ROUTE, c.route) ? c.route : 'store', areas: some(c.areas, AREA), setup: c.setup === true,
    brands: (Array.isArray(c.brands) ? c.brands : []).filter(x => typeof x === 'string').slice(0, 20).map(x => x.slice(0, 40)), colors: some(c.colors, HUE), colorOnly: c.colorOnly === true,
  }
}
function send(res, code, x, type = 'application/json; charset=utf-8') { res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }); res.end(typeof x === 'string' || Buffer.isBuffer(x) ? x : JSON.stringify(x)) }
async function body(req, max = 1_000_000) {
  const parts = []; let n = 0
  for await (const c of req) { n += c.length; if (n > max) throw bad(); parts.push(c) }
  try { return JSON.parse(Buffer.concat(parts).toString('utf8')) } catch { throw bad() }
}
/** 자료 파일을 쓴다. 앞의 파일은 .bak으로 남긴다 */
async function write(data) {
  const next = { ...data, photos: await toFiles(data.photos, new URL('photos/', DATA)), settings: { ...data.settings, version: new Date().toISOString() } }
  for (const n of NAMES) { const f = new URL(n + '.json', DATA), tmp = new URL(n + '.tmp', DATA); await copyFile(f, new URL(n + '.json.bak', DATA)); await writeFile(tmp, JSON.stringify(next[n], null, 2) + '\n'); await rename(tmp, f) }
  return next
}
/** 팀 점검 화면에 보일 기록. 실제 AI와 가짜 응답을 섞어 세지 않는다 */
async function review() {
  const read = async f => { try { return (await readFile(new URL(f, LOGS), 'utf8')).trim().split('\n').filter(Boolean).map(l => JSON.parse(l)) } catch { return [] } }
  const calls = await read(`ai-calls${TAIL}.jsonl`), done = await read(`decisions${TAIL}.jsonl`), real = calls.filter(c => c.kind === 'real'), text = v => (v == null || v === '' || (Array.isArray(v) && !v.length) ? '없음' : typeof v === 'string' ? v : JSON.stringify(v))
  const rows = [...calls.map(c => ({ at: c.at, title: `${c.kind === 'real' ? '실제 AI' : '가짜 응답'} ${c.job === 'ask' ? '요구 해석' : '자료 조회와 설명'}: ${c.ok ? '성공' : `실패 (${c.error})`}`, lines: [['모델', text(c.model ?? c.asked)], ['요청 ID', text(c.requestIds ?? c.requestId)], ['호출 번호', c.id], ...(c.job === 'ask' && c.ok ? [['해석한 조건', text(c.output.draft)], ['추가 질문', text(c.output.questions.map(q => q.ask))]] : []), ...(c.used ? [['읽은 자료', text(c.used.read)], ['고른 자료', text(c.used.offers)], ['자료 판', c.used.version]] : []), ['코드가 버린 말', text(c.dropped)]] })),
    ...done.map(x => x.event === 'sheet' ? { at: x.at, title: '준비서에 쓴 자료', lines: [['호출 번호', text(x.callId)], ['모델', x.used.model], ['판매 상품', `${x.used.offer} (상품 번호 ${x.used.sku})`], ['매장', x.used.store], ['자료 판', x.used.version]] } : { at: x.at, title: '사람이 조건 확정', lines: [['호출 번호', text(x.callId)], ['사람이 고친 오해', text(x.corrected)], ['반영하지 않은 초안', text(x.changed)], ['확정한 조건', text(x.final)], ['코드가 낸 후보', text(x.checks.map(k => k.offer))]] })]
  return { mock: !REAL, real: real.filter(c => c.ok).length, failed: real.filter(c => !c.ok).length, rows: rows.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 30) }
}
const start = await load(), wrong = validate(start)
if (wrong.length) { console.error('data 폴더를 고쳐 주세요:\n- ' + wrong.join('\n- ')); process.exit(1) }

createServer(async (req, res) => {
  // 다른 사이트가 이 서버로 AI 요금을 쓰지 못하게 주소와 출처를 확인한다
  const from = req.headers.origin, local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '')
  if (!HOSTS.has(req.headers.host ?? '') || (from && !HOSTS.has(from.replace('http://', '')))) return send(res, 403, { error: 'request' })
  const at = `${req.method} ${(req.url ?? '').split('?')[0]}`
  try {
    if (at === 'GET /' || at === 'GET /index.html') {
      for (const p of PAGES) try { return send(res, 200, await readFile(p), 'text/html; charset=utf-8') } catch { /* 다음 파일 */ }
      return send(res, 404, 'npm run build를 먼저 실행해 주세요.', 'text/plain; charset=utf-8')
    }
    if (at === 'GET /api/data') return send(res, 200, { data: await load(), ai: { model: MODEL, mock: !REAL }, team: local })
    if (at === 'GET /api/log') return local ? send(res, 200, await review()) : send(res, 403, { error: 'local' })
    if (at.startsWith('GET /photos/')) {
      const f = /^GET \/photos\/([\w-]+\.(webp|jpg|png))$/.exec(at), d = f && await load()
      // 허락을 확인한 사진만 내준다
      if (!f || !d.photos.some(p => p.file === f[1] && p.permission === 'allowed')) return send(res, 404, { error: 'request' })
      return send(res, 200, await readFile(new URL('photos/' + f[1], DATA)), 'image/' + (f[2] === 'jpg' ? 'jpeg' : f[2]))
    }
    if (at === 'GET /favicon.ico') { res.writeHead(204); return res.end() }
    if (req.method !== 'POST' || !from || !req.headers['content-type']?.startsWith('application/json')) return send(res, 404, { error: 'request' })
    const x = await body(req, local ? 12_000_000 : undefined)
    if (at === 'POST /api/ask') { const d = await load(); return send(res, 200, await ai('ask', tick => askMore(client, x, d, tick))) }
    if (at === 'POST /api/explore') {
      const cond = condOf(x.cond), d = await load(), now = Date.now(), r = pick(cond, d, now, x.preview === true, {}, 12)
      if (!r.list.length) return send(res, 200, { picks: [], steps: [], dropped: [], call: null })
      return send(res, 200, await ai('explore', tick => explore(client, cond, r, d, now, tick), { from: idOf(x.callId) }))
    }
    if (at === 'POST /api/decision') {
      // 사람이 무엇을 고쳐 확정했는지와 코드의 검사 결과. 적은 글은 받지 않는다
      const c = condOf(x.cond), now = Date.now(), r = pick(c, await load(), now, x.preview === true)
      await note('decisions', { at: new Date(now).toISOString(), kind: typeof x.callId === 'string' ? KINDNAME : 'no-ai', callId: typeof x.callId === 'string' ? x.callId.slice(0, 40) : null, changed: labels(x.changed), corrected: labels(x.corrected), final: { ...c, artists: undefined }, preview: x.preview === true, checks: r.list.map(p => ({ offer: p.offer.id, known: p.bill.known, status: p.bill.status, pending: p.bill.pending.map(q => q.key), twice: p.bill.twice })), sold: r.sold.map(p => p.offer.id), nowhere: r.nowhere, out: r.out.map(o => ({ model: o.model.id, why: o.why })) })
      return send(res, 200, { ok: true })
    }
    if (at === 'POST /api/chosen') {
      // 준비서를 만든 자료의 번호. 가격과 상태가 바뀌어도 나중에 되짚을 수 있다
      const d = await load(), o = d.offers.find(i => i.id === x.offer); if (!o) throw bad()
      await note('decisions', { at: new Date().toISOString(), event: 'sheet', kind: typeof x.callId === 'string' ? KINDNAME : 'no-ai', callId: idOf(x.callId), used: { version: d.settings.version, model: o.modelId, offer: o.id, sku: o.sku, store: o.storeId } })
      return send(res, 200, { ok: true })
    }
    if (at === 'POST /api/data') {
      if (!local) return send(res, 403, { error: 'local' })
      const e = validate(x.data); if (e.length) return send(res, 400, { error: 'data', list: e.slice(0, 8) })
      const old = await load(); if (x.version !== old.settings.version) return send(res, 409, { error: 'changed' })
      const fresh = newReviews(old, x.data); if (fresh.length > 1) return send(res, 400, { error: 'data', list: ['대조는 한 번에 하나씩만 저장할 수 있습니다'] })
      return send(res, 200, { data: await write(x.data) })
    }
    if (at === 'POST /api/review') {
      // 다른 브라우저에서 내보낸 검수 기록. 값은 받지 않고 사람이 짚은 기록만, 자료가 그대로일 때 옮긴다
      if (!local) return send(res, 403, { error: 'local' })
      const old = await load(); if (x.version !== old.settings.version) return send(res, 409, { error: 'changed' })
      if (!Array.isArray(x.rows) || x.rows.length > 2000) throw bad()
      // 이미 있는 기록과 다르면 덮어쓰지 않는다. 화면에서 사람이 바꾸겠다고 고른 것만 바꾼다
      const add = (Array.isArray(x.photos) ? x.photos : []).slice(0, 200).filter(p => p?.id && !old.photos.some(o => o.id === p.id)).map(p => ({ ...p, review: null })), base = { ...old, photos: [...old.photos, ...add] }
      if (x.replace !== true && split(base, x.rows).hit.length) return send(res, 409, { error: 'data', list: ['이미 있는 대조 기록과 다릅니다. 바꿀지 하나씩 골라 주세요'] })
      const r = apply(base, x.rows), e = validate(r.data); if (e.length) return send(res, 400, { error: 'data', list: e.slice(0, 8) })
      return send(res, 200, { ...r, data: r.used.length || add.length ? await write(r.data) : old })
    }
    send(res, 404, { error: 'request' })
  } catch (e) { const code = why(e); console.error(new Date().toLocaleTimeString('ko-KR'), req.url, code, code === 'failed' ? e : e?.message); send(res, code === 'request' ? 400 : code === 'limit' ? 429 : 502, { error: code }) }
}).listen(PORT, HOST, () => console.log(`부산에서 첫 기타 고르기: http://localhost:${PORT}${lan.map(a => `\n같은 와이파이의 휴대전화: http://${a}:${PORT}`).join('')}\n모델: ${MODEL}${REAL ? '' : ' (점검용 가짜 응답, 실제 AI 아님)'}\n기록: ${fileURLToPath(LOGS)}\n멈추려면 Ctrl+C`))
