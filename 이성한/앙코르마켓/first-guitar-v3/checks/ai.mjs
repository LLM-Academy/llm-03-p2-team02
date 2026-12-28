// AI 네 단계(요구 해석 → 추가 질문과 오해 고치기 → 자료 조회 → 설명)를 서버에 직접 보내 확인한다.
// npm run ai:check       실제 Claude API. 요금이 든다. 로그인 정보가 없으면 「미검증」으로 끝난다
// npm run ai:check:mock  점검 스크립트가 맞게 도는지만 보는 가짜 응답. AI 검증이 아니며 증거 폴더에 쓰지 않는다
import { spawn } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
const mock = process.argv.includes('--mock'), PORT = mock ? 8984 : 8982, U = `http://localhost:${PORT}`, ROOT = new URL('../', import.meta.url), at = new Date()
const server = spawn(process.execPath, [mock ? 'server/mock.mjs' : 'server/index.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1' }, stdio: 'ignore' })
const post = async (path, x) => { const r = await fetch(U + path, { method: 'POST', headers: { 'content-type': 'application/json', origin: U }, body: JSON.stringify(x) }), j = await r.json(); if (!r.ok) throw Object.assign(new Error(j.error), { code: j.error }); return j }
const checks = [], log = [], ok = (n, v, x = '') => { checks.push({ 확인: n, 통과: !!v }); console.log(v ? 'OK  ' : 'FAIL', n, x) }
let why = null
try {
  for (let i = 0; ; i++) try { await fetch(U + '/api/data'); break } catch { if (i > 80) throw new Error('서버가 켜지지 않음'); await new Promise(r => setTimeout(r, 100)) }
  // 시험용으로 쓴 가상의 손님 글. 일부러 다른 사람 이야기를 섞었다
  const cond = { music: ['밴드 록'], artists: '', liked: [], buy: [], play: [], type: 'any', hand: null, budget: 400000, owned: [], env: null, route: 'store', areas: [], setup: true, brands: [], colors: [], colorOnly: false }
  const base = { cond, budgetText: '400,000원', text: '친구가 왼손잡이인데 같이 배우려고요. 일렉으로 리프를 치고 싶고, 밤에 아파트에서 헤드폰으로 연습할 거예요. 튜너는 있어요.', answers: [] }
  const a = await post('/api/ask', { ...base, fixes: [] }); log.push({ 단계: '요구 해석', 답: a })
  ok('요구 해석: 일렉, 조용한 연습, 튜너 보유를 읽음', a.draft.type === 'electric' && a.draft.env === 'quiet' && a.draft.owned.includes('tuner'), JSON.stringify(a.draft))
  ok('요구 해석: 읽은 근거를 손님의 말로 댐', a.basis.length > 0)
  console.log(a.draft.hand === 'left' ? '     친구의 이야기를 손님의 조건으로 오해했습니다. 다음 단계에서 고칩니다.' : `     방향은 ${a.draft.hand ?? '비워 둠'}으로 두었습니다.`); console.log('     추가 질문:', a.questions.map(q => q.ask).join(' / ') || '없음')
  // 방향을 오해했으면 그 오해를, 아니면 손님이 마음을 바꾼 경우를 고쳐 준다
  const fix = a.draft.hand === 'left' ? { label: '방향', was: '왼손용', say: '왼손잡이는 친구고 저는 오른손으로 칠 거예요' } : { label: '일렉 소리를 듣는 방법', was: '헤드폰 앰프로 조용히', say: '헤드폰 앰프 말고 컴퓨터에 연결해서 들을 거예요. 저는 오른손으로 쳐요' }
  const b = await post('/api/ask', { ...base, answers: a.questions.slice(0, 1).map(q => ({ ask: q.ask, answer: '노래는 안 하고 거친 리프를 치고 싶어요' })), fixes: [fix] }); log.push({ 단계: '추가 질문의 답과 오해 고치기', 고쳐준말: fix, 답: b })
  ok('오해 고치기: 고쳐 준 대로 바뀜', b.draft.hand === 'right' && (fix.label === '방향' || b.draft.route === 'interface'), JSON.stringify(b.draft))
  ok('추가 질문의 답을 반영', b.draft.play.includes('drive'))
  const h = await post('/api/ask', { ...base, text: '야마하면 좋겠고 파란색이 아니면 안 사요. 일렉으로요.', fixes: [] }); log.push({ 단계: '브랜드와 색 표현', 답: h })
  ok('브랜드와 색: 손님이 말한 것만 읽고 꼭 지킬 조건으로 봄', h.draft.brands.join() === 'yamaha' && h.draft.colors.join() === 'blue' && h.draft.colorRule === 'only', JSON.stringify(h.draft))
  // 뮤지션 이름과 부딪히는 조건
  const q = await post('/api/ask', { cond: { ...cond, music: [], artists: '너바나' }, budgetText: '400,000원', text: '통기타를 사서 거친 리프를 크게 치고 싶어요.', answers: [], fixes: [] }); log.push({ 단계: '뮤지션과 부딪히는 조건', 답: q })
  ok('뮤지션의 무엇이 좋은지 물음', q.questions.some(i => i.kind === 'artist')); ok('부딪히는 조건을 물음', q.questions.some(i => i.kind === 'conflict'), q.questions.map(i => i.ask).join(' / '))
  const use = { ...cond, type: b.draft.type ?? 'electric', hand: b.draft.hand, play: b.draft.play, env: b.draft.env, route: b.draft.route ?? 'headphone', owned: b.draft.owned }
  // 팀 대조 전에는 미리보기 자료로 확인한다
  let c = await post('/api/explore', { cond: use, preview: false }), preview = false; if (!c.picks.length) { preview = true; c = await post('/api/explore', { cond: use, preview }) }
  log.push({ 단계: '자료 조회와 설명', 확정한조건: use, 대조전미리보기: preview, 답: c }); const did = c.steps.map(s => s.tool)
  ok('자료 조회: 찾기와 읽기 도구를 스스로 부름', did.includes('find_guitars') && did.includes('read_guitar'), did.join(' → ')); ok('설명: 읽은 모델만 고르고 아쉬운 점도 적음', c.picks.length > 0 && c.picks.every(p => p.misses.length && c.steps.some(s => s.input.id === p.model)))
  ok('설명: 매장에 물어볼 질문을 더함', c.picks.some(p => p.ask.length)); console.log('     코드가 버린 말:', [...a.dropped, ...b.dropped, ...q.dropped, ...c.dropped].join(', ') || '없음')
} catch (e) { why = e.code ?? e.message } finally { server.kill() }
const real = !mock && !why, text = mock ? '가짜 응답으로 스크립트만 확인함. AI 검증이 아님' : why ? `미검증. 실제 AI 호출이 성공하지 않음 (${why})` : checks.every(c => c.통과) ? '실제 AI 호출 성공, 확인 항목 모두 통과' : '실제 AI 호출은 성공, 통과하지 못한 항목 있음'
console.log(text)
if (!mock) { await mkdir(new URL('증거/', ROOT), { recursive: true }); await writeFile(new URL(`증거/실제AI_${real ? at.toISOString().slice(0, 16).replace(/[-:]/g, '') : '미검증'}.json`, ROOT), JSON.stringify({ 결과: text, 시각: at.toISOString(), 손님글: '시험용으로 쓴 가상의 글. 실제 사용자가 아님', 확인: checks, 기록: log }, null, 2) + '\n') }
process.exit(why || !checks.every(c => c.통과) ? 1 : 0)
