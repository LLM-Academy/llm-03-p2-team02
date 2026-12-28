/** 줄 번호는 실제 기타와 같다. 왼쪽 아래가 6번 줄, 오른쪽 아래가 1번 줄 */
export const LINES = [['음악', '어떤 음악을 치고 싶으세요?'], ['예산', '모두 합쳐 얼마까지 쓸까요?'], ['종류', '어떤 기타를 찾으세요?'], ['손', '어느 손으로 칠까요?'], ['연습', '어디서 연습하세요?'], ['색', '끌리는 색이 있나요?']] as const
const POST = [[162, 148], [159, 97], [165, 46], [225, 46], [231, 97], [228, 148]] as const, NUT = [174, 182.5, 191, 199.5, 208, 216.5]
/** 헤드머신을 눌러 질문을 고른다. 답한 줄은 팽팽하고, 아직인 줄은 늘어져 있다 */
export function Head({ on, tuned, bad = [], say, pick }: { on: number; tuned: number[]; bad?: number[]; say: string[]; pick: (i: number) => void }) {
  return <div className="head">
    <svg viewBox="0 0 390 200" aria-hidden="true">
      <path className="wood" d="M167 200V184C158 172 146 166 143 150L137 34C136 22 146 17 158 20 172 24 182 15 195 9 208 15 218 24 232 20 244 17 254 22 253 34L247 150C244 166 232 172 223 184V200Z" />
      {POST.map(([x, y], i) => { const left = i < 3, ok = tuned.includes(i), k = left ? -1 : 1; return <g key={i} className={`peg${ok ? ' ok' : ''}${bad.includes(i) ? ' bad' : ''}${i === on ? ' on' : ''}`}>
        <path className="shaft" d={`M${x} ${y}H${x + k * 34}`} /><rect className="key" x={left ? x - 50 : x + 32} y={y - 12} width="18" height="24" rx="8" />
        <path className="str" strokeWidth={2.6 - i * .3} d={ok ? `M${x} ${y}L${NUT[i]} 184V200` : `M${x} ${y}C${x + k * -4 + (i % 2 ? 9 : -9)} ${y + 22} ${NUT[i]! + (i % 2 ? -10 : 10)} ${166} ${NUT[i]} 184V200`} /><circle cx={x} cy={y} r="7" /></g> })}
      <path className="nut" d="M165 184H225" />
    </svg>
    <div className="pegs" role="group" aria-label="여섯 줄 질문">{LINES.map(([name], i) => <button key={name} type="button" className={'g' + i} aria-current={i === on ? 'step' : undefined} onClick={() => pick(i)}><b>{name}</b><small>{bad.includes(i) ? '안 맞음' : tuned.includes(i) ? say[i] : '아직'}</small></button>)}</div>
  </div>
}
