import { breaksLock, freeze, LockedError, newProductId, stockDiff, takeConditions, type StockPatch } from '../logic/trial'
import { askable } from '../logic/reasons'
import type { AiLog, Draft, LogEvent, Plan, Product, Reason, Sale, Session, StockChange, Store, SwapReason, Trial, Visitor } from '../types'
import { complete, emptyStore, seedProducts } from './seed'

/**
 * 공용 DB 연결 지점. 지금은 어떤 DB에도 연결되어 있지 않다.
 * 운영 단계에서는 SharedRepository를 구현한 클래스를 만들고 맨 아래 `shared` 한 줄만 바꾼다.
 * 그때는 관리자 로그인, 쓰기 권한, 서버의 재고 확인이 함께 필요하다.
 */
export interface SharedData { products: Product[]; store: Store; trials: Trial[]; sales: Sale[]; stockLog: StockChange[]; reasons: SwapReason[]; plans: Plan[]; drafts: Draft[]; aiLog: AiLog[] }
export interface SharedRepository {
  load<K extends keyof SharedData>(key: K): Promise<SharedData[K]>
  /** 통째로 저장하는 것은 매장, 판매 기록, 승인 전 상품과 승인 기록뿐이다. 상품과 시험은 아래의 정해진 동작으로만 바꾼다 */
  save<K extends 'store' | 'sales' | 'drafts' | 'aiLog'>(key: K, value: SharedData[K]): Promise<void>
  /** 새 상품은 id를 비워서 넘긴다. 저장한 id를 돌려준다. 시험 중에는 LockedError가 난다 */
  saveProduct(p: Product): Promise<string>
  removeProduct(id: string): Promise<void>
  resetDemo(): Promise<void>
  /** 시험 중에도 할 수 있다. 시험 중이면 바꾸기 전후 값을 이력에 남긴다 */
  changeStock(id: string, patch: StockPatch): Promise<void>
  /** 시작 당시 조건을 함께 저장한다. 저장한 조건을 고치는 동작은 없다 */
  startTrial(): Promise<void>
  endTrial(): Promise<void>
  loadEvents(): Promise<LogEvent[]>
  addEvent(e: LogEvent): Promise<void>
  /** 교체 기록 하나에 답 하나만 받는다. 이미 답했거나 질문하지 않은 교체면 아무것도 하지 않는다 */
  addReason(eventId: string, reason: Reason): Promise<void>
  /** 상품마다 메모 하나. 빈 글이면 지운다. 상품과 시험 기록은 건드리지 않는다 */
  savePlan(p: Omit<Plan, 'updatedAt'>): Promise<void>
  /** 조건에 맞는 기록과, 그 기록에 달린 답을 지운다 */
  removeEvents(match: (e: LogEvent) => boolean): Promise<void>
  /** 다른 탭이나 기기에서 내용이 바뀌면 알려 준다. 돌려준 함수로 구독을 끝낸다 */
  subscribe(onChange: () => void): () => void
}
/** 기기마다 따로 두는 값: 익명 방문 구분값, 진행 중인 화면 */
export interface DeviceRepository {
  loadVisitor(): Visitor
  /** 이미 배정된 그룹이 있으면 그대로 쓴다 */
  claimGroup(): Visitor
  newVisitor(): Visitor
  sessionId(renew?: boolean): string
  loadSession(): Partial<Session>
  saveSession(s: Session): void
}

/** 앱은 저장 이름을 따로 써서 웹 최종본의 기록과 섞이지 않는다 */
const PRE: string = import.meta.env.VITE_PRE ?? 'encore.v2.'
const uuid = () => crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('')
export const newId = uuid
function read<T>(key: string, fallback: T): T {
  try { const v = localStorage.getItem(key), x = v ? (JSON.parse(v) as T | null) : null; return x === null || (Array.isArray(fallback) && !Array.isArray(x)) ? fallback : x } catch { return fallback }
}
const write = (key: string, v: unknown) => localStorage.setItem(PRE + key, JSON.stringify(v))

