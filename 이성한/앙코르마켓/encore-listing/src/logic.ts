// 프로그램이 하는 일: AI 답 거르기, 누락 검사, 항목별 확인 상태, 승인과 승인 해제, 결과 만들기. AI를 부르지 않는다.
export const FIELDS = { name: '상품명', kind: '종류', color: '색·무늬', price: '판매 가격', material: '소재', size: '크기·규격', condition: '상품 상태', defect: '알려야 할 하자' } as const
export type F = keyof typeof FIELDS
export const KEYS = Object.keys(FIELDS) as F[]
export const KINDS = ['상의', '하의', '원피스', '아우터', '가방', '모자', '신발', '양말', '스카프·머플러', '벨트', '액세서리', '기타']
/** 확인해야 판매글을 만들 수 있는 항목. 나머지는 미확인으로 남긴 채 승인할 수 있다. 팀이 정한 기준이며 법적 필수 표시사항이 아니다 */
export const MUST: F[] = ['name', 'kind', 'price', 'condition', 'defect']
/** 사진만 보고 제안해도 되는 항목. 가격, 소재, 크기, 상태는 받지 않는다 */
const FROM_PHOTO: F[] = ['name', 'kind', 'color', 'defect']
export const CSV_VERSION = 'register-1', MAX_ITEMS = 10
export type By = 'ai' | 'mock' | 'sample' | 'manual'
export const BY: Record<By, string> = { ai: '실제 AI', mock: '점검용 가짜 응답', sample: '팀이 쓴 예시', manual: '직접 입력' }
export interface Fact { v: string; src: 'seller' | 'photo' | 'memo' | null; by?: By; ok: boolean }
export interface Call { id: string; at: string; model: string; mock: boolean }
export interface Copy { title: string; intro: string; notice: string; by: By; edited: boolean; key: string; call?: Call }
export interface Item {
  id: string; no: number; sample: boolean; photo: string | null; memo: string; f: Record<F, Fact>; ask: Partial<Record<F, string>>; seen: { by: By; photo: PhotoState; dropped: string[]; call?: Call } | null
  proposed: Partial<Record<F, string>>; copy: Copy | null; done: { at: string; text: string; unknown: F[] } | null; log: { at: string; who: string; what: string }[]; at: string; edited: string
}
export type PhotoState = 'ok' | 'blurry' | 'many' | 'other' | 'none'
export const PHOTO_TEXT: Partial<Record<PhotoState, string>> = {
  blurry: '사진이 흐리거나 어두워 알아보기 어렵습니다. 밝은 곳에서 다시 찍거나, 아래에 직접 적어 주세요.',
  many: '파는 물건이 여러 개 보입니다. 한 점만 나오게 다시 찍거나, 어떤 상품인지 직접 적어 주세요.',
  other: '의류나 잡화가 보이지 않습니다. 사진을 확인하거나, 아래에 직접 적어 주세요.',
}
const ASK: Record<F, string> = { name: '구매자에게 보일 상품명을 적어 주세요.', kind: '어떤 종류의 상품인가요?', color: '색이나 무늬는 무엇인가요?', price: '얼마에 판매하나요?', material: '소재를 확인해 주세요. 라벨이 있으면 적힌 대로 적어 주세요.', size: '크기나 규격을 입력해 주세요.', condition: '새 상품인가요, 사용한 상품인가요?', defect: '알려야 할 사용감이나 하자가 있나요? 살펴보고 없으면 「없음」이라고 적어 주세요.' }

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, '')
const line = (x: unknown, n: number) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, n) : '')
const blank = (): Fact => ({ v: '', src: null, ok: false })
export const newItem = (id: string, no: number, at: string): Item => ({ id, no, sample: false, photo: null, memo: '', f: Object.fromEntries(KEYS.map(k => [k, blank()])) as Record<F, Fact>, ask: {}, seen: null, proposed: {}, copy: null, done: null, log: [], at, edited: at })

