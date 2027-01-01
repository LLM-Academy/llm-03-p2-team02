// 이하은 님의 `이하은/분홍튤립/랭그래프/src`(2027-01-01 판)를 사이트용으로 복사해 고친 것입니다. 원본은 그대로 둡니다.
// 보상점검 탭. 빠진 답을 하나씩 묻고, 다 모이면 앱의 규칙(lib/rules.ts)을 부릅니다. 보상 대상인지는 판정하지 않습니다.
import industries from "../../data/industries.json" with { type: "json" };
import { check, holdReasons, stopReasons, type Input } from "../rules.ts";
import { ASK_OFFICE, CHECK_NOTE } from "./content.ts";
import { isDate, otherProject, sureOnly, type Sheet } from "./core.ts";

export type CheckScreen =
  | { kind: "점검 질문"; id: string; options?: string[] } // options: 업종처럼 보기가 content.ts에 없는 칸
  | { kind: "점검 멈춤"; reasons: string[]; guide?: string; project?: string; tel: string } // project: 종이에서 읽은 다른 사업. 잘못 읽었으면 "문서 사업: 재개발"로 답합니다
  | { kind: "점검"; results: { title: string; label: string; why: string; prep: string[]; ask: string }[]; hold: string[]; note: string; tel: string };

const DATE_CELLS = ["공람 공고일", "영업 시작일", "등록일", "신고일"];

/** 사건표를 규칙이 읽는 모양으로 바꿉니다. 확인하지 않은 값은 빈칸입니다. 자세한 점검 화면도 이것으로 채웁니다. */
export function toInput(all: Sheet, today: string): Input {
  const sheet = sureOnly(all);
  const v = (cell: string) => sheet[cell]?.v ?? "";
  const pick = <T extends string>(cell: string, map: Record<string, T>): T | "" => map[v(cell)] ?? "";
  // 앱과 같이 1950년 전이나 앞날의 날짜는 받지 않습니다.
  const date = (cell: string) => (isDate(v(cell)) && v(cell) >= "1950-01-01" && v(cell) <= today ? v(cell) : "");
  const yn = { "네": "예", "아니에요": "아니오", "모르겠어요": "모름" } as const;
  const permit = industries.items.find((x) => x.small === v("업종"))?.permit;
  return {
    projectType: pick("사업 종류", { "재개발": "재개발", "재건축": "기타", "모르겠어요": "모름" }),
    tenure: pick("권리", { "빌렸어요": "임차", "내 건물이에요": "소유", "모르겠어요": "모름" }),
    industry: v("업종"),
    permitNeed: permit === "필요" || permit === "불필요" ? permit : "모름",
    startDate: date("영업 시작일"),
    takeover: pick("연 방법", { "직접 차렸어요": "아니오", "넘겨받았어요": "예", "모르겠어요": "모름" }),
    registered: pick("사업자등록", { "했어요": "예", "안 했어요": "아니오" }),
    regDate: date("등록일"),
    permit: pick("신고증", { "있어요": "있음", "없어요": "없음", "모르겠어요": "모름" }),
    permitDate: date("신고일"),
    buildingUse: pick("건물 용도", { "상가예요": "상가용", "주택이에요": "주거용", "모르겠어요": "모름" }),
    unlicensed: pick("무허가", yn),
    old1989: pick("1989년 무허가", yn),
    operating: pick("지금 영업", { "영업 중이에요": "영업 중", "쉬고 있어요": "휴업 중", "문을 닫았어요": "폐업" }),
    noticeDate: date("공람 공고일"),
  };
}

export function checkup(all: Sheet, today: string): CheckScreen {
  const sheet = sureOnly(all);
  const v = (cell: string) => sheet[cell]?.v ?? "";
  const date = (cell: string) => isDate(v(cell)) && v(cell) >= "1950-01-01" && v(cell) <= today;
  const input = toInput(all, today);
  // 재결서·소장을 묻기 전에는 멈추지 않습니다.
  const doc = otherProject(all);
  const stop = v("재결서·소장") ? stopReasons(input, doc) : [];
  // 앱의 규칙이 모르는 사업 이름이나 사업 종류를 답하기 전에도 이유를 냅니다.
  if (v("재결서·소장") && doc && !stop.some((r) => r.includes(doc))) stop.unshift(`종이에는 "${doc}"(으)로 적혀 있습니다. 어느 쪽인지 먼저 확인해야 합니다.`);
  // 사업 종류 때문에 멈추면 어디에 물어야 하는지 덧붙입니다.
  const wrongProject = !!doc || (!!input.projectType && input.projectType !== "재개발");
  if (stop.length) return { kind: "점검 멈춤", reasons: stop, ...(wrongProject && { guide: ASK_OFFICE }), ...(doc && { project: doc }), tel: "132" };

  // 묻는 순서. false인 줄은 앞의 답 때문에 필요 없는 질문입니다.
  // 재결서·소장을 먼저 물어야, 받은 사장님에게 점검보다 전화 안내가 앞섭니다.
  const need: [string, boolean][] = [
    ["재결서·소장", true], ["사업 종류", true], ["권리", true], ["공람 공고일", true], ["업종", true], ["연 방법", true], ["영업 시작일", true],
    ["사업자등록", true], ["등록일", input.registered === "예"], ["지금 영업", true],
    ["신고증", input.permitNeed !== "불필요"], ["신고일", input.permitNeed !== "불필요" && input.permit === "있음"],
    ["건물 용도", true], ["무허가", true], ["1989년 무허가", input.unlicensed === "예"],
  ];
  const gap = need.find(([cell, needed]) => needed && (!v(cell) || (DATE_CELLS.includes(cell) && v(cell) !== "모르겠어요" && !date(cell))))?.[0];
  if (gap) return { kind: "점검 질문", id: gap, ...(gap === "업종" && { options: [...industries.items.map((x) => x.small), "모르겠어요"] }) };

  const results = check(input).map(({ title, verdict, why, prep, ask }) => ({ title, label: !verdict ? "조문 대조 전" : verdict === "맞을 수 있음" ? "확인됨" : "더 알아볼 것", why, prep, ask }));
  return { kind: "점검", results, hold: holdReasons(input), note: CHECK_NOTE, tel: "132" };
}
