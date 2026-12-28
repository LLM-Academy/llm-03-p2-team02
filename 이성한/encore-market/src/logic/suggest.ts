import type { AiCall, AiLog, Draft, DraftValues, Kind, Product, Source, Style, Suggestion, ThemeId } from '../types'
import { COLORS, KINDS, STYLES } from './recommend'
import { themeOf } from '../data/seed'
import { toCsv } from './stats'

/** AI에게 부탁하는 내용이나 답의 모양을 바꾸면 이 값도 올린다. 승인 기록에 함께 남는다 */
export const SUGGEST_VERSION = 'suggest-2'
export const STORY_MAX = 120
export const MAX_DRAFTS = 10
export const FIELDS = { name: '상품명', kind: '종류', color: '색', material: '소재', use: '용도', styles: '스타일', themes: '기획전', story: '소개글' } as const
export type Field = keyof typeof FIELDS
/** 이미 등록한 상품은 매장이 적은 이름, 종류, 색, 소재를 그대로 두고 소개 방식만 제안받는다 */
export const NEW_FIELDS = Object.keys(FIELDS) as Field[], OLD_FIELDS: Field[] = ['styles', 'themes', 'story']
export const fieldsOf = (d: Pick<Draft, 'productId'>) => (d.productId ? OLD_FIELDS : NEW_FIELDS)

export const PHOTO_TEXT: Record<Exclude<Suggestion['photo'], 'ok'>, string> = {
  blurry: '사진이 흐리거나 어두워 알아보기 어렵습니다. 밝은 곳에서 다시 찍어 주세요.',
  many: '물건이 여러 개 보입니다. 한 점만 나오게 다시 찍어 주세요.',
  other: '가방, 모자, 스카프 같은 소품으로 보이지 않습니다. 사진을 확인해 주세요.',
}
/** 사진만으로 확인할 수 없는 말. AI가 써도 사장님이 고칠 때까지 공개하지 않는다 */
const CLAIMS = /정품|진품|명품|최저가|최고급|한정판|완판|품절 ?임박|인기 ?(상품|폭발|만점)|베스트셀러|후기|보증|새 ?상품|미사용|할인|무료/
export const claimIn = (s: string) => CLAIMS.exec(s)?.[0] ?? null

const rec = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' ? (x as Record<string, unknown>) : {})
const text = (x: unknown, n: number) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, n) : '')
const pick = <T,>(x: unknown, ok: readonly T[]): T[] => (Array.isArray(x) ? ok.filter(o => x.includes(o)) : [])
/** 서버의 답을 믿지 않고 다시 거른다. 목록에 없는 값은 빈칸으로 두고 '확인 필요'에 넣는다. 소재는 사진으로 확정할 수 없으므로 언제나 '확인 필요'다. 모양이 다르면 null */
export function readSuggestion(x: unknown, themeIds: ThemeId[]): Suggestion | null {
  const r = rec(x), photo = (['ok', 'blurry', 'many', 'other'] as const).find(p => p === r.photo)
  if (!photo) return null
  const s: Suggestion = {
    photo, name: text(r.name, 30), kind: (Object.keys(KINDS) as Kind[]).find(k => k === r.kind) ?? null, color: COLORS.find(c => c === r.color) ?? null,
    material: text(r.material, 20) || null, use: text(r.use, 30), styles: pick<Style>(r.styles, STYLES.map(o => o.id)), themes: pick(r.themes, themeIds), story: text(r.story, STORY_MAX), why: text(r.why, 160), unsure: pick<Field>(r.unsure, NEW_FIELDS),
  }
  const empty = NEW_FIELDS.filter(f => f !== 'themes' && (Array.isArray(s[f]) ? !s[f].length : !s[f]))
  return { ...s, unsure: NEW_FIELDS.filter(f => f === 'material' || s.unsure.includes(f) || empty.includes(f)) }
}

const blankValues: DraftValues = { name: '', kind: null, color: null, material: '', size: '', use: '', styles: [], themes: [], story: '' }
export const newDraft = (id: string, source: Source, photo: string, at: string): Draft => ({ id, source, photo, productId: null, price: 0, promo: false, v: blankValues, state: 'new', by: null, suggestion: null, checked: [], error: '', addedAt: at })
export const draftOf = (id: string, p: Product, photo: string, at: string): Draft =>
  ({ ...newDraft(id, p.source, photo, at), productId: p.id, price: p.price, promo: p.promo, v: { name: p.name, kind: p.kind, color: p.color, material: p.material, size: p.size, use: p.use, styles: p.styles, themes: p.themes, story: p.story } })

