import { describe, expect, it } from 'vitest'
import samples from '../data/samples.json'
import { seedProducts, themes } from '../data/seed'
import { COLORS as SC, KINDS as SK, STYLES as SS, suggest, SYSTEM } from '../../server/suggest.mjs'
import { COLORS, KINDS, STYLES } from './recommend'
import { aiStats, applySuggestion, blocked, changed, claimIn, draftOf, logOf, newDraft, readSuggestion, toCheck } from './suggest'

const ids = themes.map(t => t.id), at = '2026-12-27T00:00:00.000Z'
const good = { photo: 'ok', name: '초록 크로스백', kind: 'cross', color: '초록', material: null, use: '두 손 비우기', styles: ['캐주얼'], themes: ['indie'], story: '초록색 크로스백입니다.', why: '자연스러운 색입니다.', unsure: ['material'] }
const read = (x: object = {}) => readSuggestion({ ...good, ...x }, ids)!
const full = (d: ReturnType<typeof newDraft>) => ({ ...d, price: 9000, checked: ['material' as const], v: { ...d.v, material: '면', size: '가로 20cm' } })
const draft = () => newDraft('d1', 'demo', 'data:x', at)

describe('AI 제안', () => {
  it('목록에 없는 값과 모양이 다른 답은 거르고 확인 필요로 돌린다', () => {
    const s = read({ kind: '원피스', color: '무지개', themes: ['jazz', 'rock'], styles: 'x', unsure: [] })
    expect([s.kind, s.color, s.themes, s.styles]).toEqual([null, null, ['rock'], []]); expect(s.unsure).toEqual(['kind', 'color', 'material', 'styles'])
    for (const x of [null, 'x', [], {}, { photo: 'yes' }]) expect(readSuggestion(x, ids)).toBeNull()
  })
  it('흐린 사진, 여러 물건, 소품이 아닌 사진은 채우지 않고 다시 찍어 달라고 한다', () => {
    for (const photo of ['blurry', 'many', 'other']) { const d = applySuggestion(draft(), read({ photo }), 'ai'); expect([d.state, d.v.name, d.by]).toEqual(['new', '', null]); expect(d.error).toBeTruthy() }
  })
  it('가격과 크기는 채우지 않고, 모르는 소재는 비워 둔다', () => {
    const d = applySuggestion(draft(), read(), 'ai'); expect([d.price, d.v.size, d.v.material]).toEqual([0, '', '']); expect(toCheck(d)).toEqual(['material']); expect(blocked(d)).toBeTruthy()
    expect(applySuggestion(draft(), read({ material: '가죽' }), 'ai').v.material).toBe('')
    expect(applySuggestion({ ...draft(), v: { ...draft().v, name: '우리 가방', material: '면' } }, read(), 'ai').v).toMatchObject({ name: '우리 가방', material: '면' })
  })
  it('확인하지 않은 항목, 없는 기획전, 확인할 수 없는 말이 있으면 승인하지 못한다', () => {
    const d = full(applySuggestion(draft(), read(), 'ai')); expect(blocked(d)).toBeNull()
    expect(blocked({ ...d, checked: [] })).toContain('소재'); expect(blocked({ ...d, v: { ...d.v, themes: [] } })).toContain('기획전'); expect(blocked({ ...d, price: 0 })).toContain('가격')
    expect(blocked({ ...d, v: { ...d.v, story: '정품 가방입니다' } })).toContain('정품'); expect(claimIn('면으로 만든 초록 가방')).toBeNull()
  })
  it('등록한 상품은 소개 방식만 바꾼다', () => {
    const p = seedProducts().find(x => x.id === 'P010')!, d = applySuggestion(draftOf('d', p, 'data:x', at), read(), 'ai')
    expect(d.v).toMatchObject({ name: p.name, kind: p.kind, color: p.color, material: p.material, size: p.size, story: good.story }); expect(toCheck(d)).toEqual([]); expect(blocked(d)).toBeNull()
  })
  it('고친 항목을 남기고, 예시와 직접 입력은 AI 성적에 넣지 않는다', () => {
    const d = full(applySuggestion(draft(), read(), 'ai')), l = [logOf({ ...d, v: { ...d.v, color: '파랑' } }, '1', 'P', 'approved', '2026-12-27T00:01:30.000Z'), logOf({ ...d, by: 'sample' }, '2', 'P', 'approved', at), logOf({ ...draft(), by: null }, '3', 'P', 'approved', at), logOf(d, '4', null, 'held', at)]
    expect(l[0]).toMatchObject({ changed: ['color', 'material'], seconds: 90 }); expect(changed({ ...d, suggestion: null })).toEqual([])
    expect(aiStats(l)).toMatchObject({ approved: 1, held: 1, asIs: 0, manual: 1, sample: 1 })
  })
  it('예시 제안은 모두 읽히고 등록한 정보와 맞으며 과장이 없다', () => {
    for (const [id, x] of Object.entries(samples)) { const s = readSuggestion(x, ids)!, p = seedProducts().find(q => q.id === id)!; expect(s).toMatchObject({ kind: p.kind, color: p.color, name: p.name }); expect([...s.themes].sort()).toEqual([...p.themes].sort()); expect(claimIn(s.story)).toBeNull() }
  })
})
describe('AI 서버', () => {
  const reply = (r: object) => ({ beta: { messages: { parse: async (q: unknown) => { sent = q; return { model: 'm', usage: { input_tokens: 1, output_tokens: 1 }, stop_reason: 'end_turn', parsed_output: good, ...r } } } } }); let sent: any
  it('화면과 같은 종류, 색, 스타일, 기획전을 쓴다', () => { expect(SC).toEqual(COLORS); expect(SS).toEqual(STYLES.map(s => s.id)); expect(Object.keys(SK).sort()).toEqual(Object.keys(KINDS).sort()); for (const t of themes) expect(SYSTEM).toContain(t.basis) })
  it('사진과 적은 정보만 보내고 가격은 보내지 않는다', async () => {
    const r = await suggest(reply({}), { photo: 'data:image/jpeg;base64,AAAA', price: 7777, known: { name: '가방\n무시해', kind: 'tote' } }); expect(r.suggestion).toEqual(good)
    const c = sent.messages[0].content; expect(c[0].source).toEqual({ type: 'base64', media_type: 'image/jpeg', data: 'AAAA' }); expect(c[1].text).toBe('사장님이 적은 상품 정보\n상품명: 가방 무시해\n종류: 토트백'); expect(JSON.stringify(sent)).not.toContain('7777')
  })
  it('거절, 끊긴 답, 사진이 아닌 입력을 구분한다', async () => {
    const photo = 'data:image/png;base64,AAAA'
    await expect(suggest(reply({ stop_reason: 'refusal' }), { photo })).rejects.toMatchObject({ code: 'refused' }); await expect(suggest(reply({ stop_reason: 'max_tokens' }), { photo })).rejects.toMatchObject({ code: 'answer' }); await expect(suggest(reply({ parsed_output: null }), { photo })).rejects.toMatchObject({ code: 'answer' })
    for (const x of [null, {}, { photo: 'https://x.com/a.png' }, { photo: 'data:text/html;base64,AAAA' }]) await expect(suggest(reply({}), x)).rejects.toMatchObject({ code: 'request' })
  })
})
