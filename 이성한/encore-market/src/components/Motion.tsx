import { useEffect, useState, type MouseEvent, type PointerEvent } from 'react'
import { Bag } from './Encore'
import { Ink, Ring } from './Ink'
import { themes } from '../data/seed'
import type { Theme, ThemeId } from '../types'

export const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches

/** 처음 열 때 한 번: 하얗게 날아간 화면에 음반이 담긴 장바구니가 내려오고, 그 위로 낙서 선이 그어진 뒤 위로 걷힌다. 누르거나 스크롤하면 바로 끝난다 */
export function Intro({ done }: { done: () => void }) {
  useEffect(() => {
    const names = ['pointerdown', 'keydown', 'wheel', 'touchmove'] as const
    names.forEach(n => addEventListener(n, done, { passive: true })); const t = setTimeout(done, 3100)
    return () => { clearTimeout(t); names.forEach(n => removeEventListener(n, done)) }
  }, [done])
  return <div className="intro" aria-hidden="true" onAnimationEnd={e => { if (e.target === e.currentTarget) done() }}><Ink /><b>앙코르</b><div className="pack"><i className="ghost" /><i className="ghost two" /><Bag /><Ring /></div><b>마켓</b><p>부산 작은 매장의 공연용 소품 기획전</p></div>
}

/** 첫 화면 카드. 진행 막대가 다 차면 다음 장으로 넘어간다 */
export function Slides({ ready, open, name }: { ready: (t: ThemeId) => boolean; open: (t: ThemeId) => void; name: (t: Theme) => string }) {
  const all = [{ id: 'all' as const, name: '기획전 모두 보기' }, ...themes.map(t => ({ id: t.id, name: name(t) }))], [n, set] = useState(0), [play, setPlay] = useState(() => !calm() && !document.documentElement.classList.contains('still')), now = all[n]!
  // 멈추면 넘김뿐 아니라 음반과 그림도 함께 멈춘다
  useEffect(() => { document.documentElement.classList.toggle('still', !play) }, [play])
  const act = () => { if (now.id === 'all') document.querySelector('.posters')?.scrollIntoView({ behavior: calm() ? 'instant' : 'smooth' }); else open(now.id) }
  return <>
    <div className="wash" aria-hidden="true">{all.map((s, i) => <span key={s.id} className={'w-' + s.id + (i === n ? ' on' : '')} />)}</div>
    <div className="slides"><div className="bars">{all.map((s, i) => <button key={s.id} type="button" aria-label={s.name + ' 그림'} aria-current={i === n || undefined} onClick={() => set(i)}>
      <span>{i === n && <i key={n} className={play ? '' : 'stop'} onAnimationEnd={() => set((n + 1) % all.length)} />}</span></button>)}</div>
      <div className="deck" aria-hidden="true">{all.map((s, i) => <div key={s.id} className={'shot v-' + s.id + (i === n ? ' on' : i === (n + all.length - 1) % all.length ? ' was' : '')}>{s.id === 'all' && <Bag />}</div>)}</div>
      <div className="player"><button type="button" className={play ? 'toggle' : 'toggle off'} aria-label={play ? '움직임 멈추기' : '움직임 켜기'} onClick={() => setPlay(!play)} />
        <button type="button" className="go" disabled={now.id !== 'all' && !ready(now.id)} onClick={act}><span key={n}>{now.name}</span></button></div></div>
  </>
}

/** 그림 위에서는 버튼이 커서를 따라온다 */
export const follow = (e: PointerEvent<HTMLElement>) => {
  const b = e.currentTarget.querySelector('button'); if (!b || e.pointerType !== 'mouse' || calm()) return
  const r = e.currentTarget.getBoundingClientRect(), w = b.offsetWidth, h = b.offsetHeight, fit = (v: number, a: number, z: number) => Math.max(a, Math.min(z, v))
  b.style.translate = `${fit(e.clientX - r.left, w / 2 + 6, r.width - w / 2 - 6) - (b.offsetLeft + w / 2)}px ${fit(e.clientY - r.top, h / 2 + 6, r.height - h / 2 - 6) - (b.offsetTop + h / 2)}px`
}
export const rest = (e: MouseEvent<HTMLElement>) => { const b = e.currentTarget.querySelector('button'); if (b) b.style.translate = '' }
