import { FIELDS, type Extraction, type FieldKey, type Paper } from "./extract.ts";
import industries from "../data/industries.json" with { type: "json" };
import { stopReasons, type Input } from "./rules.ts";

export type Doc = { name: string; source: "AI" | "기기" | "예시"; model: string | null; extraction: Extraction; papers?: Paper[] };
export type Edit = { field: FieldKey; from: string; to: string; reason: string };
/** 어느 규칙 버전으로 나온 결과인지 남기는 기록 */
export type Past = { rules: string; date: string; noticeDate: string; sample: boolean; results: { title: string; verdict: string }[] };
export type Saved = {
  step: number;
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

/** 화면마다 꼭 답해야 하는 칸 */
export function required(step: number, i: Input): (keyof Input)[] {
  if (step === 1) return ["projectType", "tenure"];
  if (step === 2) return ["industry", "startDate", "takeover", "registered", ...(i.registered === "예" ? (["regDate"] as const) : []), "operating"];
  if (step === 3) return ["permit", "buildingUse", "unlicensed", ...(i.unlicensed === "예" ? (["old1989"] as const) : [])];
  return [];
}
export const DATES: Record<number, (keyof Input)[]> = { 2: ["startDate", "regDate"], 3: ["permitDate"] };

/** 위쪽 단계 이름이나 뒤로 가기로 바로 열 수 있는 화면인지. 빠진 답이 있으면 그 화면까지만 열립니다. */
export function canOpen(s: Saved, step: number): boolean {
  const i = s.input;
  if (step <= 1) return true;
  const gap = (k: number) => required(k, i).some((x) => !i[x] && !i.unknown?.includes(x)) || (DATES[k] ?? []).some((x) => i[x] && badDate(i[x] as string));
  if (gap(1)) return false;
  if (stopReasons(i).length) return step === 6;
  if ([2, 3].some((k) => k < step && gap(k))) return false;
  return step <= 4 || s.approved || (step === 5 && (s.docs.length > 0 || s.step === 5));
}

/** 거리 자료가 중동5구역 기준이라, 문서의 구역이 중동5인지 봅니다. */
export const HOME_ZONE = "중동5구역";
/** 중동5를 처음 지정하려고 낸 주민공람의 공고일. 근거: 이하은/길잡이/공람공고일_확보기록.md */
export const HOME_NOTICE = { date: "2021-08-27", label: "2021년 8월 27일", no: "해운대구 공고 제2021-1162호" };
export const isHomeZone = (name: string) => /중동제?5(?!\d)/.test(name.replace(/\s/g, ""));

export const initial: Saved = {
  step: 0,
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

/** 거주 화면(4번)을 빼기 전에 저장한 기록을 새 화면 번호로 옮깁니다. 거주 답은 지워서 한 번만 옮겨집니다. */
export function dropHome(s: Saved): Saved {
  if (!("livesIn" in s.input)) return s;
  const { livesIn, liveUse, converted, moveInDate, liveStart, moveTo, ...input } = s.input as Input & Record<string, unknown>;
  return { ...s, step: s.step > 4 ? s.step - 1 : s.step, input: input as Input };
}

export function load(): Saved | null {
  if (isDemo()) return demo;
  try {
    const old = JSON.parse(localStorage.getItem(KEY) ?? "null");
    const s = old?.input ? dropHome(old) : old;
    const ok = (d: Doc) => d?.extraction && FIELDS.every((k) => d.extraction[k]);
    return s && typeof s.step === "number" && s.input && Array.isArray(s.docs) && s.docs.every(ok) && Array.isArray(s.edits) && Array.isArray(s.checked) ? { ...initial, ...s, past: Array.isArray(s.past) ? s.past : [], input: { ...initial.input, ...s.input, ...(s.input.projectType === "재건축" ? { projectType: "기타" } : {}), permitNeed: permitNeedOf(s.input.industry) } } : null;
  } catch {
    return null;
  }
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
