// 판매 페이지를 다시 열어 자료의 가격, 온라인 판매 상태와 비교한다.
// 기계가 본 것이라 사람의 대조가 아니다. review와 확인 기록은 바꾸지 않고 다른 점만 알려 준다.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
const ROOT = new URL('../', import.meta.url), read = async n => JSON.parse(await readFile(new URL(`data/${n}.json`, ROOT), 'utf8'))
const [offers, gear] = await Promise.all([read('offers'), read('gear')])
/** 판매 페이지 안의 색상 옵션별 가격과 품절 표시. 재고 숫자는 온라인 값이라 읽지 않는다 */
const optionsIn = html => [...html.replaceAll('\\"', '"').matchAll(/\{"name":"([^"]*)","code":"[^"]*","barcode":"([^"]*)","price":(\d+)[^{}]*?"is_soldout":(true|false)\}/g)].map(m => ({ name: m[1], barcode: m[2], price: Number(m[3]), sale: m[4] === 'true' ? 'no' : 'yes' }))
const pages = new Map(), look = url => { if (!pages.has(url)) pages.set(url, open(url)); return pages.get(url) }
async function open(url) {
  const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(25_000) }); if (!r.ok) throw new Error('HTTP ' + r.status)
  const html = await r.text()
  for (const [, t] of html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    let j; try { j = JSON.parse(t) } catch { continue }
    if (j['@type'] === 'Product' && j.offers) return { options: optionsIn(html), name: j.name, price: Number(j.offers.price) || null, sale: /InStock/i.test(j.offers.availability) ? 'yes' : /OutOfStock|SoldOut|Discontinued/i.test(j.offers.availability) ? 'no' : null, ship: /재고 입고 후/.test(html) ? 'wait' : /당일 출고/.test(html) ? 'now' : null }
  }
  throw new Error('상품 정보를 찾지 못함')
}
const todo = [...offers.map(o => ({ id: o.id, barcode: o.barcode, color: o.color, url: o.url, price: o.price.amount, sale: o.states.onSale.value, ship: o.ship.value })), ...gear.filter(g => g.url).map(g => ({ id: g.id, url: g.url, price: g.price.amount, sale: undefined, ship: undefined }))], out = []
// 매장 사이트에 부담을 주지 않게 네 개씩 연다
await Promise.all([0, 1, 2, 3].map(async () => { for (let x; (x = todo.shift());) try { const whole = await look(x.url), own = x.barcode && whole.options.find(i => i.barcode === x.barcode); if (x.barcode && !own) throw new Error('이 색상 옵션을 찾지 못함'); const { options: _, ...page } = whole, p = own ? { ...page, name: `${page.name} / ${own.name}`, price: own.price, sale: own.sale, ship: own.sale === 'no' && x.ship === null ? null : page.ship } : page; out.push({ ...x, page: p, same: p.price === x.price && (x.sale === undefined || (p.sale === x.sale && p.ship === x.ship)) }) } catch (e) { out.push({ ...x, page: null, same: null, error: String(e?.message ?? e) }) } }))
out.sort((a, b) => a.id.localeCompare(b.id))
const w = s => (s === 'yes' ? '판매 중' : s === 'no' ? '품절' : '-')
for (const x of out) console.log(`${x.same === null ? '못 봄' : x.same ? '같음  ' : '다름  '} ${x.id.padEnd(17)} 자료 ${x.price} ${w(x.sale)} | 원문 ${x.page ? `${x.page.price} ${w(x.page.sale)} ${{ wait: '입고 후 출고', now: '당일 출고' }[x.page.ship] ?? '출고 안내 비교 안 함'} | ${x.page.name}` : x.error}`)
await mkdir(new URL('증거/', ROOT), { recursive: true })
await writeFile(new URL('증거/원문_기계비교.json', ROOT), JSON.stringify({ 설명: '판매 페이지의 구조화된 상품 정보(가격, 온라인 판매 상태)와 출고 안내 문구를 색상 옵션마다 기계로 비교한 결과. 사람의 원문 대조가 아니며 사양, 구성품은 보지 않았음. 시간 할인가는 비교하지 않았음.', at: new Date().toISOString(), rows: out }, null, 2) + '\n')
console.log(`같음 ${out.filter(x => x.same).length}, 다름 ${out.filter(x => x.same === false).length}, 못 봄 ${out.filter(x => x.same === null).length}. 온라인 정보이며 부산 매장 재고가 아닙니다.`)
