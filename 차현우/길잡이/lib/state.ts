import { FIELDS, type Extraction, type FieldKey, type Paper } from "./extract.ts";
import industries from "../data/industries.json" with { type: "json" };
import type { Sheet } from "./graph/core.ts";
import type { AnyScreen } from "./graph/steps.ts";
import { type Input } from "./rules.ts";

export type Doc = { name: string; source: "AI" | "기기" | "예시"; model: string | null; extraction: Extraction; papers?: Paper[] };
export type Edit = { field: FieldKey; from: string; to: string; reason: string };
/** 어느 규칙 버전으로 나온 결과인지 남기는 기록 */
export type Past = { rules: string; date: string; noticeDate: string; sample: boolean; results: { title: string; verdict: string }[] };
/** 이야기 한 차례가 끝난 모습. 이전을 누르면 하나씩 걷어 냅니다. */
export type Step = { screen: AnyScreen; sheet: Sheet; asked: string[]; blurry: string[]; notice?: string };
export type Saved = {
  /** 지나온 화면. 마지막이 지금 화면입니다. */
  trail: string[];
  /** trail의 "care"마다 하나씩 짝이 되는 이야기 화면 */
  steps: Step[];
  /** 주소 검색으로 본 중동5 안팎. 주소는 저장하지 않습니다. */
  side: "" | "in" | "edge" | "out" | "unknown";
  input: Input;
  zoneName: string;
  stage: string;
  docType: string;
  docs: Doc[];
  edits: Edit[];
  approved: boolean;
  checked: string[];
  past: Past[];
};

/** 같은 규칙 버전의 결과는 새 것으로 바꾸고, 다른 버전의 결과는 지우지 않고 남깁니다. */
export const keepPast = (past: Past[], now: Past) => [...past.filter((x) => x.rules !== now.rules), now];

export const STAGES = ["주민공람", "정비구역 지정", "조합설립인가", "사업시행계획인가", "관리처분계획인가", "이주", "철거·착공", "준공"];

/** 문서에 적힌 단계 이름을 STAGES 가운데 하나로 바꿉니다. 아직 신청·준비 중이거나 모르는 이름이면 빈칸입니다. */
export function stageOf(v: string): string {
  const x = v.replace(/\s/g, "");
  if (/신청|준비|예정|총회|변경/.test(x)) return "";
  const names: [RegExp, string][] = [[/준공|이전고시/, "준공"], [/철거|착공/, "철거·착공"], [/이주/, "이주"], [/관리처분(계획)?인가/, "관리처분계획인가"], [/사업시행(계획)?인가/, "사업시행계획인가"], [/조합설립인가/, "조합설립인가"], [/사업시행|관리처분/, ""], [/공람/, "주민공람"], [/구역지정/, "정비구역 지정"]];
  return names.find(([re]) => re.test(x))?.[1] ?? "";
}

export const permitNeedOf = (industry: string) => (industries.items.find((x) => x.small === industry)?.permit ?? "모름") as Input["permitNeed"];

export const today = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
export const badDate = (d: string) => d < "1950-01-01" || d > today();

/** 거리 자료가 중동5구역 기준이라, 문서의 구역이 중동5인지 봅니다. */
export const HOME_ZONE = "중동5구역";
/** 중동5를 처음 지정하려고 낸 주민공람의 공고일. 근거: 이하은/길잡이/공람공고일_확보기록.md */
export const HOME_NOTICE = { date: "2021-08-27", label: "2021년 8월 27일", no: "해운대구 공고 제2021-1162호" };
export const isHomeZone = (name: string) => /중동제?5(?!\d)/.test(name.replace(/\s/g, ""));

export const initial: Saved = {
  trail: [],
  steps: [],
  side: "",
  input: { projectType: "", tenure: "", industry: "", permitNeed: "모름", startDate: "", takeover: "", registered: "", regDate: "", permit: "", permitDate: "", buildingUse: "", unlicensed: "", old1989: "", operating: "", noticeDate: "", unknown: [] },
  zoneName: "", stage: "", docType: "", docs: [], edits: [], approved: false, checked: [], past: [],
};

