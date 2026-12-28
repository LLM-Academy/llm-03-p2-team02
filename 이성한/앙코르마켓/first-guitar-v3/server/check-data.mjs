// data 폴더의 값이 규칙에 맞는지 확인하고, 아직 사람이 할 일을 센다
import { readFile } from 'node:fs/promises'
import { showable } from '../src/logic/photo.ts'
import { bodies, brandsWith, usable } from '../src/logic/pick.ts'
import { KINDS, reviewed, seenOf } from '../src/logic/review.ts'
import { validate } from '../src/logic/validate.ts'
const d = Object.fromEntries(await Promise.all(['catalog', 'brands', 'models', 'options', 'photos', 'offers', 'gear', 'stores', 'settings'].map(async n => [n, JSON.parse(await readFile(new URL(`../data/${n}.json`, import.meta.url), 'utf8'))])))
const e = validate(d), core = d.settings.core
if (e.length) { console.error('고칠 것:\n- ' + e.join('\n- ')); process.exit(1) }
console.log(`규칙 통과. 브랜드 ${d.brands.length}개(모델 자료가 있는 것 ${brandsWith(d).length}개), 모델 ${d.models.length}개, 색상 ${d.options.length}개, 판매 옵션 ${d.offers.length}개, 매장 ${d.stores.length}곳`)
console.log(`- 브랜드 색인: 원문 표기 ${d.catalog.rows.length}개, 기타 본체 분류의 이름 ${bodies(d).length}개. 판매나 재고의 근거가 아님`)
console.log(`- 손님에게 보일 수 있는 사진 ${d.photos.filter(showable).length}장, 허락을 확인하지 못한 사진 위치 ${d.photos.filter(p => p.permission !== 'allowed').length}건`)
for (const k of KINDS) console.log(`- ${k}: 팀 대조 끝남 ${d[k].filter(x => reviewed(k, x)).length} / ${d[k].length}, 일부만 확인 ${d[k].filter(x => !reviewed(k, x) && seenOf(k, x).length).length}`)
const done = core.models.filter(id => { const m = d.models.find(x => x.id === id); return reviewed('models', m) && d.offers.some(o => o.modelId === id && usable(d, m, o)) })
console.log(`- 정식 후보로 나오는 핵심 모델: ${done.length} / ${core.models.length}${done.length ? ` (${done.join(', ')})` : ' (그전에는 손님에게 「대조 전 미리보기」로만 보임)'}`)
console.log(`- 매장이 확인해 준 재고 · 전시 · 시연: ${d.offers.flatMap(o => ['storeStock', 'onDisplay', 'demoReady'].map(s => o.states[s])).filter(f => f.value && f.check?.via === 'store').length}건`)
