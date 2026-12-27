import type { Color, Conditions, Kind, Look, Product, Source, Style, ThemeId } from '../types'

/** 조합 규칙이나 추천 이유를 바꾸면 이 값도 올린다. 시험 조건에 함께 저장된다 */
export const RULE_VERSION = 'look-rules-1'
export const START_BUDGET = 40000

export const COLORS: Color[] = ['검정', '흰색', '회색', '은색', '베이지', '갈색', '빨강', '분홍', '노랑', '파랑', '초록']
export const OUTFIT_COLORS: Color[] = ['검정', '흰색', '회색', '파랑', '베이지', '갈색', '빨강', '초록']
export const STYLES: { id: Style; hint: string }[] = [
  { id: '캐주얼', hint: '티셔츠와 청바지' }, { id: '스트리트', hint: '넉넉한 후디나 바지' },
  { id: '빈티지', hint: '무늬 셔츠나 오래된 재킷' }, { id: '단정', hint: '셔츠나 무늬 없는 코트' }]
export const KINDS: Record<Kind, { label: string; slot: string }> = {
  shoulder: { label: '숄더백', slot: '가방' }, tote: { label: '토트백', slot: '가방' }, cross: { label: '크로스백', slot: '가방' },
  cap: { label: '볼캡', slot: '모자' }, beanie: { label: '비니', slot: '모자' }, bucket: { label: '버킷햇', slot: '모자' },
  scarf: { label: '스카프', slot: '목' }, necklace: { label: '목걸이', slot: '목' }, belt: { label: '벨트', slot: '허리' },
  sunglasses: { label: '선글라스', slot: '눈가' }, badge: { label: '배지', slot: '작은 장식' }, keyring: { label: '키링', slot: '작은 장식' } }
const NEUTRAL: Color[] = ['검정', '흰색', '회색', '은색'], WARM: Color[] = ['베이지', '갈색', '빨강', '분홍', '노랑']
const group = (c: Color) => (NEUTRAL.includes(c) ? '무채색' : WARM.includes(c) ? '따뜻한 색' : '차가운 색')

export const won = (n: number) => n.toLocaleString('ko-KR') + '원'
export const safeUrl = (u: string) => { try { return /^https?:$/.test(new URL(u).protocol) } catch { return false } }

/** 판매 가능: 판매 중이고 가격이 있어야 한다. 현재 수량은 0으로 적었을 때만 막고, 미입력이면 판매 상태를 따른다. 실제 상품은 구매 주소와 재고 확인일도 필요하다 */
export const sellable = (p: Product) =>
  p.status === 'on' && Number.isFinite(p.price) && p.price > 0 && p.nowQty !== 0 && (p.source === 'demo' || (safeUrl(p.buyUrl) && !!p.checkedAt))
/** 실제 상품에 구매 주소가 없으면 매장 공통 구매 주소를 쓴다. 손님 화면, 교체 기록, 시험 조건이 모두 이 함수를 쓴다 */
export const withShop = (p: Product, storeUrl: string): Product => (p.source === 'real' && !p.buyUrl ? { ...p, buyUrl: storeUrl } : p)
/** 저장된 상품을 손님 화면과 같은 기준으로 판정한다. 지워진 상품은 살 수 없다 */
export const sellableNow = (all: Product[], id: string, storeUrl: string): boolean => { const p = all.find(x => x.id === id); return !!p && sellable(withShop(p, storeUrl)) }

/** 받침에 맞는 조사 */
export const josa = (w: string, a: string, b: string) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return w + (c >= 0 && c < 11172 && c % 28 ? a : b) }

