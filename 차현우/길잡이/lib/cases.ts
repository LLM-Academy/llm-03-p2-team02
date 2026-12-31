import type { Answers } from "./talk.ts";

/** 판례 DB의 사건표 한 줄 가운데 화면에 쓰는 칸 */
export type Case = {
  case_no: string; court: string; decided_on: string; url: string; reviewed: boolean;
  issue: string; project: string; right: string; favors: string; result: string; status: string; quote: string; caution: string; opposite: string;
};
export type Picked = { similar: Case[]; opposite: Case | null };

/** 비우기 판결을 고릅니다. 고르는 일은 휴대폰 안에서 하고 답은 서버로 보내지 않습니다. 결론이 갈리는 답을 모르면 고르지 않고 까닭을 돌려줍니다. */
export function pickCases(a: Answers, rows: Case[]): Picked | string {
  if (a.project !== "재개발") return "재개발이 맞는지 먼저 알아보세요. 사업 종류에 따라 결론이 달라요.";
  if (a.right !== "빌렸어요") return "지금은 가게를 빌린 분의 판례만 찾아 드려요.";
  if (a.sender !== "조합") return "지금은 조합이 비우라고 할 때의 판례만 찾아 드려요.";
  if (a.ruling !== "받았어요" && a.ruling !== "아니에요") return "재결서를 받았는지 먼저 알아보세요. 받기 전과 뒤의 결론이 달라요.";
  const issue = a.ruling === "받았어요" ? "나" : "가";
  // 재건축에는 재개발의 영업보상 규칙이 적용되지 않습니다(2012다62561).
  const usable = rows.filter((r) => r.project !== "재건축");
  const points = (r: Case) => (r.project === "재개발" ? 4 : r.project === "도시환경정비" ? 3 : 0) + (r.right === "빌려서 장사" ? 1 : 0);
  const similar = usable.filter((r) => r.issue.startsWith(issue)).sort((x, y) => points(y) - points(x)).slice(0, 3);
  const top = similar[0];
  const listed: string[] = top?.opposite.match(/\d+[가-힣]+\d+/g) ?? [];
  return { similar, opposite: usable.find((r) => listed.includes(r.case_no) && !similar.includes(r) && r.favors !== top.favors) ?? null };
}

export const sameAs = (r: Case) => [r.project === "재개발" && "재개발", r.right === "빌려서 장사" && "빌려서 장사함"].filter(Boolean).join(", ") || "사업을 하는 쪽과 다툼";
export const unlike = (r: Case) => [r.project !== "재개발" && `사업 종류가 ${r.project}`, r.caution].filter(Boolean).join(". ");
