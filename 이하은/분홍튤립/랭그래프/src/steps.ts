// 한 차례에 하는 일. AI와 DB는 밖에서 넣어 줍니다(Deps).
import { MOVE_WARNING, NO_RULING, type Card, type DOCUMENTS, type PHONES } from "./content.ts";
import type { CheckScreen } from "./check.ts";
import { fromPaper, otherProject, PAPER_READ, type Sheet, type Sort, type Turn } from "./core.ts";

export type Dong = { dong_code: string; dong_name: string; dist_km: number; visit_pop: number | null; sub_counts: Record<string, number>; redev_overlap: boolean | null; lat?: number | null; lng?: number | null };
export type Pick = Dong & { map?: string };
/** 상담 때 보여 줄 한 장 */
export type Handout = { facts: Facts; links: { case_no: string; court: string; url: string }[]; tel: string };
export type Facts = { 다툼: string; 상대방: string; "보상 단계": string; "사업 종류": string; 권리: string };
export type Ruling = { case_no: string; court: string; url: string; quote: string; same: string[]; different: string[] };
export type Found = { similar: Ruling[]; opposite: Ruling | null; ask: { field: string; question: string }[]; reviewed?: boolean };
export type Deps = {
  readPaper: (data: string, mime: string) => Promise<Record<string, { value: string; sure: boolean; alt?: string }>>;
  rulings: (facts: Facts, consent: { words: boolean }) => Promise<Found>; // words: 판례 뜻 검색에 AI를 써도 되는지
  moves: (industry: string) => Promise<Moves>;
  today?: () => string; // YYYY-MM-DD. 빠지면 한국 날짜
  log?: (step: string, reason: string) => void; // 빠지면 console.error
};
export type Moves = { dongs: Dong[]; industries: string[]; origin: string; asof: { store: string; visit: string | null } };
export type AnyScreen =
  | { kind: "긴급"; title: string; body: string; tel: string; back?: string } // back: 전화 안내를 본 뒤 돌아갈 탭
  | { kind: "질문"; id: string; left: number; why?: string }
  | { kind: "종이 확인"; blurry: string[]; clash: { cell: string; before: string; now: string }[]; choices?: Record<string, string[]>; project?: string }
  | { kind: "한 장"; card: Card }
  | { kind: "내 정리"; rows: { cell: string; v?: string; s?: string; other?: string }[]; extra: { cell: string; v?: string; s?: string; other?: string }[]; filled: number; total: number }
  | { kind: "서류"; items: typeof DOCUMENTS; check: { cell: string; hint?: string }[]; note: string }
  | { kind: "업종 질문"; options: string[] }
  | { kind: "안내"; message: string }
  | { kind: "전화"; items: typeof PHONES }
  | { kind: "동네"; warning: string; list: Pick[]; industry: string; note: string }
  | CheckScreen
  | { kind: "판례 질문"; id: string }
  | { kind: "판례 보류"; message: string; tel: string }
  | { kind: "판례 확인"; facts: Facts }
  | { kind: "판례 없음"; message: string; tel: string; handout: Handout }
  | { kind: "판례"; similar: Ruling[]; opposite: Ruling | null; handout: Handout };

/** 어느 단계에서 왜 실패했는지만 남깁니다. 오류 문구에는 읽은 내용이 섞일 수 있어 적지 않습니다. */
function failed(d: Deps, step: string, e: unknown) {
  const { name, code, message } = (e ?? {}) as { name?: string; code?: string; message?: string };
  const status = /^Gemini \d{3}$/.test(message ?? "") ? message! : [name, code].filter(Boolean).join(" ") || "알 수 없음";
  (d.log ?? ((s, r) => console.error(`[분홍튤립] ${s} 실패: ${r}`)))(step, status);
}

