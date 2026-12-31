/** 동네 탐색 초안. 자연어 해석기는 외부에서 주입하며 검색 전 사용자가 조건을 확인한다. */
import { neighborhoods, type Dong, type Moves } from "../../../이하은/분홍튤립/랭그래프/src/steps.ts";

export type Order = "사람 많음" | "가까움" | "카페 적음" | "카페 모임";
export type Conditions = { industry: string; km: number; by: Order };
export type Proposal = { industry?: string; km?: number; by?: Order; unsupported?: string[] };
export type Interpret = (text: string, industries: string[]) => Promise<unknown>;
export type Result =
  | { kind: "동의 필요"; message: string }
  | { kind: "해석 실패"; message: string }
  | { kind: "확인 필요"; conditions: Partial<Conditions>; questions: string[]; unsupported: string[] }
  | { kind: "검색 결과"; conditions: Conditions; candidates: { dong: Dong; reason: string }[]; message: string; asof: Moves["asof"] };

const orders: Order[] = ["사람 많음", "가까움", "카페 적음", "카페 모임"];
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** 모델 응답을 신뢰하지 않고 자료에 존재하는 값과 범위를 다시 검사한다. */
function validate(input: unknown, industries: string[]) {
  const v = isObject(input) ? input : {};
  const conditions: Partial<Conditions> = {};
  const questions: string[] = [];
  if (typeof v.industry === "string" && industries.includes(v.industry)) conditions.industry = v.industry;
  else questions.push("목록에서 업종을 선택해 주세요.");
  if (typeof v.km === "number" && Number.isFinite(v.km) && v.km > 0 && v.km <= 100) conditions.km = v.km;
  else questions.push("탐색할 거리를 0km 초과 100km 이하로 알려 주세요.");
  if (typeof v.by === "string" && orders.includes(v.by as Order)) conditions.by = v.by as Order;
  else questions.push("사람이 많은 곳, 가까운 곳, 같은 업종이 적은 곳 또는 모인 곳 중 기준을 골라 주세요.");
  const unsupported = Array.isArray(v.unsupported) ? v.unsupported.filter((x): x is string => typeof x === "string").slice(0, 10) : [];
  return { conditions, questions, unsupported };
}

/** 외부 AI 사용에 동의한 경우에만 자연어를 해석한다. 이 단계에서는 검색하지 않는다. */
export async function propose(text: string, consent: boolean, industries: string[], interpret: Interpret): Promise<Result> {
  if (!consent) return { kind: "동의 필요", message: "외부 AI 전송에 동의하지 않았어요. 조건을 직접 선택해 주세요." };
  try {
    return { kind: "확인 필요", ...validate(await interpret(text, industries), industries) };
  } catch {
    return { kind: "해석 실패", message: "조건을 읽지 못했어요. 조건을 직접 선택해 주세요." };
  }
}

/** 사용자가 조건을 확인한 후에만 실행한다. 부족한 후보를 채우려고 조건을 완화하지 않는다. */
export async function search(conditions: unknown, confirmed: boolean, load: (industry: string) => Promise<Moves>): Promise<Result> {
  if (!confirmed) return { kind: "확인 필요", conditions: {}, questions: ["검색 조건을 확인해 주세요."], unsupported: [] };
  if (!isObject(conditions) || typeof conditions.industry !== "string") return { kind: "확인 필요", conditions: {}, questions: ["업종을 선택해 주세요."], unsupported: [] };
  let data: Moves;
  try { data = await load(conditions.industry); }
  catch { return { kind: "해석 실패", message: "동네 자료를 읽지 못했어요. 잠시 뒤 다시 시도해 주세요." }; }
  const checked = validate(conditions, data.industries);
  if (checked.questions.length) return { kind: "확인 필요", ...checked };
  const c = checked.conditions as Conditions;
  const list = neighborhoods(data.dongs, { ...c, origin: data.origin });
  const candidates = list.map((dong) => {
    const count = dong.sub_counts[c.industry];
    const detail = c.by === "가까움" ? `거리 ${dong.dist_km}km` : c.by === "사람 많음" ? `방문인구 자료값 ${dong.visit_pop}` : `같은 업종 점포 ${count ?? 0}곳`;
    return { dong, reason: `${c.by} 기준: ${detail}` };
  });
  return { kind: "검색 결과", conditions: c, candidates, asof: data.asof,
    message: `${list.length < 3 ? `조건에 맞는 동네는 ${list.length}곳이에요. 거리나 기준을 바꾸어 다시 검색할 수 있어요. ` : ""}재개발이 있거나 여부를 모르는 동네는 제외했어요. 거리는 중동5구역 기준이며, 장사가 잘될 곳을 예측한 결과는 아니에요.` };
}
