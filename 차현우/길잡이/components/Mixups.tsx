import { mixupsFor } from "@/lib/mixups";
import type { Input } from "@/lib/rules";

const ORDER = [
  ["협의", "조합과 직접 이야기합니다.", "조합이 보상금을 제시했지만 사장님이 동의하지 않음"],
  ["재결", "토지수용위원회가 보상금과 넘겨줄 날을 정합니다.", "결정문(재결서)을 받음"],
  ["이의신청·행정소송", "그 결정에 동의하지 않아 다툽니다.", "받은 날부터 30일 안에 이의신청, 또는 90일 안에 소송"],
];

export default function Mixups({ where, input }: { where: string; input: Input }) {
  const list = mixupsFor(where, input);
  if (!list.length) return null;
  return (
    <section className="mixups">
      <h3>헷갈리기 쉬운 절차</h3>
      {list.map((m) => (
        <details key={m.n}>
          <summary>&ldquo;{m.wrong}&rdquo;</summary>
          <p>{m.right}</p>
          {(m.n === 8 || m.n === 12) && <ol>{ORDER.map(([name, easy, ex]) => <li key={name}><strong>{name}</strong>: {easy} <small className="small">가상의 예: {ex}</small></li>)}</ol>}
          <p><strong>할 일</strong>: {m.todo}</p>
          <p className="small">근거: {m.law}. 사람 확인 전입니다.</p>
        </details>
      ))}
    </section>
  );
}
