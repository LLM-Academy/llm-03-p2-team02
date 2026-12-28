// 판매 페이지를 다시 열어 자료의 가격, 온라인 판매 상태와 비교한다.
// 기계가 본 것이라 사람의 대조가 아니다. review와 확인 기록은 바꾸지 않고 다른 점만 알려 준다.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
const ROOT = new URL('../', import.meta.url), read = async n => JSON.parse(await readFile(new URL(`data/${n}.json`, ROOT), 'utf8'))
const [offers, gear] = await Promise.all([read('offers'), read('gear')])
async function look(url) {
  const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(25_000) }); if (!r.ok) throw new Error('HTTP ' + r.status)
  const html = await r.text()
  for (const [, t] of html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    let j; try { j = JSON.parse(t) } catch { continue }
    if (j['@type'] === 'Product' && j.offers) return { name: j.name, price: Number(j.offers.price) || null, sale: /InStock/i.test(j.offers.availability) ? 'yes' : /OutOfStock|SoldOut|Discontinued/i.test(j.offers.availability) ? 'no' : null, ship: /재고 입고 후/.test(html) ? 'wait' : /당일 출고/.test(html) ? 'now' : null }
  }
  throw new Error('상품 정보를 찾지 못함')
}
const todo = [...offers.map(o => ({ id: o.id, url: o.url, price: o.price.amount, sale: o.states.onSale.value, ship: o.ship.value })), ...gear.filter(g => g.url).map(g => ({ id: g.id, url: g.url, price: g.price.amount, sale: undefined, ship: undefined }))], out = []
// 매장 사이트에 부담을 주지 않게 네 개씩 연다
await Promise.all([0, 1, 2, 3].map(async () => { for (let x; (x = todo.shift());) try { const p = await look(x.url); out.push({ ...x, page: p, same: p.price === x.price && (x.sale === undefined || (p.sale === x.sale && p.ship === x.ship)) }) } catch (e) { out.push({ ...x, page: null, same: null, error: String(e?.message ?? e) }) } }))
out.sort((a, b) => a.id.localeCompare(b.id))
const w = s => (s === 'yes' ? '판매 중' : s === 'no' ? '품절' : '-')
for (const x of out) console.log(`${x.same === null ? '못 봄' : x.same ? '같음  ' : '다름  '} ${x.id.padEnd(15)} 자료 ${x.price} ${w(x.sale)} | 원문 ${x.page ? `${x.page.price} ${w(x.page.sale)} ${x.page.ship === 'wait' ? '입고 후 출고' : '당일 출고'} | ${x.page.name}` : x.error}`)
await mkdir(new URL('증거/', ROOT), { recursive: true })
await writeFile(new URL('증거/원문_기계비교.json', ROOT), JSON.stringify({ 설명: '판매 페이지의 구조화된 상품 정보(가격, 온라인 판매 상태)와 출고 안내 문구를 기계로 비교한 결과. 사람의 원문 대조가 아니며 사양, 구성품, 색상은 보지 않았음.', at: new Date().toISOString(), rows: out }, null, 2) + '\n')
console.log(`같음 ${out.filter(x => x.same).length}, 다름 ${out.filter(x => x.same === false).length}, 못 봄 ${out.filter(x => x.same === null).length}. 온라인 정보이며 부산 매장 재고가 아닙니다.`)