/** 시험용: 이 브라우저의 localStorage에만 저장한다. 다른 기기와 합쳐지지 않는다 */
class LocalShared implements SharedRepository {
  async load<K extends keyof SharedData>(key: K): Promise<SharedData[K]> {
    if (key === 'products') {
      // 예전 판에서 바꾼 상품이 있으면 이어받는다. 예전 값은 고치지 않는다
      const v = read<Partial<Product>[] | null>(PRE + 'products', null) ?? (PRE === 'encore.v2.' ? read<Partial<Product>[]>('encore.v1.products', []) : [])
      return (Array.isArray(v) && v.length ? v.map(complete) : seedProducts()) as SharedData[K]
    }
    if (key === 'store') return { ...emptyStore, ...read<Partial<Store>>(PRE + 'store', {}) } as SharedData[K]
    if (key === 'trials') return read<Trial[]>(PRE + 'trials', []).map(freeze) as SharedData[K]
    return read(PRE + key, [] as unknown as SharedData[K])
  }
  async save<K extends 'store' | 'sales' | 'drafts' | 'aiLog'>(key: K, value: SharedData[K]) { write(key, value) }
  private async running() { return (await this.load('trials')).find(t => !t.endedAt) }
  /** 화면이 아니라 저장된 값을 기준으로 잠금을 확인하므로, 오래된 탭에서도 뚫리지 않는다 */
  private async writeProducts(change: (l: Product[]) => Product[]) {
    const now = await this.load('products'), next = change(now)
    if ((await this.running()) && breaksLock(now, next)) throw new LockedError()
    write('products', next)
  }
  async saveProduct(p: Product) {
    if (p.id) { await this.writeProducts(l => l.map(x => (x.id === p.id ? p : x))); return p.id }
    const used = new Set([...(await this.load('products')).map(x => x.id), ...(await this.load('sales')).map(s => s.productId), ...(await this.loadEvents()).flatMap(e => [...e.productIds, ...(e.beforeIds ?? [])]), ...(await this.load('trials')).flatMap(t => t.conditions?.products.map(x => x.id) ?? []), ...(await this.load('plans')).map(x => x.productId), ...(await this.load('aiLog')).flatMap(x => x.productId ?? [])]), id = newProductId(p.source, used)
    await this.writeProducts(l => [...l, { ...p, id }]); return id
  }
  async removeProduct(id: string) { return this.writeProducts(l => l.filter(x => x.id !== id)) }
  async resetDemo() { return this.writeProducts(l => [...seedProducts(), ...l.filter(p => p.source === 'real')]) }
  async changeStock(id: string, patch: StockPatch) {
    const list = await this.load('products'), p = list.find(x => x.id === id)
    if (!p) return
    const t = p.source === 'real' ? await this.running() : undefined, old = await this.load('stockLog')
    const rows = t ? stockDiff(p, patch, t.id, new Date().toISOString(), uuid) : []
    if (rows.length) write('stockLog', [...old, ...rows])
    try { write('products', list.map(x => (x.id === id ? { ...x, ...patch } : x))) } catch (e) { if (rows.length) write('stockLog', old); throw e }
  }
  async startTrial() {
    const l = await this.load('trials')
    if (l.some(t => !t.endedAt)) return
    const at = new Date().toISOString(), conditions = takeConditions(await this.load('products'), (await this.load('store')).buyUrl)
    write('trials', [...l, { id: `T${at.slice(0, 19).replace(/\D/g, '')}-${uuid().slice(0, 6)}`, startedAt: at, endedAt: null, conditions }])
  }
  async endTrial() { write('trials', (await this.load('trials')).map(t => (t.endedAt ? t : { ...t, endedAt: new Date().toISOString() }))) }
  async loadEvents() { return read<LogEvent[]>(PRE + 'events', []) }
  async addEvent(e: LogEvent) { write('events', [...(await this.loadEvents()), e]) }
  async addReason(eventId: string, reason: Reason) {
    const old = await this.load('reasons')
    if (old.some(r => r.eventId === eventId) || !askable((await this.loadEvents()).find(e => e.id === eventId))) return
    write('reasons', [...old, { eventId, reason, at: new Date().toISOString() }])
  }
  async savePlan(p: Omit<Plan, 'updatedAt'>) {
    const rest = (await this.load('plans')).filter(x => x.productId !== p.productId)
    write('plans', p.text ? [...rest, { ...p, updatedAt: new Date().toISOString() }] : rest)
  }
  async removeEvents(match: (e: LogEvent) => boolean) {
    const all = await this.loadEvents(), gone = new Set(all.filter(match).map(e => e.id)), old = await this.load('reasons'), keep = old.filter(r => !gone.has(r.eventId))
    write('events', all.filter(e => !gone.has(e.id))); if (keep.length !== old.length) write('reasons', keep)
  }
  subscribe(onChange: () => void) {
    const f = (e: StorageEvent) => { if (e.key?.startsWith(PRE) && !/session|visitor/.test(e.key)) onChange() }
    addEventListener('storage', f)
    return () => removeEventListener('storage', f)
  }
}
const coin = () => (crypto.getRandomValues(new Uint8Array(1))[0]! < 128 ? 'A' : 'B') as 'A' | 'B'
class LocalDevice implements DeviceRepository {
  private keep(v: Visitor) { try { write('visitor', v) } catch { /* 저장이 막혀도 이번 화면에서는 쓴다 */ } return v }
  loadVisitor() { const v = read<Visitor | null>(PRE + 'visitor', null); return v?.id ? v : this.keep({ id: uuid(), group: null }) }
  claimGroup() { const v = this.loadVisitor(); return v.group ? v : this.keep({ ...v, group: coin() }) }
  newVisitor() { return this.keep({ id: uuid(), group: coin() }) }
  sessionId(renew = false) {
    try { const old = sessionStorage.getItem(PRE + 'sid'); if (old && !renew) return old; const id = uuid(); sessionStorage.setItem(PRE + 'sid', id); return id } catch { return uuid() }
  }
  loadSession() { return read<Partial<Session>>(PRE + 'session', {}) }
  saveSession(s: Session) { write('session', s) }
}

export const shared: SharedRepository = new LocalShared()
export const device: DeviceRepository = new LocalDevice()
