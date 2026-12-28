import { useEffect, useRef, type ReactNode } from 'react'
import { Ink } from './Motion.tsx'
type Opt<T extends string> = { name: string; all: [T, string][]; on: T[]; pick: (v: T[]) => void; one?: boolean; hint?: Partial<Record<T, string>>; big?: boolean }
/** 고르기 전에는 가는 글씨, 고르면 두꺼운 글자판이 된다 */
export const Cards = <T extends string>({ all, hint = {}, big, name, on, pick, one }: Opt<T>) => <div className={'opts' + (big ? ' big' : '')}>{all.map(([v, label]) => <label key={v} className="chip"><input type={one ? 'radio' : 'checkbox'} name={name} checked={on.includes(v)} onChange={() => pick(one ? [v] : on.includes(v) ? on.filter(x => x !== v) : [...on, v])} /><span><b>{label}</b>{hint[v] && <small>{hint[v]}</small>}</span></label>)}</div>
export const Chips = Cards
export const entries = <K extends string>(o: Record<K, string>) => Object.entries(o) as [K, string][]
/** 화면이 바뀌면 제목으로 초점을 옮긴다 */
export function Page({ id, say, title, lead, art, narrow, children }: { id: string; say?: string; title: ReactNode; lead?: ReactNode; art?: string; narrow?: boolean; children: ReactNode }) {
  const h = useRef<HTMLHeadingElement>(null)
  useEffect(() => { h.current?.focus({ preventScroll: true }); scrollTo({ top: 0, behavior: 'instant' }) }, [id])
  return <><section className={'top' + (art ? ' has' : '')}>{art && <><Ink at={art} /><span className="marks" aria-hidden="true"><i /><i /><i /><i /></span></>}<div className="wrap">{say && <p className="say">{say}</p>}<h1 ref={h} tabIndex={-1}>{title}</h1>{lead && <div className="lead">{lead}</div>}</div></section><div className={'wrap page' + (narrow ? ' narrow' : '')}>{children}</div></>
}
/** 아래에서 올라오는 창. 닫으면 열었던 버튼으로 돌아간다 */
export function Sheet({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current, from = document.activeElement as HTMLElement | null; d?.showModal(); return () => { d?.close(); if (from?.isConnected) from.focus({ preventScroll: true }) } }, [])
  return <dialog ref={ref} className="sheet" aria-label={title} onCancel={e => { e.preventDefault(); close() }} onClick={e => { if (e.target === e.currentTarget) close() }}><div><header><h2>{title}</h2><button type="button" className="btn line" onClick={close}>닫기</button></header>{children}</div></dialog>
}
export const Wait = ({ text, stop }: { text: string; stop: () => void }) => <div className="wait stack" role="status"><h3>{text}</h3><div className="bar" /><button type="button" className="btn line" onClick={stop}>기다리지 않고 직접 진행</button></div>
