// 이하은 님의 `이하은/분홍튤립/랭그래프/src`를 사이트용으로 복사해 고친 것입니다. 원본은 그대로 둡니다.
// 한 차례에 하는 일. AI와 DB는 밖에서 넣어 줍니다(Deps).
import { noFit, pickCases, type Case, type Got } from "../cases.ts";
import { DOCUMENTS, MOVE_WARNING, NO_RULING, PHONES } from "./content.ts";
import { apply, card, fromAnswer, fromSpeech, merge, PAPER_READ, show, type Screen, type Sheet, type Turn } from "./core.ts";

export type Dong = { dong_code: string; dong_name: string; lat: number; lng: number; dist_km: number; visit_pop: number | null; sub_counts: Record<string, number>; redev_overlap: boolean | null };
export type Deps = {
  listen: (text: string) => Promise<Record<string, { value: string; quote: string }>>;
  readPaper: (data: string, mime: string) => Promise<Record<string, { value: string; sure: boolean }>>;
  /** 사람이 확인한 비우기 판결 목록 */
  rulings: () => Promise<Case[]>;
  moves: (industry: string) => Promise<Moves>;
};
export type Moves = { dongs: Dong[]; industries: string[]; origin: string; asof: { store: string; visit: string | null } };
export type AnyScreen =
  | Screen
  | { kind: "내 정리"; sheet: Sheet }
  | { kind: "서류"; items: string[]; check: string[] }
  | { kind: "업종 질문"; options: string[] }
  | { kind: "안내"; message: string }
  | { kind: "전화"; items: typeof PHONES }
  | { kind: "동네"; warning: string; list: Dong[]; industry: string; note: string }
  | { kind: "판례 질문"; id: string }
  | { kind: "판례 보류"; message: string; tel: string }
  | { kind: "판례 없음"; message: string; tel: string }
  | { kind: "판례"; similar: Case[]; opposite: Case | null };

export async function hear(t: Turn, d: Deps): Promise<{ turn: Turn; notice?: string }> {
  if (t.event.type !== "말") return { turn: t };
  if (!t.consent.words) return { turn: t, notice: "동의하지 않으셔서 글을 AI에 보내지 않았어요. 단추로 답해 주세요." };
  try {
    const heard = fromSpeech(t.event.text, await d.listen(t.event.text));
    return { turn: { ...t, sheet: merge(t.sheet, heard) } };
  } catch {
    return { turn: t, notice: "글을 이해하지 못했어요. 단추로 답해 주세요." };
  }
}

const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v);

export async function read(t: Turn, d: Deps): Promise<{ turn: Turn; notice?: string }> {
  if (t.event.type !== "종이") return { turn: t };
  if (!t.consent.photo) return { turn: t, notice: "동의하지 않으셔서 사진을 AI에 보내지 않았어요." };
  try {
    const values: Sheet = {};
    const blurry: string[] = [];
    for (const [cell, r] of Object.entries(await d.readPaper(t.event.data, t.event.mime))) {
      // 종이에서 읽는 것은 세 가지뿐입니다.
      if (!["보낸 사람", "기한", "보낸 날"].includes(cell) || !fromAnswer(cell, r.value)[cell]) continue;
      values[cell] = { v: r.value, s: "들음" };
      // 흐리거나, 날짜 칸인데 날짜가 아니면 꼭 확인받습니다.
      if (!r.sure || (cell !== "보낸 사람" && !isDate(r.value))) blurry.push(cell);
    }
    if (!Object.keys(values).length) return { turn: t, notice: "종이에서 읽은 것이 없어요. 다시 찍거나 직접 적어 주세요." };
    return { turn: { ...t, sheet: merge(t.sheet, values), blurry, asked: [...t.asked, PAPER_READ] } };
  } catch {
    return { turn: t, notice: "종이를 읽지 못했어요. 다시 찍거나 직접 적어 주세요." };
  }
}

export function neighborhoods(dongs: Dong[], o: { km: number; by: "사람 많음" | "가까움" | "같은 가게 적음" | "같은 가게 모임"; industry: string; origin: string }): Dong[] {
  const count = (d: Dong) => d.sub_counts[o.industry] ?? 0;
  const score = { "사람 많음": (d: Dong) => -d.visit_pop!, "가까움": (d: Dong) => d.dist_km, "같은 가게 적음": count, "같은 가게 모임": (d: Dong) => -count(d) }[o.by];
  return dongs
    // 재개발이 있거나 모르는 동(true, null)은 뺍니다.
    .filter((d) => d.redev_overlap === false && d.dong_code !== o.origin && d.dist_km <= o.km && (o.by !== "사람 많음" || d.visit_pop !== null))
    .sort((a, b) => score(a) - score(b) || a.dist_km - b.dist_km)
    .slice(0, 3);
}

