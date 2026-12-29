import { useEffect, useRef, useState } from 'react'
import type { SceneProps } from './types.ts'

/** WebGL을 쓸 수 없을 때 보여 주는 SVG 구장. 홈베이스와 전광판 자리를 3D 장면과 똑같이 알려 준다. */
const rows = Array.from({ length: 9 }, (_, i) => i)
const BOWL = 'M230 560L620 960Q800 1040 980 960L1370 560'
export default function FallbackScene({ phase, board, hot, presses, still, onAnchors }: SceneProps) {
  const [wide, setWide] = useState(innerWidth > innerHeight)
  const svg = useRef<SVGSVGElement>(null), cb = useRef(onAnchors); cb.current = onAnchors
  useEffect(() => {
    const el = svg.current!
    const tell = () => {
      setWide(innerWidth > innerHeight)
      const f = (id: string) => el.querySelector(id)!.getBoundingClientRect(), h = f('.f-plate'), b = f('.f-board'), o = el.parentElement!.getBoundingClientRect()
      cb.current({ home: { x: h.x + h.width / 2 - o.x, y: h.y + h.height / 2 - o.y, r: h.width * .8 }, board: { x: b.x + b.width / 2 - o.x, y: b.y + b.height / 2 - o.y } })
    }
    const ro = new ResizeObserver(tell); ro.observe(el); tell()
    let raf = 0; const until = performance.now() + 1000, run = () => { tell(); if (performance.now() < until) raf = requestAnimationFrame(run) }; run()
    return () => { ro.disconnect(); cancelAnimationFrame(raf) }
  }, [phase, wide])
  return (
    <div className={`scene flat ${phase === 'field' ? '' : 'near'} ${still ? 'still' : ''}`} aria-hidden="true">
      <svg ref={svg} viewBox={wide ? '0 40 1600 1000' : '0 0 1600 1130'} preserveAspectRatio={wide ? 'xMidYMid slice' : 'xMidYMax slice'}>
        <defs>
          <pattern id="mow" width="90" height="60" patternUnits="userSpaceOnUse"><rect width="90" height="60" fill="#6fae4e" /><rect width="90" height="30" fill="#7dba59" /></pattern>
          <linearGradient id="stand" x2="0" y2="1"><stop stopColor="#3f6da8" /><stop offset="1" stopColor="#274878" /></linearGradient>
        </defs>
        <g className="f-clouds" fill="#fff">{[[250, 120, 1], [1240, 90, 1.2], [760, 60, .7]].map(([x, y, s]) => <g key={x} transform={`translate(${x} ${y}) scale(${s})`}><ellipse rx="110" ry="30" /><circle cx="-40" cy="-16" r="36" /><circle cx="20" cy="-28" r="46" /><circle cx="66" cy="-8" r="30" /></g>)}</g>
        <path d="M0 330Q200 210 430 300T860 280T1250 290T1600 250V460H0Z" fill="#9dc0a0" />
        {[60, 150, 235, 330, 450, 1090, 1190, 1290, 1390, 1490].map((x, i) => <g key={x}><rect x={x} y={250 - (i * 37) % 70} width="62" height="220" fill={i % 2 ? '#f3ead9' : '#e3e6e4'} />{rows.slice(0, 7).map(r => <rect key={r} x={x + 9} y={268 - (i * 37) % 70 + r * 20} width="44" height="8" fill="#9db4c8" />)}</g>)}
        <path d="M130 470Q800 330 1470 470L1600 560V1130H0V560Z" fill="#e9e2d0" />
        {rows.map(r => <path key={r} d={`M${150 + r * 9} ${478 + r * 8}Q800 ${346 + r * 9} ${1450 - r * 9} ${478 + r * 8}`} fill="none" stroke={r % 3 ? 'url(#stand)' : '#2f7f86'} strokeWidth="6" strokeDasharray="7 2" />)}
        {/* 필드 옆과 홈 뒤를 감싸는 관중석: 같은 선을 굵은 것부터 겹쳐 그린다 */}
        {[13, 12, 11, 10, 9, 8, 6, 5, 4, 3, 2, 1].map(k => <g key={k} fill="none" strokeLinejoin="round">
          <path d={BOWL} stroke={k > 7 ? (k % 3 ? '#29497e' : '#d9652f') : '#3566a6'} strokeWidth={k * 48 + 34} strokeDasharray="11 3" /><path d={BOWL} stroke="#e9e2d0" strokeWidth={k * 48 + 8} /></g>)}
        <path d="M230 560Q800 400 1370 560L980 960Q800 1040 620 960Z" fill="#b5482f" />
        <path d="M268 566Q800 424 1332 566L952 936Q800 1000 648 936Z" fill="url(#mow)" />
        <path d="M800 905L520 700Q800 560 1080 700Z" fill="#c07c4a" /><path d="M800 850L610 712L800 622L990 712Z" fill="#74b352" />
        <ellipse cx="800" cy="733" rx="44" ry="17" fill="#c07c4a" /><rect x="788" y="727" width="24" height="5" fill="#fff" />
        <ellipse cx="800" cy="868" rx="120" ry="52" fill="#c07c4a" />
        <path d="M800 880L262 562M800 880L1338 562" stroke="#fffdf4" strokeWidth="5" />
        {[[596, 706], [1004, 706], [800, 612]].map(([x, y]) => <path key={x} d={`M${x! - 14} ${y}l14 -8l14 8l-14 8z`} fill="#fff" />)}
        {[[400, 130], [1200, 130]].map(([x, y]) => <g key={x}><path d={`M${x} ${y}V440`} stroke="#cfd6da" strokeWidth="9" /><ellipse cx={x} cy={y} rx="50" ry="32" fill="#e3e8ea" />{[-24, 0, 24].map(d => <g key={d} fill="#fff8d8"><circle cx={x! + d} cy={y! - 10} r="7" /><circle cx={x! + d} cy={y! + 10} r="7" /></g>)}</g>)}
        <g className="f-board"><rect x="625" y="262" width="350" height="164" rx="6" fill="#1c3157" /><rect x="636" y="273" width="328" height="142" fill="#0d1a30" />
          <text x="800" y="308" textAnchor="middle" fill="#ffb37a" fontSize="19">{board.top}</text><text x="800" y="358" textAnchor="middle" fill="#fffbea" fontSize="33" className="f-main">{board.main}</text>
          {board.steps && Array.from({ length: board.steps }, (_, i) => <circle key={i} cx={764 + i * 24} cy="390" r="6" fill={i < (board.step ?? 0) ? '#ff9a52' : '#2b3d5f'} />)}</g>
        <ellipse className={`f-ring ${hot ? 'hot' : ''}`} cx="800" cy="868" rx="64" ry="34" fill="none" stroke="#ff8a3d" strokeWidth="6" />
        <path key={presses} className={`f-plate ${presses ? 'dip' : ''}`} d="M764 848H836V868L800 892L764 868Z" fill="#fff" stroke={hot ? '#ff8a3d' : '#e6dccb'} strokeWidth="4" />
      </svg>
    </div>
  )
}
