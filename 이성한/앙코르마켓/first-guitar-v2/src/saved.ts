import { useCallback, useState } from 'react'
import type { AreaId, Cond, Data, Env, GuitarType, Hand, Kind, Liked, Play, Quote, Route, StateKey } from './types.ts'
import type { Reason } from './logic/pick.ts'

export interface Call { id: string; at: string; model: string; mock: boolean }
export interface Draft { type: GuitarType | null; hand: Hand | null; play: Play[]; env: Env | null; route: Route | null; owned: Kind[]; areas: AreaId[]; liked: Liked[]; budgetQuote: string | null }
export type DraftKey = keyof Draft
/** 손님이 AI의 오해를 고쳐 준 것. now는 다시 정리한 뒤 AI가 이해한 값 */
export interface Fix { field: DraftKey; label: string; was: string; say: string; now?: string }
export interface AiStep { tool: string; input: { id?: string }; found: string }
export interface Asked { draft: Draft; basis: { field: DraftKey; quote: string }[]; summary: string; questions: { kind: 'missing' | 'conflict' | 'artist'; ask: string; why: string }[]; dropped: string[]; call: Call }
export interface AiPick { model: string; fits: Reason[]; misses: Reason[]; ask: string[] }
export interface Saved { id: string; at: string; cond: Cond; preview: boolean; version: string; by: 'ai' | 'code'; call: Call | null; aiFail: string | null; picks: { offerId: string; known: number; fits: Reason[]; misses: Reason[]; ask?: string[] }[]; sold?: string[]; nowhere?: boolean; steps?: AiStep[]; out: { name: string; why: string }[]; unreviewed: number }
export interface Session { cond: Cond; budgetText: string; text: string; answers: { ask: string; answer: string }[]; asked: Asked | null; fixes?: Fix[]; skip?: string[]; result: Saved | null; chosen: string | null }
/** 손님이 스스로 적는 단계. 앞 단계를 했다고 다음 단계를 자동으로 올리지 않는다 */
export interface Inquiry { opened: { label: string; at: string }[]; sentAt?: string; reply?: { by: string; at: string; text: string; facts: Partial<Record<StateKey, 'yes' | 'no'>> }; visit?: { at: string; on: string; tried: boolean }; bought?: { at: string; on: string } }

export const emptyCond: Cond = { music: [], artists: '', liked: [], play: [], type: 'any', hand: null, budget: null, owned: [], buy: [], env: null, route: 'store', areas: [], setup: true }
export const emptySession: Session = { cond: emptyCond, budgetText: '', text: '', answers: [], asked: null, fixes: [], skip: [], result: null, chosen: null }

/** 기존 앙코르 마켓은 encore.로 시작하는 키를 쓴다. 여기서는 그 키를 읽지도 쓰지도 않는다 */
const PRE = 'guitar.v2.'
export function useSaved<T>(key: string, first: T): [T, (f: (v: T) => T) => void] {
  const [v, set] = useState<T>(() => { try { const s = localStorage.getItem(PRE + key); return s ? (JSON.parse(s) as T) : first } catch { return first } })
  const put = useCallback((f: (v: T) => T) => set(old => { const n = f(old); try { localStorage.setItem(PRE + key, JSON.stringify(n)) } catch { /* 저장이 막혀도 이번에는 쓴다 */ } return n }), [key])
  return [v, put]
}
/** 손님이 옮겨 적은 답은 「사용자 전달」로만 보인다. 팀이 매장에서 확인한 기록이 있으면 그것을 덮지 않는다 */
export function withReplies(d: Data, inq: Record<string, Inquiry>): Data {
  if (!Object.values(inq).some(i => i.reply)) return d
  return { ...d, offers: d.offers.map(o => { const r = inq[o.id]?.reply; if (!r) return o; const states = { ...o.states }; for (const [k, value] of Object.entries(r.facts)) if (value && states[k as StateKey].check?.via !== 'store') states[k as StateKey] = { value, check: { at: r.at, by: `${r.by}의 답을 옮겨 적음`, via: 'user' } }; return { ...o, states } }) }
}
export type Quotes = Record<string, Quote[]>
