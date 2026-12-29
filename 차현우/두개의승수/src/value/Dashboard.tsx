import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { B, LOTTE, LOTTE_YEARS, MAX_WINS, SPECS, clubRevenue, eok, gameDayCrowd, goods, lift, perFan, tradeArea, fansPerGame, gate, num, seasonFans, shopPerGame, times, winRate, won, type Range } from './winValue.ts'
import './dashboard.css'

type View = 'club' | 'shop'
/** 굿즈와 식음료는 관중 1명당 평균 금액(정효림 mvp_data.json)이라 100명 모두로 둔다. 구장 주변 가게는 근거 없는 예시값이다. */
const SHOPS = [
  { name: '구장 굿즈 전체', per100: 100, spend: perFan.goods },
  { name: '식음료 전체 (구장 안팎)', per100: 100, spend: perFan.fnb.mid },
  { name: '구장 주변 가게', per100: 3, spend: 15000 },
]
const REV = clubRevenue, LAST = REV.연도.length - 1, AREA = tradeArea.반경500m, MORE = tradeArea.더팔리는업종_퍼센트, [COLD, HOT] = gameDayCrowd.rows
const PRESETS = [1, 3, 7]
const span = (r: Range, f: (n: number) => string) => `90% 구간 ${f(r.lo)} ~ ${f(r.hi)}`
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
const plus = (s: string) => '+' + s

