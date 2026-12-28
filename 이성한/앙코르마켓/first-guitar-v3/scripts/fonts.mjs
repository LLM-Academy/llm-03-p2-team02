// 화면에 쓰는 글자만 담은 글꼴을 src/fonts.css에 넣는다. 인터넷 없이 발표할 때 필요하다.
import { readFile, readdir, writeFile } from 'node:fs/promises'
const files = (await readdir('src', { recursive: true })).filter(f => /\.tsx?$/.test(f) && !f.includes('test')).map(f => 'src/' + f).concat((await readdir('data')).filter(f => f.endsWith('.json')).map(f => 'data/' + f), 'index.html')
const text = (await Promise.all(files.map(f => readFile(f, 'utf8')))).join('')
const ko = [...new Set(text)].filter(c => c >= '\u00a0').sort(), asc = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('')
const parts = [asc]; for (let i = 0; i < ko.length; i += 180) parts.push(ko.slice(i, i + 180).join(''))
const jobs = [['Outfit:wght@600', asc], ...['IBM Plex Sans KR:wght@200', 'IBM Plex Sans KR:wght@400', 'IBM Plex Sans KR:wght@600', 'Gasoek One'].flatMap(f => parts.map(p => [f, p]))]
const get = async u => { const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/140.0 Safari/537.36' } }); if (!r.ok) throw new Error(r.status + ' ' + u.slice(0, 80)); return r }
const css = await Promise.all(jobs.map(async ([f, t]) => {
  let c = await (await get(`https://fonts.googleapis.com/css2?family=${f.replaceAll(' ', '+')}&display=swap&text=${encodeURIComponent(t)}`)).text()
  for (const [all, u] of c.matchAll(/url\((https:[^)]+)\)/g)) c = c.replace(all, `url(data:font/woff2;base64,${Buffer.from(await (await get(u)).arrayBuffer()).toString('base64')})`)
  if (!c.includes('unicode-range')) c = c.replace('}', `unicode-range:${[...new Set(t)].map(x => 'U+' + x.codePointAt(0).toString(16)).join()}}`)
  return c.replace(/\s*\n\s*/g, '')
}))
await writeFile(process.argv[2] ?? 'src/fonts.css', css.join('\n') + '\n'); console.log(css.length, '조각')
