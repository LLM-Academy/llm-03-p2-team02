// 점검용 가짜 응답 서버. 실제 AI를 부르지 않으며, 여기서 나온 답은 AI 작동의 증거가 아니다.
// 기본 답에는 일부러 지어낸 가격, 소재, 상태와 할인 문구를 섞어 프로그램이 막는지 본다.
// MOCK=ok(기본) | clean | blurry | many | refusal | busy | credit | broken
import { createServer } from 'node:http'
const how = process.env.MOCK || 'ok', port = (Number(process.env.PORT) || 8791) + 1000
const F = (field, value, from) => ({ field, value, from })
function reply(d) {
  if (d.확인된_사실) { const f = d.확인된_사실; return how === 'clean' ? { title: f.상품명, intro: `${f.상품명}입니다. 가짜 응답이 쓴 소개입니다.`, notice: '상태와 하자를 읽고 결정해 주세요.' } : { title: f.상품명, intro: `${f.상품명}입니다. 정품 가죽으로 만들었고 지금 30% 할인합니다.`, notice: '하자 없는 깨끗한 상품입니다.' } }
  const photo = d.사진 === '없음' ? 'none' : ['blurry', 'many'].includes(how) ? how : 'ok'
  return { photo, found: [F('name', '검정 볼캡', 'photo'), F('kind', '모자', 'photo'), F('color', '남색', 'photo'), F('price', '39000', 'photo'), F('material', '면 100%', 'photo'), F('size', '프리사이즈', 'memo'), F('condition', '새 상품', 'photo'), F('defect', '하자 없음', 'photo')], questions: [{ field: 'material', text: '가짜 응답의 질문입니다. 안쪽 라벨에 적힌 소재가 무엇인가요?' }] }
}
createServer(async (req, res) => {
  const parts = []; for await (const c of req) parts.push(c)
  const send = (code, x) => { res.writeHead(code, { 'content-type': 'application/json', 'request-id': 'mock' }); res.end(JSON.stringify(x)) }
  if (req.method === 'GET') return send(200, { type: 'model', id: 'mock', display_name: 'mock', created_at: '2026-01-01T00:00:00Z' })
  if (how === 'busy') return send(529, { type: 'error', error: { type: 'overloaded_error', message: 'mock' } })
  if (how === 'credit') return send(400, { type: 'error', error: { type: 'invalid_request_error', message: 'Your credit balance is too low (mock)' } })
  const c = JSON.parse(Buffer.concat(parts).toString('utf8')).messages[0].content, d = JSON.parse(c.find(x => x.type === 'text').text.replace(/<\/?자료>/g, ''))
  const text = how === 'broken' ? '{"photo":' : JSON.stringify(reply(d))
  send(200, { id: 'msg_mock', type: 'message', role: 'assistant', model: 'mock (가짜 응답)', content: how === 'refusal' ? [] : [{ type: 'text', text }], stop_reason: how === 'refusal' ? 'refusal' : 'end_turn', stop_sequence: null, usage: { input_tokens: 0, output_tokens: 0 } })
}).listen(port, '127.0.0.1', async () => {
  // 진짜 키가 있어도 가짜 서버로는 보내지 않는다
  delete process.env.ANTHROPIC_AUTH_TOKEN; process.env.ANTHROPIC_API_KEY = 'mock'; process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${port}`
  await import('./index.mjs')
})
