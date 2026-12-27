import { useLayoutEffect, useState } from 'react'
import { Art } from '../components/Art'
import { Credit } from '../components/Credit'
import { shotOf, styleRef } from '../data/shots'
import { Ask, type Asked } from '../components/Ask'
import { Mark, Seen, Sheet } from '../components/Bits'
import { titleOf } from '../data/lineup'
import { themeOf, themes } from '../data/seed'
import { advise, brief, inspect, josa, lookId, outfit, reasons, sellable, stale, swapOptions, won } from '../logic/recommend'
import { ASK_VERSION, canAsk } from '../logic/reasons'
import type { Look, Product } from '../types'
import type { Encore } from '../useEncore'

export function Looks({ e, detail, edit, buy }: { e: Encore; detail: (p: Product) => void; edit: () => void; buy: (i: number) => void }) {
  const { cond: c, looks } = e.session, source = e.source, t = themeOf(c.theme)
  const [swap, setSwap] = useState<{ look: number; at: number } | null>(null)
  const [said, say] = useState('')
  // 조합마다 가장 최근 교체 하나만 묻는다. 답은 화면 위치가 아니라 교체 기록의 ID에 붙는다
  const [asks, setAsks] = useState<Record<number, Asked | undefined>>({})
  // 조건만 바꾸고 뒤로 왔거나 아직 만든 조합이 없으면, 지금 조건으로 만들어 제목과 상품이 어긋나지 않게 한다
  useLayoutEffect(() => { if (!looks.length || stale(e.session)) e.run() }, [])
  const again = (p?: Partial<typeof c>) => { setAsks({}); e.run(p) }
  const set = (i: number, l: Look) => e.patch({ looks: looks.map((x, j) => (j === i ? l : x)) })
  const tips = looks.length ? [] : advise(e.products, c, source, themes)
  // 스타일 참고 사진은 같은 종류의 상품이 든 첫 조합에만 붙인다
  const refAt = looks.findIndex(l => l.ids.includes(styleRef.id) && e.products.some(p => p.id === styleRef.id && shotOf(p)))
  // 이번 시연 목록에서 빠졌을 뿐 삭제된 것은 아닌 상품. 예전 판에서 만든 조합에 남아 있을 수 있다
  const away = (id: string) => (e.products.some(p => p.id === id) ? undefined : e.raw.find(p => p.id === id && p.source === source))
  const target = swap && looks[swap.look], now = target && e.raw.find(p => p.id === target.ids[swap.at])
  const options = target ? swapOptions(e.products, target, swap.at, c, source) : []
  const keepSum = target ? target.ids.filter((_, i) => i !== swap.at).reduce((s, id) => s + (e.products.find(p => p.id === id)?.price ?? 0), 0) : 0
  const choose = (p: Product) => {
    if (!swap || !target) return
    const ids = [...target.ids]; ids[swap.at] = p.id
    set(swap.look, { ...target, ids })
    const old = target.ids[swap.at]; if (old) {
      const ask = canAsk(e.trial), id = e.log('combo_swap', 'looks', [old, p.id], lookId({ ...target, ids }), { fromSellable: !!now && sellable(now), ...(ask && { askVersion: ASK_VERSION }) })
      setAsks(a => ({ ...a, [swap.look]: ask && id ? { id, from: now?.name ?? '삭제된 상품', to: p.name, toId: p.id } : undefined }))
    }
    say(`${josa(p.name, '을', '를')} 넣었습니다. 총액 ${won(keepSum + p.price)}`); setSwap(null)
    // 누른 버튼은 바뀐 상품과 함께 사라지므로, 새 상품의 바꾸기 버튼으로 키보드 위치를 옮긴다
    const at = swap.look; setTimeout(() => document.querySelectorAll('.look')[at]?.querySelector<HTMLElement>(`[aria-label="${CSS.escape(p.name + ' 바꾸기')}"]`)?.focus({ preventScroll: true }))
  }
  return <><section className={'top v-' + t.id}><div className="wrap"><div><p className="say">{titleOf(t, c, e.mode === 'demo')}</p><h1>{looks.length ? <>이렇게 <i>{looks.length}가지</i></> : '맞는 조합이 없습니다'}</h1>
    <div className="row"><span className="plate slim">{c.color} 옷, {c.style}, {won(c.budget)}까지</span><button type="button" className="btn line" onClick={edit}>조건 바꾸기</button></div></div><div className="shot" aria-hidden="true" /></div></section>
    <p className="sr" role="status">{said}</p>
    <div className="wrap looks">
      {!looks.length && <div className="empty"><h2>조건을 하나만 바꿔 볼까요?</h2><p>{tips.length ? '아래 변경은 지금 판매 중인 상품으로 조합이 나오는 것만 골랐습니다.' : source === 'real' ? '등록된 실제 상품이 없습니다. 상품 관리에서 실제 상품을 등록하거나 시연 데이터로 바꿔 주세요.' : '지금 판매 중인 상품이 없습니다. 상품 관리에서 판매 상태를 확인해 주세요.'}</p>
        <div className="row">{tips.map(a => <button key={a.label} type="button" className="btn" onClick={() => again(a.patch)}>{a.label}</button>)}</div></div>}
      {looks.map((l, i) => { const s = inspect(e.products, l, c.budget), more = l.ids.length === 1 && s.ok && swapOptions(e.products, l, 1, c, source).length > 0, q = asks[i]
        return <article key={i} className="look" aria-label={`조합 ${i + 1}`}>
          <div className={`lookpic t-${c.theme} n${s.items.length}${s.items.some(p => p.photo || shotOf(p)) ? ' photo' : ''}`}>{s.items.map(p => <Seen tag="button" key={p.id} id={p.id} onSeen={() => e.logOnce('impression', 'looks', p.id, lookId(l))} type="button" onClick={() => detail(p)} aria-label={`${p.name} 자세히 보기`}><Art p={p} /></Seen>)}<Mark s={source} />{source === 'demo' && <small className="sample">샘플 사진<br />시연용 가격</small>}</div>
          <div className="lookinfo">
            {source === 'demo' && <h2 className="wear">{outfit(c)}에 더할 소품</h2>}
            <div className="sum"><span>상품 {s.items.length}개 총액</span><strong className={s.overBudget ? 'bad' : ''}>{won(s.total)}</strong><span>{s.overBudget ? `예산보다 ${won(s.total - c.budget)} 많습니다` : `예산에서 ${won(c.budget - s.total)} 남습니다`}</span></div>
            {!s.ok && <p className="alert" role="alert">{l.ids.some(away) ? '이번 시연에서 사진으로 보여 주지 않는 상품이 있습니다.' : s.blocked.length || s.missing ? '지금 살 수 없는 상품이 있습니다.' : '가격이 바뀌어 예산을 넘었습니다.'} 상품을 바꾸거나 조합을 다시 만들어 주세요. <button type="button" className="btn line" onClick={() => again()}>조합 다시 만들기</button></p>}
            <ul>{l.ids.map((id, k) => { const p = e.products.find(x => x.id === id), lock = l.locked === id, off = away(id)
              return <li key={id}><div><button type="button" className="name" disabled={!p} onClick={() => p && detail(p)}>{p?.name ?? off?.name ?? '삭제된 상품'}</button><span>{p ? won(p.price) : off ? '이번 시연 목록에 없음' : ''}{p && !sellable(p) ? ', 판매 불가' : ''}</span></div>
                <div className="row">{l.ids.length > 1 && <button type="button" className="btn line" aria-pressed={lock} aria-label={`${p?.name ?? '상품'} 고정`} onClick={() => set(i, { ...l, locked: lock ? null : id })}>{lock ? '고정됨' : '고정'}</button>}
                  <button type="button" className="btn ice" disabled={lock} aria-label={`${p?.name ?? '상품'} 바꾸기`} onClick={() => setSwap({ look: i, at: k })}>바꾸기</button></div></li> })}</ul>
            {q && l.ids.includes(q.toId) && <Ask key={q.id} q={q} done={e.reasons.some(r => r.eventId === q.id)} answer={e.answer} close={() => setAsks(a => ({ ...a, [i]: undefined }))} />}
            {more && <button type="button" className="btn line" onClick={() => setSwap({ look: i, at: 1 })}>남은 예산으로 하나 더하기</button>}
            <div className="why"><h3>이렇게 묶은 이유</h3>{source === 'demo' ? <>{s.items.map(p => <p key={p.id}><b>{p.name}</b> {brief(p, c)}</p>)}<p className="add">{s.items.map(p => `${p.name} ${won(p.price)}`).join(' + ')}{s.items.length > 1 && ` = ${won(s.total)}`}</p><p>가격과 용도는 시연용으로 정한 값입니다.</p></> : reasons(s.items, c).map(r => <p key={r}>{r}</p>)}</div>
            {i === refAt && <figure className="ref"><img src={styleRef.shot.src} alt="빨간 반다나를 머리에 묶은 뒷모습" /><figcaption><b>스타일 참고 이미지</b>추천 상품이 아닌 다른 반다나를 묶은 사진입니다. 묶는 방법만 참고해 주세요.<small><Credit s={styleRef.shot} /></small></figcaption></figure>}
            <button type="button" className="btn wide" disabled={!s.ok} onClick={() => buy(i)}>이 조합 매장에서 사기</button>
          </div></article> })}
      {looks.length > 0 && <p className="hint">{e.store.name || '참여 매장'}의 등록 정보와 팀이 정한 색·스타일 기준으로 묶었습니다. 취향을 예측한 결과가 아닙니다.</p>}
    </div>
    {swap && target && <Sheet title={target.ids[swap.at] ? `${now?.name ?? '상품'} 바꾸기` : '하나 더하기'} close={() => setSwap(null)}>
      {options.length ? <><p>남은 상품을 그대로 두고 {won(c.budget)} 안에서 살 수 있는 상품입니다.</p><ul className="opts">{options.map(p => <Seen tag="li" key={p.id} id={p.id} onSeen={() => e.logOnce('impression', 'swap', p.id)}><button type="button" onClick={() => choose(p)}><Art p={p} /><span><b>{p.name}</b>{won(p.price)}<small>바꾸면 총액 {won(keepSum + p.price)}</small></span></button></Seen>)}</ul></>
        : <div className="empty"><h3>바꿀 수 있는 상품이 없습니다</h3><p>함께 둘 상품의 판매 상태를 확인하거나 예산을 올려 보세요. 고정한 상품을 바꿔도 선택지가 달라집니다.</p><button type="button" className="btn" onClick={edit}>조건 바꾸기</button></div>}
    </Sheet>}</>
}
