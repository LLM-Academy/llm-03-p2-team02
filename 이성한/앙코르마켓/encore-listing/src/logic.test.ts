import { describe, expect, it } from 'vitest'
import { applyAnalysis, approve, blocked, confirm, confirmTyped, facts, finalText, finished, KEYS, listCsv, newItem, pricesIn, problems, setCopy, setFact, setPhoto, state, template, unconfirm, unknown, type F, type Item } from './logic'
const T = '2026-12-28T00:00:00Z', base = (x: Partial<Item> = {}): Item => ({ ...newItem('a', 1, T), photo: 'data:image/jpeg;base64,AA', ...x })
const fill = (i: Item, v: Partial<Record<F, string>>) => confirmTyped((Object.keys(v) as F[]).reduce((a, k) => setFact(a, k, v[k]!, T), i), T)
const full = () => fill(base(), { name: '검정 볼캡', kind: '모자', price: '25000', size: '둘레 56~60cm', condition: '새 상품', defect: '안쪽 띠에 작은 얼룩' })
const say = (found: unknown[], photo = 'ok', questions: unknown[] = []) => ({ photo, found, questions }), F = (field: string, value: string, from: string) => ({ field, value, from })
const done = () => { const i = full(); return approve({ ...i, copy: template(i) }, true, true, T) }