/* ---------- 확인 상태 ---------- */
export const goodPrice = (v: string) => /^[1-9]\d{0,8}$/.test(v)
export const valid = (k: F, v: string) => (k === 'price' ? goodPrice(v) : k === 'kind' ? KINDS.includes(v) : !!v.trim())
export const sure = (i: Item, k: F) => i.f[k].ok && valid(k, i.f[k].v)
export const unknown = (i: Item) => KEYS.filter(k => !sure(i, k))
export const missing = (i: Item) => MUST.filter(k => !sure(i, k))
export const facts = (i: Item): Partial<Record<F, string>> => Object.fromEntries(KEYS.filter(k => sure(i, k)).map(k => [k, i.f[k].v.trim()]))
export const key = (i: Item) => JSON.stringify(facts(i))
export const question = (i: Item, k: F) => i.ask[k] ?? (i.f[k].v ? '' : ASK[k])
export const show = (k: F, v: string) => (k === 'price' ? Number(v).toLocaleString('ko-KR') + '원' : v)
/** 판매글을 승인했고 미확인 항목도 없는 상품. 하나라도 미확인이면 검토 중인 자료다 */
export const finished = (i: Item) => !!i.done && !unknown(i).length
export const state = (i: Item) => (finished(i) ? '확인 마침' : i.done ? '검토 중' : i.copy ? (i.copy.key === key(i) ? '승인 전' : '다시 확인 필요') : missing(i).length ? '정보 확인 중' : '판매글 쓰기 전')

const note = (i: Item, at: string, who: string, what: string): Item => ({ ...i, edited: at, log: [...i.log, { at, who, what }].slice(-200) })
export { note as addLog }
/** 정보가 바뀌면 승인을 푼다. 판매글은 남기되 다시 확인하게 한다 */
function reopen(i: Item, at: string, why: string): Item { return i.done ? note({ ...i, done: null }, at, '프로그램', `승인 해제: ${why}`) : i }
export function setFact(i: Item, k: F, v: string, at: string): Item {
  if (v === i.f[k].v) return i
  const f = { ...i.f, [k]: { v, src: v ? 'seller' : null, ok: false } as Fact }
  return reopen({ ...i, f, edited: at }, at, `${FIELDS[k]} 수정`)
}
export function confirm(i: Item, k: F, at: string): Item {
  const x = i.f[k]; if (x.ok || !valid(k, x.v)) return i
  const v = x.v.trim(), p = i.proposed[k], how = p === undefined ? '' : norm(p) === norm(v) ? ' (제안 그대로)' : ` (제안 「${p}」을 고침)`
  return reopen(note({ ...i, f: { ...i.f, [k]: { ...x, v, ok: true } } }, at, '판매자', `${FIELDS[k]} 확인: ${show(k, v)}${how}`), at, `${FIELDS[k]} 확인`)
}
export const unconfirm = (i: Item, k: F, at: string): Item => (i.f[k].ok ? reopen(note({ ...i, f: { ...i.f, [k]: { ...i.f[k], ok: false } } }, at, '판매자', `${FIELDS[k]} 확인 취소`), at, `${FIELDS[k]} 확인 취소`) : i)
export const confirmTyped = (i: Item, at: string) => KEYS.filter(k => i.f[k].src === 'seller').reduce((a, k) => confirm(a, k, at), i)
export const setPhoto = (i: Item, photo: string | null, at: string): Item => reopen(note({ ...i, photo, seen: null }, at, '판매자', photo ? '사진 넣음' : '사진 뺌'), at, '사진 변경')