function colorReason(outfit: Color, p: Product): { w: number; text: string } | null {
  const a = group(outfit), b = group(p.color)
  if (outfit === p.color) return { w: 2, text: `옷과 같은 ${p.color}이라 색이 이어집니다` }
  if (a === '무채색' && b !== '무채색') return { w: 2, text: `${outfit} 옷에 ${josa(p.color, '이', '가')} 포인트가 됩니다` }
  if (a === '무채색') return { w: 1, text: `옷과 같은 무채색 계열인 ${p.color}입니다` }
  if (b === '무채색') return { w: 1, text: `${outfit} 옷의 색을 살리는 무채색 ${p.color}입니다` }
  if (a === b) return { w: 1, text: `옷과 같은 ${a} 계열인 ${p.color}입니다` }
  return null
}
const styleFits = (p: Product, c: Conditions) => p.styles.includes(c.style)
export const fits = (p: Product, c: Conditions) => styleFits(p, c) || !!colorReason(c.color, p)
const score = (p: Product, c: Conditions) => (styleFits(p, c) ? 3 : 0) + (colorReason(c.color, p)?.w ?? 0)
const slot = (p: Product) => KINDS[p.kind].slot
const link = (a: Product, b: Product) => (a.color === b.color ? 1 : 0) + (a.material === b.material ? 1 : 0)

/** 추천 이유는 고른 조건과 상품에 등록된 정보만으로 만든다 */
export function reasons(items: Product[], c: Conditions): string[] {
  const out: string[] = []
  for (const p of items) {
    const parts = [colorReason(c.color, p)?.text, styleFits(p, c) ? `${c.style} 차림용으로 등록되어 있습니다` : null].filter(Boolean)
    out.push(`${p.name}: ${parts.join('. ')}. ${p.source === 'demo' ? `시연용으로 정한 소재는 ${p.material}, 크기는 ${p.size}` : `${p.material} 소재, ${p.size}`}, 용도는 ${p.use}입니다.`)
  }
  const [a, b] = items
  if (a && b) {
    const same = [a.color === b.color ? `색(${a.color})` : '', a.material === b.material ? `${a.source === 'demo' ? '시연용으로 정한 ' : ''}소재(${a.material})` : ''].filter(Boolean)
    out.push(`${same.length ? `두 상품은 ${same.join('과 ')}이 같고, ` : ''}쓰는 자리가 ${josa(slot(a), '과', '와')} ${josa(slot(b), '으로', '로')} 겹치지 않습니다.`)
  }
  return out
}

const WORN: Record<Color, string> = { 검정: '검정', 흰색: '흰색', 회색: '회색', 은색: '은색', 베이지: '베이지색', 갈색: '갈색', 빨강: '빨간색', 분홍: '분홍색', 노랑: '노란색', 파랑: '파란색', 초록: '초록색' }
/** 어떤 차림에 더하는 소품인지 한마디로. 손님이 고른 색과 스타일만 쓴다 */
export const outfit = (c: Conditions) => ({ 캐주얼: `${WORN[c.color]} 티셔츠와 청바지`, 스트리트: `넉넉한 ${WORN[c.color]} 후디나 바지`, 빈티지: `${WORN[c.color]} 무늬 셔츠나 오래된 재킷`, 단정: `${WORN[c.color]} 셔츠나 무늬 없는 코트` })[c.style]
/** 시연 화면용 짧은 이유. 고르는 규칙은 같고 글만 줄였다. 가정한 소재와 크기는 넣지 않는다 */
export const brief = (p: Product, c: Conditions) => [colorReason(c.color, p)?.text, styleFits(p, c) ? `${c.style} 차림용으로 골라 둔 상품입니다` : null, `용도는 ${p.use}입니다`].filter(Boolean).join('. ') + '.'

const total = (l: Product[]) => l.reduce((s, p) => s + p.price, 0)
const pool = (all: Product[], c: Conditions, src: Source) => all.filter(p => p.source === src && sellable(p) && p.themes.includes(c.theme) && fits(p, c))
const pairOk = (a: Product, b: Product) => a.id !== b.id && a.storeId === b.storeId && slot(a) !== slot(b)

