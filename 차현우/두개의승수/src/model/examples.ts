import type { Draft, Pair } from './types.ts'
/** 실제 선수가 아닌 가상 예시. A는 기획안 3장의 가상 타자(600타석, 3.7승)와 같다. */
export const EXAMPLES: Pair<Draft> = {
  a: { name: '가상 선수 A', pa: '600', per600: '3.7' },
  b: { name: '가상 선수 B', pa: '380', per600: '4.8' },
}
export const isExample = (d: Draft, s: 'a' | 'b') => (['name', 'pa', 'per600'] as const).every(k => d[k].trim() === EXAMPLES[s][k])
