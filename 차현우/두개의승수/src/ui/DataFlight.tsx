import { useEffect, useRef, type RefObject } from 'react'
import type { Anchors } from '../scene/types.ts'

/** 입력값이 카드 → 홈베이스 → 전광판으로 옮겨 가는 연출. 계산은 이미 끝나 있고 이 움직임은 결과에 영향을 주지 않는다. */
export default function DataFlight({ stage, anchors }: { stage: RefObject<HTMLElement | null>; anchors: RefObject<Anchors | null> }) {
  const layer = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const box = layer.current!, root = stage.current!, a = anchors.current
    if (!a || !box.animate || !CSS.supports('offset-path', 'path("M0 0L1 1")')) return
    const o = box.getBoundingClientRect(), H = innerHeight, svg = box.querySelector('svg')!
    ;(['a', 'b'] as const).forEach((side, s) => root.querySelectorAll<HTMLElement>(`.card.${side} [data-fly]`).forEach((el, i) => {
      const r = el.getBoundingClientRect(), x = r.x + r.width / 2 - o.x, y = Math.min(H - 40, Math.max(70, r.y + r.height / 2)) - o.y
      const h = a.home, b = a.board, side1 = s ? 1 : -1
      const d = `M${x} ${y}Q${x + (h.x - x) * .2} ${Math.min(H - 10, Math.max(y, h.y) + 30)} ${h.x} ${h.y}Q${h.x + side1 * (60 + i * 26)} ${(h.y + b.y) / 2} ${b.x} ${b.y}`
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); p.setAttribute('class', side); svg.append(p)
      const L = p.getTotalLength(), wait = 420 + i * 110 + s * 60, dur = 1500
      p.style.strokeDasharray = `${L * .22} ${L}`
      p.animate([{ strokeDashoffset: L * .22, opacity: 0 }, { opacity: .95, offset: .15 }, { opacity: .95, offset: .85 }, { strokeDashoffset: -L, opacity: 0 }], { duration: dur, delay: wait, easing: 'cubic-bezier(.5,.05,.4,1)', fill: 'both' })
      const c = document.createElement('span'); c.className = `bit ${side}`; c.textContent = el.querySelector('input')?.value.trim() || ''; c.style.offsetPath = `path("${d}")`; box.append(c)
      c.animate([{ offsetDistance: '0%', opacity: 0, scale: '.7' }, { opacity: 1, scale: '1.1', offset: .12 }, { opacity: 1, scale: '.8', offset: .5 }, { opacity: 1, scale: '.55', offset: .9 }, { offsetDistance: '100%', opacity: 0, scale: '.3' }], { duration: dur, delay: wait, easing: 'cubic-bezier(.5,.05,.4,1)', fill: 'both' })
    }))
    return () => { box.querySelectorAll('.bit').forEach(n => n.remove()); svg.replaceChildren() }
  }, [stage, anchors])
  return <div className="flight" ref={layer} aria-hidden="true"><svg /></div>
}