export async function readPaper(t: Turn, d: Deps): Promise<{ turn?: Turn; notice?: string }> {
  if (t.event.type !== "종이") return {};
  if (!t.consent.photo) return { notice: "동의하지 않으셔서 사진을 AI에 보내지 않았어요." };
  try {
    const turn = fromPaper(t, await d.readPaper(t.event.data, t.event.mime));
    if (!turn) return { notice: "종이에서 읽은 것이 없어요. 다시 찍거나 단추로 답해 주세요." };
    // 사업 이름만 읽힌 종이는 확인 화면이 없어 알림으로 알려 줍니다.
    const project = otherProject(turn.sheet);
    return { turn, ...(project && !turn.asked.includes(PAPER_READ) && { notice: `종이에 "${project}"(이)라고 적혀 있어요. 어떤 사업인지 조합이나 구청에 문의하세요.` }) };
  } catch (e) {
    failed(d, "종이 읽기", e);
    return { notice: "종이를 읽지 못했어요. 다시 찍거나 단추로 답해 주세요." };
  }
}

export function neighborhoods(dongs: Dong[], o: { km: number; by: Sort; industry: string; origin: string }): Dong[] {
  const count = (d: Dong) => d.sub_counts[o.industry] ?? 0;
  const score = { "사람 많음": (d: Dong) => -d.visit_pop!, "가까움": (d: Dong) => d.dist_km, "카페 적음": count, "카페 모임": (d: Dong) => -count(d) }[o.by];
  return dongs
    // 재개발이 있거나 모르는 동(true, null)은 뺍니다.
    .filter((d) => d.redev_overlap === false && d.dong_code !== o.origin && d.dist_km <= o.km && (o.by !== "사람 많음" || d.visit_pop !== null))
    .sort((a, b) => score(a) - score(b) || a.dist_km - b.dist_km)
    .slice(0, 3);
}

const hold = (what: string): AnyScreen => ({ kind: "판례 보류", message: `${what}에 따라 판결이 정반대가 될 수 있어요. 먼저 확인해 주세요.`, tel: "132" });

/** 판례 1단계: 빠진 칸을 묻고 다섯 칸을 확인받습니다. 확인받았으면 화면 없이 facts만 넘깁니다. */
export function prepare(t: Turn): { screen?: AnyScreen; facts?: Facts } {
  const v = (cell: string) => t.sheet[cell]?.v;
  const ask = (id: string) => ({ screen: { kind: "판례 질문" as const, id } });
  // 새 종이와 다른 값이 있으면 어느 쪽인지 먼저 고릅니다.
  if (t.sheet["보낸 사람"]?.other) return ask("보낸 사람");
  if (!v("요구")) return ask("요구");
  if (!v("재결서·소장")) return ask("재결서·소장");
  if (v("재결서·소장") === "모르겠어요") return { screen: hold("재결서나 소장을 받았는지") };
  if (v("재결서·소장") === "받았어요") {
    if (!v("받은 서류")) return ask("받은 서류");
    if (v("받은 서류") === "모르겠어요") return { screen: hold("받은 것이 재결서인지 소장인지") };
  }
  if (!v("공탁")) return ask("공탁");
  if (v("공탁") === "모르겠어요") return { screen: hold("보상금이 공탁됐는지") };

  const facts: Facts = {
    다툼: v("요구") === "가게 비우기" ? "비우기" : v("요구") === "보상 금액" ? "보상 금액·휴업·폐업" : v("요구")!,
    상대방: v("보낸 사람") === "조합" ? "사업시행자(조합 등)" : v("보낸 사람") === "건물주" ? "건물주" : "모름",
    "보상 단계": v("공탁") === "맡겼대요" ? "공탁됨" : v("재결서·소장") === "받았어요" && v("받은 서류") === "재결서" ? "재결 뒤 지급 전" : v("보상 이야기") === "아직이요" ? "협의 전" : v("보상 이야기") === "이야기가 있어요" ? "협의 중" : "모름",
    "사업 종류": v("사업 종류") === "재개발" || v("사업 종류") === "재건축" ? v("사업 종류")! : "모름",
    권리: v("권리") === "빌렸어요" ? "빌려서 장사" : v("권리") === "내 건물이에요" ? "소유" : "모름",
  };
  if (t.event.type !== "열기" || t.event.tab !== "판례" || !t.event.confirmed) return { screen: { kind: "판례 확인", facts } };
  return { facts };
}