function Panel({ title, tag, wide, children }: { title: string; tag?: '계산' | '가정' | '가설'; wide?: boolean; children: ReactNode }) {
  return <section className={`panel ${wide ? 'wide' : ''}`}><h3>{title}{tag && <em className={tag === '계산' ? 'calc' : 'guess'}>{tag}</em>}</h3>{children}</section>
}
/** 누르면 그 숫자를 어떻게 구했는지, 가정이면 왜 그렇게 가정했는지 펼친다 */
function Tile({ title, tag, value, sub, how }: { title: string; tag?: '계산' | '가정' | '가설'; value: string; sub: string; how: ReactNode }) {
  const [open, setOpen] = useState(false)
  return <Panel title={title} tag={tag}>
    <button type="button" className="tile" aria-expanded={open} onClick={() => setOpen(!open)}><span className="big">{value}</span><span className="sub">{sub}</span><span className="more">{open ? '계산 방식 접기' : '계산 방식 보기'}</span></button>
    {open && <ul className="how">{how}</ul>}
  </Panel>
}
function Table({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return <details><summary>표로 보기</summary><table><thead><tr>{head.map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table></details>
}

const W = 600, H = 240, L = 58, R = 16, T = 14, BT = 34
const nice = (v: number) => { const p = 10 ** Math.floor(Math.log10(v || 1)), m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p }

/** 추가 승수(0~15)에 따른 값과 90% 구간. 마우스를 올리면 그 승수의 값을 위에 읽어 준다. */
function Curve({ wins, f, fmt, tick, label }: { wins: number; f: (w: number) => Range; fmt: (n: number) => string; tick: (n: number) => string; label: string }) {
  const [hover, setHover] = useState<number | null>(null)
  const top = nice(f(MAX_WINS).hi), x = (w: number) => L + w / MAX_WINS * (W - L - R), y = (v: number) => T + (1 - v / top) * (H - T - BT)
  const ws = Array.from({ length: MAX_WINS * 2 + 1 }, (_, i) => i / 2), line = (k: keyof Range) => ws.map(w => `${x(w).toFixed(1)},${y(f(w)[k]).toFixed(1)}`)
  const at = hover ?? wins, v = f(at)
  const move = (e: PointerEvent<SVGSVGElement>) => { const r = e.currentTarget.getBoundingClientRect(); setHover(clamp(Math.round(((e.clientX - r.left) / r.width * W - L) / (W - L - R) * MAX_WINS * 2) / 2, 0, MAX_WINS)) }
  return <>
    <p className="read"><b>+{at}승</b> {plus(fmt(v.mid))} <span>({span(v, fmt)})</span></p>
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${label}. 추가 승수가 늘수록 커진다. +${wins}승일 때 ${fmt(f(wins).mid)}`} onPointerMove={move} onPointerLeave={() => setHover(null)}>
      {[0, .2, .4, .6, .8, 1].map(t => <g key={t}><line className="gl" x1={L} x2={W - R} y1={y(top * t)} y2={y(top * t)} /><text className="ax" x={L - 8} y={y(top * t) + 4} textAnchor="end">{tick(top * t)}</text></g>)}
      {[0, 3, 6, 9, 12, 15].map(w => <text key={w} className="ax" x={x(w)} y={H - 14} textAnchor="middle">+{w}승</text>)}
      <polygon className="band" points={[...line('hi'), ...line('lo').reverse()].join(' ')} />
      <polyline className="line" points={line('mid').join(' ')} />
      <line className="cross" x1={x(at)} x2={x(at)} y1={T} y2={H - BT} />
      <circle className="now" cx={x(wins)} cy={y(f(wins).mid)} r="6" />
    </svg>
    <p className="legend"><span><i className="k line" />가운데 값</span><span><i className="k band" />90% 구간</span><span><i className="k now" />지금 고른 승수</span></p>
    <Table head={['추가 승수', '가운데 값', '90% 구간']} rows={[1, 3, 5, 7, 10, 15].map(w => [`+${w}승`, fmt(f(w).mid), `${fmt(f(w).lo)} ~ ${fmt(f(w).hi)}`])} />
  </>
}

function Years() {
  const x = (v: number) => L + (v - .3) / .3 * (W - L - R), y = (v: number) => T + (1.3 - v) / .45 * (H - T - BT)
  return <>
    <p className="read">승률이 가장 높았던 2017년에 관중 비율도 가장 높았습니다. <span>점은 8개뿐입니다</span></p>
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="롯데의 연도별 승률과 리그 평균 대비 관중 비율. 2017년 승률 0.563일 때 1.24배로 가장 높고 2019년 승률 0.340일 때 0.93배로 가장 낮다.">
      {[.9, 1, 1.1, 1.2, 1.3].map(t => <g key={t}><line className="gl" x1={L} x2={W - R} y1={y(t)} y2={y(t)} /><text className="ax" x={L - 8} y={y(t) + 4} textAnchor="end">{t.toFixed(1)}배</text></g>)}
      {[.3, .4, .5, .6].map(t => <text key={t} className="ax" x={x(t)} y={H - 14} textAnchor={t > .55 ? 'end' : 'middle'}>승률 {t.toFixed(3)}</text>)}
      {LOTTE_YEARS.map(p => <g key={p.y}><circle className="dot" cx={x(p.wp)} cy={y(p.ratio)} r="5"><title>{`${p.y}년 승률 ${p.wp.toFixed(3)}, 관중 리그 평균의 ${p.ratio}배`}</title></circle>
        <text className="lab" x={x(p.wp) + (p.left ? -9 : 9)} y={y(p.ratio) + 4} textAnchor={p.left ? 'end' : 'start'}>{p.y}</text></g>)}
    </svg>
    <Table head={['연도', '승률', '관중 ÷ 리그 평균']} rows={LOTTE_YEARS.map(p => [p.y, p.wp.toFixed(3), p.ratio + '배'])} />
  </>
}

function Specs() {
  const x = (v: number) => 250 + v / 2.2 * (W - 250 - R), row = (i: number) => 24 + i * 38
  return <>
    <p className="read">조건을 바꿔도 구간이 모두 0보다 큽니다. <span>승률 0.01 ↑ → 평균 관중 약 0.74% ↑</span></p>
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="다섯 가지 조건에서 구한 승률 계수와 90% 구간. 모든 구간이 0보다 크다.">
      {[0, .5, 1, 1.5, 2].map(t => <g key={t}><line className={t ? 'gl' : 'zero'} x1={x(t)} x2={x(t)} y1={8} y2={H - BT} /><text className="ax" x={x(t)} y={H - 14} textAnchor="middle">{t}</text></g>)}
      {SPECS.map((s, i) => <g key={s.name}><text className="lab" x={0} y={row(i) + 4}>{s.name}</text>
        <line className="ci" x1={x(s.lo)} x2={x(s.hi)} y1={row(i)} y2={row(i)} /><circle className="dot" cx={x(s.b)} cy={row(i)} r="5"><title>{`${s.name}: ${s.b} (90% ${s.lo}~${s.hi})`}</title></circle></g>)}
    </svg>
    <Table head={['조건', '계수', '90% 구간']} rows={SPECS.map(s => [s.name, s.b.toFixed(2), `${s.lo.toFixed(2)} ~ ${s.hi.toFixed(2)}`])} />
  </>
}

export default function Dashboard({ start, from, view = 'club', onClose }: { start: number; from?: string; view?: View; onClose: () => void }) {
  const [wins, setWins] = useState(clamp(start, 0, MAX_WINS))
  const [shop, setShop] = useState(0), [per100, setPer100] = useState(SHOPS[0]!.per100), [spend, setSpend] = useState(SHOPS[0]!.spend)
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => { title.current?.focus(); const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [onClose])
  const pick = (i: number) => { setShop(i); setPer100(SHOPS[i]!.per100); setSpend(SHOPS[i]!.spend) }
  const fans = seasonFans(wins), per = fansPerGame(wins), g = gate(wins), gd = goods(wins)
  const sale = (w: number) => shopPerGame(w, per100 || 0, spend || 0), season = (w: number) => times(sale(w), LOTTE.games)
  const full = (LOTTE.avg + per.mid) / LOTTE.seats * 100, W1 = +wins.toFixed(1), up = (lift(wins, B.mid) * 100).toFixed(2)
  const FANS = <>
    <li><b>식:</b> 2026년 홈 관중 {num(LOTTE.att)}명 × 증가율 {up}% = {num(fans.mid)}명</li>
    <li><b>증가율:</b> e^({B.mid} × {W1}승 ÷ {LOTTE.decided}경기) − 1. 승률이 0.01 오르면 평균 관중이 약 0.74% 늘어난다는 뜻입니다.</li>
    <li><b>{B.mid}의 근거:</b> 10개 구단 8개 시즌 80건에서, 같은 구단이 더 이긴 해에 관중이 얼마나 많았는지 구한 값입니다 (송성민 조사노트). 90% 구간은 {B.lo}~{B.hi}입니다.</li></>
  const GATE = <>
    <li><b>식:</b> 2026년 입장 수입 {LOTTE.gate}억 원 × 관중 증가율 {up}% = {eok(g.mid)}</li>
    <li><b>깔린 가정:</b> 관중이 늘어난 비율만큼 입장 수입도 는다고 봤습니다. 늘어난 관중이 싼 자리에 앉으면 이보다 적습니다.</li></>

  return (
    <div className="dash" role="dialog" aria-modal="true" aria-labelledby="dash-title">
      <div className="top">
        <h2 id="dash-title" ref={title} tabIndex={-1}>1승의 가치, {view === 'club' ? '구단 관계자' : '사직 상권'} <span>롯데 자이언츠 · 사직야구장 · 2026년 기준</span></h2>
        <button type="button" className="close" onClick={onClose}>구장으로 돌아가기</button>
      </div>

      <div className="ctl">
        <label htmlFor="dash-wins">더 이기는 경기 수</label>
        <button type="button" className="step" onClick={() => setWins(clamp(wins - 1, 0, MAX_WINS))} aria-label="1승 줄이기">−</button>
        <input id="dash-wins" type="range" min={0} max={MAX_WINS} step={0.1} value={wins} onChange={e => setWins(+e.target.value)} aria-valuetext={`${wins}승`} />
        <button type="button" className="step" onClick={() => setWins(clamp(wins + 1, 0, MAX_WINS))} aria-label="1승 늘리기">＋</button>
        <output htmlFor="dash-wins">+{+wins.toFixed(1)}승</output>
        {PRESETS.map(p => <button key={p} type="button" className="chip" aria-pressed={wins === p} onClick={() => setWins(p)}>+{p}승{p === 7 && ' (승률 5할)'}</button>)}
        {from && <p className="from">{from}</p>}
      </div>

      {view === 'club' ? <div className="grid">
        <Tile title="승률" value={`${winRate(0).toFixed(3)} → ${winRate(wins).toFixed(3)}`} sub={`${LOTTE.wins}승 77패에서 ${+(LOTTE.wins + wins).toFixed(1)}승으로`} how={<>
          <li><b>식:</b> ({LOTTE.wins}승 + 더 이기는 {W1}승) ÷ {LOTTE.decided}경기 = {winRate(wins).toFixed(3)}</li>
          <li>{LOTTE.decided}경기는 2026년 롯데의 승패가 갈린 경기 수입니다. 무승부는 뺍니다.</li></>} />
        <Tile title="시즌 홈 관중" tag="계산" value={plus(num(fans.mid) + '명')} sub={span(fans, n => num(n) + '명')} how={FANS} />
        <Tile title="입장 수입" tag="계산" value={plus(eok(g.mid))} sub={span(g, eok)} how={GATE} />
        <Tile title="굿즈 매출" tag="가정" value={plus(eok(gd.mid))} sub={`관중 1명당 ${num(perFan.goods)}원으로 가정 (2025년 감사보고서)`} how={<>
          <li><b>식:</b> 늘어난 관중 {num(fans.mid)}명 × {num(perFan.goods)}원 = {eok(gd.mid)}</li>
          <li><b>{num(perFan.goods)}원인 이유:</b> {perFan.근거.goods}</li>
          <li><b>가정인 이유:</b> 새로 온 관중도 지금 관중만큼 산다고 봤습니다. 실제로는 승수가 같았던 두 해에도 굿즈 매출이 크게 달라서, 이 값은 어림입니다.</li></>} />
        <Panel title="추가 승수와 입장 수입" tag="계산" wide><Curve wins={wins} f={gate} fmt={eok} tick={n => +n.toFixed(1) + '억'} label="추가 승수에 따른 입장 수입 증가" /></Panel>
        <Panel title="조건을 바꿔도 같은 방향인가" tag="계산" wide><Specs /></Panel>
        <Panel title="롯데만 보면: 승률과 관중" wide><Years /></Panel>
        <Panel title="읽을 때 주의할 점" wide><ul className="notes">
          <li><b>확인된 것:</b> 10개 구단 8개 시즌(80건)에서 승률이 높은 해에 그 구단의 관중이 많았습니다. 원인까지 밝힌 것은 아닙니다.</li>
          <li><b>입장 수입:</b> 관중이 늘어난 비율만큼 는다고 보고 계산했습니다.</li>
          <li><b>굿즈 매출:</b> 2025년 상품매출 {REV.굿즈[LAST]}억 원을 홈관중으로 나눈 1명당 {num(perFan.goods)}원을, 늘어난 관중에 곱한 가정입니다.</li>
          <li><b>굿즈는 승수만으로 설명되지 않습니다:</b> {REV.연도[LAST - 1]}년 {REV.굿즈[LAST - 1]}억 원에서 {REV.연도[LAST]}년 {REV.굿즈[LAST]}억 원으로 늘었는데, 승수는 두 해 모두 66승이었습니다.</li>
          <li><b>구단 매출 ({REV.연도[LAST]}년 {REV.합계[LAST]}억 원):</b> 광고 {REV.광고[LAST]}억, 입장 {REV.입장[LAST]}억, 굿즈 {REV.굿즈[LAST]}억 원. 연도별 값은 아래 표에 있습니다.</li>
          <li><b>선수 승수:</b> 선수의 예상 승수가 팀 승수로 그대로 이어진다고 본 값입니다.</li>
          <li><b>출처:</b> 관중 계산은 송성민 「롯데 1승의 가치」 조사노트, 매출과 1명당 금액은 정효림 mvp_data.json ({REV.출처}). 2026년 입장 수입 {LOTTE.gate}억 원은 2차 인용입니다.</li>
        </ul>
        <Table head={['연도', '승률', '입장', '광고', '굿즈', '합계 (억 원)']} rows={REV.연도.map((y, i) => [y, REV.승률[i]!.toFixed(3), REV.입장[i]!, REV.광고[i]!, REV.굿즈[i]!, REV.합계[i]!])} /></Panel>
      </div> : <div className="grid">
        <Panel title="우리 가게 조건" tag="가설" wide>
          <div className="seg" role="group" aria-label="가게 종류">{SHOPS.map((s, i) => <button key={s.name} type="button" aria-pressed={shop === i} onClick={() => pick(i)}>{s.name}</button>)}</div>
          <div className="fields">
            <label>관중 100명 중 우리 가게에 오는 사람<span><input type="number" inputMode="decimal" min={0} max={100} value={per100} onChange={e => setPer100(clamp(+e.target.value, 0, 100))} />명</span></label>
            <label>한 사람이 쓰는 돈<span><input type="number" inputMode="numeric" min={0} step={1000} value={spend} onChange={e => setSpend(Math.max(0, +e.target.value))} />원</span></label>
          </div>
          <p className="warn">굿즈와 식음료는 관중 1명당 평균 금액입니다 (굿즈 {num(perFan.goods)}원, 식음료 {num(perFan.fnb.lo)}~{num(perFan.fnb.hi)}원의 가운데 값). 구장 주변 가게는 근거 없는 <b>예시값</b>이니 우리 가게 숫자로 바꿔 주세요.</p>
        </Panel>
        <Panel title="경기당 관중과 좌석" tag="계산" wide>
          <p className="read"><b>{num(LOTTE.avg)}명 → {num(LOTTE.avg + per.mid)}명</b> <span>경기당 {plus(num(per.mid))}명 ({span(per, n => num(n) + '명')})</span></p>
          <div className="meter" role="img" aria-label={`좌석 ${num(LOTTE.seats)}석 중 ${full.toFixed(1)}%`}><i style={{ width: `${LOTTE.avg / LOTTE.seats * 100}%` }} /><i className="add" style={{ width: `${per.mid / LOTTE.seats * 100}%` }} /></div>
          <p className="sub">좌석 {num(LOTTE.seats)}석 기준 {full.toFixed(1)}% (자료에 따라 22,669석 · 22,990석도 있음)</p>
        </Panel>
        <Tile title="경기당 추가 손님" tag="가설" value={plus(num(per.mid * per100 / 100) + '명')} sub={span(per, n => num(n * per100 / 100) + '명')} how={<>
          <li><b>식:</b> 경기당 늘어난 관중 {num(per.mid)}명 × 100명 중 {per100}명 = {num(per.mid * per100 / 100)}명</li>
          <li>경기당 늘어난 관중은 평균 관중 {num(LOTTE.avg)}명에 승수에 따른 증가율을 곱한 값입니다.</li>
          <li><b>가설인 이유:</b> 늘어난 관중도 지금 관중과 같은 비율로 가게에 온다고 본 것이고, 실제 매출 자료로 확인하지 못했습니다.</li></>} />
        <Tile title="경기당 추가 매출" tag="가설" value={plus(won(sale(wins).mid))} sub={span(sale(wins), won)} how={<>
          <li><b>식:</b> 추가 손님 {num(per.mid * per100 / 100)}명 × 한 사람 {num(spend)}원 = {won(sale(wins).mid)}</li>
          <li><b>처음 값의 근거:</b> {shop === 0 ? perFan.근거.goods : shop === 1 ? perFan.근거.fnb : '구장 주변 가게의 3명, 15,000원은 근거 없는 예시값입니다. 우리 가게 숫자로 바꿔 주세요.'}</li></>} />
        <Tile title={`시즌 추가 매출 (홈 ${LOTTE.games}경기)`} tag="가설" value={plus(won(season(wins).mid))} sub={span(season(wins), won)} how={<>
          <li><b>식:</b> 경기당 {won(sale(wins).mid)} × 홈 {LOTTE.games}경기 = {won(season(wins).mid)}</li>
          <li>원정 경기와 가을야구는 넣지 않았습니다.</li></>} />
        <Tile title="구단 입장 수입 (참고)" tag="계산" value={plus(eok(g.mid))} sub={span(g, eok)} how={GATE} />
        <Panel title="추가 승수와 우리 가게 시즌 매출" tag="가설" wide><Curve wins={wins} f={season} fmt={won} tick={n => n >= 1e8 ? +(n / 1e8).toFixed(1) + '억' : num(n / 1e4) + '만'} label="추가 승수에 따른 가게 시즌 매출 증가" /></Panel>
        <Panel title="읽을 때 주의할 점" wide><ul className="notes">
          <li><b>확인된 것 (홈경기 효과):</b> 홈경기 날 구장 반경 500m 매출이 {AREA.매출증가_퍼센트}% 늘었습니다 (하루 약 {AREA.하루증가_억원}억 원, 동래구 용역 중간 결과). 사직2동 카드 이용금액은 홈 1경기당 약 {tradeArea.사직2동_카드.홈경기1번당_억원}억 원 늘었습니다.</li>
          <li><b>더 팔리는 업종:</b> 패스트푸드 +{MORE.패스트푸드}%, 편의점 +{MORE.편의점}%, 음식점 +{MORE.음식점}%, 커피·음료 +{MORE['커피·음료']}% (KB국민카드, 전국 9개 구장 주변).</li>
          <li><b>성적과 유동 인구:</b> 최근 10경기 3승 이하일 때 사직역·종합운동장역 추가 하차가 보통 경기(100)보다 {-COLD!.차이} 적었습니다 (범위 {COLD!.lo}~{COLD!.hi}, 홈 241경기). 7승 이상일 때의 +{HOT!.차이}은 {HOT!.상태}.</li>
          <li><b>확인되지 않은 것:</b> 성적이 좋으면 가게 매출이 는다는 근거는 카드 자료에서 찾지 못했습니다. 그래서 아래 숫자는 여전히 가설입니다.</li>
          <li><b>계산식:</b> 경기당 추가 관중 × 방문 비율 × 한 사람이 쓰는 돈. 늘어난 관중도 지금 관중과 같은 비율로 온다고 봅니다.</li>
          <li><b>식음료 금액:</b> 구장 밖에서 쓴 돈도 섞여 있고, 구장 안 실제 식음료 매출은 공개되지 않았습니다.</li>
          <li><b>확인하려면:</b> 경기 있는 날과 없는 날, 이긴 날과 진 날의 실제 매출 기록이 필요합니다.</li>
          <li><b>원정 경기와 가을야구:</b> 넣지 않았습니다. 홈 {LOTTE.games}경기만 계산합니다.</li>
        </ul></Panel>
      </div>}
    </div>
  )
}
