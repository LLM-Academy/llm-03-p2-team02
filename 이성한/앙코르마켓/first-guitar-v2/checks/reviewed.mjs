// 화면 점검용. 임시로 복사한 자료에만 가상의 대조 표시를 한다. 진짜 data 폴더에는 쓰지 않는다.
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { sign } from '../src/logic/review.ts'
const [dir, all] = process.argv.slice(2), J = n => JSON.parse(readFileSync(`${dir}/${n}.json`, 'utf8'))
if (!dir || resolve(dir) === resolve('data')) { console.error('임시 폴더를 적어 주세요'); process.exit(1) }
const core = J('settings').core, at = new Date().toISOString()
// 핵심 판매 조건의 색상도 함께 표시한다. 사진은 표시하지 않는다
const tints = J('offers').filter(o => core.offers.includes(o.id)).map(o => o.optionId); let n = 0; const later = () => new Date(Date.parse(at) - ++n).toISOString()
for (const k of ['options', 'models', 'offers', 'gear', 'stores']) writeFileSync(`${dir}/${k}.json`, JSON.stringify(J(k).map(x => (all || k === 'gear' || k === 'stores' || (k === 'options' ? tints : core[k]).includes(x.id)) && (k !== 'models' || x.check?.src) && (k !== 'gear' || x.url) ? sign(k, x, '시험', later()) : x)))