/** 판례 2단계: 찾아서 보여 줍니다. 뜻 검색에만 AI를 씁니다. */
export async function findRulings(t: Turn, facts: Facts, d: Deps): Promise<AnyScreen> {
  try {
    const found = await d.rulings(facts, t.consent);
    if (found.ask.length) {
      // 판례 칸 이름을 사건표 칸으로 바꿉니다. 이미 답한 칸이면 되묻지 않고 멈춥니다.
      const field = found.ask[0].field;
      const id = ({ 상대방: "보낸 사람", "보상 단계": "보상 이야기", 다툼: "요구" } as Record<string, string>)[field] ?? field;
      return t.sheet[id] ? hold(id) : { kind: "판례 질문", id };
    }
    const shown = found.similar.length ? [...found.similar, ...(found.opposite ? [found.opposite] : [])] : [];
    const handout: Handout = { facts, links: shown.map(({ case_no, court, url }) => ({ case_no, court, url })), tel: "132" };
    if (!found.similar.length) return { kind: "판례 없음", message: found.reviewed ? "비슷한 판례를 찾지 못했어요." : NO_RULING, tel: "132", handout };
    return { kind: "판례", similar: found.similar, opposite: found.opposite, handout };
  } catch (e) {
    failed(d, "판례 검색", e);
    return { kind: "판례 보류", message: "지금은 판례를 찾지 못했어요.", tel: "132" };
  }
}

// 네이버부동산 주소의 위치 값: (좌표 + 200) × 1천만을 62진법으로 적습니다. (차현우 land.ts와 같은 방식)
const code = (x: number) => {
  const digits = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
  let s = "";
  for (let n = Math.round((x + 200) * 1e7); n > 0; n = Math.floor(n / 62)) s = digits[n % 62] + s;
  return s;
};
/** 그 동 위치의 상가(D02) 월세(B2) 매물 지도 */
const withMap = (d: Dong): Pick => ({ ...d, map: d.lat != null && d.lng != null ? `https://fin.land.naver.com/map?center=${code(d.lng)}-${code(d.lat)}&zoom=15&tradeTypes=B2&realEstateTypes=D02` : undefined });

const moveNote = (m: Moves) => `재개발 구역이 있거나 아직 모르는 동은 뺐어요. 방문인구 ${m.asof.visit ?? "기준월 모름"}, 점포 ${m.asof.store} 기준. 거리는 중동5구역에서 잰 것이에요. 장사가 잘될 곳을 예측한 것은 아니에요.`;

export async function move(t: Turn, d: Deps): Promise<AnyScreen> {
  const e = t.event;
  // 업종을 답하면 동네 화면의 처음 값(2km, 사람 많음)으로 보여 줍니다.
  const { km, by } = e.type === "열기" && e.tab === "동네" ? e : { km: 2, by: "사람 많음" as const };
  const industry = t.sheet["업종"]?.v ?? "";
  try {
    const m = await d.moves(industry);
    // 목록에 없는 업종으로 세면 모든 동이 0곳으로 보입니다.
    if (!m.industries.includes(industry)) return { kind: "업종 질문", options: m.industries };
    const list = neighborhoods(m.dongs, { km, by, industry, origin: m.origin }).map(withMap);
    return { kind: "동네", warning: MOVE_WARNING, list, industry, note: moveNote(m) };
  } catch (e) {
    failed(d, "동네 자료", e);
    return { kind: "안내", message: "지금은 동네 자료를 읽지 못했어요. 잠시 뒤 다시 눌러 주세요." };
  }
}
