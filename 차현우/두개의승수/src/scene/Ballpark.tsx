import { useEffect, useRef } from 'react'
import type { SceneProps } from './types.ts'

/** 위에서 내려다본 사직야구장 평면 그림(SVG). 좌석 블록은 아래 식으로 만들어 낸다. */
type P = [number, number]
const CX = 500, CY = 600, R = 440, RAD = Math.PI / 180
const quad = (a: P, c: P, b: P, n = 18): P[] => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]] })
/** 흙으로 된 경기장 바깥선. 관중석 안쪽 선이 이 모양을 따라간다. */
const EDGE: P[] = [[222, 540], ...quad([275, 392], [500, 284], [725, 392]), [778, 540], [640, 748], ...quad([590, 852], [500, 894], [410, 852]), [360, 748]]
const d = (pts: P[], close = true) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('') + (close ? 'Z' : '')
/** 구장 중심에서 각도 a(위가 0, 시계 방향)로 나갈 때 경기장 바깥선까지의 거리 + 통로 */
export const reach = (a: number) => {
  const dx = Math.sin(a * RAD), dy = -Math.cos(a * RAD); let far = 0
  EDGE.forEach((p, i) => {
    const q = EDGE[(i + 1) % EDGE.length]!, ex = q[0] - p[0], ey = q[1] - p[1], den = dx * ey - dy * ex; if (!den) return
    const t = ((p[0] - CX) * ey - (p[1] - CY) * ex) / den, s = ((p[0] - CX) * dy - (p[1] - CY) * dx) / den
    if (t > 0 && s >= 0 && s <= 1) far = Math.max(far, t)
  })
  return far + 20
}
/** 각도 a에서 관중석 깊이의 t(0 안쪽 ~ 1 바깥쪽) 지점 */
const at = (a: number, t: number): P => { const r = reach(a), k = r + t * (R - r); return [CX + k * Math.sin(a * RAD), CY - k * Math.cos(a * RAD)] }
const arc = (a0: number, a1: number, t: number) => { const n = Math.ceil((a1 - a0) / 1.5); return Array.from({ length: n + 1 }, (_, i) => at(a0 + (a1 - a0) * i / n, t)) }

const TIERS: P[] = [[0, .3], [.36, .66], [.72, 1]], SECTION = 9, AISLE = .7, ROWS = 5
const INK = { olive: '#8a9a48', purple: '#9a5aa8', blue: '#3f72a8', navy: '#2c5488', teal: '#27aaa4', amber: '#dfa62f', pink: '#e58a9c', rose: '#d7566a', red: '#c93a3a' }
type Tone = keyof typeof INK
/** 구역 색. 참고한 좌석 배치도처럼 외야는 녹색, 내야는 파랑, 홈 뒤는 붉은 계열이다. */
export const tone = (a: number, tier: number): Tone | '' => {
  const off = Math.min(a, 360 - a)
  if (off < 20 && tier === 2) return ''   // 전광판 자리
  if (off < 63) return 'olive'
  if (off > 144) return tier === 2 ? 'red' : tier ? 'rose' : 'pink'
  if (tier < 2 && a > 279 && a < 297) return 'purple'
  if (tier < 2 && a > 216 && a < 243) return 'teal'
  if (tier < 2 && a > 117 && a < 144) return 'amber'
  return tier === 2 ? 'navy' : 'blue'
}
const SEATS = (() => {
  const block = {} as Record<Tone, string>, rows = {} as Record<Tone, string>
  for (let a = 0; a < 360; a += SECTION) TIERS.forEach(([t0, t1], k) => {
    const c = tone(a + SECTION / 2, k); if (!c) return
    const a0 = a + AISLE, a1 = a + SECTION - AISLE
    block[c] = (block[c] ?? '') + d([...arc(a0, a1, t0), ...arc(a0, a1, t1).reverse()])
    for (let j = 0; j < ROWS; j++) rows[c] = (rows[c] ?? '') + d(arc(a0 + .3, a1 - .3, t0 + (j + .5) / ROWS * (t1 - t0)), false)
  })
  return (Object.keys(INK) as Tone[]).filter(c => block[c]).map(c => ({ c, block: block[c], rows: rows[c]! }))
})()
const RIM = d(arc(0, 360, 1.045)), FIELD = d(EDGE)
const GRASS = d([[500, 800], [250, 550], ...quad([296, 408], [500, 314], [704, 408]), [750, 550]])
const FOUL = 'M470 814L318 662L372 752L420 842Q446 856 468 846Z'
const FIELDERS: P[] = [[500, 729], [500, 818], [583, 712], [546, 668], [454, 668], [417, 712], [372, 520], [500, 440], [628, 520]]
const LIGHTS = [38, 90, 142, 218, 270, 322]
const TREES: P[] = [[118, 990], [156, 1022], [204, 1040], [92, 1034], [836, 1010], [884, 1036], [802, 1050], [930, 1002], [250, 1070], [760, 1084]]

