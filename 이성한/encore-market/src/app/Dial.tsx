import { useRef, type CSSProperties, type PointerEvent } from 'react'
import { HEX } from '../components/Art'
import { Disc } from '../components/Encore'
import { won } from '../logic/recommend'
import { MAX, MIN } from '../screens/Pick'
import type { Color } from '../types'

const SWEEP = 270, spot = (deg: number, r: number) => { const a = (deg - 90) * Math.PI / 180; return [150 + r * Math.cos(a), 150 + r * Math.sin(a)] as const }
const arc = (from: number, to: number, r: number) => { const [x, y] = spot(from, r), [u, v] = spot(to, r); return `M${x} ${y}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${u} ${v}` }
/** 턴테이블 둘레가 예산 다이얼이다. 가운데 라벨은 고른 옷 색이 된다 */
export function Dial({ value, set, color }: { value: number; set: (n: number) => void; color: Color }) {
  const box = useRef<HTMLDivElement>(null), deg = -SWEEP / 2 + (value - MIN) / (MAX - MIN) * SWEEP
  const drag = (e: PointerEvent) => {
    if (e.type === 'pointermove' && !e.buttons) return
    const r = box.current!.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2
    if (e.type === 'pointerdown') { if (Math.hypot(x, y) < r.width * .3) return; box.current!.setPointerCapture(e.pointerId) } else if (!box.current!.hasPointerCapture(e.pointerId)) return
    let a = Math.atan2(y, x) * 180 / Math.PI + 90; if (a > 180) a -= 360
    const half = SWEEP / 2; a = Math.max(-half, Math.min(half, a))
    const n = Math.round((MIN + (a + half) / SWEEP * (MAX - MIN)) / 1000) * 1000
    // 아래쪽 빈 곳을 지나 최대와 최소가 한 번에 뒤바뀌지 않게 한다
    if (e.type === 'pointermove' && Math.abs(n - value) > (MAX - MIN) / 2) return
    if (n !== value) set(n)
  }
  const [kx, ky] = spot(deg, 138), light = ['흰색', '베이지', '은색', '노랑', '분홍'].includes(color)
  return <div className="a-dial" ref={box} onPointerDown={drag} onPointerMove={drag}>
    <svg viewBox="0 0 300 300" aria-hidden="true">
      {Array.from({ length: 16 }, (_, i) => { const d = -SWEEP / 2 + i / 15 * SWEEP, [a, b] = spot(d, 148), [c, f] = spot(d, i % 5 ? 144 : 141); return <line key={i} x1={a} y1={b} x2={c} y2={f} stroke="currentColor" strokeWidth="1.6" /> })}
      <path d={arc(-SWEEP / 2, SWEEP / 2, 138)} fill="none" stroke="#1f1c1730" strokeWidth="7" strokeLinecap="round" />
      {value > MIN && <path d={arc(-SWEEP / 2, deg, 138)} fill="none" stroke="var(--ink)" strokeWidth="7" strokeLinecap="round" />}
      <circle cx={kx} cy={ky} r="13" fill="var(--hot)" stroke="#fff" strokeWidth="4" /></svg>
    <div className={'a-lp' + (light ? '' : ' dark')} style={{ '--label': HEX[color] } as CSSProperties}><Disc /></div>
    <input className="sr" type="range" id="budget" aria-label="총예산" aria-valuetext={won(value)} min={MIN} max={MAX} step={1000} value={value} onChange={e => set(+e.target.value)} />
  </div>
}
