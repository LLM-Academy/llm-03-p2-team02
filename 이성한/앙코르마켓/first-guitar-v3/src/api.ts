import type { Cond, Data, Photo } from './types.ts'
import catalog from '../data/catalog.json'
import brands from '../data/brands.json'
import options from '../data/options.json'
import photos from '../data/photos.json'
import models from '../data/models.json'
import offers from '../data/offers.json'
import gear from '../data/gear.json'
import stores from '../data/stores.json'
import settings from '../data/settings.json'
import type { Applied, Row } from './logic/ledger.ts'
import type { AiPick, AiStep, Asked, Call, Fix } from './saved.ts'

/** 서버 없이 파일로 열었을 때 쓰는, 묶을 때의 자료 */
export const packed = { catalog, brands, models, options, photos, offers, gear, stores, settings } as unknown as Data
const files = import.meta.glob<string>('../data/photos/*', { eager: true, query: '?inline', import: 'default' })
/** 묶을 때 넣은 사진을 먼저 쓰고, 그 뒤에 더한 사진은 서버에서 받는다 */
export const photoSrc = ({ file, image }: Photo) => (!file ? image! : file.startsWith('data:') ? file : files['../data/photos/' + file] ?? '/photos/' + file)
export interface Server { model: string; mock: boolean; team: boolean }
export class Fail extends Error { code: string; list: string[]; constructor(code: string, list: string[] = []) { super(code); this.code = code; this.list = list } }
async function post<T>(path: string, x: unknown, signal?: AbortSignal): Promise<T> {
  let r: Response
  try { r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(x), ...(signal ? { signal } : {}) }) } catch (e) { throw new Fail(signal?.aborted ? 'stopped' : 'offline', [String(e)]) }
  const j = await r.json().catch(() => ({ error: 'failed' })); if (!r.ok) throw new Fail(j.error, j.list); return j
}
export async function start(): Promise<{ data: Data; server: Server | null }> {
  if (!location.protocol.startsWith('http')) return { data: packed, server: null }
  try { const r = await fetch('/api/data'); if (!r.ok) throw 0; const j = await r.json(); return { data: j.data, server: { ...j.ai, team: j.team } } } catch { return { data: packed, server: null } }
}
export const ask = (x: { cond: Cond; budgetText: string; text: string; answers: { ask: string; answer: string }[]; fixes: Fix[] }, s: AbortSignal) => post<Asked>('/api/ask', x, s)
export const explore = (cond: Cond, preview: boolean, callId: string | null, s: AbortSignal) => post<{ picks: AiPick[]; steps: AiStep[]; call: Call | null }>('/api/explore', { cond, preview, callId }, s)
export const decide = (x: { cond: Cond; callId: string | null; changed: string[]; corrected: string[]; preview: boolean }) => post('/api/decision', x).catch(() => undefined)
/** 어떤 자료로 준비서를 만들었는지 남긴다 */
export const chose = (offer: string, callId: string | null) => post('/api/chosen', { offer, callId }).catch(() => undefined)
export interface Log { mock: boolean; real: number; failed: number; rows: { at: string; title: string; lines: [string, string][] }[] }
export const logs = async (): Promise<Log> => { const r = await fetch('/api/log'); if (!r.ok) throw new Fail('request'); return r.json() }
export const save = (data: Data) => post<{ data: Data }>('/api/data', { data, version: data.settings.version })
export const bring = (rows: Row[], data: Data, more: { photos?: Photo[]; replace?: boolean } = {}) => post<Applied>('/api/review', { rows, version: data.settings.version, ...more })
export const WHY: Record<string, string> = {
  auth: 'AI에 연결할 로그인 정보가 없습니다', credit: 'AI 사용 잔액이 부족합니다', busy: 'AI가 붐빕니다', network: 'AI에 연결하지 못했습니다', offline: '서버에 연결하지 못했습니다', limit: '10분 동안 쓸 수 있는 횟수를 넘었습니다',
  refused: 'AI가 답하지 않았습니다', answer: 'AI의 답을 쓸 수 없었습니다', stopped: '기다리지 않고 넘어갔습니다', request: '요청을 처리하지 못했습니다', failed: 'AI를 쓰지 못했습니다',
}
