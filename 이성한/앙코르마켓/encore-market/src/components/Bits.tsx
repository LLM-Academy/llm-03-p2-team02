import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Product, Source } from '../types'

export const Mark = ({ s }: { s: Source }) => <span className={'mark ' + s}>{s === 'demo' ? '시연 상품' : '실제 상품'}</span>
export const Like = ({ p, on, act }: { p: Product; on: boolean; act: (p: Product) => void }) =>
  <button type="button" className="btn line" aria-pressed={on} aria-label={`${p.name} 찜`} onClick={() => act(p)}>{on ? '찜함' : '찜'}</button>

/** 아래에서 올라오는 창 */
export function Sheet({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  // 닫으면 창을 열었던 버튼으로 키보드 위치를 돌려준다
  useEffect(() => { const d = ref.current, from = document.activeElement as HTMLElement | null; d?.showModal(); return () => { d?.close(); if (from?.isConnected) from.focus({ preventScroll: true }) } }, [])
  return <dialog ref={ref} className="sheet" aria-label={title} onCancel={e => { e.preventDefault(); close() }} onClick={e => { if (e.target === e.currentTarget) close() }}>
    <div><header><h2>{title}</h2><button type="button" className="btn line" onClick={close}>닫기</button></header>{children}</div>
  </dialog>
}
/** 지우는 일은 두 번 눌러야 한다 */
export function Twice({ label, sure, act }: { label: string; sure: string; act: () => void }) {
  const [on, set] = useState(false)
  useEffect(() => { if (!on) return; const t = setTimeout(() => set(false), 4000); return () => clearTimeout(t) }, [on])
  return <button type="button" className={on ? 'btn' : 'btn line'} onClick={() => { if (on) act(); set(!on) }}>{on ? sure : label}</button>
}

/** 절반 이상이 0.6초 넘게 실제로 보였을 때 한 번 알린다 */
export function Seen({ tag: Tag = 'div', id, onSeen, ...rest }: { tag?: 'div' | 'li' | 'button'; id: string; onSeen: () => void } & Record<string, unknown>) {
  const ref = useRef<HTMLElement>(null), fn = useRef(onSeen)
  useEffect(() => { fn.current = onSeen })
  useEffect(() => {
    let t = 0
    const o = new IntersectionObserver(([x]) => { clearTimeout(t); if (x && x.intersectionRatio >= .5) t = window.setTimeout(function wait() { if (document.hidden) t = window.setTimeout(wait, 600); else fn.current() }, 600) }, { threshold: [0, .5] })
    if (ref.current) o.observe(ref.current)
    return () => { clearTimeout(t); o.disconnect() }
  }, [id])
  const T = Tag as 'div'
  return <T ref={ref as React.RefObject<HTMLDivElement>} {...rest} />
}
