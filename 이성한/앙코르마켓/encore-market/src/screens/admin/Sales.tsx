import { useState } from 'react'
import { Twice } from '../../components/Bits'
import { newId } from '../../data/repository'
import { won } from '../../logic/recommend'
import { SALE_STATE, salesCsv, saleSums } from '../../logic/stats'
import type { Sale } from '../../types'
import type { Encore } from '../../useEncore'
import { Csv, today } from './Parts'

const BLANK = { code: '', productId: '', qty: '', soldAt: '', amount: '', state: 'ok' as Sale['state'] }
export function Sales({ e }: { e: Encore }) {
  const real = e.raw.filter(p => p.source === 'real'), [v, set] = useState(BLANK), [err, setErr] = useState(''), sum = saleSums(e.sales)
  const up = (x: Partial<typeof BLANK>) => { set({ ...v, ...x }); setErr('') }
  const add = () => {
    const p = real.find(x => x.id === v.productId), qty = +v.qty, amount = +v.amount, code = v.code.trim()
    if (!code || !p || !v.soldAt) return setErr('주문 확인 코드, 상품, 판매일을 모두 적어 주세요.')
    if (!Number.isInteger(qty) || qty < 1) return setErr('수량은 1 이상의 정수로 적어 주세요.')
    if (v.amount === '' || !Number.isInteger(amount) || amount < 0) return setErr('매장이 확인한 판매금액을 적어 주세요.')
    if (e.sales.some(s => s.code === code && s.productId === p.id)) return setErr('같은 코드와 상품이 이미 있습니다. 아래 목록에서 상태를 바꿔 주세요.')
    e.put('sales', [...e.sales, { id: newId(), code, productId: p.id, productName: p.name, qty, soldAt: v.soldAt, amount, state: v.state, recordedAt: new Date().toISOString() }]); set(BLANK); setErr('')
  }
  return <><h2>매장이 확인한 판매</h2>
    <p>매장이 직접 확인한 주문만 적어 주세요. 구매 연결을 누른 횟수와는 다른 기록입니다. 고객 이름이나 연락처는 적지 마세요.</p>
    {!real.length ? <p className="empty">실제 상품을 먼저 등록해 주세요.</p> : <form className="edit two" noValidate onSubmit={x => { x.preventDefault(); add() }}>
      <label>주문 확인 코드<input id="o-code" value={v.code} onChange={x => up({ code: x.target.value })} /></label>
      <label>상품<select id="o-product" value={v.productId} onChange={x => up({ productId: x.target.value })}><option value="">고르기</option>{real.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      <label>수량<input id="o-qty" type="number" inputMode="numeric" min={1} value={v.qty} onChange={x => up({ qty: x.target.value })} /></label>
      <label>판매일<input id="o-date" type="date" max={today()} value={v.soldAt} onChange={x => up({ soldAt: x.target.value })} /></label>
      <label>판매금액 합계(원)<input id="o-amount" type="number" inputMode="numeric" min={0} value={v.amount} onChange={x => up({ amount: x.target.value })} /></label>
      <label>상태<select id="o-state" value={v.state} onChange={x => up({ state: x.target.value as Sale['state'] })}>{Object.entries(SALE_STATE).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
      {err && <p className="alert" role="alert">{err}</p>}<button className="btn wide">판매 기록 추가</button></form>}
    {!e.sales.length ? <p className="empty">아직 기록이 없습니다</p> : <>
      <dl className="counts"><div><dt>확인된 주문</dt><dd>{sum.orders}</dd></div><div><dt>판매 수량</dt><dd>{sum.qty}</dd></div><div><dt>판매금액</dt><dd className="amt">{won(sum.amount)}</dd></div><div><dt>취소와 환불</dt><dd>{sum.undone}</dd></div></dl>
      <p className="hint">앞의 세 숫자에는 취소와 환불을 넣지 않았습니다. 상품의 현재 수량은 자동으로 줄지 않으니 상품 탭에서 고쳐 주세요.</p>
      <ul className="log">{[...e.sales].reverse().map(s => <li key={s.id}><b>{s.code}, {s.productName}</b><span>{s.soldAt}, {s.qty}개, {won(s.amount)}</span><div className="row"><select aria-label={`${s.code} 상태`} value={s.state} onChange={x => e.put('sales', e.sales.map(y => (y.id === s.id ? { ...y, state: x.target.value as Sale['state'] } : y)))}>{Object.entries(SALE_STATE).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select><Twice label="삭제" sure="한 번 더 누르면 삭제" act={() => e.put('sales', e.sales.filter(y => y.id !== s.id))} /></div></li>)}</ul></>}
    <Csv name="확인된판매" n={e.sales.length} make={() => salesCsv(e.sales)} />
    <p className="ok">방문자 기준 확인 구매율: 계산하지 않음. 방문 기록과 주문을 이을 근거가 없습니다.</p></>
}
