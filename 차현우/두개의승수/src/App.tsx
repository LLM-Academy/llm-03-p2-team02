import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FocusEvent, type FormEvent } from 'react'
import { analyzePlayers } from './model/index.ts'
import { compare, wins } from './model/explain.ts'
import { read, MODEL } from './ax/read.ts'
import { PLAYERS } from './data/players.ts'
import { draftOf, fromData } from './model/examples.ts'
import type { Draft, Pair, PlayerResult, Side } from './model/types.ts'
import { validate, type Errors } from './model/validate.ts'
import Ballpark from './scene/Ballpark.tsx'
import type { Anchors, BoardText, Phase, Spot } from './scene/types.ts'
import DataFlight from './ui/DataFlight.tsx'
import InputCard from './ui/InputCard.tsx'
import ResultCard from './ui/ResultCard.tsx'
import Dashboard from './value/Dashboard.tsx'

const SIDES: Side[] = ['a', 'b'], EMPTY: Draft = { name: '', pa: '', per600: '' }, NONE: Pair<Errors> = { a: {}, b: {} }
/** 시연 연출용 문구. 실제 계산은 연출이 시작되기 전에 끝난다. */
const STEPS = ['입력 기록 확인', '예상 출전량 계산', '두 가지 기여승수 비교', '결과 정리 완료']
const STEP_MS = 650, STEP_MS_STILL = 250, DIVE_MS = 600

export interface Saved { drafts: Pair<Draft>; open: boolean }
const useStill = () => {
  const q = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)'), []), [s, set] = useState(q.matches)
  useEffect(() => { const f = () => set(q.matches); q.addEventListener('change', f); return () => q.removeEventListener('change', f) }, [q]); return s
}

