/** 손님이 적은 금액을 읽는다. 단위가 모호하면 짐작하지 않고 고를 값을 돌려준다 */
export type Money = { ok: true; amount: number } | { ok: false; why: 'empty' | 'unit' | 'range' | 'unreadable' | 'small'; choices: number[] }
const no = (why: 'empty' | 'unit' | 'range' | 'unreadable' | 'small', choices: number[] = []): Money => ({ ok: false, why, choices })
export function parseMoney(raw: string): Money {
  const t = raw.replace(/[,\s]/g, '').replace(/^(약|최대|총)/, '').replace(/(정도|이하|이내|까지|쯤|안쪽|안으로)+$/, '')
  if (!t) return no('empty')
  const range = /^(\d+(?:\.\d+)?)(만|천)?원?(?:~|-|–|에서)(\d+(?:\.\d+)?)(만|천)?원?$/.exec(t)
  if (range) { const u = range[4] === '만' ? 10000 : range[4] === '천' ? 1000 : range[2] ? 0 : 1, hi = Number(range[3]) * u; return no('range', u && hi >= 10000 ? [hi] : []) }
  if (/^\d+$/.test(t)) { const n = Number(t); return n ? no('unit', [n * 10000, n].filter(x => x >= 10000 && x <= 50_000_000)) : no('small') }
  const m = /^(?:(\d+)백)?(?:(\d+(?:\.\d+)?)?만)?(?:(\d+)천)?(\d+)?원?$/.exec(t)
  if (!m || (!m[1] && !m[2] && !m[3] && !m[4])) return no('unreadable')
  const [, hundred, man, thousand, one] = m
  if (hundred && !t.includes('만')) return no('unit', [Number(hundred) * 1_000_000])
  const n = Math.round(((Number(hundred ?? 0) * 100) + Number(man ?? 0)) * 10000 + Number(thousand ?? 0) * 1000 + Number(one ?? 0))
  // "50만 5"처럼 뒤에 단위 없는 수가 남으면 짐작하지 않는다
  if (one && !t.endsWith('원')) return no('unreadable')
  return n < 10000 ? no('small') : { ok: true, amount: n }
}
