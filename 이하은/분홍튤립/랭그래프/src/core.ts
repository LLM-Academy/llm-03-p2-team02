// 코드가 정하는 부분. AI도 DB도 부르지 않습니다.
/** asked에 남기는 표시: 종이를 읽었고 아직 "다 맞아요"를 누르지 않음 */
export const PAPER_READ = "종이 읽음";
import { CARDS, FREE, OPTIONS, type Card } from "./content.ts";

export type Cell = { v: string; s: "들음" | "확인" | "알아볼 것" };
export type Sheet = Record<string, Cell | undefined>;
export type Chat = { who: "사장님" | "도우미"; text: string };
export type Event =
  | { type: "시작" }
  | { type: "말"; text: string }
  | { type: "종이"; data: string; mime: string }
  | { type: "종이값"; values: Record<string, string> } // 휴대폰에서 읽은 값
  | { type: "종이 확인" }
  | { type: "나중에" } // 종이를 나중에
  | { type: "답"; cell: string; value: string; tab?: "내 정리" | "판례" | "동네" } // tab: 탭 안에서 답하면 그 탭에 남음
  | { type: "열기"; tab: "오늘" | "내 정리" | "서류" | "전화" }
  | { type: "열기"; tab: "동네"; km: number; by: "사람 많음" | "가까움" | "카페 적음" | "카페 모임" }
  | { type: "열기"; tab: "판례"; confirmed?: boolean }
  | { type: "동네 상담"; text: string; history: Chat[] }; // history: 브라우저가 가진 앞 대화
export type Turn = { event: Event; consent: { words: boolean; photo: boolean }; sheet: Sheet; asked: string[]; blurry: string[] };

const ORDER = ["재결서·소장", "사업 종류", "권리", "보낸 사람", "종이", "보상 이야기", "연 방법", "지금 영업", "건물 용도"];
const options = (cell: string): readonly string[] | undefined => (OPTIONS as Record<string, readonly string[]>)[cell];
const isCell = (cell: string) => !!options(cell) || (FREE as readonly string[]).includes(cell);

/** 말에 그대로 있는 인용이 붙고 보기에 맞는 값만 남깁니다. */
export function fromSpeech(text: string, heard: Record<string, { value: string; quote: string }>): Sheet {
  const out: Sheet = {};
  for (const [cell, h] of Object.entries(heard)) {
    if (!h?.value || !h.quote || !text.includes(h.quote) || !isCell(cell)) continue;
    if (h.value === "모르겠어요" || (options(cell) && !options(cell)!.includes(h.value))) continue;
    out[cell] = { v: h.value, s: "들음" };
  }
  return out;
}

export function fromAnswer(cell: string, value: string): Sheet {
  if (!value || !isCell(cell) || (options(cell) && !options(cell)!.includes(value))) return {};
  return { [cell]: { v: value, s: value === "모르겠어요" ? "알아볼 것" : "확인" } };
}

export function merge(sheet: Sheet, next: Sheet): Sheet {
  const out = { ...sheet };
  for (const [cell, c] of Object.entries(next)) if (c && !(c.s === "들음" && out[cell] && out[cell]!.s !== "들음")) out[cell] = c;
  return out;
}

/** 말·종이가 아닌 입력을 사건표에 반영합니다. */
export function apply(t: Turn): Turn {
  const e = t.event;
  if (e.type === "답") {
    const next = fromAnswer(e.cell, e.value);
    if (!next[e.cell]) return t;
    return { ...t, sheet: merge(t.sheet, next), blurry: t.blurry.filter((c) => c !== e.cell) };
  }
  if (e.type === "종이값") {
    const next: Sheet = {};
    for (const [cell, v] of Object.entries(e.values)) if (fromAnswer(cell, v)[cell]) next[cell] = { v, s: "들음" };
    // 휴대폰에서 읽은 날짜는 덜 정확할 수 있어 꼭 확인받습니다.
    if (!Object.keys(next).length) return t;
    return { ...t, sheet: merge(t.sheet, next), blurry: Object.keys(next).filter((c) => c === "보낸 날" || c === "기한"), asked: [...t.asked, PAPER_READ] };
  }
  if (e.type === "종이 확인") {
    if (t.blurry.length || !t.asked.includes(PAPER_READ)) return t;
    const sheet = { ...t.sheet };
    for (const cell of ["보낸 사람", "기한", "보낸 날"]) if (sheet[cell]) sheet[cell] = { v: sheet[cell]!.v, s: "확인" };
    return { ...t, sheet, asked: [...t.asked.filter((a) => a !== PAPER_READ), "종이"] };
  }
  if (e.type === "나중에") return { ...t, blurry: [], asked: [...t.asked.filter((a) => a !== PAPER_READ), "종이"] };
  return t;
}

export function pending(t: Pick<Turn, "sheet" | "asked">): string[] {
  return ORDER.filter((id) => {
    if (t.asked.includes(id)) return false;
    const c = t.sheet[id];
    return !c || (id !== "보낸 사람" && c.s === "들음");
  });
}

export function card(sheet: Sheet, asked: string[] = []): Card {
  const v = (cell: string) => sheet[cell]?.v;
  // AI가 듣기만 한 값으로는 마음 놓는 안내를 내지 않습니다.
  const sure = (cell: string) => (sheet[cell]?.s === "들음" ? undefined : v(cell));
  const id: Card["id"] =
    v("재결서·소장") === "받았어요" ? "받음"
    : sure("재결서·소장") !== "아니에요" ? "모름"
    : v("권리") === "내 건물이에요" ? "내 건물"
    // "서둘러 비우지 마세요"는 조건이 모두 맞을 때만 냅니다.
    : sure("사업 종류") === "재개발" && sure("권리") === "빌렸어요" && !["건물주", "모르겠어요"].includes(v("보낸 사람") ?? "") && !["맡겼대요", "모르겠어요"].includes(v("공탁") ?? "") ? "기본"
    : "물어보기";
  const noPaper = asked.includes("종이") && !sheet["보낸 날"];
  return { ...CARDS[id], bring: noPaper ? "조합에서 온 종이" : "사업자등록증" };
}

export type Screen =
  | { kind: "긴급"; title: string; tel: string }
  | { kind: "질문"; id: string; left: number }
  | { kind: "종이 확인"; blurry: string[] }
  | { kind: "한 장"; card: Card };

/** 질문 흐름의 다음 화면 하나. */
export function show(t: Turn): { screen: Screen; asked: string[] } {
  if (t.sheet["재결서·소장"]?.v === "받았어요" && !t.asked.includes("긴급"))
    return { screen: { kind: "긴급", title: "오늘 안에 132에 전화하세요", tel: "132" }, asked: [...t.asked, "긴급"] };
  if (t.asked.includes(PAPER_READ)) return { screen: { kind: "종이 확인", blurry: t.blurry }, asked: t.asked };
  const left = pending(t);
  return { screen: left.length ? { kind: "질문", id: left[0], left: left.length } : { kind: "한 장", card: card(t.sheet, t.asked) }, asked: t.asked };
}
