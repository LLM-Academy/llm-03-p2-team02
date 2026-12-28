import { useEffect, useRef } from 'react'
import { calm } from '../Glass.tsx'
/** 김춘추(실리카겔)가 쓴다고 알려진 기타. 본인에게 확인한 정보가 아니고, 사진은 같은 모델의 다른 악기다. 후보 상품에 넣지 않는다 */
const AXES = [{ art: 'es', name: 'ES-335' }, { art: 'jz', name: 'JAZZ MASTER' }, { art: 'lp', name: 'LES PAUL SPECIAL' }] as const
const N = 14
export function Band() {
  const box = useRef<HTMLElement>(null)
  useEffect(() => {
    const list = [...box.current!.querySelectorAll<HTMLElement>('.axe')]; if (calm()) { list.forEach(e => e.style.setProperty('--p', '1')); return }
    // 화면에 들어온 만큼 조각이 맞춰진다. 되감으면 다시 흩어진다
    let raf = 0; const draw = () => { raf = 0; for (const e of list) { const r = e.getBoundingClientRect(), h = innerHeight, x = Math.max(0, Math.min(1, (h - r.top) / (h * .82))); e.style.setProperty('--p', (1 - (1 - x) ** 3).toFixed(4)); e.style.setProperty('--q', Math.max(-1, Math.min(1, (r.top + r.height / 2 - h / 2) / h)).toFixed(4)) } }, on = () => { raf ||= requestAnimationFrame(draw) }
    draw(); addEventListener('scroll', on, { passive: true }); addEventListener('resize', on); return () => { cancelAnimationFrame(raf); removeEventListener('scroll', on); removeEventListener('resize', on) }
  }, [])
  return <section ref={box} className="band" aria-label="기타 사진">
    {AXES.map((a, k) => <article key={a.art} className={'axe x-' + a.art}><b className="huge" aria-hidden="true">{a.name}</b>
      <div className="slab" aria-hidden="true">{Array.from({ length: N }, (_, i) => <i key={i} style={{ '--n': i, '--d': (i % 2 ? 1 : -1) * (.35 + ((i * 7 + k * 3) % 5) * .16), animationDelay: `${(i * 5 % 7) * .04 + k * 1.3}s` } as React.CSSProperties} />)}</div></article>)}</section>
}
