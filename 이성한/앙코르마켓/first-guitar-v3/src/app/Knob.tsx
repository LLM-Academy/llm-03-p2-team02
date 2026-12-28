import { useRef } from 'react'
import { won } from '../logic/words.ts'
import { tick } from './sound.ts'
const MIN = 10, MAX = 150, SWEEP = 270
/** 앰프의 볼륨 노브처럼 돌려서 총예산을 정한다. 한 칸은 1만원 */
export function Knob({ value, set }: { value: number | null; set: (n: number) => void }) {
  const v = Math.max(MIN, Math.min(MAX, Math.round((value ?? MIN * 10000) / 10000))), turn = useRef<{ a: number; v: number } | null>(null), deg = -135 + (v - MIN) / (MAX - MIN) * SWEEP
  const angle = (e: React.PointerEvent) => { const r = e.currentTarget.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI }
  const put = (n: number) => { const x = Math.max(MIN, Math.min(MAX, n)); if (x !== v || value === null) { tick(); set(x * 10000) } }
  return <div className={'knob' + (value ? '' : ' none')} role="slider" tabIndex={0} aria-label="총예산 노브" aria-valuemin={MIN * 10000} aria-valuemax={MAX * 10000} aria-valuenow={v * 10000} aria-valuetext={value ? won(value) : '정하지 않음'}
    onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); turn.current = { a: angle(e), v } }}
    onPointerMove={e => { const t = turn.current; if (!t) return; const a = angle(e), d = ((a - t.a + 540) % 360) - 180; t.a = a; t.v = Math.max(MIN, Math.min(MAX, t.v + d / SWEEP * (MAX - MIN))); if (Math.abs(d) > .01) put(Math.round(t.v)) }}
    onPointerUp={() => { turn.current = null }} onPointerCancel={() => { turn.current = null }}
    onKeyDown={e => { const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[e.key]; if (d) { e.preventDefault(); put(v + d) } }}>
    <svg viewBox="0 0 300 300" aria-hidden="true">{Array.from({ length: 29 }, (_, i) => { const a = -135 + i / 28 * SWEEP, big = i % 4 === 0; return <path key={i} className={value && a <= deg + .1 ? 'glow' : ''} strokeWidth={big ? 5 : 2.5} d={`M150 ${big ? 6 : 12}V28`} transform={`rotate(${a} 150 150)`} /> })}
      <text x="42" y="286">10만</text><text x="258" y="286">150만</text>
      <g transform={`rotate(${deg} 150 150)`}><path className="cap" d={Array.from({ length: 72 }, (_, i) => { const a = i / 72 * Math.PI * 2, r = i % 2 ? 108 : 103; return `${i ? 'L' : 'M'}${(150 + r * Math.sin(a)).toFixed(1)} ${(150 - r * Math.cos(a)).toFixed(1)}` }).join('') + 'Z'} /><circle className="top" cx="150" cy="150" r="88" /><path className="mark" d="M150 48V76" /></g></svg>
    <output>{value ? <>{Math.round(value / 10000).toLocaleString('ko-KR')}<small>만원</small></> : <em>돌려서<br />정하기</em>}</output></div>
}