/** 조건에 맞는 1~2개 조합을 최대 3개 만든다 */
export function buildLooks(all: Product[], c: Conditions, src: Source): Look[] {
  const can = pool(all, c, src).filter(p => p.price <= c.budget)
  const opts: { items: Product[]; s: number }[] = can.map(p => ({ items: [p], s: score(p, c) }))
  can.forEach((a, i) => can.slice(i + 1).forEach(b => {
    if (pairOk(a, b) && a.price + b.price <= c.budget) opts.push({ items: [a, b], s: score(a, c) + score(b, c) + link(a, b) })
  }))
  const used = new Map<string, number>(), looks: Product[][] = []
  while (looks.length < 3) {
    const left = opts.filter(o => !looks.some(l => o.items.every(p => l.includes(p))))
      .map(o => ({ ...o, s: o.s - 3 * o.items.reduce((n, p) => n + (used.get(p.id) ?? 0), 0) }))
      .sort((x, y) => y.s - x.s || total(x.items) - total(y.items))
    const best = left[0]
    if (!best) break
    looks.push(best.items)
    best.items.forEach(p => used.set(p.id, (used.get(p.id) ?? 0) + 1))
  }
  return looks.map(l => ({ ids: l.map(p => p.id), locked: null }))
}

/** index 자리에 넣을 수 있는 상품. index가 조합 길이와 같으면 하나 더하기다 */
export function swapOptions(all: Product[], look: Look, index: number, c: Conditions, src: Source): Product[] {
  if (index > 1 || (look.locked && look.ids[index] === look.locked)) return []
  const rest = look.ids.filter((_, i) => i !== index).map(id => all.find(p => p.id === id))
  if (rest.some(p => !p || !sellable(p))) return []
  const keep = rest as Product[]
  return pool(all, c, src)
    .filter(p => !look.ids.includes(p.id) && keep.every(k => pairOk(k, p)) && total(keep) + p.price <= c.budget)
    .sort((a, b) => score(b, c) - score(a, c) || a.price - b.price)
}

export interface LookState { items: Product[]; total: number; blocked: string[]; overBudget: boolean; missing: boolean; ok: boolean }
/** 저장된 조합을 최신 상품 정보로 다시 확인한다 */
export function inspect(all: Product[], look: Look, budget: number): LookState {
  const found = look.ids.map(id => all.find(p => p.id === id))
  const items = found.filter((p): p is Product => !!p)
  const blocked = items.filter(p => !sellable(p)).map(p => p.id), sum = total(items), missing = items.length !== look.ids.length
  return { items, total: sum, blocked, overBudget: sum > budget, missing, ok: items.length > 0 && !missing && !blocked.length && sum <= budget }
}

/** 조합을 만든 조건을 적어 두고, 나중에 조건이 바뀌었는지 비교한다 */
export const condKey = (c: Conditions) => [c.theme, c.color, c.style, c.budget].join('|')
export const stale = (s: { cond: Conditions; made?: string }) => !!s.made && s.made !== condKey(s.cond)
export const lookId = (l: Look) => [...l.ids].sort().join('+')

export interface Advice { label: string; patch: Partial<Conditions> }
/** 결과가 없을 때, 실제로 결과가 나오는 변경만 제안한다 */
export function advise(all: Product[], c: Conditions, src: Source, themeIds: { id: ThemeId; name: string }[]): Advice[] {
  const out: Advice[] = [], works = (patch: Partial<Conditions>) => buildLooks(all, { ...c, ...patch }, src).length > 0
  const prices = pool(all, c, src).map(p => p.price).sort((a, b) => a - b)
  if (prices[0] && prices[0] > c.budget) out.push({ label: `예산을 ${won(prices[0])}으로 올리기`, patch: { budget: prices[0] } })
  const st = STYLES.find(s => s.id !== c.style && works({ style: s.id }))
  if (st) out.push({ label: `옷 스타일을 「${st.id}」로 바꾸기`, patch: { style: st.id } })
  const th = themeIds.find(t => t.id !== c.theme && works({ theme: t.id }))
  if (th) out.push({ label: `「${th.name}」 기획전 보기`, patch: { theme: th.id } })
  return out
}
