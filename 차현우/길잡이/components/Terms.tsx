import { termsIn } from "@/lib/terms";

export default function Terms({ text }: { text: string }) {
  const list = termsIn(text);
  if (!list.length) return null;
  return (
    <details>
      <summary>어려운 말 풀이 {list.length}개</summary>
      <ul>{list.map((t) => <li key={t.term}><strong>{t.term}</strong>: {t.easy}. {t.know} <small className="small">근거: {t.law}</small></li>)}</ul>
      <p className="small">쉬운 설명은 참고용이며, 원문이 기준입니다. 사람 확인 전입니다.</p>
    </details>
  );
}