export default function App({ saved, onSave }: { saved?: Saved; onSave: (s: Saved) => void }) {
  const [phase, setPhase] = useState<Phase>(saved?.open ? 'input' : 'field')
  const [drafts, setDrafts] = useState<Pair<Draft>>(saved?.drafts ?? { a: EMPTY, b: EMPTY })
  const [errors, setErrors] = useState<Pair<Errors>>(NONE)
  const [result, setResult] = useState<Pair<PlayerResult> | null>(null)
  const [step, setStep] = useState(0), [hot, setHot] = useState<Spot | ''>(''), [presses, setPresses] = useState(0), [fail, setFail] = useState('')
  const still = useStill()
  const root = useRef<HTMLDivElement>(null), sheet = useRef<HTMLFormElement>(null), anchors = useRef<Anchors | null>(null), busy = useRef(false), homeBtn = useRef<HTMLButtonElement>(null)
  const [origin, setOrigin] = useState<CSSProperties>({})
  // 1승의 가치 대시보드. 닫으면 열었던 버튼으로 포커스를 돌려준다.
  const [dash, setDash] = useState<{ wins: number; from?: string; view?: 'club' | 'shop' } | null>(null), opener = useRef<HTMLElement | null>(null)
  const openDash = (wins: number, from?: string, view?: 'club' | 'shop') => { opener.current = document.activeElement as HTMLElement | null; setHot(''); setDash({ wins, from, view }) }
  const closeDash = useCallback(() => { setDash(null); setDive(''); setTimeout(() => opener.current?.focus({ preventScroll: true })) }, [])

  // 누른 곳으로 화면이 빨려 들어간 뒤에 다음 화면을 연다. 움직임 줄이기에서는 바로 연다.
  const [dive, setDive] = useState<Spot | ''>(''), diving = useRef(0)
  useEffect(() => () => clearTimeout(diving.current), [])
  const into = (k: Spot, act: () => void) => {
    if (dive) return
    if (still) return act()
    const a = anchors.current?.[k], s = root.current!.style; s.setProperty('--zx', (a?.x ?? innerWidth / 2) + 'px'); s.setProperty('--zy', (a?.y ?? innerHeight / 2) + 'px')
    // 대시보드는 닫을 때까지 구장을 닫아 두어, 뒤에 비치지 않고 돌아올 때 다시 열리게 한다
    setDive(k); diving.current = window.setTimeout(() => { act(); if (k === 'home') setDive('') }, DIVE_MS)
  }

  useEffect(() => onSave({ drafts, open: phase !== 'field' }), [drafts, phase, onSave])
  const onAnchors = useCallback((a: Anchors) => {
    anchors.current = a; const s = root.current?.style; if (!s) return
    s.setProperty('--hx', a.home.x + 'px'); s.setProperty('--hy', a.home.y + 'px'); s.setProperty('--hr', Math.max(26, a.home.r) + 'px')
    s.setProperty('--dx', a.dug.x + 'px'); s.setProperty('--dy', a.dug.y + 'px'); s.setProperty('--dr', Math.max(24, a.dug.r) + 'px')
    s.setProperty('--bx', a.board.x + 'px'); s.setProperty('--by', a.board.y + 'px'); s.setProperty('--bw', Math.max(48, a.board.w) + 'px'); s.setProperty('--bh', Math.max(44, a.board.h) + 'px')
  }, [])

  const open = () => {
    if (phase !== 'field') return
    const h = anchors.current?.home; if (h) setOrigin({ '--ox': `${h.x - innerWidth / 2}px`, '--oy': `${h.y - innerHeight * .45}px` } as CSSProperties)
    setPresses(n => n + 1); setHot(''); setPhase('input')
  }
  // 단계가 바뀌면 포커스를 그 단계의 시작점으로 옮긴다
  const before = useRef<Phase>(phase)
  useEffect(() => {
    const was = before.current; before.current = phase
    if (was === phase) return
    sheet.current?.scrollTo(0, 0)
    if (phase === 'field') homeBtn.current?.focus({ preventScroll: true })
    if (phase === 'result') document.getElementById('result-title')?.focus({ preventScroll: true })
    if (phase === 'input') { const t = setTimeout(() => document.getElementById('a-name')?.focus({ preventScroll: true }), still || was !== 'field' ? 0 : 760); return () => clearTimeout(t) }
  }, [phase, still])

  const change = (s: Side, k: keyof Draft, v: string) => {
    const d = { ...drafts, [s]: { ...drafts[s], [k]: v } }; setDrafts(d)
    // 이미 오류가 뜬 칸만 고치는 동안 다시 검사한다
    if (errors[s][k]) setErrors({ ...errors, [s]: { ...errors[s], [k]: validate(d[s]).errors[k] } })
  }
  const fill = (s: Side, d: Draft) => { setDrafts({ ...drafts, [s]: d }); setErrors({ ...errors, [s]: {} }) }
  // 말로 묻기: 찾은 선수만 칸에 채운다. 못 찾은 칸은 비워 앞 질문의 값이 남지 않게 한다. 계산은 사용자가 확인하고 누를 때만 한다.
  const [q, setQ] = useState(''), [ax, setAx] = useState<{ ok: boolean; say: string } | null>(null)
  const ask = async () => { const r = await read(q, PLAYERS); setDrafts({ a: r.a ? draftOf(r.a) : EMPTY, b: r.b ? draftOf(r.b) : EMPTY }); setErrors(NONE); setAx(r) }

  const analyze = async (e: FormEvent) => {
    e.preventDefault(); if (busy.current || phase !== 'input') return
    const a = validate(drafts.a), b = validate(drafts.b); setErrors({ a: a.errors, b: b.errors }); setFail('')
    if (!a.value || !b.value) { const s: Side = a.value ? 'b' : 'a', k = Object.keys((a.value ? b : a).errors)[0]; const el = document.getElementById(`${s}-${k}`); el?.focus({ preventScroll: true }); el?.closest('.field')?.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' }); return }
    busy.current = true
    try { const r = await analyzePlayers({ a: a.value, b: b.value }); setResult(r); setStep(1); setPhase('analyzing') }
    catch { setFail('계산 결과를 받지 못했습니다. 입력한 기록은 그대로 있으니 다시 시도해 주세요.') }
    finally { busy.current = false }
  }
  // 연출 진행. 건너뛰어도 이미 받아 둔 같은 결과를 보여 준다.
  useEffect(() => {
    if (phase !== 'analyzing') return
    const ms = still ? STEP_MS_STILL : STEP_MS, t = setTimeout(() => step < STEPS.length ? setStep(step + 1) : setPhase('result'), ms)
    return () => clearTimeout(t)
  }, [phase, step, still])
  useEffect(() => {
    if (phase !== 'analyzing') return
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setPhase('result') }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  }, [phase])
  const edit = () => { setResult(null); setPhase('input') }
  const restart = () => { setResult(null); setDrafts({ a: EMPTY, b: EMPTY }); setErrors(NONE); setPhase('field') }

  const board: BoardText = phase === 'field' ? { top: '부산 사직', main: '야구하기 좋은 날' }
    : phase === 'input' ? { top: '두 개의 승수', main: '기록을 기다립니다' }
    : phase === 'analyzing' ? { top: '시연용 계산', main: STEPS[step - 1]!, step, steps: STEPS.length } : { top: '두 개의 승수', main: '비교 결과' }
  // 구장의 누르는 곳마다 같은 강조 반응을 붙인다
  const spot = (k: Spot) => ({ onPointerEnter: () => setHot(k), onPointerLeave: () => setHot(''), onFocus: (e: FocusEvent<HTMLButtonElement>) => setHot(e.currentTarget.matches(':focus-visible') ? k : ''), onBlur: () => setHot('') })
  const cmp = result && phase === 'result' ? compare(result) : null, busyNow = phase === 'analyzing'

  return (
    <div className={`app ${phase} ${dive && `dive dive-${dive}`}`} ref={root} style={origin}>
      <Ballpark phase={phase} board={board} hot={hot} presses={presses} still={still} onAnchors={onAnchors} />
      <div className="veil" />
      <header><a className="logo" href="./" onClick={e => { e.preventDefault(); location.reload() }} aria-label="두 개의 승수: 처음 화면으로 새로고침">두 개의 승수</a><p>야구하기 좋은 날, 부산 사직</p></header>

      {phase === 'field' && <main className="hero">
        <div className="intro"><h1>다음 시즌, 누가 더 <br />많은 승리를 만들까?</h1><p>구장에서 보고 싶은 곳을 누르세요.</p></div>
        <dl className="legend"><div><dt>홈베이스</dt><dd>타자 두 명의 다음 시즌 승수를 견줍니다.</dd></div><div><dt>3루 더그아웃</dt><dd>구단 관계자용. 1승이 관중과 수입을 얼마나 바꾸는지 봅니다.</dd></div><div><dt>전광판</dt><dd>사직 상권용. 가게 매출이 얼마나 달라지는지 봅니다.</dd></div></dl>
        <button type="button" className="spot homeplate" ref={homeBtn} onClick={() => into('home', open)} {...spot('home')} aria-label="홈베이스: 선수 비교"><span className="pill">선수 비교</span></button>
        <button type="button" className="spot dug" onClick={() => into('dug', () => openDash(1, undefined, 'club'))} {...spot('dug')} aria-label="3루 더그아웃: 구단 관계자 대시보드"><span className="pill">구단 관계자</span></button>
        <button type="button" className="spot board" onClick={() => into('board', () => openDash(1, undefined, 'shop'))} {...spot('board')} aria-label="전광판: 사직 상권 대시보드"><span className="pill">사직 상권</span></button>
      </main>}

      {phase !== 'field' && <form className="sheet" ref={sheet} onSubmit={analyze} noValidate>
        <h2 id="result-title" className="sr" tabIndex={-1}>{phase === 'result' ? '비교 결과' : '선수 기록 입력'}</h2>
        {phase === 'input' && <div className="ax">
          <label htmlFor="ax-q">말로 묻기 <em>{MODEL ? '언어모델 연결됨' : '언어모델 연결 전'}</em></label>
          <div className="row"><input id="ax-q" value={q} maxLength={80} autoComplete="off" placeholder="예: 황성빈 빼고 전민재 넣으면" onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void ask() } }} /><button type="button" onClick={() => void ask()}>칸 채우기</button></div>
          <p className={ax && !ax.ok ? 'warn' : ''} role="status">{ax?.say ?? (MODEL ? '문장에서 선수 이름만 읽어 아래 칸을 채웁니다. 숫자는 계산기가 만듭니다.' : '지금은 문장에서 자료에 있는 선수 이름을 찾아 아래 칸을 채웁니다. 숫자는 계산기가 만듭니다.')}</p>
        </div>}
        <div className="cards">
          {SIDES.map(s => <section key={s} className={`card ${s}`} aria-label={`선수 ${s.toUpperCase()}`}>
            <div className="face" key={result && phase === 'result' ? 'r' : 'i'}>
              <div className="cap"><b>{s.toUpperCase()}</b><span>선수 {s.toUpperCase()}</span>{fromData(drafts[s]) && <em>{fromData(drafts[s])!.team}, 2027 예측</em>}</div>
              {result && phase === 'result'
                ? <ResultCard r={result[s]} maxPa={Math.max(result.a.lastPa, result.b.lastPa)} />
                : <InputCard side={s} draft={drafts[s]} errors={errors[s]} busy={busyNow} picked={fromData(drafts[s])} onPick={p => fill(s, draftOf(p))} onChange={(k, v) => change(s, k, v)} onClear={() => fill(s, EMPTY)} />}
            </div>
          </section>)}
        </div>

        {phase === 'input' && <div className="bar">
          {fail && <p className="err" role="alert">{fail}</p>}
          <button className="go" type="submit">두 선수 분석하기</button>
          <button className="plain" type="button" onClick={() => { setErrors(NONE); setPhase('field') }}>구장으로 돌아가기</button>
        </div>}

        {busyNow && <div className="bar"><div className="status"><ol>{STEPS.map((t, i) => <li key={t} className={i < step - 1 ? 'done' : i === step - 1 ? 'now' : ''}>{t}</li>)}</ol><button type="button" onClick={() => setPhase('result')}>건너뛰기</button></div></div>}

        {cmp && <div className="sum">
          <ul>{([['작년만큼 출전할 때', cmp.same], ['예상 출전량을 반영할 때', cmp.next]] as const).map(([t, g]) => <li key={t} className={g.lead ?? 'tie'}><span>{t}</span>{g.lead ? <strong><i>{g.lead.toUpperCase()}</i>+{wins(g.size)}승</strong> : <strong>0.1승 미만 차이</strong>}</li>)}</ul>
          <p className="text">{cmp.text}{cmp.rounded && <small> 차이는 반올림 전 값으로 계산해, 카드의 숫자끼리 뺀 값과 0.1승 다를 수 있습니다.</small>}</p>
          <div className="acts"><button className="go" type="button" onClick={edit}>선수 변경</button><button className="plain" type="button" onClick={restart}>처음으로</button>
            <button className="plain" type="button" onClick={() => cmp.next.lead ? openDash(+cmp.next.size.toFixed(1), `${cmp.names[cmp.next.lead]} 쪽이 예상 출전량 기준 ${wins(cmp.next.size)}승 많습니다. 이 차이를 넣었습니다. (타격만 본 시연 계산)`) : openDash(1)}>이 차이를 관중·매출로 보기</button></div>
          <p className="note">{result && (fromData(drafts.a) || fromData(drafts.b)) ? '고른 선수의 값은 공개 투구 데이터로 메이저리그 공개 WAR 방식에 따라 계산했습니다: 상황별 기대 득점으로 잰 타격 점수, 구장·포지션·나이 보정, 최근 3년 5:4:3 예측. 수비 실력과 주루 점수는 자료가 없어 빠져 있고, 2027년 결과로 확인된 값이 아닙니다.' : '수비·주루를 제외한 타격 기반 시연 결과입니다.'} 예상 출전량은 평균적인 식으로 구한 값이며 부상이나 건강 상태를 예측하지 않습니다.</p>
        </div>}
      </form>}

      {busyNow && !still && <DataFlight stage={root} anchors={anchors} />}
      {dash && <Dashboard start={dash.wins} from={dash.from} view={dash.view} onClose={closeDash} />}
      <p className="sr" role="status">{busyNow ? STEPS[step - 1] : ''}</p>
    </div>
  )
}
