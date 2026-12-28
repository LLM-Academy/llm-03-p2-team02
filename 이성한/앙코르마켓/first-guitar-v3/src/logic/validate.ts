import type { Check, Data } from '../types.ts'
import { KINDS, badReviews, fieldsOf } from './review.ts'
import { showable } from './photo.ts'
import { HUE } from './words.ts'
/** 데이터 파일을 저장하거나 켤 때 확인한다. 돌려준 글이 없으면 통과 */
export function validate(d: Data): string[] {
  const e: string[] = [], url = (u: unknown) => typeof u === 'string' && /^(https:\/\/|tel:)/.test(u)
  const ck = (w: string, c: Check | null) => { if (c && (!Number.isFinite(new Date(c.at).getTime()) || !c.by?.trim() || !['online', 'store', 'maker'].includes(c.via))) e.push(`${w}: 확인일, 확인한 사람, 확인 방법이 모두 있어야 합니다`) }
  const price = (w: string, p: { amount: number | null; check: Check | null }) => { ck(w, p.check); if (p.amount !== null && !(Number.isInteger(p.amount) && p.amount > 0)) e.push(`${w}: 가격은 0보다 큰 정수여야 합니다. 모르면 null로 둡니다`); if (p.amount !== null && !p.check) e.push(`${w}: 가격의 확인 기록이 없습니다`) }
  for (const k of KINDS) { if (!Array.isArray(d?.[k])) return [`${k} 목록이 없습니다`]; const ids = d[k].map(x => x.id); ids.forEach((id, i) => { if (!id || ids.indexOf(id) !== i) e.push(`${k}: id가 비었거나 겹칩니다 (${id})`) }) }
  if (!Array.isArray(d.catalog?.rows) || !url(d.catalog.source?.url)) return ['브랜드 색인(catalog.json)의 출처나 목록이 없습니다']
  for (const r of d.catalog.rows) { if (!r.raw?.trim() || !r.name?.trim() || !r.pages?.length) e.push(`색인 ${r.raw}: 원문 표기, 이름, 나온 분류가 있어야 합니다`); if (/^fender (usa|japan|mexico|china)$/i.test(r.name)) e.push(`색인 ${r.raw}: 생산국을 별도 브랜드로 세지 않습니다`); if (r.brandId && !d.brands.some(b => b.id === r.brandId)) e.push(`색인 ${r.raw}: 없는 브랜드입니다`) }
  if (!d.settings?.ttlDays) return ['settings.ttlDays가 없습니다']
  for (const m of d.models) { const b = d.brands.find(x => x.id === m.brandId); if (!b) e.push(`${m.id}: 없는 브랜드입니다`); else if (b.name !== m.brand) e.push(`${m.id}: 브랜드 이름이 brands.json과 다릅니다`) }
  for (const o of d.options) { ck(o.id, o.check); if (!d.models.some(m => m.id === o.modelId) || !o.id.startsWith(o.modelId + '.')) e.push(`${o.id}: 색상 옵션의 모델을 확인하세요`); if (!o.name?.trim() || /[·,/]/.test(o.name)) e.push(`${o.id}: 색상 이름은 하나씩 따로 적습니다`); for (const v of [o.finish, o.tone]) if (v && !o.name.includes(v)) e.push(`${o.id}: 마감과 색은 색상 이름에 적힌 말로만 나눕니다`); if (!Array.isArray(o.hues) || o.hues.some(h => !Object.hasOwn(HUE, h))) e.push(`${o.id}: 없는 색 계열입니다`) }
  for (const p of d.photos) { ck(p.id, p.check); if (!d.options.some(o => o.id === p.optionId)) e.push(`${p.id}: 없는 색상 옵션입니다`); if (!url(p.page)) e.push(`${p.id}: 사진의 원문 주소가 있어야 합니다`); if ((p.file || p.image) && p.permission !== 'allowed') e.push(`${p.id}: 사용 허락을 확인하기 전에는 파일이나 이미지 주소를 넣지 않습니다`); if (p.image && !/^https:\/\//.test(p.image)) e.push(`${p.id}: 이미지 주소는 https여야 합니다`); if (p.file && !/^(data:image\/(webp|jpeg|png);base64,|[\w-]+\.(webp|jpg|png)$)/.test(p.file)) e.push(`${p.id}: 사진 파일을 확인하세요`); if (p.permission === 'allowed' && (!p.author?.trim() || !p.license?.trim() || !p.proof?.permission?.quote)) e.push(`${p.id}: 허락받은 근거와 권리자를 적어야 합니다`); const own = d.models.find(m => m.id === d.options.find(o => o.id === p.optionId)?.modelId); if (own && own.hand !== p.hand && showable(p)) e.push(`${p.id}: 모델과 방향이 다른 사진입니다`) }
  for (const m of d.models) { ck(m.id, m.check); if (m.spec.length && !m.check?.src) e.push(`${m.id}: 사양의 출처가 없습니다`); if (m.spec.some(s => !s.id.startsWith(m.id + '.'))) e.push(`${m.id}: 사양 id는 모델 id로 시작해야 합니다`) }
  for (const o of d.offers) {
    if (!d.models.some(m => m.id === o.modelId)) e.push(`${o.id}: 없는 모델입니다`); if (!d.options.some(x => x.id === o.optionId && x.modelId === o.modelId)) e.push(`${o.id}: 그 모델의 색상 옵션이 아닙니다`); if (!d.stores.some(s => s.id === o.storeId)) e.push(`${o.id}: 없는 매장입니다`); if (!url(o.url)) e.push(`${o.id}: 판매 페이지 주소가 https가 아닙니다`)
    price(o.id, o.price); ck(`${o.id} 출고`, o.ship?.check ?? null); if (o.ship?.value && !o.ship.check) e.push(`${o.id} 출고: 확인 기록이 없습니다`)
    for (const [k, f] of Object.entries(o.states)) { ck(`${o.id} ${k}`, f.check); if (f.value && !f.check) e.push(`${o.id} ${k}: 확인 기록이 없습니다`); if (k !== 'onSale' && f.value && f.check?.via !== 'store') e.push(`${o.id} ${k}: 매장 확인(via: store)이 있어야 적을 수 있습니다`) }
  }
  for (const o of d.offers) {
    if (/·/.test(o.color)) e.push(`${o.id}: 색상 여러 개를 한 줄에 적지 않습니다. 옵션마다 나눕니다`)
    const same = d.offers.filter(x => x.url === o.url); if (same.filter(x => x.optionId === o.optionId).length > 1) e.push(`${o.id}: 같은 판매 페이지에 같은 색상이 두 번 있습니다`)
    // 한 페이지에 색이 여러 개면, 가격과 판매 상태의 근거에 그 옵션이 적혀 있어야 다른 색의 값을 베낀 것이 아니다
    if (same.length > 1) for (const k of ['price', 'sale']) { const q = o.proof?.[k]?.quote ?? ''; if (o.proof?.[k] && !q.includes(o.color) && !(o.barcode && q.includes(o.barcode))) e.push(`${o.id}: ${k === 'price' ? '가격' : '판매 상태'}의 근거에 이 색상 옵션이 적혀 있지 않습니다`) }
    if (o.price.deal && !(o.price.amount && o.price.deal.amount > 0 && o.price.deal.amount < o.price.amount && Number.isFinite(new Date(o.price.deal.until).getTime()))) e.push(`${o.id}: 할인가는 판매가보다 낮고 끝나는 시각이 있어야 합니다`)
  }
  for (const g of d.gear) price(g.id, g.price)
  for (const s of d.stores) { ck(s.id, s.check); if (s.channels.some(c => !url(c.url))) e.push(`${s.id}: 연결 주소를 확인하세요`); for (const v of s.services) { ck(`${s.id} ${v.id}`, v.check); if (v.fee.kind === 'fixed' && v.check?.via !== 'store') e.push(`${s.id} ${v.id}: 확정 공임은 매장 확인이 있어야 합니다`); if (v.fee.kind !== 'unknown' && !(v.fee.amount && v.fee.amount > 0)) e.push(`${s.id} ${v.id}: 공임이 비었거나 0원입니다`) } }
  for (const id of d.settings.core?.models ?? []) if (!d.models.some(m => m.id === id)) e.push(`settings.core: 없는 모델입니다 (${id})`)
  for (const id of d.settings.core?.offers ?? []) if (!d.offers.some(o => o.id === id)) e.push(`settings.core: 없는 판매 조건입니다 (${id})`)
  for (const o of d.offers) if (!o.sku || !o.pageName) e.push(`${o.id}: 판매 페이지의 상품 번호와 이름이 있어야 합니다`)
  for (const k of KINDS) for (const x of d[k] as (typeof d)[typeof k]) for (const f of fieldsOf(k, x)) { const p = x.proof?.[f.key], none = k === 'gear' && !(x as { url: string | null }).url || k === 'models' && !(x as { check: Check | null }).check?.src; if (none) continue; if (!p || !url(p.src) || !p.at || !p.by) e.push(`${x.id} ${f.label}: 원문 주소, 확인 시점, 확인한 주체가 있어야 합니다`) }
  return [...e, ...badReviews(d)]
}
