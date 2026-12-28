import type { EventType, Group, LogEvent, Mode, Product, Sale, StockChange, Trial } from '../types'

export const EVENT_NAME: Record<EventType, string> = { screen_view: '실험 화면 노출', impression: '상품 노출', detail_view: '상품 상세 보기', like: '찜', unlike: '찜 취소', combo_swap: '상품 교체', combo_remove: '상품 빼기', buy_click: '매장 구매 연결' }
export const MODE_NAME: Record<Mode, string> = { demo: '시연', preview: '실제 상품 미리보기', trial: '시험' }
export const GROUP_NAME: Record<Group, string> = { A: '일반 상품 목록', B: '음악 테마별 소품 조합' }

/** 시험 결과에는 그 시험의 기록만 들어간다. 시연과 미리보기는 빠진다 */
export const trialEvents = (all: LogEvent[], trialId: string) => all.filter(e => e.mode === 'trial' && e.trialId === trialId)
/** 분모가 없으면 비율도 없다 */
export const rate = (n: number, base: number): number | null => (base > 0 ? n / base : null)

export interface GroupStat { visitors: number; detail: number; buy: number; detailRate: number | null; buyRate: number | null; actions: Record<EventType, number> }
export function groupStat(events: LogEvent[], group: Group): GroupStat {
  const l = events.filter(e => e.group === group), who = (t: EventType) => new Set(l.filter(e => e.type === t).map(e => e.visitorId))
  const seen = who('screen_view'), both = (t: EventType) => [...who(t)].filter(v => seen.has(v)).length
  const actions = Object.fromEntries((Object.keys(EVENT_NAME) as EventType[]).map(t => [t, l.filter(e => e.type === t).length])) as Record<EventType, number>
  const detail = both('detail_view'), buy = both('buy_click')
  return { visitors: seen.size, detail, buy, detailRate: rate(detail, seen.size), buyRate: rate(buy, seen.size), actions }
}

type Cell = { impression: number; detail_view: number; buy_click: number }
export interface ProductStat { id: string; A: Cell; B: Cell }
export function productStats(events: LogEvent[]): ProductStat[] {
  const m = new Map<string, ProductStat>(), cell = (): Cell => ({ impression: 0, detail_view: 0, buy_click: 0 })
  for (const e of events) if (e.type === 'impression' || e.type === 'detail_view' || e.type === 'buy_click') for (const id of e.productIds) {
    const r = m.get(id) ?? { id, A: cell(), B: cell() }; r[e.group][e.type]++; m.set(id, r)
  }
  return [...m.values()].sort((a, b) => b.A.impression + b.B.impression - a.A.impression - a.B.impression || a.id.localeCompare(b.id))
}
export interface SwapStat { id: string; count: number; to: { id: string; count: number }[] }
export function swapStats(events: LogEvent[]): SwapStat[] {
  const m = new Map<string, Map<string, number>>()
  for (const e of events) { const [a, b] = e.productIds; if (e.type !== 'combo_swap' || !a || !b) continue; const t = m.get(a) ?? new Map<string, number>(); t.set(b, (t.get(b) ?? 0) + 1); m.set(a, t) }
  return [...m].map(([id, t]) => ({ id, count: [...t.values()].reduce((x, y) => x + y, 0), to: [...t].map(([i, count]) => ({ id: i, count })).sort((x, y) => y.count - x.count) })).sort((a, b) => b.count - a.count)
}
export function saleSums(l: Sale[]) { const ok = l.filter(s => s.state === 'ok'); return { orders: new Set(ok.map(s => s.code)).size, qty: ok.reduce((n, s) => n + s.qty, 0), amount: ok.reduce((n, s) => n + s.amount, 0), undone: l.length - ok.length } }

/** 엑셀에서 수식으로 실행되지 않게 막고, 한글이 깨지지 않게 BOM을 붙인다 */
export function toCsv(head: string[], rows: (string | number | boolean | null | undefined)[][]): string {
  const cell = (v: string | number | boolean | null | undefined) => { if (v === null || v === undefined) return ''; let s = String(v); if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s }
  return '\ufeff' + [head, ...rows].map(r => r.map(cell).join(',')).join('\r\n') + '\r\n'
}
const yn = (b: boolean) => (b ? '예' : '아니요')
export const productsCsv = (l: Product[]) => toCsv(['상품ID', '데이터구분', '상품명', '종류', '가격', '색', '소재', '크기', '용도', '스타일', '기획전', '판매상태', '재고확인일', '구매주소', '사진있음', '판매촉진대상', '선정이유', '시험시작일', '시작수량', '현재수량', '입고일', '소개글'],
  l.map(p => [p.id, p.source === 'demo' ? '시연' : '실제', p.name, p.kind, p.price, p.color, p.material, p.size, p.use, p.styles.join('/'), p.themes.join('/'), p.status, p.checkedAt, p.buyUrl, yn(!!p.photo), yn(p.promo), p.promoReason, p.trialStart, p.startQty, p.nowQty, p.receivedAt, p.story]))