describe('AI 답 거르기', () => {
  it('사진만 있으면 가격, 소재, 크기, 상태를 받지 않고 미확인으로 둔다', () => {
    const r = applyAnalysis(base(), say([F('name', '검정 볼캡', 'photo'), F('price', '39000', 'photo'), F('material', '면', 'photo'), F('size', 'M', 'photo'), F('condition', '새 상품', 'photo'), F('defect', '하자 없음', 'photo')]), 'ai', T)!
    expect(KEYS.filter(k => r.f[k].v)).toEqual(['name']); expect(r.seen!.dropped).toHaveLength(5); expect(r.f.name.ok).toBe(false); expect(facts(r)).toEqual({})
  })
  it('메모에 없는 값을 메모에서 왔다고 해도 버린다', () => {
    const r = applyAnalysis(base({ memo: '볼캡 2만5천원, 면 100%' }), say([F('price', '25000', 'memo'), F('material', '면 100%', 'memo'), F('size', '프리사이즈', 'memo')]), 'ai', T)!
    expect([r.f.price.v, r.f.material.v, r.f.size.v]).toEqual(['25000', '면 100%', '']); expect(applyAnalysis(base({ memo: '볼캡 25,000원' }), say([F('price', '35000', 'memo')]), 'ai', T)!.f.price.v).toBe('')
  })
  it('흐리거나 여러 상품이면 사진 제안을 쓰지 않고 메모만 쓴다', () => { for (const p of ['blurry', 'many', 'other']) { const r = applyAnalysis(base({ memo: '모자 9000원' }), say([F('color', '검정', 'photo'), F('price', '9000', 'memo')], p), 'ai', T)!; expect([r.f.color.v, r.f.price.v]).toEqual(['', '9000']) } })
  it('판매자가 적은 값은 덮어쓰지 않고, 모양이 다른 답은 버린다', () => {
    expect(applyAnalysis(setFact(base(), 'color', '남색', T), say([F('color', '검정', 'photo')]), 'ai', T)!.f.color.v).toBe('남색')
    for (const x of [null, {}, { photo: '좋음', found: [], questions: [] }, { photo: 'ok' }]) expect(applyAnalysis(base(), x, 'ai', T)).toBeNull()
  })
  it('다시 정리하면 확인 안 한 옛 제안은 지우고 확인한 값은 둔다', () => { const a = confirm(applyAnalysis(base(), say([F('name', '모자', 'photo'), F('color', '검정', 'photo')]), 'ai', T)!, 'name', T), b = applyAnalysis(a, say([]), 'ai', T)!; expect([b.f.name.v, b.f.color.v]).toEqual(['모자', '']) })
  it('금액 표기를 읽는다', () => { for (const [s, n] of [['25,000원', 25000], ['2만5천원', 25000], ['2.5만원', 25000], ['3만원', 30000], ['8천원', 8000]] as const) expect(pricesIn(s)).toContain(n) })
})
describe('확인과 승인', () => {
  it('제안을 고쳐 확인하면 무엇을 고쳤는지 남는다', () => { const r = confirm(setFact(applyAnalysis(base(), say([F('color', '남색', 'photo')]), 'ai', T)!, 'color', '검정', T), 'color', T); expect(facts(r).color).toBe('검정'); expect(r.log.at(-1)!.what).toContain('「남색」을 고침') })
  it('필수 정보가 없거나 읽지 않았거나 미확인을 받아들이지 않으면 승인되지 않는다', () => {
    const i = full(), c = { ...i, copy: template(i) }; expect(blocked(base(), true, true)).toContain('상품명'); expect(blocked(c, false, true)).toContain('읽고'); expect(blocked(c, true, false)).toContain('소재'); expect(blocked(c, true, true)).toBeNull(); expect(approve(c, false, true, T).done).toBeNull()
  })
  it('승인한 뒤 어떤 정보나 사진, 문장을 바꿔도 승인이 풀린다', () => {
    const d = done(); expect(state(d)).toBe('검토 중')
    for (const k of KEYS) { const x = setFact(d, k, k === 'kind' ? '가방' : k === 'price' ? '27000' : '바꿈', T); expect([k, x.done]).toEqual([k, null]); expect(state(x)).toBe(k === 'color' || k === 'material' ? '승인 전' : '다시 확인 필요') }
    expect(setPhoto(d, null, T).done).toBeNull(); expect(setCopy(d, { intro: '새 소개' }, T).done).toBeNull(); expect(setFact(d, 'price', '25000', T).done).not.toBeNull()
    expect(state(confirm(setFact(d, 'material', '면', T), 'material', T))).toBe('다시 확인 필요')
  })
})
describe('판매글과 내보내기', () => {
  it('확인한 정보에 없는 주장, 소재, 숫자, 하자와 반대되는 말을 막는다', () => {
    const i = full(), p = (intro: string) => problems(i, { title: '검정 볼캡', intro, notice: '' }).length
    expect(['정품입니다', '30% 할인', '가죽 모자', '하자 없는 모자', '인기 상품', '국산', ''].map(x => p(x) > 0)).toEqual(Array(7).fill(true)); expect(p('새 상품이고 둘레 56~60cm입니다.')).toBe(0); expect(p('서울 겨울 하면 떠오르는 모자')).toBe(0)
  })
  it('미확인 값은 글에 넣지 않고 미확인으로 적는다', () => { const i = setFact(full(), 'material', '가죽일 듯', T), t = finalText({ ...i, copy: template(i) }); expect(t).toContain('소재: 미확인'); expect(t).not.toContain('가죽'); expect(t).toContain('확인하지 못한 정보: 색·무늬, 소재') })
  it('승인한 글과 CSV가 확인한 값과 같고, 승인이 풀리면 글이 CSV에서 빠진다', () => {
    const d = done(), [head, row] = listCsv([d]).replace('\ufeff', '').split('\r\n'); expect(head!.split(',')).toHaveLength(22); for (const v of Object.values(facts(d))) expect(row).toContain(v); expect(listCsv([d])).toContain(d.done!.text); expect(d.done!.text).toContain('판매 가격: 25,000원'); expect(d.done!.text).toContain('하자: 안쪽 띠에 작은 얼룩')
    const x = listCsv([confirm(setFact(d, 'price', '27000', T), 'price', T)]); expect(x).toContain('27000'); expect(x).toContain('다시 확인 필요'); expect(x).not.toContain('[상품 정보]')
  })
  it('여덟 항목을 모두 확인하고 승인해야 확인 마침이고, 하나라도 미확인이면 검토 중이다', () => {
    const i = fill(full(), { color: '검정', material: '면 100%' }), d = approve({ ...i, copy: template(i) }, true, false, T); expect([state(d), finished(d)]).toEqual(['확인 마침', true]); expect(listCsv([d])).toContain(T + '\r\n')
    const r = done(); expect(finished(r)).toBe(false); expect(listCsv([r])).toContain('검토 중'); expect(listCsv([r]).trimEnd().endsWith(',')).toBe(true); expect(finished(unconfirm(d, 'material', T))).toBe(false)
  })
  it('CSV 수식을 막고 빈 작업도 내보낸다', () => { expect(listCsv([fill(base(), { name: '=1+1' })])).toContain("'=1+1"); expect(unknown(base())).toHaveLength(8); expect(listCsv([base()])).toContain('정보 확인 중') })
})
