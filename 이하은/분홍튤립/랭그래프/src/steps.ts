// 한 차례에 하는 일. AI와 DB는 밖에서 넣어 줍니다(Deps).
import { DOCUMENTS, MOVE_WARNING, NO_RULING, PHONES } from "./content.ts";
import { apply, card, fromAnswer, fromSpeech, merge, PAPER_READ, show, type Chat, type Screen, type Sheet, type Turn } from "./core.ts";

export type Dong = { dong_code: string; dong_name: string; dist_km: number; visit_pop: number | null; sub_counts: Record<string, number>; redev_overlap: boolean | null; lat?: number | null; lng?: number | null };
export type Pick = Dong & { map?: string };
export type ToolResult = { args: { industry: string; km: number; by: string }; dongs?: { name: string; km: number; visit_pop: number | null; stores: number }[]; error?: string };
export type GuideRequest = { text: string; history: Chat[]; industry: string; industries: string[]; results: ToolResult[] };
/** 상담 AI의 한 걸음: 동네 찾기 도구를 부르거나, 사장님에게 말하기 */
// quote: 업종을 알게 된 사장님 말 그대로. terms: 네이버부동산에서 맞출 조건, 말한 글자 그대로
export type Terms = { 보증금?: string; 월세?: string; 넓이?: string };
export type GuideStep = { find: { industry: string; quote: string; km: number; by: "사람 많음" | "가까움" | "카페 적음" | "카페 모임" } } | { say: string; terms?: Terms };
/** 상담 때 보여 줄 한 장 */
export type Handout = { facts: Facts; links: { case_no: string; court: string; url: string }[]; tel: string };
export type Facts = { 다툼: string; 상대방: string; "보상 단계": string; "사업 종류": string; 권리: string };
export type Ruling = { case_no: string; court: string; url: string; quote: string; same: string[]; different: string[] };
export type Found = { similar: Ruling[]; opposite: Ruling | null; ask: { field: string; question: string }[]; reviewed?: boolean };
export type Deps = {
  listen: (text: string) => Promise<Record<string, { value: string; quote: string }>>;
  readPaper: (data: string, mime: string) => Promise<Record<string, { value: string; sure: boolean }>>;
  rulings: (facts: Facts, consent: { words: boolean }) => Promise<Found>;
  moves: (industry: string) => Promise<Moves>;
  guide?: (request: GuideRequest) => Promise<GuideStep>;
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
  | { kind: "판례 확인"; facts: Facts }
  | { kind: "판례 없음"; message: string; tel: string; handout: Handout }
  | { kind: "판례"; similar: Ruling[]; opposite: Ruling | null; handout: Handout }
  | { kind: "동네 상담"; message: string; list: Pick[]; industry?: string; warning?: string; note?: string; conditions?: Terms };

export async function hear(t: Turn, d: Deps): Promise<{ turn: Turn; notice?: string }> {
  if (t.event.type !== "말" && t.event.type !== "동네 상담") return { turn: t };
  // 동네 상담의 말도 듣습니다(재결서를 받았다는 말을 놓치지 않으려고). 알림은 상담이 따로 냅니다.
  const quiet = t.event.type === "동네 상담";
  if (!t.consent.words) return { turn: t, notice: quiet ? undefined : "동의하지 않으셔서 말을 AI에 보내지 않았어요. 단추로 답해 주세요." };
  try {
    const heard = fromSpeech(t.event.text, await d.listen(t.event.text));
    return { turn: { ...t, sheet: merge(t.sheet, heard) } };
  } catch {
    return { turn: t, notice: quiet ? undefined : "말을 알아듣지 못했어요. 단추로 답해 주세요." };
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

export function neighborhoods(dongs: Dong[], o: { km: number; by: "사람 많음" | "가까움" | "카페 적음" | "카페 모임"; industry: string; origin: string }): Dong[] {
  const count = (d: Dong) => d.sub_counts[o.industry] ?? 0;
  const score = { "사람 많음": (d: Dong) => -d.visit_pop!, "가까움": (d: Dong) => d.dist_km, "카페 적음": count, "카페 모임": (d: Dong) => -count(d) }[o.by];
  return dongs
    // 재개발이 있거나 모르는 동(true, null)은 뺍니다.
    .filter((d) => d.redev_overlap === false && d.dong_code !== o.origin && d.dist_km <= o.km && (o.by !== "사람 많음" || d.visit_pop !== null))
    .sort((a, b) => score(a) - score(b) || a.dist_km - b.dist_km)
    .slice(0, 3);
}

export async function ruling(t: Turn, d: Deps): Promise<AnyScreen> {
  const v = (cell: string) => t.sheet[cell]?.v;
  const hold = (what: string): AnyScreen => ({ kind: "판례 보류", message: `${what}에 따라 판결이 정반대가 될 수 있어요. 먼저 확인해 주세요.`, tel: "132" });
  if (!v("요구")) return { kind: "판례 질문", id: "요구" };
  if (!v("재결서·소장")) return { kind: "판례 질문", id: "재결서·소장" };
  if (v("재결서·소장") === "모르겠어요") return hold("재결서나 소장을 받았는지");
  if (v("재결서·소장") === "받았어요") {
    if (!v("받은 서류")) return { kind: "판례 질문", id: "받은 서류" };
    if (v("받은 서류") === "모르겠어요") return hold("받은 것이 재결서인지 소장인지");
  }
  if (!v("공탁")) return { kind: "판례 질문", id: "공탁" };
  if (v("공탁") === "모르겠어요") return hold("보상금이 공탁됐는지");

  const facts: Facts = {
    다툼: v("요구") === "가게 비우기" ? "비우기" : v("요구") === "보상 금액" ? "보상 금액·휴업·폐업" : v("요구")!,
    상대방: v("보낸 사람") === "조합" ? "사업시행자(조합 등)" : v("보낸 사람") === "건물주" ? "건물주" : "모름",
    "보상 단계": v("공탁") === "맡겼대요" ? "공탁됨" : v("받은 서류") === "재결서" ? "재결 뒤 지급 전" : v("보상 이야기") === "아직이요" ? "협의 전" : v("보상 이야기") === "이야기가 있어요" ? "협의 중" : "모름",
    "사업 종류": v("사업 종류") === "재개발" || v("사업 종류") === "재건축" ? v("사업 종류")! : "모름",
    권리: v("권리") === "빌렸어요" ? "빌려서 장사" : v("권리") === "내 건물이에요" ? "소유" : "모름",
  };
  if (t.event.type !== "열기" || t.event.tab !== "판례" || !t.event.confirmed) return { kind: "판례 확인", facts };
  try {
    const found = await d.rulings(facts, t.consent);
    if (found.ask.length) {
      // 판례 칸 이름을 사건표 칸으로 바꿉니다. 이미 답한 칸이면 되묻지 않고 멈춥니다.
      const field = found.ask[0].field;
      const id = ({ 상대방: "보낸 사람", "보상 단계": "보상 이야기", 다툼: "요구" } as Record<string, string>)[field] ?? field;
      return v(id) ? hold(id) : { kind: "판례 질문", id };
    }
    const shown = found.similar.length ? [...found.similar, ...(found.opposite ? [found.opposite] : [])] : [];
    const handout: Handout = { facts, links: shown.map(({ case_no, court, url }) => ({ case_no, court, url })), tel: "132" };
    if (!found.similar.length) return { kind: "판례 없음", message: found.reviewed ? "비슷한 판례를 찾지 못했어요." : NO_RULING, tel: "132", handout };
    return { kind: "판례", similar: found.similar, opposite: found.opposite, handout };
  } catch {
    return { kind: "판례 보류", message: "지금은 판례를 찾지 못했어요.", tel: "132" };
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

export const moveNote = (m: Moves) => `재개발 구역이 있거나 아직 모르는 동은 뺐어요. 방문인구 ${m.asof.visit ?? "기준월 모름"}, 점포 ${m.asof.store} 기준. 거리는 중동5구역에서 잰 것이에요. 장사가 잘될 곳을 예측한 것은 아니에요.`;

export async function move(t: Turn, d: Deps, km: number, by: "사람 많음" | "가까움" | "카페 적음" | "카페 모임"): Promise<AnyScreen> {
  const industry = t.sheet["업종"]?.v ?? "";
  try {
    const m = await d.moves(industry);
    // 목록에 없는 업종으로 세면 모든 동이 0곳으로 보입니다.
    if (!m.industries.includes(industry)) return { kind: "업종 질문", options: m.industries };
    const list = neighborhoods(m.dongs, { km, by, industry, origin: m.origin });
    return { kind: "동네", warning: MOVE_WARNING, list, industry, note: moveNote(m) };
  } catch {
    return { kind: "안내", message: "지금은 동네 자료를 읽지 못했어요. 잠시 뒤 다시 눌러 주세요." };
  }
}

export { apply };