/** 제안을 빈칸과 소개 방식에 채운다. 가격, 크기는 AI가 채우지 않는다. 사장님이 먼저 적은 이름과 소재는 덮어쓰지 않는다 */
export function applySuggestion(d: Draft, s: Suggestion, by: Draft['by'], call?: AiCall): Draft {
  if (s.photo !== 'ok') return { ...d, call: undefined, state: 'new', by: null, suggestion: null, checked: [], error: PHOTO_TEXT[s.photo] }
  const v = d.v, v2: DraftValues = d.productId ? { ...v, styles: s.styles, themes: s.themes, story: s.story }
    : { ...v, name: v.name || s.name, kind: s.kind, color: s.color,  use: v.use || s.use, styles: s.styles, themes: s.themes, story: s.story }
  // 점주가 제안을 받기 전에 적은 항목은 이미 확인한 것으로 본다
  const given = d.productId ? [] : (['name', 'material'] as const).filter(f => v[f].trim())
  return { ...d, v: v2, state: 'ready', by, call, suggestion: s, checked: [...given], error: '' }
}
/** AI가 확실하지 않다고 한 항목 중 사장님이 아직 고치거나 확인하지 않은 것 */
export const toCheck = (d: Draft): Field[] => (d.suggestion ? fieldsOf(d).filter(f => d.suggestion!.unsure.includes(f) && !d.checked.includes(f)) : [])
/** 승인할 수 없는 이유. 없으면 null */
export function blocked(d: Draft): string | null {
  const v = d.v
  if (!v.kind || !v.color) return '종류와 색을 골라 주세요.'
  if (!v.name.trim() || !v.material.trim() || !v.size.trim() || !v.use.trim()) return '상품명, 소재, 크기, 용도를 적어 주세요.'
  if (!Number.isInteger(d.price) || d.price < 1) return '가격을 1원 이상으로 적어 주세요.'
  if (!v.styles.length) return '어울리는 스타일을 하나 이상 골라 주세요.'
  if (!v.themes.length) return '어울리는 기획전이 없으면 공개하지 않습니다. 직접 고르거나 「쓰지 않기」를 눌러 주세요.'
  const bad = claimIn(v.story)
  if (bad) return `소개글의 「${bad}」은 사진으로 확인할 수 없는 말입니다. 고쳐 주세요.`
  const left = toCheck(d)
  return left.length ? `확실하지 않다고 표시된 항목을 확인해 주세요: ${left.map(f => FIELDS[f]).join(', ')}` : null
}
/** 제안과 다르게 승인한 항목. 제안을 받지 않았으면 빈 목록 */
export function changed(d: Draft): Field[] {
  const s = d.suggestion
  if (!s) return []
  const same = (a: unknown, b: unknown) => (Array.isArray(a) && Array.isArray(b) ? [...a].sort().join() === [...b].sort().join() : String(a ?? '').trim() === String(b ?? '').trim())
  return fieldsOf(d).filter(f => !same(d.v[f], s[f]))
}
export const logOf = (d: Draft, id: string, productId: string | null, result: AiLog['result'], at: string): AiLog =>
  ({ id, at, source: d.source, productId, productName: d.v.name.trim(), by: d.by, result, changed: result === 'approved' ? changed(d) : [], seconds: Math.max(0, Math.round((Date.parse(at) - Date.parse(d.addedAt)) / 1000)), version: SUGGEST_VERSION, ...(d.productId && { again: true as const }), ...(d.call && { call: d.call }), ...(d.suggestion && { proposed: d.suggestion }), ...(result === 'approved' && { final: d.v }) })
export const RESULT = { approved: '승인', held: '쓰지 않음' } as const, BY = { ai: 'AI 제안', mock: '점검용 가짜 응답', sample: '예시 제안' } as const
/** 기록에서 읽을 한 항목. 고르지 않은 값은 '없음' */
export const shown = (v: DraftValues | Suggestion, f: Field): string => {
  if (f === 'kind') return v.kind ? KINDS[v.kind].label : '없음'
  if (f === 'themes') return v.themes.map(t => themeOf(t).name).join(', ') || '없음'
  return (f === 'styles' ? v.styles.join(', ') : String(v[f] ?? '').trim()) || '없음'
}
const lines = (v: DraftValues | Suggestion) => NEW_FIELDS.map(f => `${FIELDS[f]}: ${shown(v, f)}`).join(' / ')
export const aiCsv = (l: AiLog[]) => toCsv(['시각', '데이터구분', '상품ID', '상품명', '제안', '결과', '고친항목', '사진올린뒤걸린초', '제안버전', 'AI모델', '제안받은시각', '호출ID', '제안내용', '승인내용'], l.map(x => [x.at, x.source === 'demo' ? '시연' : '실제', x.productId, x.productName, x.by ? BY[x.by] : '직접 입력', RESULT[x.result], x.changed.map(f => FIELDS[f]).join('/'), x.seconds, x.version, x.call?.model, x.call?.at, x.call?.id, x.proposed && lines(x.proposed), x.final && lines(x.final)]))
/** 실제 AI 제안만 센다. 팀이 써 둔 예시와 직접 입력은 AI 성적에 넣지 않는다 */
export function aiStats(l: AiLog[]) {
  const ai = l.filter(x => x.by === 'ai'), ok = ai.filter(x => x.result === 'approved')
  return { approved: ok.length, held: ai.length - ok.length, asIs: ok.filter(x => !x.changed.length).length, fields: NEW_FIELDS.map(f => ({ f, n: ok.filter(x => x.changed.includes(f)).length })).filter(x => x.n).sort((a, b) => b.n - a.n), manual: l.filter(x => !x.by && x.result === 'approved').length, sample: l.filter(x => x.by === 'sample').length }
}
