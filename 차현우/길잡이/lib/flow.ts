import checklist from "../data/checklist.json" with { type: "json" };
import stages from "../data/stages.json" with { type: "json" };
import { check, holdReasons, stopReasons } from "./rules.ts";
import { badDate, isHomeZone, STAGES, type Saved } from "./state.ts";
import { ZONE_STAGE } from "./zone.ts";

/** 한 화면에 하나씩 묻는 순서입니다. 지금 답에 필요 없는 화면은 건너뜁니다. */
export const QUESTIONS = ["addr", "zone", "project", "paper", "date", "zonename", "stage", "letter", "tenure", "industry", "takeover", "startDate", "registered", "regDate", "operating", "permit", "permitDate", "use", "unlicensed", "old1989", "answers"];

export function applies(id: string, s: Saved): boolean {
  const i = s.input;
  if (id === "zone") return !!s.side;
  if (id === "project") return s.side !== "in";
  if (id === "letter") return s.docs.length === 0;
  if (QUESTIONS.indexOf(id) > QUESTIONS.indexOf("tenure") && id !== "answers" && i.tenure !== "임차") return false;
  if (id === "regDate") return i.registered === "예";
  if (id === "permit") return i.permitNeed !== "불필요";
  if (id === "permitDate") return i.permitNeed !== "불필요" && i.permit === "있음";
  if (id === "old1989") return i.unlicensed === "예";
  return true;
}

export const stops = (s: Saved) => stopReasons(s.input, s.docType, s.zoneName);

/** 다음 화면. 점검할 수 없는 답이 나오면 멈춤 화면으로 보냅니다. */
export function nextScreen(id: string, s: Saved): string {
  if (stops(s).length) return "stop";
  return QUESTIONS.slice(QUESTIONS.indexOf(id) + 1).find((x) => applies(x, s)) ?? "answers";
}

/** 결과를 내기 전에 꼭 답해야 하는데 비어 있는 첫 화면. 다 있으면 빈칸입니다. */
export function firstGap(s: Saved): string {
  const i = s.input;
  const date = (k: "noticeDate" | "startDate" | "regDate") => (i[k] ? !badDate(i[k]) : !!i.unknown?.includes(k));
  const need: Record<string, boolean> = {
    project: !!i.projectType, date: s.approved || date("noticeDate"), tenure: !!i.tenure, industry: !!i.industry, takeover: !!i.takeover,
    startDate: date("startDate"), registered: !!i.registered, regDate: date("regDate"), operating: !!i.operating,
    permit: !!i.permit, permitDate: !i.permitDate || !badDate(i.permitDate), use: !!i.buildingUse, unlicensed: !!i.unlicensed, old1989: !!i.old1989,
  };
  return QUESTIONS.find((k) => need[k] === false && applies(k, s)) ?? "";
}

/** 진행 막대. 질문 뒤의 화면은 남은 자리를 나눠 씁니다. */
export function progress(id: string): number {
  const k = QUESTIONS.indexOf(id === "method" ? "paper" : id);
  if (k >= 0) return (k + 1) / (QUESTIONS.length + 6);
  return ["find", "problem", "zones", "ranks", "dong", "compare", "budget", "listing"].includes(id) ? 0.95 : 0.85;
}

export const SHOW = process.env.NEXT_PUBLIC_SHOW_UNVERIFIED === "1";

/** 답에서 나오는 결과. 질문 화면과 전체 보기가 같은 값을 씁니다. */
export function outcome(s: Saved) {
  const i = s.input;
  const stop = stops(s);
  const results = stop.length ? [] : check(i, SHOW);
  const hold = stop.length ? stop : holdReasons(i);
  const isSample = s.docs.some((d) => d.source === "예시");
  // 중동5는 관리처분계획인가가 고시됐으므로, 문서에 더 앞 단계가 적혀 있어도 지금 단계로 안내합니다. 보상 요건에는 쓰지 않습니다.
  const isHome = !isSample && isHomeZone(s.zoneName);
  const reported = isHome && STAGES.indexOf(s.stage) <= STAGES.indexOf(ZONE_STAGE.name);
  const stage = reported ? ZONE_STAGE.name : s.stage;
  const guide = stages.guides.find((g) => g.stages.includes(stage));
  const moving = !!guide?.stages.includes("관리처분계획인가");
  const papers = [...new Set(s.docs.flatMap((d) => (d.papers ?? []).map((p) => p.name)))];
  const asks = results.filter((r) => r.verdict !== "맞을 수 있음").map((r) => r.ask);
  const items = [...papers.map((name) => "문서:" + name), ...checklist.groups.flatMap((g) => g.items.map((it) => g.when + "|" + it))];
  return { stop, results, hold, isSample, isHome, reported, stage, guide, moving, papers, asks, items };
}
