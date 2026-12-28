// 채운 양식을 data 폴더에 더한다. 이미 있는 id는 덮어쓰지 않고, 대조 기록은 받지 않는다.
// 사용: npm run data:add -- 채운양식.json          (검사만 하려면 끝에 --dry)
import { copyFile, readFile, writeFile } from 'node:fs/promises'
import { validate } from '../src/logic/validate.ts'
import { toFiles } from './photos.mjs'
const [file] = process.argv.slice(2).filter(a => a !== '--dry'), dry = process.argv.includes('--dry'), DATA = new URL('../data/', import.meta.url), stop = t => { console.error(t); process.exit(1) }
if (!file) stop('채운 양식의 경로를 적어 주세요. 빈 양식은 forms/자료_입력양식.json')
const x = JSON.parse((await readFile(file, 'utf8')).replace(/^\uFEFF/, '')), LISTS = ['brands', 'models', 'options', 'offers', 'photos', 'gear'], d = Object.fromEntries(await Promise.all([...LISTS, 'catalog', 'stores', 'settings'].map(async n => [n, JSON.parse(await readFile(new URL(n + '.json', DATA), 'utf8'))]))), added = []
for (const n of LISTS) for (const i of x[n] ?? []) {
  if (n === 'photos') { i.file ??= null; i.image ??= null }
  if (d[n].some(o => o.id === i.id)) stop(`${n}: ${i.id}는 이미 있습니다. 덮어쓰지 않았습니다.`)
  if (i.review) stop(`${n}: ${i.id}의 review는 비워 두세요. 대조는 팀 화면에서 사람이 합니다.`)
  d[n].push({ ...i, review: null }); added.push([n, i.id])
}
if (!added.length) stop('더할 자료가 없습니다.')
const e = validate(d); if (e.length) stop('고칠 것이 있어 저장하지 않았습니다:\n- ' + e.join('\n- '))
if (!dry) { d.photos = await toFiles(d.photos, new URL('photos/', DATA)); d.settings.version = new Date().toISOString(); for (const n of [...new Set(added.map(a => a[0])), 'settings']) { const f = new URL(n + '.json', DATA); await copyFile(f, new URL(n + '.json.bak', DATA)); await writeFile(f, JSON.stringify(d[n], null, 2) + '\n') } }
console.log(`${dry ? '검사 통과(저장하지 않음)' : '저장함'}: ${added.map(a => a.join(' ')).join(', ')}\n팀 대조 전이라 손님의 정식 후보에는 나오지 않습니다.`)
