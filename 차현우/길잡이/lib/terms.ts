import data from "../data/terms.json" with { type: "json" };

export type Term = { term: string; also?: string[]; easy: string; know: string; law: string };

/** 원문에 나온 말 가운데 용어표에 있는 것만 고릅니다. 표에 없는 말은 풀지 않습니다. */
export function termsIn(text: string): Term[] {
  const s = text.replace(/\s/g, "");
  return (data.items as Term[]).filter((t) => {
    // 다른 단계의 공람은 구역을 정하기 전의 공람이 아니라서 이 뜻으로 풀지 않습니다.
    if (t.term === "주민공람 공고일" && /관리처분|사업시행|변경/.test(s)) return false;
    return [t.term, ...(t.also ?? [])].some((x) => s.includes(x.replace(/\s/g, "")));
  });
}