/* ---------- AI 답 거르기 ---------- */
/** 메모에 적힌 금액. 25,000원 / 25000 / 2만5천원 / 2.5만원 */
export function pricesIn(s: string): number[] {
  const l: number[] = [], t = s.replace(/,/g, '')
  for (const m of t.matchAll(/(\d+(?:\.\d+)?)\s*만\s*(?:(\d+)\s*천)?/g)) l.push(Math.round(+m[1]! * 10000) + (m[2] ? +m[2] * 1000 : 0))
  for (const m of t.matchAll(/(?<![만\d.]\s*)(\d+)\s*천\s*원/g)) l.push(+m[1]! * 1000)
  for (const m of t.matchAll(/\d+/g)) l.push(+m[0])
  return l
}
const rec = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' ? (x as Record<string, unknown>) : {})
/** 서버의 답을 믿지 않고 다시 거른다. 판매자가 적은 값은 덮어쓰지 않고, 근거가 없는 값은 버려 미확인으로 둔다. 모양이 다르면 null */
export function applyAnalysis(i: Item, answer: unknown, by: By, at: string, call?: Call): Item | null {
  const r = rec(answer), photo = (['ok', 'blurry', 'many', 'other', 'none'] as const).find(p => p === r.photo)
  if (!photo || !Array.isArray(r.found) || !Array.isArray(r.questions)) return null
  const f = { ...i.f }, dropped: string[] = [], proposed: Item['proposed'] = {}, ask: Item['ask'] = {}, memo = norm(i.memo)
  for (const k of KEYS) if (f[k].src !== 'seller' && !f[k].ok) f[k] = blank()
  for (const x of r.found.map(rec)) {
    const k = KEYS.find(o => o === x.field); if (!k || f[k].v) continue
    const v = k === 'price' ? String(x.value ?? '').replace(/[^\d]/g, '') : line(x.value, 100), drop = (why: string) => { if (v) dropped.push(`${FIELDS[k]} 「${show(k, v)}」: ${why}`) }
    if (!valid(k, v)) { drop('쓸 수 없는 값'); continue }
    if (x.from === 'photo') {
      if (!FROM_PHOTO.includes(k)) { drop('사진만으로 정할 수 없음'); continue }
      if (photo !== 'ok' || !i.photo) { drop('사진을 알아보기 어려움'); continue }
      if (k === 'defect' && /없|깨끗|양호/.test(v)) { drop('사진만으로 하자가 없다고 할 수 없음'); continue }
    } else if (x.from !== 'memo' || (k === 'price' ? !pricesIn(i.memo).includes(+v) : !['name', 'kind'].includes(k) && !memo.includes(norm(v)))) { drop('메모에 없는 내용'); continue }
    const c = CLAIMS.exec(v)?.[0]; if (c && !memo.includes(norm(c))) { drop('입력에 없는 주장'); continue }
    f[k] = { v, src: x.from as 'photo' | 'memo', by, ok: false }; proposed[k] = v
  }
  for (const x of r.questions.map(rec)) { const k = KEYS.find(o => o === x.field), t = line(x.text, 160); if (k && t && !f[k].ok && !ask[k]) ask[k] = t }
  return note({ ...i, f, ask, proposed, seen: { by, photo, dropped, ...(call && { call }) } }, at, BY[by], `정보 정리: 제안 ${Object.keys(proposed).length}개, 질문 ${Object.keys(ask).length}개, 프로그램이 버린 값 ${dropped.length}개`)
}

