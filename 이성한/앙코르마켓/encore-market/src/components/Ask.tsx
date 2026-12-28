import { REASON_IDS, REASONS } from '../logic/reasons'
import type { Reason } from '../types'

export interface Asked { id: string; from: string; to: string; toId: string }
/** 교체 바로 아래에 붙는 선택 질문. 화면을 가리지 않고, 답하지 않아도 모든 버튼을 그대로 쓸 수 있다 */
export function Ask({ q, done, answer, close }: { q: Asked; done: boolean; answer: (id: string, r: Reason) => void; close: () => void }) {
  return <section className="ask" aria-label="바꾼 이유 (선택)">
    {done ? <div className="row"><p role="status">답변을 남겼습니다. 추천이나 가격은 바뀌지 않습니다.</p><button type="button" className="btn line" onClick={close}>닫기</button></div>
      : <><div><b>이전 상품을 바꾼 이유가 있나요?</b><span>{q.from} → {q.to}. 답하지 않아도 됩니다.</span></div>
        <div className="row">{REASON_IDS.map(r => <button key={r} type="button" className="btn line" onClick={() => answer(q.id, r)}>{REASONS[r]}</button>)}<button type="button" className="skip" onClick={close}>건너뛰기</button></div></>}
  </section>
}
