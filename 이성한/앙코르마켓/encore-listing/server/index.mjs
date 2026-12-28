// 앙코르 마켓 상품등록 준비 도우미 서버. encore-market/server/index.mjs에서 가져와 고쳤다. 이 컴퓨터 안에서만 열리고, AI 로그인 정보는 화면으로 보내지 않는다.
import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { appendFile, mkdir, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import Anthropic from '@anthropic-ai/sdk'
import { JOBS, MODEL, run } from './jobs.mjs'

const PORT = Number(process.env.PORT) || 8791, HOSTS = new Set([`localhost:${PORT}`, `127.0.0.1:${PORT}`])
const PAGES = [new URL('../../앙코르마켓_상품등록도우미.html', import.meta.url)]
const client = new Anthropic({ timeout: 60_000, maxRetries: 1 })
// 진짜 Claude API 주소로 부를 때만 실제 호출로 적는다. 다른 주소(점검용 가짜 응답)는 기록과 화면에서 따로 구분한다
const REAL = new URL(client.baseURL).host === 'api.anthropic.com', LOGS = new URL('../logs/', import.meta.url), LOG = new URL(REAL ? 'ai-calls.jsonl' : 'ai-calls-mock.jsonl', LOGS)
let known = false
/** 호출마다 한 줄. 사진, 메모 원문, 로그인 정보는 적지 않는다. 답에는 상품 정보가 들어 있으니 공개하기 전에 읽어 본다 */
async function note(x) { try { await mkdir(LOGS, { recursive: true }); await appendFile(LOG, JSON.stringify(x) + '\n') } catch (e) { console.error('호출 기록을 쓰지 못했습니다:', e?.message) } }
/** 호출 한 번. 성공과 실패를 모두 적는다. reached는 AI 회사의 서버가 응답했는지 */
async function ask(job, input) {
  const id = randomUUID(), t = Date.now(), base = { id, at: new Date(t).toISOString(), kind: REAL ? 'real' : 'mock', job, asked: MODEL }
  try {
    const r = await run(client, job, input)
    await note({ ...base, ok: true, reached: true, model: r.model, ms: Date.now() - t, requestId: r.requestId, usage: r.usage, answer: r.answer })
    return { answer: r.answer, call: { id, at: base.at, model: r.model, mock: !REAL } }
  } catch (e) {
    const code = why(e)
    await note({ ...base, ok: false, reached: e?.status !== undefined || code === 'refused' || code === 'answer', ms: Date.now() - t, error: code, status: e?.status ?? null, requestId: e?.requestID ?? null })
    throw e
  }
}
const send = (res, code, body, type = 'application/json; charset=utf-8') => { res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }); res.end(type.startsWith('application/json') ? JSON.stringify(body) : body) }
/** 화면에는 종류만 알리고, 자세한 오류는 이 창에만 적는다 */
function why(e) {
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return 'auth'
  // 잔액 부족은 전용 오류 종류가 없어 글로 가린다
  if (e instanceof Anthropic.APIError && (e.status === 402 || /credit balance/i.test(e.message))) return 'credit'
  if (e instanceof Anthropic.RateLimitError) return 'busy'
  if (e instanceof Anthropic.APIConnectionError) return 'network'
  if (e instanceof Anthropic.BadRequestError) return 'request'
  if (e instanceof Anthropic.APIError) return e.status >= 500 ? 'busy' : 'request'
  return e?.code ?? (/auth|api ?key|credential/i.test(String(e?.message)) ? 'auth' : 'failed')
}
async function body(req) {
  const parts = []; let n = 0
  for await (const c of req) { n += c.length; if (n > 3_000_000) throw Object.assign(new Error('too large'), { code: 'request' }); parts.push(c) }
  try { return JSON.parse(Buffer.concat(parts).toString('utf8')) } catch { throw Object.assign(new Error('bad json'), { code: 'request' }) }
}
createServer(async (req, res) => {
  // 다른 사이트가 이 서버로 AI 요금을 쓰지 못하게 주소와 출처를 확인한다
  const from = req.headers.origin
  if (!HOSTS.has(req.headers.host ?? '') || (from && !HOSTS.has(from.replace('http://', '')))) return send(res, 403, { error: 'request' })
  try {
    if (req.method === 'GET' && (req.url === '/' || req.url === '/index.html')) {
      for (const p of PAGES) try { return send(res, 200, await readFile(p), 'text/html; charset=utf-8') } catch { /* 다음 파일 */ }
      return send(res, 404, 'npm run build를 먼저 실행해 주세요.', 'text/plain; charset=utf-8')
    }
    if (req.method === 'GET' && req.url === '/api/health') {
      // 요금이 들지 않는 모델 조회로 로그인까지 확인한다
      if (!known) { await client.models.retrieve(MODEL); known = true }
      return send(res, 200, { ok: true, model: MODEL, mock: !REAL })
    }
    if (req.method === 'POST' && JOBS.includes(req.url.slice(5)) && req.url.startsWith('/api/')) {
      if (!from || !req.headers['content-type']?.startsWith('application/json')) return send(res, 403, { error: 'request' })
      return send(res, 200, await ask(req.url.slice(5), await body(req)))
    }
    if (req.url === '/favicon.ico') { res.writeHead(204); return res.end() }
    send(res, 404, { error: 'request' })
  } catch (e) { const code = why(e); console.error(new Date().toLocaleTimeString('ko-KR'), req.url, code, e?.message); if (code === 'auth') known = false; send(res, code === 'request' ? 400 : 502, { error: code }) }
}).listen(PORT, '127.0.0.1', () => console.log(`앙코르 마켓 상품등록 준비: http://localhost:${PORT}\n모델: ${MODEL}${REAL ? '' : ' (점검용 가짜 응답, 실제 AI 아님)'}\n호출 기록: ${fileURLToPath(LOG)}\n멈추려면 Ctrl+C`))
