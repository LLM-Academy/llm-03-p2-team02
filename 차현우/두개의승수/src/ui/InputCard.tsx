import { useId, useMemo, useState, type KeyboardEvent } from 'react'
import { PLAYERS, type Player } from '../data/players.ts'
import type { Draft, Side } from '../model/types.ts'
import type { Errors } from '../model/validate.ts'

interface Props { side: Side; draft: Draft; errors: Errors; busy: boolean; picked?: Player; onPick: (p: Player) => void; onChange: (k: keyof Draft, v: string) => void; onClear: () => void }
const FIELDS: { k: keyof Draft; label: string; unit?: string; mode: 'text' | 'numeric' | 'decimal'; hint?: string; max: number }[] = [
  { k: 'name', label: '선수 이름', mode: 'text', max: 12, hint: '이름의 일부만 써도 선수를 추천합니다. 고르면 타석과 승수가 함께 들어갑니다.' },
  { k: 'pa', label: '작년 타석 수', unit: '타석', mode: 'numeric', max: 7 },
  { k: 'per600', label: '600타석 기준 예상 기여승수', unit: '승', mode: 'decimal', hint: '선수를 고르면 최근 3년 기록으로 계산한 값이 들어갑니다. 직접 고칠 수 있습니다.', max: 9 },
]
export default function InputCard({ side, draft, errors, busy, picked, onPick, onChange, onClear }: Props) {
  const id = useId(), S = side.toUpperCase()
  // 이름 추천: 이름이 그 글자로 시작하는 선수, 롯데 선수, 타석이 많은 선수 순
  const [open, setOpen] = useState(false), [act, setAct] = useState(0), q = draft.name.trim()
  const found = useMemo(() => q ? PLAYERS.filter(p => p.name.includes(q)).sort((a, b) => +b.name.startsWith(q) - +a.name.startsWith(q) || +(b.team === '롯데') - +(a.team === '롯데') || b.pa - a.pa).slice(0, 6) : [], [q])
  const list = open && !picked ? found : [], pick = (p: Player) => { onPick(p); setOpen(false) }
  const combo = {
    role: 'combobox', 'aria-expanded': list.length > 0, 'aria-controls': `${id}list`, 'aria-autocomplete': 'list', 'aria-activedescendant': list[act] ? `${id}o${act}` : undefined,
    onFocus: () => setOpen(true), onBlur: () => setOpen(false),
    onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => {
      if (!list.length) return
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setAct((act + (e.key === 'ArrowDown' ? 1 : list.length - 1)) % list.length) }
      else if (e.key === 'Enter' && list[act]) { e.preventDefault(); pick(list[act]) }
      else if (e.key === 'Escape') setOpen(false)
    },
  } as const
  const flip = () => { const s = draft.per600.trim(); onChange('per600', /^[-−–]/.test(s) ? s.slice(1) : '-' + s.replace(/^\+/, '')) }
  return (
    <fieldset className="body" disabled={busy}>
      <legend className="sr">선수 {S} 기록 입력</legend>
      {FIELDS.map(f => {
        const fid = `${side}-${f.k}`, err = errors[f.k]
        return (
          <div className={`field ${err ? 'bad' : ''}`} key={f.k}>
            <label htmlFor={fid}>{f.label}</label>
            <div className="box" data-fly={f.k}>
              <input id={fid} value={draft[f.k]} inputMode={f.mode} maxLength={f.max} autoComplete="off" spellCheck={false}
                aria-invalid={!!err} aria-describedby={[err && `${id}${f.k}e`, f.hint && `${id}${f.k}h`].filter(Boolean).join(' ') || undefined}
                {...(f.k === 'name' ? combo : {})} onChange={e => { onChange(f.k, e.target.value); setOpen(true); setAct(0) }} />
              {f.k === 'name' && list.length > 0 && <ul className="sug" id={`${id}list`} role="listbox" aria-label={`선수 ${S} 추천`}>{list.map((p, i) => <li key={p.id} id={`${id}o${i}`} role="option" aria-selected={i === act} onPointerDown={e => e.preventDefault()} onClick={() => pick(p)} onPointerEnter={() => setAct(i)}><b>{p.name}</b><span>{p.team}, {p.pa}타석</span></li>)}</ul>}
              {f.unit && <span className="unit">{f.unit}</span>}
              {f.k === 'per600' && <button type="button" className="sign" onClick={flip} aria-label={`선수 ${S} 기여승수 부호 바꾸기`}>＋/−</button>}
              <svg className="tick" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" /><path d="M6.5 12.5l3.6 3.6 7.4-8" /></svg>
            </div>
            {f.hint && <p className="hint" id={`${id}${f.k}h`}>{f.k === 'name' && picked ? [picked.move ?? picked.team, `기록 ${picked.years}년`, picked.how].join(' / ') : f.hint}</p>}
            {err && <p className="err" id={`${id}${f.k}e`}>{err}</p>}
          </div>
        )
      })}
      <div className="mini">
        <button type="button" onClick={onClear} aria-label={`선수 ${S} 입력 초기화`}>입력 초기화</button>
      </div>
    </fieldset>
  )
}
