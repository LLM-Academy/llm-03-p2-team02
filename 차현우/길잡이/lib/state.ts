import type { Extraction, FieldKey } from "./extract";
import type { Input } from "./rules";

export type Doc = { name: string; source: "AI" | "예시"; model: string | null; extraction: Extraction };
export type Edit = { field: FieldKey; from: string; to: string; reason: string };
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
};

export const STAGES = ["정비구역 지정", "조합설립인가", "사업시행계획인가", "관리처분계획인가", "이주", "철거·착공", "준공"];

export const initial: Saved = {
  step: 0,
  input: { projectType: "", tenure: "", industry: "", permitNeed: "모름", startDate: "", registered: "", regDate: "", permit: "", permitDate: "", buildingUse: "", unlicensed: "", operating: "", livesIn: "", moveInDate: "", liveStart: "", noticeDate: "" },
  zoneName: "", stage: "", docType: "", docs: [], edits: [], approved: false, checked: [],
};

const KEY = "giljabi:v1";

export function load(): Saved | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return s && typeof s.step === "number" && s.input && Array.isArray(s.docs) && Array.isArray(s.edits) && Array.isArray(s.checked) ? { ...initial, ...s, input: { ...initial.input, ...s.input } } : null;
  } catch {
    return null;
  }
}
// 저장 공간이 막힌 브라우저에서도 앱은 계속 쓸 수 있어야 하므로 실패를 넘깁니다.
export function save(s: Saved) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
}
export function clear() {
  try { localStorage.removeItem(KEY); } catch {}
}