/* ---------- 판매글 ---------- */
const CLAIMS = /정품|진품|명품|최저가|최고급|최상급|한정판|한정 ?수량|완판|품절 ?임박|인기|베스트|후기|보증|보장|새 ?상품|새 ?제품|미사용|미개봉|할인|세일|특가|무료|이벤트|항균|탈취|효능|효과|방수|발수|자외선|친환경|국산|국내 ?(?:생산|제작)|수입|핸드메이드|수제/
const STUFF = /순면|면 ?소재|면 ?\d+|코튼|가죽|레더|린넨|리넨|데님|폴리에스터|나일론|캐시미어|실크|울 ?소재|스웨이드|아크릴|스테인리스|도금|순은/
const all = (re: RegExp, s: string) => [...new Set([...s.matchAll(new RegExp(re.source, 'g'))].map(m => m[0]))]
const nums = (s: string) => (s.match(/\d+(?:[,.]\d+)*/g) ?? []).map(n => n.replace(/,/g, ''))
/** 판매글에 확인된 정보에 없는 말이 있는지. 정해 둔 낱말과 숫자만 잡으므로 판매자가 직접 읽어야 한다 */
export function problems(i: Item, c: Pick<Copy, 'title' | 'intro' | 'notice'>): string[] {
  const f = facts(i), base = Object.values(f).join(' '), text = `${c.title}\n${c.intro}\n${c.notice}`, has = norm(base), known = new Set(nums(base)), l: string[] = []
  if (!c.title.trim()) l.push('상품명이 비어 있습니다.')
  if (!c.intro.trim()) l.push('상품 소개가 비어 있습니다.')
  for (const w of [...all(CLAIMS, text), ...all(STUFF, text)]) if (!has.includes(norm(w))) l.push(`「${w}」은(는) 확인한 정보에 없습니다.`)
  for (const n of new Set(nums(text))) if (!known.has(n)) l.push(`숫자 「${n}」은(는) 확인한 정보에 없습니다.`)
  if (f.defect && !/^(없음|없습니다|없어요|하자 ?없음)\.?$/.test(f.defect) && /(하자|흠|얼룩|흠집)[^\n.]{0,4}없|깨끗/.test(text)) l.push('확인한 하자와 반대되는 말이 있습니다.')
  return l
}
/** AI 없이 쓰는 기본 문장. 확인한 정보만 넣는다 */
export function template(i: Item): Copy {
  const f = facts(i), title = f.color && !norm(f.name!).includes(norm(f.color)) ? `${f.color} ${f.name}` : f.name!
  return { title, intro: `${title}입니다. 상품 정보와 상태를 읽고 결정해 주세요.`, notice: '', by: 'manual', edited: false, key: key(i) }
}
export function readCopy(sentKey: string, answer: unknown, by: By, call?: Call): Copy | null {
  const r = rec(answer); if (typeof r.title !== 'string' || typeof r.intro !== 'string') return null
  return { title: line(r.title, 60), intro: line(r.intro, 400), notice: line(r.notice, 300), by, edited: false, key: sentKey, ...(call && { call }) }
}
export const setCopy = (i: Item, x: Partial<Pick<Copy, 'title' | 'intro' | 'notice'>>, at: string): Item => (i.copy ? reopen({ ...i, copy: { ...i.copy, ...x, edited: true }, edited: at }, at, '판매글 수정') : i)
const TABLE: F[] = ['kind', 'color', 'price', 'material', 'size']
export const table = (i: Item) => TABLE.map(k => [FIELDS[k], sure(i, k) ? show(k, i.f[k].v.trim()) : '미확인'] as const)
/** 복사할 글. 정보표와 상태·하자는 AI가 쓴 글이 아니라 판매자가 확인한 값을 그대로 넣는다 */
export function finalText(i: Item): string {
  const f = facts(i), c = i.copy!, u = unknown(i)
  return [i.sample && '[가상 예시 상품입니다]\n', c.title.trim(), '', c.intro.trim(), '', '[상품 정보]', ...table(i).map(([a, b]) => `${a}: ${b}`), '', '[구매 전 확인해 주세요]', `상품 상태: ${f.condition}`, `하자: ${f.defect}`, c.notice.trim(), u.length > 0 && `판매자가 아직 확인하지 못한 정보: ${u.map(k => FIELDS[k]).join(', ')}`].filter(x => x !== false && x !== null).join('\n').replace(/\n+$/, '').replace(/\n{3,}/g, '\n\n')
}
/** 승인할 수 없는 이유. 없으면 null */
export function blocked(i: Item, read: boolean, okUnknown: boolean): string | null {
  const m = missing(i), u = unknown(i)
  if (m.length) return `먼저 확인해 주세요: ${m.map(k => FIELDS[k]).join(', ')}`
  if (!i.copy) return '판매글을 먼저 만들어 주세요.'
  const p = problems(i, i.copy); if (p.length) return p.join(' ')
  if (!read) return '글을 끝까지 읽고 확인란에 표시해 주세요.'
  if (u.length && !okUnknown) return `확인하지 못한 정보가 있습니다: ${u.map(k => FIELDS[k]).join(', ')}`
  return null
}
export function approve(i: Item, read: boolean, okUnknown: boolean, at: string): Item {
  if (blocked(i, read, okUnknown)) return i
  const x = { ...i, copy: { ...i.copy!, key: key(i) } }, u = unknown(x)
  return note({ ...x, done: { at, text: finalText(x), unknown: u } }, at, '판매자', u.length ? `검토 중인 자료로 저장 (미확인: ${u.map(k => FIELDS[k]).join(', ')})` : '최종 승인')
}

/* ---------- 내보내기 ---------- */
/** 엑셀에서 수식으로 실행되지 않게 막고, 한글이 깨지지 않게 BOM을 붙인다. encore-market/src/logic/stats.ts에서 가져옴 */
export function toCsv(head: string[], rows: (string | number | null | undefined)[][]): string {
  const cell = (v: string | number | null | undefined) => { if (v === null || v === undefined) return ''; let s = String(v); if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s }
  return '\ufeff' + [head, ...rows].map(r => r.map(cell).join(',')).join('\r\n') + '\r\n'
}
export const listCsv = (l: Item[]) => toCsv(['형식버전', '작업번호', '데이터구분', '진행상태', ...KEYS.map(k => (k === 'price' ? '판매가격(원)' : FIELDS[k])), '미확인항목', '판매글상품명', '상품소개', '상태하자안내', '판매글전체', '글작성방법', '사람이고침', '사진있음', '시작시각', '승인시각'],
  l.map(i => { const f = facts(i), c = i.done ? i.copy : null; return [CSV_VERSION, i.no, i.sample ? '가상 예시' : '판매자 입력', state(i), ...KEYS.map(k => f[k] ?? ''), unknown(i).map(k => FIELDS[k]).join('/'), c?.title.trim(), c?.intro.trim(), c?.notice.trim(), i.done?.text, c && BY[c.by], c && (c.edited ? '예' : '아니요'), i.photo ? '예' : '아니요', i.at, finished(i) ? i.done!.at : null] }))
