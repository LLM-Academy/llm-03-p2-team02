import type { Check, Data } from '../types.ts'
import { badReviews, fieldsOf } from './review.ts'
/** 데이터 파일을 저장하거나 켤 때 확인한다. 돌려준 글이 없으면 통과 */
export function validate(d: Data): string[] {
  const e: string[] = [], url = (u: unknown) => typeof u === 'string' && /^(https:\/\/|tel:)/.test(u)
  const ck = (w: string, c: Check | null) => { if (c && (!Number.isFinite(new Date(c.at).getTime()) || !c.by?.trim() || !['online', 'store', 'maker'].includes(c.via))) e.push(`${w}: 확인일, 확인한 사람, 확인 방법이 모두 있어야 합니다`) }
  const price = (w: string, p: { amount: number | null; check: Check | null }) => { ck(w, p.check); if (p.amount !== null && !(Number.isInteger(p.amount) && p.amount > 0)) e.push(`${w}: 가격은 0보다 큰 정수여야 합니다. 모르면 null로 둡니다`); if (p.amount !== null && !p.check) e.push(`${w}: 가격의 확인 기록이 없습니다`) }
  for (const k of ['models', 'offers', 'gear', 'stores'] as const) { if (!Array.isArray(d?.[k])) return [`${k} 목록이 없습니다`]; const ids = d[k].map(x => x.id); ids.forEach((id, i) => { if (!id || ids.indexOf(id) !== i) e.push(`${k}: id가 비었거나 겹칩니다 (${id})`) }) }
  if (!d.settings?.ttlDays) return ['settings.ttlDays가 없습니다']
  if (d.models.length > 12) e.push('모델은 12개까지 둡니다')
  for (const m of d.models) { ck(m.id, m.check); if (m.spec.length && !m.check?.src) e.push(`${m.id}: 사양의 출처가 없습니다`); if (m.spec.some(s => !s.id.startsWith(m.id + '.'))) e.push(`${m.id}: 사양 id는 모델 id로 시작해야 합니다`) }
  for (const o of d.offers) {
    if (!d.models.some(m => m.id === o.modelId)) e.push(`${o.id}: 없는 모델입니다`); if (!d.stores.some(s => s.id === o.storeId)) e.push(`${o.id}: 없는 매장입니다`); if (!url(o.url)) e.push(`${o.id}: 판매 페이지 주소가 https가 아닙니다`)
    price(o.id, o.price); ck(`${o.id} 출고`, o.ship?.check ?? null); if (o.ship?.value && !o.ship.check) e.push(`${o.id} 출고: 확인 기록이 없습니다`)
    for (const [k, f] of Object.entries(o.states)) { ck(`${o.id} ${k}`, f.check); if (f.value && !f.check) e.push(`${o.id} ${k}: 확인 기록이 없습니다`); if (k !== 'onSale' && f.value && f.check?.via !== 'store') e.push(`${o.id} ${k}: 매장 확인(via: store)이 있어야 적을 수 있습니다`) }
  }
  for (const g of d.gear) price(g.id, g.price)
  for (const s of d.stores) { ck(s.id, s.check); if (s.channels.some(c => !url(c.url))) e.push(`${s.id}: 연결 주소를 확인하세요`); for (const v of s.services) { ck(`${s.id} ${v.id}`, v.check); if (v.fee.kind === 'fixed' && v.check?.via !== 'store') e.push(`${s.id} ${v.id}: 확정 공임은 매장 확인이 있어야 합니다`); if (v.fee.kind !== 'unknown' && !(v.fee.amount && v.fee.amount > 0)) e.push(`${s.id} ${v.id}: 공임이 비었거나 0원입니다`) } }
  for (const id of d.settings.core?.models ?? []) if (!d.models.some(m => m.id === id)) e.push(`settings.core: 없는 모델입니다 (${id})`)
  for (const id of d.settings.core?.offers ?? []) if (!d.offers.some(o => o.id === id)) e.push(`settings.core: 없는 판매 조건입니다 (${id})`)
  for (const o of d.offers) if (!o.sku || !o.pageName) e.push(`${o.id}: 판매 페이지의 상품 번호와 이름이 있어야 합니다`)
  for (const k of ['models', 'offers', 'gear', 'stores'] as const) for (const x of d[k]) for (const f of fieldsOf(k, x)) { const p = x.proof?.[f.key], none = k === 'gear' && !(x as { url: string | null }).url || k === 'models' && !(x as { check: Check | null }).check?.src; if (none) continue; if (!p || !url(p.src) || !p.at || !p.by) e.push(`${x.id} ${f.label}: 원문 주소, 확인 시점, 확인한 주체가 있어야 합니다`) }
  return [...e, ...badReviews(d)]
}
