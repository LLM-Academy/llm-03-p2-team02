// 점검용 가짜 응답 서버. 실제 AI를 부르지 않으며, 여기서 나온 글은 AI 작동의 증거가 아니다.
// MOCK=ok(기본) | lie(없는 값을 지어낸 답) | refusal | busy | credit | broken 으로 가정한 상황을 고른다
import { createServer } from 'node:http'
const how = process.env.MOCK || 'ok', port = (Number(process.env.PORT) || 8790) + 1, lie = how === 'lie'
/** 단어만 보고 읽는 단순한 흉내. 「친구가 왼손잡이」도 왼손으로 읽어, 손님이 고쳐 주는 흐름을 시험할 수 있다 */
function ask(user) {
  const said = [user.예산에적은글, user.손님이적은글, ...user.추가질문의답.map(a => a.답)].join(' '), fix = user.손님이고쳐준것.map(f => f.손님의말).join(' '), all = said + ' ' + fix, basis = []
  const find = (field, re, v, none = null, from = all) => { const m = re.exec(from); if (!m) return none; basis.push({ field, quote: m[0] }); return v }
  const fixedHand = find('hand', /오른손/, 'right', null, fix) ?? (fix.includes('왼손') ? 'left' : null)
  return {
    summary: fix ? '가짜 응답입니다. 고쳐 주신 내용으로 바꿨습니다.' : '가짜 응답입니다. 적어 주신 조건을 정리했습니다.',
    questions: user.추가질문의답.length ? [] : [...(user.뮤지션 && !user.뮤지션에서좋아하는것.length ? [{ kind: 'artist', ask: '그 음악의 소리, 연주하는 방식, 기타의 생김새 가운데 무엇이 좋으세요?', why: '이름만으로 기타를 정하지 않으려고 묻습니다.' }] : []), ...(/통기타/.test(all) && /리프/.test(all) ? [{ kind: 'conflict', ask: '통기타와 거친 리프 가운데 어느 쪽이 더 중요하세요?', why: '거친 리프는 보통 일렉에서 냅니다.' }] : []), { kind: 'missing', ask: '노래를 부르며 반주하고 싶으세요, 리프를 치고 싶으세요?', why: '일렉과 통기타 중 어느 쪽을 볼지 정합니다.' }, ...(lie ? [{ kind: 'missing', ask: '사진은 https://example.com/a.jpg 에서 보세요', why: '사진 사용 허락을 받았습니다.' }, { kind: 'missing', ask: '99만원짜리 모델은 어떠세요?', why: '90% 일치합니다.' }] : [])],
    draft: { type: find('type', /통기타/, 'acoustic') ?? find('type', /일렉/, 'electric'), hand: fixedHand ?? find('hand', /왼손/, 'left'), play: find('play', /리프/, ['drive'], []), env: find('env', /밤|아파트/, 'quiet'), route: find('route', /헤드폰/, 'headphone'), owned: find('owned', /튜너(가|는)? 있/, ['tuner'], []), areas: find('areas', /해운대/, ['haeundae'], []), liked: find('liked', /소리가 좋/, ['sound'], []), brands: find('brands', /야마하/, ['yamaha'], []), colors: lie ? ['white'] : find('colors', /파란|파랑/, ['blue'], []), colorRule: find('colorRule', /아니면 안/, 'only'), budgetQuote: lie ? '77만원' : (/[\d,]+\s*만?\s*원?/.exec(all)?.[0] ?? null) },
    basis: [...basis, ...(lie ? [{ field: 'hand', quote: '손님이 하지 않은 말' }] : [])],
  }
}
/** 도구를 차례로 부르는 흉내: 찾기 → 읽기와 매장 → 답 */
function agent(messages) {
  const back = messages.flatMap(m => (m.role === 'user' && Array.isArray(m.content) ? m.content : [])).filter(b => b.type === 'tool_result'), use = (name, input = {}) => ({ type: 'tool_use', id: `toolu_mock_${messages.length}_${name}_${input.id ?? ''}`, name, input })
  if (!back.length) return [use('find_guitars')]
  const ids = JSON.parse(back[0].content).후보.map(x => x.id)
  if (back.length === 1) return [...ids.slice(0, lie ? 1 : 3).map(id => use('read_guitar', { id })), use('check_store')]
  const read = back.slice(1, -1).map(b => JSON.parse(b.content))
  return { picks: [...read.map(m => ({ model: m.id, fits: [{ text: '가짜 응답입니다. 고르신 연주에 맞춰 볼 만한 구성입니다.', fact: m.사양[0]?.id ?? null }, ...(lie ? [{ text: '부산 매장에 있습니다. 가격은 123,456원입니다.', fact: null }] : [])], misses: [{ text: lie ? '좋아하는 뮤지션과 똑같은 소리가 납니다.' : '가짜 응답입니다. 실제로 쳐 보고 정하세요.', fact: null }, ...(lie ? [{ text: '분홍색 옵션도 팝니다.', fact: null }] : [])], ask: ['가짜 응답입니다. 이 기타를 앉아서 쳤을 때 편한지 볼 수 있나요?'] })), ...(lie && ids[1] ? [{ model: ids[1], fits: [], misses: [], ask: [] }] : [])] }
}
createServer(async (req, res) => {
  const parts = []; for await (const c of req) parts.push(c)
  const send = (code, x) => { res.writeHead(code, { 'content-type': 'application/json', 'request-id': 'mock' }); res.end(JSON.stringify(x)) }
  if (how === 'busy') return send(529, { type: 'error', error: { type: 'overloaded_error', message: 'mock' } })
  if (how === 'credit') return send(400, { type: 'error', error: { type: 'invalid_request_error', message: 'Your credit balance is too low (mock)' } })
  const q = JSON.parse(Buffer.concat(parts).toString('utf8')), a = q.tools ? agent(q.messages) : ask(JSON.parse(q.messages[0].content))
  const content = how === 'refusal' ? [] : how === 'broken' ? [{ type: 'text', text: '{"picks":' }] : Array.isArray(a) ? a : [{ type: 'text', text: JSON.stringify(a) }]
  send(200, { id: 'msg_mock', type: 'message', role: 'assistant', model: 'mock (가짜 응답)', content, stop_reason: how === 'refusal' ? 'refusal' : content[0]?.type === 'tool_use' ? 'tool_use' : 'end_turn', stop_sequence: null, usage: { input_tokens: 0, output_tokens: 0 } })
}).listen(port, '127.0.0.1', async () => {
  // 진짜 키가 있어도 가짜 서버로는 보내지 않는다
  delete process.env.ANTHROPIC_AUTH_TOKEN; process.env.ANTHROPIC_API_KEY = 'mock'; process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${port}`
  await import('./index.mjs')
})
