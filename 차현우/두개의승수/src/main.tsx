import { createRoot } from 'react-dom/client'
import App, { type Saved } from './App.tsx'
import './styles.css'

// 미리보기에서 새 판이 올라와도 입력하던 기록을 되살린다. 다른 곳에서는 아무 일도 하지 않는다.
const hot = (window as { claude?: { hot?: { data?: unknown; ready?: (f: (d: unknown) => void) => void; snapshot?: (f: () => unknown) => void } } }).claude?.hot
let state: Saved | undefined
hot?.snapshot?.(() => state ?? {})
const save = (s: Saved) => { state = s }
const start = (d: unknown) => { const s = d as Partial<Saved> | undefined; createRoot(document.getElementById('root')!).render(<App saved={s?.drafts ? s as Saved : undefined} onSave={save} />) }
hot?.ready ? hot.ready(start) : start(hot?.data)
