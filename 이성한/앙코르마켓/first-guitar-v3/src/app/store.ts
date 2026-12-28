import { useCallback, useState } from 'react'
import type { Cond } from '../types.ts'
import { emptyCond, fillCond, type Inquiry, type Quotes } from '../saved.ts'
import type { Reason } from '../logic/pick.ts'
import { HAND, HUE, KIND, TYPE } from '../logic/words.ts'

/** 앱은 웹 판(guitar.v3.)과 다른 자리에 저장한다 */
const PRE = 'guitar.app.'
export function useKept<T>(key: string, first: T, fill: (v: T) => T = v => v): [T, (f: (v: T) => T) => void] {
  const [v, set] = useState<T>(() => { try { const s = localStorage.getItem(PRE + key); return s ? fill(JSON.parse(s) as T) : first } catch { return first } })
  return [v, useCallback((f: (v: T) => T) => set(o => { const n = f(o); try { localStorage.setItem(PRE + key, JSON.stringify(n)) } catch { /* 저장이 막혀도 이번에는 쓴다 */ } return n }), [key])]
}
/** offers는 후보로 나온 판매 옵션, was는 색을 바꾸기 바로 앞의 옵션 */
export interface Found { at: number; cond: Cond; preview: boolean; offers: { id: string; was?: string }[]; sold: string[]; nowhere: boolean; out: { name: string; why: string }[] }
export interface Kept { cond: Cond; budgetText: string; tuned: number[]; found: Found | null; chosen: string | null; flip: Record<string, string[]> }
export const empty: Kept = { cond: emptyCond, budgetText: '', tuned: [], found: null, chosen: null, flip: {} }
export const fill = (k: Kept): Kept => ({ ...empty, ...k, cond: fillCond(k.cond), found: k.found && { ...k.found, cond: fillCond(k.found.cond) } })
export type { Inquiry, Quotes, Reason }
const man = (n: number) => (n % 10000 ? n.toLocaleString('ko-KR') + '원' : (n / 10000).toLocaleString('ko-KR') + '만원')
/** 헤드 옆에 적는 짧은 답 */
export const short = (c: Cond): string[] => {
  const few = (a: string[], none: string) => (a.length ? a[0]!.split(' (')[0] + (a.length > 1 ? ` 외 ${a.length - 1}` : '') : none)
  return [few(c.music.map(m => m.replace('(funk)', '')), '정하지 않음'), c.budget ? man(c.budget) : '아직', c.type === 'any' ? '둘 다 비교' : c.type === 'acoustic' ? '통기타' : TYPE.electric, c.hand ? HAND[c.hand] : '상담하고', c.env ? { quiet: '조용히', normal: '낮에 소리', studio: '연습실' }[c.env] : '정하지 않음', few(c.colors.map(h => HUE[h]), '상관없음')]
}
export const owned = (c: Cond) => c.owned.map(k => KIND[k]).join(', ')
