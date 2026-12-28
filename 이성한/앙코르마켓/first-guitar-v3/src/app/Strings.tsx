import { useEffect, useRef } from 'react'
import { calm } from '../Motion.tsx'
import { pluck } from './sound.ts'

/** 손가락이 지나가면 떨리는 여섯 줄. 한 번에 여섯 줄을 모두 지나면 all */
export function Strings({ all, drive, dead = [], from = .2, to = .8 }: { all: () => void; drive?: boolean; /** 아직 안 맞은 줄 */ dead?: number[]; from?: number; to?: number }) {
  const box = useRef<HTMLCanvasElement>(null), live = useRef({ all, drive, dead }); live.current = { all, drive, dead }
  useEffect(() => {
    const c = box.current!, g = c.getContext('2d')!, amp = [0, 0, 0, 0, 0, 0], still = calm(); let w = 0, h = 0, raf = 0, last = 0, x0: number | null = null, hit = new Set<number>(), done = false
    const at = (i: number) => w * (from + (to - from) * i / 5)
    const draw = (t: number) => {
      const dt = Math.min(50, t - last); last = t; g.clearRect(0, 0, w, h); let move = false
      for (let i = 0; i < 6; i++) {
        amp[i]! *= .996 ** dt; if (amp[i]! > .25) move = true; else amp[i] = 0
        const a = still ? 0 : amp[i]!, x = at(i), slack = live.current.dead.includes(i) ? 9 : 0, k = slack + a * Math.sin(t * (.05 + i * .008))
        g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + k, h * .33, x + k * (slack ? -1 : 1), h * .66, x, h)
        const glow = Math.min(1, amp[i]! / 9); g.lineWidth = 3.4 - i * .42
        g.strokeStyle = slack ? '#7f8f8b' : glow ? `rgb(${232 + 16 * glow},${240 + 15 * glow},${234 - 233 * glow})` : '#dfe8e3'
        g.shadowColor = '#f8ff01'; g.shadowBlur = glow * 18; g.stroke(); g.shadowBlur = 0
      }
      raf = move ? requestAnimationFrame(draw) : 0
    }
    const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(draw) } }
    const size = () => { const r = c.getBoundingClientRect(), d = Math.min(2, devicePixelRatio); w = r.width; h = r.height; c.width = w * d; c.height = h * d; g.setTransform(d, 0, 0, d, 0, 0); wake() }
    const X = (e: PointerEvent) => e.clientX - c.getBoundingClientRect().left
    const go = (i: number) => { if (hit.has(i) && hit.size < 6 && amp[i]! > 7) return; amp[i] = 13 - i; hit.add(i); pluck(i, { drive: live.current.drive, flat: live.current.dead.includes(i) }); wake() }
    const down = (e: PointerEvent) => { x0 = X(e); hit = new Set(); done = false; for (let i = 0; i < 6; i++) if (Math.abs(at(i) - x0) < 14) go(i); try { c.setPointerCapture(e.pointerId) } catch { /* 이미 뗌 */ } }
    const slide = (e: PointerEvent) => { if (x0 === null) return; const x = X(e); for (let i = 0; i < 6; i++) if ((x0 - at(i)) * (x - at(i)) < 0) go(i); x0 = x; if (hit.size === 6 && !done) { done = true; setTimeout(() => live.current.all(), 420) } }
    const up = (e: PointerEvent) => { slide(e); x0 = null }
    const ro = new ResizeObserver(size); ro.observe(c)
    c.addEventListener('pointerdown', down); c.addEventListener('pointermove', slide); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up)
    return () => { ro.disconnect(); cancelAnimationFrame(raf); c.removeEventListener('pointerdown', down); c.removeEventListener('pointermove', slide); c.removeEventListener('pointerup', up); c.removeEventListener('pointercancel', up) }
  }, [from, to])
  return <canvas ref={box} className="strings" aria-hidden="true" />
}
