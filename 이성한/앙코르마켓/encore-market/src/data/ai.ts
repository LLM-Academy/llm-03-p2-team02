import { readSuggestion } from '../logic/suggest'
import type { AiCall, Draft, Suggestion } from '../types'
import { themes } from './seed'

/** 화면은 AI 회사의 주소나 키를 모른다. 이 컴퓨터의 AI 서버(server/index.mjs)에만 묻는다 */
export type Link = 'checking' | 'on' | 'mock' | 'file' | 'off' | 'auth' | 'busy'
export const LINK_TEXT: Record<Link, string> = {
  checking: 'AI 연결을 확인하고 있습니다', on: 'AI에 연결되어 있습니다', mock: '점검용 가짜 응답 서버입니다. 나오는 제안은 AI의 답이 아닙니다',
  file: 'AI에 연결되지 않았습니다. 파일을 바로 열면 AI를 쓸 수 없습니다. AI 서버로 열거나, 아래에서 직접 적어 주세요.',
  off: 'AI에 연결되지 않았습니다. AI 서버가 꺼져 있습니다. 직접 적어서 계속할 수 있습니다.',
  auth: 'AI에 연결되지 않았습니다. AI 서버에 로그인 정보가 없거나 맞지 않습니다. 직접 적어서 계속할 수 있습니다.',
  busy: 'AI가 지금 응답하지 않습니다. 잠시 뒤에 다시 확인하거나 직접 적어 주세요.',
}
const ERROR: Record<string, string> = {
  credit: 'AI 계정의 잔액이 부족합니다. Claude Console에서 충전하거나 직접 적어 주세요.',
  auth: 'AI 서버의 로그인 정보를 확인해 주세요.', busy: 'AI가 지금 바쁩니다. 잠시 뒤에 다시 받아 주세요.', network: 'AI 서버가 인터넷에 연결되지 않았습니다.',
  refused: 'AI가 이 사진에는 답하지 않았습니다. 다른 사진을 쓰거나 직접 적어 주세요.', answer: 'AI의 답을 읽을 수 없었습니다. 다시 받거나 직접 적어 주세요.', request: 'AI에 보낼 수 없는 요청입니다. 다른 사진을 쓰거나 직접 적어 주세요.',
}
const code = async (r: Response) => { try { return String(((await r.json()) as { error?: unknown }).error ?? '') } catch { return '' } }

export async function checkLink(): Promise<Link> {
  if (!location.protocol.startsWith('http')) return 'file'
  try {
    const r = await fetch('/api/health', { signal: AbortSignal.timeout(20_000) })
    if (!r.ok) { const c = await code(r); return c === 'auth' ? 'auth' : c ? 'busy' : 'off' }
    const b = (await r.json()) as { ok?: unknown; mock?: unknown }
    return b.ok !== true ? 'off' : b.mock === true ? 'mock' : 'on'
  } catch { return 'off' }
}
/** 가격은 보내지 않는다 */
export async function askServer(d: Draft): Promise<{ suggestion: Suggestion; call: AiCall } | { error: string; stop?: boolean }> {
  try {
    const r = await fetch('/api/suggest', { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(130_000), body: JSON.stringify({ photo: d.photo, known: { name: d.v.name, kind: d.v.kind, color: d.v.color, material: d.v.material } }) })
    if (!r.ok) { const c = await code(r); return { error: ERROR[c] ?? 'AI가 답하지 못했습니다. 다시 받거나 직접 적어 주세요.', stop: c === 'auth' || c === 'network' || c === 'credit' } }
    const b = (await r.json()) as { suggestion?: unknown; call?: Partial<AiCall> }, s = readSuggestion(b.suggestion, themes.map(t => t.id)), c = b.call
    // 호출 기록이 없는 답은 실제 AI의 답인지 알 수 없으므로 쓰지 않는다
    return s && c?.id && c.at && c.model ? { suggestion: s, call: { id: c.id, at: c.at, model: c.model, mock: c.mock !== false } } : { error: ERROR.answer! }
  } catch { return { error: 'AI 서버가 응답하지 않습니다. 다시 받거나 직접 적어 주세요.', stop: true } }
}
