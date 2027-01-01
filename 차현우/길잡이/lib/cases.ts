import type { Input } from "./rules.ts";

/** 판례 DB의 사건표 한 줄 가운데 화면에 쓰는 칸. 쟁점이 둘인 판결은 두 줄이라 row_no로 구분합니다. */
export type Case = {
  row_no: string; case_no: string; court: string; decided_on: string; url: string; grade: string;
  issue: string; project: string; right: string; opponent: string; favors: string; result: string; status: string; quote: string; caution: string; opposite: string; point: string; who: string;
  /** 사건표가 없는 같은 사건의 앞선 판결. 예전에 저장된 화면에는 없습니다. */
  earlier?: { name: string; url: string }[];
};
/** 사건표 "쟁점" 칸의 첫 글자. 가 보상 전 비우기, 나 공탁 뒤 비우기, 다 건물주의 갱신·권리금, 라 보상 대상, 마 보상 금액, 그 밖 */
export type Issue = "가" | "나" | "다" | "라" | "마" | "그";
/** owner: 내 건물이면 true, 빌렸으면 false, 모르면 비움. vacate: 비우라는 요구를 받음. foe: 답한 상대방, 모르면 비움 */
export type Mine = { issue: Issue; owner?: boolean; vacate?: boolean; foe?: "조합" | "건물주" };
/** same, diff: 내 사정과 견준 말 */
export type Found = Case & { same: string; diff: string };
export type Picked = { similar: Found[]; opposite: Found | null; more: Found[] };
export type Got = "받았어요" | "아니에요" | "모르겠어요" | "";

/** 이미 답한 사업 종류와 가게로 판례를 고를 수 없으면 까닭을 돌려줍니다. 아직 답하지 않았으면 막지 않습니다. */
export function noFit(i: Pick<Input, "projectType" | "tenure">): string {
  if (i.projectType && i.projectType !== "재개발") return "재개발이 맞는지 먼저 알아보세요. 사업 종류에 따라 결론이 달라요.";
  if (i.tenure === "모름") return "빌린 가게인지 내 건물인지 먼저 알아보세요. 어느 쪽인지에 따라 결론이 달라요.";
  return "";
}

/** 조합이 비우라고 할 때 결론이 갈리는 답을 모르면 까닭을 돌려줍니다. */
export function unsure(ruling: Got, deposit: Got): string {
  if (ruling !== "받았어요" && ruling !== "아니에요") return "재결서를 받았는지 먼저 알아보세요. 받기 전과 뒤의 결론이 달라요.";
  if (ruling === "받았어요" && deposit !== "받았어요" && deposit !== "아니에요") return "보상금을 법원에 맡겼는지(공탁) 조합에 먼저 물어보세요. 맡기기 전과 뒤의 결론이 달라요.";
  return "";
}

// 사건표에 섞인 팀 내부 메모("1차선별", "통합표")는 사장님께 보이지 않게 뺍니다.
const plain = (s: string) => s.replace(/\([^)]*1차선별[^)]*\)|[^.]*통합표[^.]*\.?/g, "").trim();
const evict = (issue: string) => /^[가나]/.test(issue);
const landlord = (r: Case) => r.opponent === "건물주";
const owned = (r: Case) => r.right.startsWith("소유");

function usable(r: Case, me: Mine): boolean {
  // 재건축에는 재개발의 영업보상 규칙이 적용되지 않습니다(2012다62561). 권리금과 보증금 판결은 표시하고 보여 줍니다.
  if (evict(r.issue) && r.project === "재건축") return false;
  return !(me.owner && landlord(r));
}
// 집에 사는 사람의 사건과, 가게 세입자에게는 소유자의 참고 판결도 "더 보기" 맨 뒤에만 둡니다. 가까운 판례나 결과가 다른 판례로 고르지 않습니다.
const home = (r: Case) => r.right.includes("거주");
const aside = (r: Case, me: Mine) => home(r) || (r.grade === "참고" && !(me.owner && owned(r)));

function compare(r: Case, me: Mine): Found {
  const foe = landlord(r) ? "건물주와 다툼" : "사업을 하는 쪽과 다툼", sameFoe = landlord(r) === (me.foe === "건물주");
  const same = [
    r.project === "재개발" && "재개발",
    me.owner === false && r.right === "빌려서 장사" && "빌려서 장사함",
    me.owner && owned(r) && "건물 주인",
    me.foe && sameFoe && foe,
  ];
  const diff = [
    home(r) && "가게가 아니라 집에 사는 사람의 사건",
    r.project !== "재개발" && (r.project === "정비사업 아님" ? "재개발이 아닌 일반 상가 사건" : `재개발이 아닌 사건(${r.project || "사업 종류 모름"})`),
    me.owner === false && owned(r) && "건물 주인의 사건",
    me.owner && r.right === "빌려서 장사" && "빌려서 장사한 사람의 사건",
    me.foe && !sameFoe && `이 판결은 ${foe}`,
    plain(r.caution).replace(/\.$/, ""),
  ];
  return { ...r, same: same.filter(Boolean).join(", "), diff: diff.filter(Boolean).join(". ") };
}

/** 쟁점이 같은 판결을 모두 돌려줍니다. 사정이 가까운 3건이 먼저이고 나머지는 more입니다. AI와 벡터 검색은 쓰지 않습니다. */
export function pickCases(me: Mine, rows: Case[]): Picked {
  const all = rows.filter((r) => usable(r, me)), fit = all.filter((r) => !aside(r, me));
  const points = (r: Case) =>
    (r.project === "재개발" ? 4 : r.project === "도시환경정비" ? 3 : 0) + (me.vacate && !evict(me.issue) && r.who.includes("비우") ? 4 : 0) + ((me.owner ? owned(r) : r.right === "빌려서 장사") ? 1 : 0);
  const list = fit.filter((r) => r.issue.startsWith(me.issue)).sort((x, y) => points(y) - points(x));
  const top = list[0];
  // 이 칸의 번호가 반대 결론이 아니라 "함께 볼 판결"인 줄이 있습니다.
  const listed: string[] = !top || top.opposite.includes("함께 볼 판결") ? [] : (top.opposite.match(/\d+[가-힣]+\d+/g) ?? []);
  const group = (r: Case) => r.issue.startsWith(me.issue) || (evict(me.issue) && evict(r.issue));
  const opposite = fit.find((r) => listed.includes(r.case_no) && group(r) && r !== top && r.favors !== top.favors) ?? null;
  const rest = list.filter((r) => r !== opposite);
  const view = (r: Case) => compare(r, me);
  return { similar: rest.slice(0, 3).map(view), opposite: opposite && view(opposite), more: [...rest.slice(3), ...all.filter((r) => aside(r, me) && r.issue.startsWith(me.issue))].map(view) };
}
