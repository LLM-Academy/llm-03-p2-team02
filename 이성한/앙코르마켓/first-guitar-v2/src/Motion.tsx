import { useEffect } from 'react'
export { calm } from './Glass.tsx'
/** 한 색으로 찍은 기타. 단계마다 다른 기타를 쓴다. 색은 CSS가 정한다 */
export const Ink = ({ at = '' }: { at?: string }) => <i className={'ink ' + at} aria-hidden="true" />
/** 처음 열 때 한 번: 제목 판 세 장이 밀려 지나가고 검은 화면으로 들어간다. 누르거나 스크롤하면 바로 끝난다 */
export function Intro({ done }: { done: () => void }) {
  useEffect(() => {
    const names = ['pointerdown', 'keydown', 'wheel', 'touchmove'] as const
    names.forEach(n => addEventListener(n, done, { passive: true })); const t = setTimeout(done, 3300)
    return () => { clearTimeout(t); names.forEach(n => removeEventListener(n, done)) }
  }, [done])
  return <div className="intro" aria-hidden="true"><div className="i1"><Ink at="k-es" /><b>첫</b></div><div className="i2"><Ink /><b>기타</b></div><div className="i3"><Ink at="k-lp" /><b>부산</b></div></div>
}
/** 단계가 바뀔 때 다음 화면의 색이 조각으로 지나간다 */
export const Cut = ({ scene, word }: { scene: string; word: string }) => <div className="cut" data-scene={scene} aria-hidden="true">{[0, 1, 2, 3, 4].map(i => <i key={i} style={{ animationDelay: `${[0, .09, .03, .12, .06][i]}s` }} />)}<b>{word}</b></div>
