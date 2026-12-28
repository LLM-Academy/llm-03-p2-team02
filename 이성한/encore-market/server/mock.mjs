// 점검용 가짜 응답 서버. 실제 AI를 부르지 않으며, 여기서 나온 제안은 AI 작동의 증거가 아니다.
// MOCK=ok(기본) | refusal | busy | credit | broken | blurry 로 가정한 상황을 고른다
import { createServer } from 'node:http'
const how = process.env.MOCK || 'ok', port = (Number(process.env.PORT) || 8787) + 1
const answer = { photo: 'ok', name: '검정 배지', kind: 'badge', color: '검정', material: '금속', use: '겉옷이나 가방에 달기', styles: ['캐주얼'], themes: ['rock', 'indie'], story: '검정 옷이나 가방에 다는 작은 배지입니다.', why: '가짜 응답입니다. 사진을 보지 않았습니다.', unsure: ['themes'] }
createServer(async (req, res) => {
  for await (const _ of req) { /* 읽고 버린다 */ }
  const send = (code, x) => { res.writeHead(code, { 'content-type': 'application/json', 'request-id': 'mock' }); res.end(JSON.stringify(x)) }
  if (req.method === 'GET') return send(200, { type: 'model', id: 'mock', display_name: 'mock', created_at: '2026-01-01T00:00:00Z' })
  if (how === 'busy') return send(529, { type: 'error', error: { type: 'overloaded_error', message: 'mock' } })
  if (how === 'credit') return send(400, { type: 'error', error: { type: 'invalid_request_error', message: 'Your credit balance is too low (mock)' } })
  const text = how === 'broken' ? '{"photo":' : JSON.stringify(how === 'blurry' ? { ...answer, photo: 'blurry' } : answer)
  send(200, { id: 'msg_mock', type: 'message', role: 'assistant', model: 'mock (가짜 응답)', content: how === 'refusal' ? [] : [{ type: 'text', text }], stop_reason: how === 'refusal' ? 'refusal' : 'end_turn', stop_sequence: null, usage: { input_tokens: 0, output_tokens: 0 } })
}).listen(port, '127.0.0.1', async () => {
  // 진짜 키가 있어도 가짜 서버로는 보내지 않는다
  delete process.env.ANTHROPIC_AUTH_TOKEN; process.env.ANTHROPIC_API_KEY = 'mock'; process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${port}`
  await import('./index.mjs')
})