/** 단계마다 답한 것을 한 장으로 모읍니다. 답하지 않은 것은 넣지 않습니다. */
export function gather(s: Saved): [string, string][] {
  const i = s.input;
  const join = (...x: (string | false | undefined)[]) => x.filter(Boolean).join(", ");
  const rows: [string, string][] = [
    ["사업", join(i.projectType === "모름" ? "사업 종류 모름" : i.projectType, s.zoneName, s.stage)],
    ["가게", join(i.industry, i.startDate && `${i.startDate} 영업 시작`, i.takeover === "예" && "인수·상속받은 가게", i.regDate && `${i.regDate} 사업자등록`, i.operating)],
    ["건물", join(i.permit && `신고증·허가증 ${i.permit}`, i.buildingUse && (i.buildingUse === "모름" ? "건물 용도 모름" : `건물 용도 ${i.buildingUse}`), i.unlicensed === "예" && "무허가이거나 허가 없이 용도 변경")],
    ["문서", s.docs.map((d) => d.name).join(", ") || (s.approved ? "직접 적음" : "")],
    ["공람 공고일", i.noticeDate ? i.noticeDate + (s.docs.some((d) => d.source === "예시") ? " (시연용 가상 날짜)" : "") : s.approved ? "모름" : ""],
  ];
  return rows.filter(([, v]) => v);
}

const KEY = "giljabi:v1";

/** 발표용 주소(/?demo)입니다. 가상 가게의 답을 채워 첫 화면부터 열고, 이 브라우저에 저장된 기록은 읽지도 바꾸지도 않습니다. */
export const isDemo = () => typeof location !== "undefined" && new URLSearchParams(location.search).has("demo");
export const demo: Saved = { ...initial, input: { ...initial.input, projectType: "재개발", tenure: "임차", industry: "카페", permitNeed: permitNeedOf("카페"), startDate: "2015-03-02", takeover: "아니오", registered: "예", regDate: "2015-03-02", operating: "영업 중", permit: "있음", permitDate: "2015-03-02", buildingUse: "상가용", unlicensed: "아니오" } };

export function load(): Saved | null {
  if (isDemo()) return demo;
  try {
    return revive(JSON.parse(localStorage.getItem(KEY) ?? "null"));
  } catch {
    return null;
  }
}

const isStep = (x: any) => !!x?.screen?.kind && !!x.sheet && typeof x.sheet === "object" && Array.isArray(x.asked) && Array.isArray(x.blurry) && Object.values(x.sheet).every((c: any) => typeof c?.v === "string" && ["들음", "확인", "알아볼 것"].includes(c.s));
/** 이야기 화면과 지나온 길의 짝이 맞지 않으면 이야기만 비웁니다. 예전의 "글로 시작하기" 화면은 없어졌습니다. */
function story(s: any): Pick<Saved, "trail" | "steps"> {
  const trail: string[] = Array.isArray(s.trail) ? s.trail.filter((x: unknown) => typeof x === "string" && x !== "say") : [];
  const steps: Step[] = Array.isArray(s.steps) ? s.steps : [];
  if (steps.length === trail.filter((x) => x === "care").length && steps.every(isStep)) {
    // 이제 묻지 않는 "사업 종류"의 화면과 답을 예전 기록에서 뺍니다.
    const gone = steps.map((x) => /"(?:id|cell)":"사업 종류"/.test(JSON.stringify(x.screen)));
    let k = -1;
    return {
      trail: trail.filter((x) => (x === "care" ? !gone[++k] : x !== "fix:사업 종류")),
      steps: steps.filter((_, n) => !gone[n]).map(({ sheet: { "사업 종류": _, ...sheet }, ...x }) => ({ ...x, sheet })),
    };
  }
  return { trail: trail.filter((x) => !/^(care|words|photo|fix:)/.test(x)), steps: [] };
}

/** 저장된 기록을 지금 모양으로 바꿉니다. 화면 번호(step)를 쓰던 예전 기록은 trail이 없어 비어 있는 채로 돌려줍니다. */
export function revive(s: any): Saved | null {
  const ok = (d: Doc) => d?.extraction && FIELDS.every((k) => d.extraction[k]);
  if (!(s?.input && Array.isArray(s.docs) && s.docs.every(ok) && Array.isArray(s.edits) && Array.isArray(s.checked))) return null;
  const { step, ...rest } = s;
  return { ...initial, ...rest, ...story(s), past: Array.isArray(s.past) ? s.past : [], input: { ...initial.input, ...s.input, ...(s.input.projectType === "재건축" ? { projectType: "기타" } : {}), permitNeed: permitNeedOf(s.input.industry) } };
}
// 저장 공간이 막힌 브라우저에서도 앱은 계속 쓸 수 있어야 하므로 실패를 넘깁니다.
export function save(s: Saved) {
  if (isDemo()) return;
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
}
export function clear() {
  if (isDemo()) return;
  try { localStorage.removeItem(KEY); } catch {}
}
