// 팀 대조용으로 서버를 켜고 브라우저에서 팀 화면을 연다. 이 컴퓨터에서만 접속할 수 있다.
import { spawn } from 'node:child_process'
process.env.HOST = '127.0.0.1'; const port = Number(process.env.PORT) || 8790, url = `http://localhost:${port}/#team`
let up = false; try { up = (await fetch(`http://localhost:${port}/api/data`)).ok } catch { /* 아직 꺼져 있음 */ }
if (up) console.log('이미 켜져 있습니다. 팀 화면을 엽니다.'); else await import('./index.mjs')
console.log(`팀 화면: ${url}\n짚은 항목은 data 폴더의 JSON 파일에 저장됩니다. 앞의 파일은 .bak으로 남습니다.`)
if (!process.env.NO_OPEN) { const [cmd, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]]; setTimeout(() => spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => undefined).unref(), 600) }