export const OUTER = R
export default function Ballpark({ phase, board, hot, presses, still, onAnchors }: SceneProps) {
  const svg = useRef<SVGSVGElement>(null), cb = useRef(onAnchors); cb.current = onAnchors
  useEffect(() => {
    const el = svg.current!
    const tell = () => {
      const o = el.parentElement!.getBoundingClientRect(), f = (id: string) => { const r = el.querySelector(id)!.getBoundingClientRect(); return { x: r.x + r.width / 2 - o.x, y: r.y + r.height / 2 - o.y, w: r.width, h: r.height } }
      const h = f('.f-home'), g = f('.f-dug'), b = f('.f-board')
      cb.current({ home: { x: h.x, y: h.y, r: h.w / 2 }, dug: { x: g.x, y: g.y, r: Math.max(g.w, g.h) / 2 }, board: b })
    }
    const ro = new ResizeObserver(tell); ro.observe(el); ro.observe(el.parentElement!); tell()
    return () => ro.disconnect()
  }, [])
  const size = Math.min(27, 250 / Math.max(1, board.main.length))
  const ring = (k: string, x: number, y: number, r: number) => <circle className={`f-ring ${hot === k ? 'hot' : ''}`} cx={x} cy={y} r={r} fill="none" stroke="#ff8a3d" strokeWidth="4" />
  return (
    <div className={`scene ${still ? 'still' : ''}`} aria-hidden="true">
      <svg ref={svg} viewBox="30 96 940 1000">
        <defs>
          <pattern id="mow" width="44" height="44" patternUnits="userSpaceOnUse" patternTransform="rotate(45 500 800)"><rect width="22" height="44" fill="#fff" opacity=".07" /></pattern>
          <clipPath id="fair"><path d={GRASS} /></clipPath>
        </defs>
        {/* 주변: 길, 공원, 나무 */}
        <g fill="none" stroke="#fbfbf8" strokeLinecap="round"><path d="M-2400 1150H3400" strokeWidth="46" /><path d="M1075 -1200L1040 2600" strokeWidth="26" /></g>
        <path d="M64 968Q150 930 262 1004Q320 1052 286 1100Q180 1150 84 1090Q20 1030 64 968Z" fill="#d3e0c1" /><path d="M700 1040Q812 962 936 992Q996 1030 948 1086Q830 1130 730 1100Q676 1076 700 1040Z" fill="#d3e0c1" />
        {TREES.map(([x, y]) => <g key={x}><circle cx={x + 3} cy={y + 4} r="11" fill="#14264a" opacity=".1" /><circle cx={x} cy={y} r="11" fill="#9dbb7e" /><circle cx={x - 3} cy={y - 3} r="5" fill="#b4cd97" /></g>)}
        {/* 구장 몸체와 관중석 */}
        <path d={RIM} fill="#14264a" opacity=".13" transform="translate(12 16)" />
        <path d={RIM} fill="#e2e5df" stroke="#c9cec8" strokeWidth="2" />
        {SEATS.map(s => <g key={s.c}><path d={s.block} fill={INK[s.c]} opacity=".3" /><path d={s.rows} fill="none" stroke={INK[s.c]} strokeWidth="5.4" strokeDasharray="4.4 1.7" /></g>)}
        {LIGHTS.map(a => { const [x, y] = at(a, 1.02); return <g key={a}><circle cx={x} cy={y} r="13" fill="#f7f7f2" stroke="#9aa3ad" strokeWidth="2" /><path d={`M${x - 6} ${y}h12M${x} ${y - 6}v12`} stroke="#9aa3ad" strokeWidth="2.4" /></g> })}
        {/* 경기장 */}
        <path d={FIELD} fill="#14264a" opacity=".16" transform="translate(4 6)" />
        <path d={FIELD} fill="#b98363" stroke="#8d5f45" strokeWidth="3" strokeLinejoin="round" />
        <path d={GRASS} fill="#5f9c5c" /><rect x="100" y="250" width="800" height="600" fill="url(#mow)" clipPath="url(#fair)" />
        <path d={FOUL} fill="#5f9c5c" /><path d={FOUL} fill="#5f9c5c" transform="matrix(-1 0 0 1 1000 0)" />
        <path d="M500 800L371 671A182 182 0 0 1 629 671Z" fill="#b98363" />
        <path d="M500 774L549 725L500 676L451 725Z" fill="#5f9c5c" />
        <circle cx="500" cy="729" r="12" fill="#b98363" /><rect x="494" y="727" width="12" height="3" fill="#fff" />
        <circle cx="500" cy="800" r="30" fill="#b98363" />
        <path d="M500 800L250 550M500 800L750 550" stroke="#fff" strokeWidth="2.6" />
        <g fill="none" stroke="#fff" strokeWidth="1.8"><rect x="478" y="786" width="12" height="24" /><rect x="510" y="786" width="12" height="24" /><path d="M392 706l-16 16l12 12M608 706l16 16l-12 12" /></g>
        <circle cx="452" cy="842" r="9" fill="none" stroke="#fff" strokeWidth="1.8" /><circle cx="548" cy="842" r="9" fill="none" stroke="#fff" strokeWidth="1.8" />
        {[[575, 725], [500, 650], [425, 725]].map(([x, y]) => <path key={`${x}${y}`} d={`M${x} ${y! - 6}l6 6l-6 6l-6-6z`} fill="#fff" />)}
        <circle cx="250" cy="550" r="4.5" fill="#f2c230" /><circle cx="750" cy="550" r="4.5" fill="#f2c230" />
        {FIELDERS.map(([x, y]) => <g key={`${x}${y}`}><circle cx={x + 1.5} cy={y + 2.5} r="6" fill="#14264a" opacity=".25" /><circle cx={x} cy={y} r="6" fill="#fff" stroke="#14264a" strokeWidth="2.2" /></g>)}
        <circle cx="514" cy="798" r="6" fill="#c4470f" stroke="#fff" strokeWidth="2.2" />
        {/* 더그아웃: 1루 쪽, 3루 쪽. 위(−y)가 그라운드 쪽이다. 뒤는 지붕, 앞은 한 단 낮은 바닥에 벤치와 난간 */}
        {[[683, 707, -56.4, ''], [317, 707, 56.4, 'f-dug']].map(([x, y, r, c]) => <g key={x} transform={`translate(${x} ${y}) rotate(${r})`}>
          <rect x="-49" y="-12" width="104" height="33" rx="4" fill="#14264a" opacity=".22" />
          <rect className={c as string} x="-52" y="-16" width="104" height="33" rx="4" fill="#7d8078" stroke={c && hot === 'dug' ? '#ff8a3d' : '#14264a'} strokeWidth={c && hot === 'dug' ? 4 : 2} />
          <rect x="-50" y="-14" width="100" height="14" fill="#9a9c93" /><rect x="-50" y="-3" width="100" height="3" fill="#14264a" opacity=".28" />
          {/* 지붕 */}
          <path d="M-51 0H51V13a3 3 0 0 1-3 3H-48a3 3 0 0 1-3-3Z" fill="#1d3766" /><rect x="-51" y="0" width="102" height="2.6" fill="#44639c" />
          {[-38, -25, -12, 1, 14, 27, 40].map(i => <line key={i} x1={i} x2={i} y1="3.5" y2="15" stroke="#2c4a80" strokeWidth="1.2" />)}
          {/* 벤치와 앉은 선수 */}
          <rect x="-40" y="-6.2" width="70" height="4.4" rx="1.4" fill="#c9a26b" stroke="#6f5330" strokeWidth="1" />
          {[-33, -21, -9, 3, 15].map(i => <g key={i}><ellipse cx={i} cy={-6.6} rx="4.6" ry="2.6" fill="#fdf8ea" stroke="#14264a" strokeWidth="1" /><circle cx={i} cy={-8.2} r="2.9" fill={c ? '#c4470f' : '#1d3766'} stroke="#14264a" strokeWidth="1" /></g>)}
          {/* 난간에 기대 선 선수, 음료통, 방망이 꽂이, 그라운드로 나가는 계단 */}
          <ellipse cx="25" cy="-12.2" rx="4.6" ry="2.6" fill="#fdf8ea" stroke="#14264a" strokeWidth="1" /><circle cx="25" cy="-13.6" r="2.9" fill={c ? '#c4470f' : '#1d3766'} stroke="#14264a" strokeWidth="1" />
          <circle cx="-46" cy="-5" r="3" fill="#f2a33a" stroke="#14264a" strokeWidth="1" /><circle cx="-46" cy="-5" r="1" fill="#fff" />
          <rect x="33" y="-7.5" width="8" height="6.5" rx="1" fill="#5b4a36" />{[35, 37, 39].map(i => <line key={i} x1={i} x2={i} y1="-9.5" y2="-2" stroke="#ead7ad" strokeWidth="1.3" strokeLinecap="round" />)}
          {[-14.5, -11.5, -8.5].map(i => <rect key={i} x="43" y={i} width="7" height="2.2" fill="#c3c5bc" stroke="#6b6e66" strokeWidth=".5" />)}
          <line x1="-50" x2="41" y1="-14.6" y2="-14.6" stroke="#fdf8ea" strokeWidth="2.2" strokeLinecap="round" />{[-50, -37, -24, -11, 2, 15, 28, 41].map(i => <circle key={i} cx={i} cy={-14.6} r="1.5" fill="#14264a" />)}
        </g>)}
        {/* 전광판 */}
        <g><rect x="376" y="124" width="260" height="96" rx="8" fill="#14264a" opacity=".2" />
          <rect className="f-board" x="370" y="116" width="260" height="96" rx="8" fill="#1c3157" stroke={hot === 'board' ? '#ff8a3d' : '#14264a'} strokeWidth={hot === 'board' ? 4 : 2} /><rect x="379" y="125" width="242" height="78" rx="3" fill="#0d1a30" />
          <text x="500" y="149" textAnchor="middle" fill="#ffb37a" fontSize="14" fontWeight="600">{board.top}</text><text x="500" y={board.steps ? 178 : 183} textAnchor="middle" fill="#fffbea" fontSize={size} className="f-main">{board.main}</text>
          {board.steps && Array.from({ length: board.steps }, (_, i) => <circle key={i} cx={500 + (i - (board.steps! - 1) / 2) * 16} cy="193" r="4" fill={i < (board.step ?? 0) ? '#ff9a52' : '#2b3d5f'} />)}</g>
        {phase === 'field' && <>{ring('home', 500, 800, 30)}{ring('dug', 317, 707, 40)}</>}
        {phase === 'analyzing' && ring('home', 500, 800, 30)}
        <circle className="f-home" cx="500" cy="800" r="34" fill="none" />
        <path key={presses} className={`f-plate ${presses ? 'dip' : ''}`} d="M491 792H509V801L500 810L491 801Z" fill="#fff" stroke={hot === 'home' ? '#ff8a3d' : '#d9c9b4'} strokeWidth="2" />
      </svg>
    </div>
  )
}
