import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { device, newId, shared, type SharedData } from './data/repository'
import { onStage } from './data/lineup'
import { demoStore, emptyStore } from './data/seed'
import { buildLooks, condKey, START_BUDGET, sellableNow, withShop } from './logic/recommend'
import { askServer } from './data/ai'
import { applySuggestion, logOf } from './logic/suggest'
import { LockedError, type StockPatch } from './logic/trial'
import type { Conditions, Draft, EventType, Group, LogEvent, Mode, Plan, Product, Reason, Session } from './types'

const START: Session = { source: 'demo', preview: 'B', cond: { theme: 'rock', color: '검정', style: '캐주얼', budget: START_BUDGET }, looks: [], picked: null, single: null, likes: [] }
const NONE: SharedData = { products: [], store: emptyStore, trials: [], sales: [], stockLog: [], reasons: [], plans: [], drafts: [], aiLog: [] }

export function useEncore() {
  const [data, setData] = useState<SharedData>(NONE)
  const [events, setEvents] = useState<LogEvent[]>([])
  const [session, setSession] = useState<Session>(START)
  const [visitor, setVisitor] = useState(() => device.loadVisitor())
  const [sid, setSid] = useState(() => device.sessionId())
  const [ready, setReady] = useState(false)
  const [warn, setWarn] = useState('')
  const [asking, setAsking] = useState<string[]>([])
  const queue = useRef(Promise.resolve()), once = useRef(new Set<string>())
  /** 저장은 순서대로 하고, 실패하면 화면에 알린다 */
  const save = useCallback((job: () => Promise<void> | void) => {
    queue.current = queue.current.then(job).catch(err => setWarn(err instanceof LockedError ? err.message : '저장 공간이 부족하거나 막혀서 방금 내용을 저장하지 못했습니다. 상품 관리에서 CSV로 내보낸 뒤 기록이나 사진을 줄여 주세요.'))
  }, [])
  const refresh = useCallback(async () => {
    const [products, store, trials, sales, stockLog, reasons, plans, drafts, aiLog] = await Promise.all([shared.load('products'), shared.load('store'), shared.load('trials'), shared.load('sales'), shared.load('stockLog'), shared.load('reasons'), shared.load('plans'), shared.load('drafts'), shared.load('aiLog')])
    setData({ products, store, trials, sales, stockLog, reasons, plans, drafts, aiLog })
  }, [])
  const pull = useCallback(async () => { const ev = await shared.loadEvents(); await refresh(); setEvents(ev) }, [refresh])
  /** 저장 계층에서 바꾼 뒤 저장된 값을 다시 읽는다 */
  const act = (job: () => Promise<void>) => { setWarn(''); save(async () => { try { await job() } finally { await refresh() } }) }
  useEffect(() => {
    let live = true
    const s = device.loadSession()
    pull().then(() => { if (live) { setSession({ ...START, ...s, cond: { ...START.cond, ...s.cond } }); setReady(true) } })
    const off = shared.subscribe(() => save(pull))
    return () => { live = false; off() }
  }, [pull, save])
  useEffect(() => { if (ready) save(() => device.saveSession(session)) }, [session, ready, save])

  const trial = data.trials.find(t => !t.endedAt) ?? null
  // 시험 중에는 모든 탭이 실제 상품 화면을 쓴다
  const source = trial ? 'real' : session.source
  const mode: Mode = trial ? 'trial' : source === 'demo' ? 'demo' : 'preview'
  useEffect(() => { if (ready && trial && !visitor.group) setVisitor(device.claimGroup()) }, [ready, trial, visitor])
  const group: Group | null = trial ? visitor.group : session.preview
  const store = source === 'demo' ? demoStore : data.store
  /** 손님 화면용 상품. 시연 상품은 선정 목록만 내고, 상품 구매 주소가 비어 있으면 매장 채널을 쓴다. 관리자 화면은 raw를 쓴다 */
  const products = useMemo(() => data.products.filter(onStage).map(p => withShop(p, data.store.buyUrl)), [data.products, data.store.buyUrl])

  const put = <K extends 'store' | 'sales'>(key: K, value: SharedData[K]) => { setData(d => ({ ...d, [key]: value })); save(() => shared.save(key, value)) }
  const log = (type: EventType, screen: string, productIds: string[] = [], look: string | null = null, more: Pick<LogEvent, 'askVersion' | 'fromSellable' | 'beforeIds' | 'afterIds' | 'beforeTotal' | 'afterTotal'> = {}): string | null => {
    if (!group) return null
    const c = session.cond, b = group === 'B', picked = b && screen !== 'home'
    const e: LogEvent = { id: newId(), visitorId: visitor.id, sessionId: sid, at: new Date().toISOString(), mode, trialId: trial?.id ?? null, group, type, screen, productIds, productNames: productIds.map(i => data.products.find(p => p.id === i)?.name ?? ''), lookId: look,
      theme: picked ? c.theme : null, color: picked ? c.color : null, style: picked ? c.style : null, budget: screen === 'home' ? null : c.budget, ...more }
    setEvents(l => [...l, e]); save(() => shared.addEvent(e)); return e.id
  }
  /** 노출은 한 세션의 같은 화면에서 상품마다 한 번만 기록한다. 새로고침해도 다시 세지 않는다 */
  const logOnce = (type: 'screen_view' | 'impression', screen: string, id = '', look: string | null = null) => {
    const k = [sid, mode, trial?.id, group, type, screen, id].join('|')
    if (once.current.has(k)) return
    once.current.add(k)
    if (events.some(e => e.sessionId === sid && e.mode === mode && e.trialId === (trial?.id ?? null) && e.group === group && e.type === type && e.screen === screen && (e.productIds[0] ?? '') === id)) return
    log(type, screen, id ? [id] : [], look)
  }
  /** 저장된 최신 목록을 읽어 고친다. AI의 답을 기다리는 동안 사장님이 고친 다른 값을 덮어쓰지 않는다 */
  const editDrafts = (fn: (l: Draft[]) => Draft[]) => { setData(d => ({ ...d, drafts: fn(d.drafts) })); save(async () => shared.save('drafts', fn(await shared.load('drafts')))) }
  const editDraft = (id: string, fn: (d: Draft) => Draft) => editDrafts(l => l.map(d => (d.id === id ? fn(d) : d)))
  /** 한 장씩 차례로 묻는다. 한 장이 실패해도 나머지는 계속한다. 로그인 문제면 멈춘다 */
  const askAi = async (list: Draft[]) => {
    setAsking(list.map(d => d.id))
    for (const d of list) {
      const r = await askServer(d)
      editDraft(d.id, x => ('error' in r ? { ...x, error: r.error } : applySuggestion(x, r.suggestion, r.call.mock ? 'mock' : 'ai', r.call)))
      setAsking(l => l.filter(i => i !== d.id))
      if ('error' in r && r.stop) break
    }
    setAsking([])
  }
  /** 상품을 먼저 저장하고, 성공했을 때만 초안을 지우고 기록을 남긴다 */
  const settle = (d: Draft, p: Product | null) => act(async () => {
    const id = p ? await shared.saveProduct(p) : d.productId
    await shared.save('drafts', (await shared.load('drafts')).filter(x => x.id !== d.id))
    await shared.save('aiLog', [...(await shared.load('aiLog')), logOf(d, newId(), id, p ? 'approved' : 'held', new Date().toISOString())])
  })
  const clean = (): Session => ({ ...START, source: 'real', preview: session.preview })
  return {
    ...data, raw: data.products, realStore: data.store, products, store, source, mode, group, trial, visitor, session, events, ready, warn, put, closeWarn: () => setWarn(''),
    asking, askAi, editDrafts, editDraft, settle,
    saveProduct: (p: Product) => act(async () => { await shared.saveProduct(p) }),
    removeProduct: (id: string) => act(() => shared.removeProduct(id)),
    changeStock: (id: string, p: StockPatch) => act(() => shared.changeStock(id, p)), log, logOnce,
    /** 교체하는 순간 이 상품을 살 수 있는지. 손님 화면과 같은 기준으로 본다 */
    canBuy: (id: string) => sellableNow(data.products, id, data.store.buyUrl),
    patch: (p: Partial<Session>) => setSession(s => ({ ...s, ...p })),
    setCond: (p: Partial<Conditions>) => setSession(s => ({ ...s, cond: { ...s.cond, ...p } })),
    /** 조건을 확정하고 조합을 새로 만든다 */
    run: (p: Partial<Conditions> = {}) => setSession(s => { const cond = { ...s.cond, ...p }; return { ...s, cond, made: condKey(cond), picked: null, single: null, looks: buildLooks(products, cond, source) } }),
    toggleLike: (p: Product, screen: string) => { const on = !session.likes.includes(p.id); setSession(s => ({ ...s, likes: on ? [...s.likes, p.id] : s.likes.filter(i => i !== p.id) })); log(on ? 'like' : 'unlike', screen, [p.id]) },
    /** 조건 저장이 끝난 뒤에 시험 화면으로 넘어간다 */
    startTrial: (then: () => void) => { setWarn(''); save(async () => { await shared.startTrial(); await refresh(); setVisitor(device.claimGroup()); setSid(device.sessionId(true)); setSession(clean()); then() }) },
    endTrial: () => { act(() => shared.endTrial()); setSession(clean()) },
    /** 한 기기를 여러 사람이 돌려 쓸 때 직원이 누른다. 새 구분값을 만들고 그룹을 다시 뽑는다 */
    nextVisitor: () => { setVisitor(device.newVisitor()); setSid(device.sessionId(true)); setSession(clean()) },
    removeEvents: (match: (e: LogEvent) => boolean) => { setEvents(l => l.filter(e => !match(e))); act(() => shared.removeEvents(match)) },
    /** 교체 기록이 먼저 저장된 뒤에 순서대로 저장된다 */
    answer: (eventId: string, r: Reason) => save(async () => {
      await shared.addReason(eventId, r); await refresh()
      // 교체 기록이 저장되지 못했으면 답도 붙일 곳이 없다. 조용히 넘기지 않고 알린다
      if (!(await shared.load('reasons')).some(x => x.eventId === eventId)) throw new Error('not saved')
    }),
    savePlan: (p: Omit<Plan, 'updatedAt'>) => act(() => shared.savePlan(p)),
    resetDemo: () => { act(() => shared.resetDemo()); setSession(START) },
  }
}
export type Encore = ReturnType<typeof useEncore>
