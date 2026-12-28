// data 폴더의 값이 규칙에 맞는지 확인하고, 아직 사람이 할 일을 센다
import { readFile } from 'node:fs/promises'
import { reviewed } from '../src/logic/review.ts'
import { validate } from '../src/logic/validate.ts'
const d = Object.fromEntries(await Promise.all(['models', 'offers', 'gear', 'stores', 'settings'].map(async n => [n, JSON.parse(await readFile(new URL(`../data/${n}.json`, import.meta.url), 'utf8'))])))
const e = validate(d), core = d.settings.core
if (e.length) { console.error('고칠 것:\n- ' + e.join('\n- ')); process.exit(1) }
console.log(`규칙 통과. 모델 ${d.models.length}개, 판매 조건 ${d.offers.length}개, 매장 ${d.stores.length}곳`)
for (const k of ['models', 'offers', 'gear', 'stores']) console.log(`- ${k}: 팀 대조 ${d[k].filter(x => reviewed(k, x)).length} / ${d[k].length}`)
const done = core.models.filter(id => { const m = d.models.find(x => x.id === id); return reviewed('models', m) && d.offers.some(o => o.modelId === id && reviewed('offers', o)) })
console.log(`- 정식 후보로 나오는 핵심 모델: ${done.length} / ${core.models.length}${done.length ? ` (${done.join(', ')})` : ' (그전에는 손님에게 「대조 전 미리보기」로만 보임)'}`)
console.log(`- 매장이 확인해 준 재고 · 전시 · 시연: ${d.offers.flatMap(o => ['storeStock', 'onDisplay', 'demoReady'].map(s => o.states[s])).filter(f => f.value && f.check?.via === 'store').length}건`)
