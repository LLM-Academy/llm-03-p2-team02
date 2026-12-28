import type { ReactNode } from 'react'
import { shotOf } from '../data/shots'
import { drawnOf } from './Drawn'
import type { Color, Kind, Product } from '../types'

export const HEX: Record<Color, string> = { 검정: '#2b2329', 흰색: '#f7f2f4', 회색: '#8c858f', 은색: '#b9b6c2', 베이지: '#e2c99d', 갈색: '#a06f4c', 빨강: '#e01e45', 분홍: '#ff7fae', 노랑: '#f7c433', 파랑: '#4f9fd6', 초록: '#4c8a5f' }
const K = '#0c0c12'
const SHAPES: Record<Kind, (c: string) => ReactNode> = {
  shoulder: c => <><path d="M42 52C44 8 116 8 118 52" fill="none" stroke={K} strokeWidth="6" /><path d="M24 50h112l8 72q0 10-10 10H26q-10 0-10-10z" fill={c} /><path d="M24 50h112l5 38q-61 24-122 0z" fill="#fff" opacity=".18" /><rect x="68" y="84" width="24" height="26" rx="3" fill="#e9e4ec" /><rect x="74" y="90" width="12" height="13" fill={K} /></>,
  tote: c => <><path d="M54 56V20q26-18 52 0v36" fill="none" stroke={K} strokeOpacity=".6" strokeWidth="6" /><path d="M24 52h112l-7 84H31z" fill={c} /><path d="M108 52h28l-7 84h-26z" fill={K} opacity=".13" /><path d="M48 104q15-34 28-10t32-14" fill="none" stroke={K} strokeWidth="5" /></>,
  cross: c => <><path d="M34 70C20 10 140 6 128 72" fill="none" stroke={K} strokeOpacity=".7" strokeWidth="5" /><rect x="26" y="62" width="108" height="66" rx="15" fill={c} /><path d="M36 82h88" stroke={K} strokeWidth="4" /><path d="M116 82v15" stroke="#fff" strokeWidth="6" /><rect x="40" y="96" width="60" height="22" rx="6" fill="#fff" opacity=".2" /></>,
  cap: c => <><path d="M26 92C22 26 112 20 122 90z" fill={c} /><path d="M74 38q32 4 46 48H76z" fill="#fff" opacity=".16" /><path d="M28 90q54-14 94 0 30 4 34 22-60-16-124-4z" fill={K} /><g fill="#f0ebf2">{[0, 1, 2, 3, 4, 5].map(i => <circle key={i} cx={40 + i * 14} cy={82 - (i % 2) * 2} r="3.6" />)}</g></>,
  beanie: c => <><path d="M32 102C20 16 140 16 128 102z" fill={c} /><path d="M52 94q-4-42 16-58M80 94V34M108 94q4-42-16-58" stroke={K} strokeOpacity=".35" strokeWidth="4" fill="none" /><rect x="24" y="92" width="112" height="32" rx="10" fill={c} /><path d="M40 94v28M56 94v28M72 94v28M88 94v28M104 94v28M120 94v28" stroke={K} strokeOpacity=".35" strokeWidth="4" /></>,
  bucket: c => <><path d="M44 78l10-42q26-16 52 0l10 42z" fill={c} /><path d="M44 76h72l26 42q-62 20-124 0z" fill={c} /><path d="M44 76h72l26 42q-62 20-124 0z" fill={K} opacity=".16" /><path d="M34 98q46 14 92 0M28 108q52 15 104 0" stroke="#fff" strokeOpacity=".6" strokeWidth="2" fill="none" /></>,
  scarf: c => <><path d="M74 78l-34 56 30 8 22-56zM88 80l20 60 28-14-28-52z" fill={c} /><path d="M74 78l-34 56 30 8 22-56z" fill={K} opacity=".18" /><path d="M36 36q44-26 88 0 14 26-32 48H68Q22 62 36 36z" fill={c} /><path d="M46 40q34-16 68 0-4 16-34 26-30-10-34-26z" fill={K} opacity=".55" /><path d="M36 38q8 26 44 42 36-16 44-42" fill="none" stroke={K} strokeOpacity=".25" strokeWidth="3" /><rect x="66" y="70" width="30" height="24" rx="9" fill={c} stroke={K} strokeOpacity=".4" strokeWidth="3" /><g fill="#fff">{[[40, 54], [52, 68], [120, 54], [108, 68], [58, 108], [66, 126], [50, 126], [108, 104], [118, 122], [81, 82]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3.6" />)}</g></>,
  necklace: c => <><path d="M24 22C28 130 132 130 136 22" fill="none" stroke={K} strokeOpacity=".5" strokeWidth="3" /><g fill={c} stroke={K} strokeOpacity=".4">{Array.from({ length: 13 }, (_, i) => { const t = i / 12, u = 1 - t; return <circle key={i} cx={u ** 3 * 24 + 3 * u * u * t * 28 + 3 * u * t * t * 132 + t ** 3 * 136} cy={u ** 3 * 22 + 3 * u * u * t * 130 + 3 * u * t * t * 130 + t ** 3 * 22} r={i === 6 ? 13 : 7.5} /> })}</g></>,
  belt: c => <><g fill="none" stroke={c} strokeWidth="8">{[0, 1, 2, 3, 4, 5, 6].map(i => <ellipse key={i} cx={26 + i * 18} cy={70 + Math.sin(i * .9) * 24} rx="13" ry="9" transform={`rotate(${i % 2 ? 30 : -22} ${26 + i * 18} ${70 + Math.sin(i * .9) * 24})`} />)}</g><path d="M134 66v36M127 98l7 20 7-20z" stroke={K} strokeWidth="4" fill={K} /></>,
  sunglasses: c => <><path d="M12 62h136" stroke={c} strokeWidth="8" /><path d="M16 60h56q2 46-28 46T16 60zM88 60h56q2 46-28 46T88 60z" fill="#1c1c28" stroke={c} strokeWidth="8" /><path d="M32 70l16 24M104 70l16 24" stroke="#fff" strokeWidth="6" /></>,
  badge: c => <>{[[52, 48, 30], [112, 56, 24], [58, 108, 24], [112, 112, 30]].map(([x, y, r], i) => <g key={i}><circle cx={x} cy={y} r={r} fill={i % 2 ? '#17171f' : c} stroke="#fff" strokeWidth="4" /><path d={`M${x! - 12} ${y}q6-16 12 0t12 0`} stroke="#fff" strokeWidth="5" fill="none" /></g>)}</>,
  keyring: c => <><circle cx="80" cy="34" r="19" fill="none" stroke="#8c858f" strokeWidth="6" /><path d="M80 52v16" stroke="#8c858f" strokeWidth="6" /><path d="M50 68h60l8 58q-38 18-76 0z" fill={c} /><path d="M62 106q10-28 19-8t19-10" fill="none" stroke={K} strokeWidth="5" /></>,
}
export function Art({ p, alt = false }: { p: Product; alt?: boolean }) {
  // 실제 상품에는 그림을 대신 쓰지 않는다
  if (!p.photo && p.source === 'real') return <span className="art nophoto">사진 없음</span>
  const src = p.photo ?? shotOf(p)?.src
  if (src) return <img className="art" src={src} alt={alt ? p.name + (p.photo ? '' : ' 샘플 사진') : ''} />
  return <svg className="art" viewBox="0 0 160 150" {...(alt ? { role: 'img', 'aria-label': `${p.name} 그림` } : { 'aria-hidden': true })}><g filter="url(#cloth)">{drawnOf(p) ?? SHAPES[p.kind](HEX[p.color])}</g></svg>
}
