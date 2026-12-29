import type { PlayerResult } from '../model/types.ts'
import { pa, reason, wins } from '../model/explain.ts'

export default function ResultCard({ r, maxPa }: { r: PlayerResult; maxPa: number }) {
  const w = (n: number) => ({ width: `${maxPa ? n / maxPa * 100 : 0}%` })
  return (
    <div className="body">
      <h3>{r.name}</h3>
      <dl className="wins">
        <div><dt>작년 출전량 유지 시<br />예상 기여승수</dt><dd><b>{wins(r.winsIfSame)}</b>승</dd></div>
        <div className="main"><dt>예상 출전량 반영<br />기여승수</dt><dd><b>{wins(r.winsExpected)}</b>승</dd></div>
      </dl>
      <dl className="pas">
        <div><dt>작년 타석 수</dt><dd><b>{pa(r.lastPa)}</b>타석</dd><i style={w(r.lastPa)} /></div>
        <div className="main"><dt>예상 타석 수</dt><dd><b>{pa(r.expectedPa)}</b>타석</dd><i style={w(r.expectedPa)} /></div>
      </dl>
      <p className="why">{reason(r)}</p>
    </div>
  )
}