export const eventsCsv = (l: LogEvent[]) => toCsv(['이벤트ID', '익명방문구분값', '세션ID', '시각', '기록구분', '시험ID', '실험그룹', '행동', '화면', '상품ID', '당시상품명', '조합ID', '테마', '옷색상', '스타일', '예산', '행동코드', '빼기전조합', '뺀뒤조합', '빼기전총액', '뺀뒤총액'],
  l.map(e => [e.id, e.visitorId, e.sessionId, e.at, MODE_NAME[e.mode], e.trialId, e.group, EVENT_NAME[e.type], e.screen, e.productIds.join('>'), e.productNames?.join('>'), e.lookId, e.theme, e.color, e.style, e.budget, e.type, e.beforeIds?.join('+'), e.afterIds?.join('+'), e.beforeTotal, e.afterTotal]))
export const SALE_STATE: Record<Sale['state'], string> = { ok: '판매 확인', cancel: '취소', refund: '환불' }
export const salesCsv = (l: Sale[]) => toCsv(['주문확인코드', '상품ID', '상품명', '수량', '판매일', '판매금액', '상태', '입력시각'], l.map(s => [s.code, s.productId, s.productName, s.qty, s.soldAt, s.amount, SALE_STATE[s.state], s.recordedAt]))

const STATUS_NAME: Record<string, string> = { on: '판매 중', out: '품절', check: '재고 확인 필요' }
export const FIELD_NAME: Record<StockChange['field'], string> = { status: '판매 상태', nowQty: '현재 수량', checkedAt: '재고 확인일' }
export const stockValue = (c: Pick<StockChange, 'field'>, v: string | number | null) => (v === null || v === '' ? '미입력' : c.field === 'status' ? STATUS_NAME[v] ?? String(v) : String(v))
/** 상품마다 한 줄. 조건을 보관하기 전의 시험은 지어내지 않고 기록이 없다고 적는다 */
export const conditionsCsv = (l: Trial[]) => toCsv(['시험ID', '시작시각', '종료시각', '추천규칙버전', '초기예산', '상품ID', '상품명', '가격', '종류', '색', '소재', '크기', '용도', '스타일', '기획전', '판매촉진대상', '선정이유', '시작때판매상태', '시작때현재수량', '시작때판매가능', '비고', '교체이유질문버전', '상품빼기버전'],
  l.flatMap(t => t.conditions ? t.conditions.products.map(p => [t.id, t.startedAt, t.endedAt, t.conditions!.ruleVersion, t.conditions!.startBudget, p.id, p.name, p.price, p.kind, p.color, p.material, p.size, p.use, p.styles.join('/'), p.themes.join('/'), yn(p.promo), p.promoReason, STATUS_NAME[p.status], p.nowQty, yn(p.sellable), '', t.conditions!.askVersion, t.conditions!.removeVersion])
    : [[t.id, t.startedAt, t.endedAt, ...Array<null>(17).fill(null), '시작 당시 조건 기록 없음', null, null]]))
export const stockCsv = (l: StockChange[]) => toCsv(['변경ID', '시험ID', '시각', '상품ID', '당시상품명', '항목', '변경전', '변경후'], l.map(c => [c.id, c.trialId, c.at, c.productId, c.productName, FIELD_NAME[c.field], stockValue(c, c.from), stockValue(c, c.to)]))

/** 분석에 쓰는 상품명과 촉진 여부. 시험은 시작 당시 조건을, 그 밖의 기록은 기록할 때의 이름을 쓴다 */
export function productLabel(id: string, trial: Trial | undefined, events: LogEvent[], now: Product[]): { name: string; promo: boolean | null } {
  const live = now.find(p => p.id === id), then = trial?.conditions?.products.find(p => p.id === id)
  if (then) return { name: then.name, promo: then.promo }
  let seen = ''
  for (const e of events) { const i = e.productIds.indexOf(id), n = e.productNames?.[i]; if (i >= 0 && n) seen = n }
  const promo = trial ? null : live?.promo ?? null
  if (seen) return { name: live ? seen : `${seen} (삭제된 상품 ${id})`, promo }
  return { name: live ? `${live.name} (지금 이름, 당시 이름 기록 없음)` : `삭제된 상품 ${id}`, promo }
}

export interface Ready { text: string; ok: boolean; must: boolean }