/** 판례를 찾기 전에 확인하는 칸. AI가 듣기만 한 값은 다시 묻습니다. */
const GATE = ["권리", "요구", "사업 종류", "보낸 사람", "재결서·소장", "공탁"];
const NOT_YET: Record<string, [string, string]> = {
  권리: ["빌렸어요", noFit({ projectType: "", tenure: "소유" })],
  요구: ["가게 비우기", "지금은 가게를 비우라고 할 때의 판례만 있어요."],
  "사업 종류": ["재개발", noFit({ projectType: "모름", tenure: "" })],
  "보낸 사람": ["조합", "지금은 조합이 비우라고 할 때의 판례만 찾아 드려요."],
};

export async function ruling(t: Turn, d: Deps): Promise<AnyScreen> {
  const sure = (cell: string) => (t.sheet[cell]?.s === "들음" ? "" : (t.sheet[cell]?.v ?? ""));
  const hold = (message: string): AnyScreen => ({ kind: "판례 보류", message, tel: "132" });
  for (const id of GATE) {
    // 재결서가 없다고 해도 공탁 이야기를 들었으면 꼭 묻습니다. 공탁 앞뒤의 결론이 반대입니다.
    if (id === "공탁" && sure("재결서·소장") !== "받았어요" && !t.sheet["공탁"]) continue;
    if (!sure(id)) return { kind: "판례 질문", id };
    if (NOT_YET[id] && sure(id) !== NOT_YET[id][0]) return hold(NOT_YET[id][1]);
  }
  const deposit = sure("공탁") === "맡겼대요" ? "받았어요" : sure("공탁");
  const got = deposit ? "받았어요" : sure("재결서·소장");
  try {
    const found = pickCases(got as Got, deposit as Got, await d.rulings());
    if (typeof found === "string") return hold(found);
    return found.similar.length ? { kind: "판례", ...found } : { kind: "판례 없음", message: NO_RULING, tel: "132" };
  } catch {
    return hold("지금은 판례를 가져오지 못했어요.");
  }
}

/** 사건표가 정리된 뒤 보여 줄 화면 하나를 고릅니다. */
export async function render(t: Turn, d: Deps): Promise<{ screen: AnyScreen; asked: string[] }> {
  const e = t.event;
  const done = (screen: AnyScreen) => ({ screen, asked: t.asked });
  if (e.type === "답" && e.tab === "판례") return done(await ruling(t, d));
  if (e.type === "답" && e.tab === "내 정리") return done({ kind: "내 정리", sheet: t.sheet });
  // 업종을 답하면 동네 화면의 처음 값(2km, 사람 많음)으로 보여 줍니다.
  if (e.type === "답" && e.tab === "동네") return done(await move(t, d, 2, "사람 많음"));
  if (e.type !== "열기") return show(t);
  if (e.tab === "동네") return done(await move(t, d, e.km, e.by));
  if (e.tab === "오늘") return done({ kind: "한 장", card: card(t.sheet, t.asked) });
  if (e.tab === "내 정리") return done({ kind: "내 정리", sheet: t.sheet });
  if (e.tab === "서류") return done({ kind: "서류", items: DOCUMENTS, check: Object.keys(t.sheet).filter((c) => t.sheet[c]!.s === "알아볼 것") });
  if (e.tab === "전화") return done({ kind: "전화", items: PHONES });
  return done(await ruling(t, d));
}

async function move(t: Turn, d: Deps, km: number, by: "사람 많음" | "가까움" | "같은 가게 적음" | "같은 가게 모임"): Promise<AnyScreen> {
  const industry = t.sheet["업종"]?.v ?? "";
  try {
    const m = await d.moves(industry);
    // 목록에 없는 업종으로 세면 모든 동이 0곳으로 보입니다.
    if (!m.industries.includes(industry)) return { kind: "업종 질문", options: m.industries };
    const list = neighborhoods(m.dongs, { km, by, industry, origin: m.origin });
    const asof = `방문인구 ${m.asof.visit ?? "기준월 모름"}, 점포 ${m.asof.store} 기준.`;
    return { kind: "동네", warning: MOVE_WARNING, list, industry, note: `재개발 구역이 있거나 아직 모르는 동은 뺐어요. ${asof} 거리는 중동5구역에서 잰 것이에요. 장사가 잘될 곳을 예측한 것은 아니에요.` };
  } catch {
    return { kind: "안내", message: "지금은 동네 자료를 읽지 못했어요. 잠시 뒤 다시 눌러 주세요." };
  }
}

export { apply };
