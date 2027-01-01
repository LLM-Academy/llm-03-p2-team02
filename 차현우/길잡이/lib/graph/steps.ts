// 이하은 님의 `이하은/분홍튤립/랭그래프/src`(2027-01-01 판)를 사이트용으로 복사해 고친 것입니다. 원본은 그대로 둡니다.
// 한 차례에 하는 일. AI와 DB는 밖에서 넣어 줍니다(Deps).
import { noFit, pickCases, type Case } from "../cases.ts";
import { MOVE_WARNING, NO_RULING, type Card, type DOCUMENTS, type PHONES } from "./content.ts";
import type { CheckScreen } from "./check.ts";
import { fitsThen, fromPaper, fromSpeech, merge, otherProject, PAPER_READ, sureOnly, type Sheet, type Sort, type Turn, type Want } from "./core.ts";
import { review, type Heard, type Wish } from "./wish.ts";

export type Dong = { dong_code: string; dong_name: string; dist_km: number; visit_pop: number | null; sub_counts: Record<string, number>; redev_overlap: boolean | null; lat?: number | null; lng?: number | null; gu?: string; kids?: number | null; old?: number | null }; // kids: 1km 안 초등학생, old: 65세 이상
/** 상담 때 보여 줄 한 장 */
export type Handout = { facts: Facts; links: { case_no: string; court: string; url: string }[]; tel: string };
export type Facts = { 다툼: string; 상대방: string; "보상 단계": string; "사업 종류": string; 권리: string };
/** 글에서 이번에 들은 값 */
export type Said = { cell: string; v: string; quote: string; before?: string };
export type Deps = {
  listen: (text: string) => Promise<Record<string, { value: string; quote: string }>>;
  wish: (text: string) => Promise<Wish>; // 원하는 동네 한 줄
  readPaper: (data: string, mime: string) => Promise<Record<string, { value: string; sure: boolean; alt?: string }>>;
  rulings: () => Promise<Case[]>; // 사람이 확인한 비우기 판결 목록
  moves: (industry: string) => Promise<Moves>;
  today?: () => string; // YYYY-MM-DD. 빠지면 한국 날짜
  log?: (step: string, reason: string) => void; // 빠지면 console.error
};
export type Moves = { dongs: Dong[]; industries: string[]; origin: string; asof: { store: string; visit: string | null } };
export type AnyScreen =
  | { kind: "긴급"; title: string; body: string; tel: string; back?: string } // back: 전화 안내를 본 뒤 돌아갈 탭
  | { kind: "질문"; id: string; left: number; why?: string }
  | { kind: "말 확인"; rows: Said[] }
  | { kind: "종이 확인"; blurry: string[]; clash: { cell: string; before: string; now: string }[]; choices?: Record<string, string[]>; project?: string }
  | { kind: "한 장"; card: Card }
  | { kind: "내 정리"; rows: { cell: string; v?: string; s?: string; other?: string }[]; extra: { cell: string; v?: string; s?: string; other?: string }[]; filled: number; total: number }
  | { kind: "서류"; items: typeof DOCUMENTS; check: { cell: string; hint?: string }[]; note: string }
  | { kind: "업종 질문"; options: string[] }
  | { kind: "안내"; message: string }
  | { kind: "전화"; items: typeof PHONES }
  | ({ kind: "동네"; warning: string; list: Dong[]; industry: string; note: string } & Want)
  | ({ kind: "동네 확인"; text: string } & Heard)
  | CheckScreen
  | { kind: "판례 질문"; id: string }
  | { kind: "판례 보류"; message: string; tel: string }
  | { kind: "판례 확인"; facts: Facts }
  | { kind: "판례 없음"; message: string; tel: string; handout: Handout }
  | { kind: "판례"; similar: Case[]; opposite: Case | null; handout: Handout };

/** 어느 단계에서 왜 실패했는지만 남깁니다. 오류 문구에는 읽은 내용이 섞일 수 있어 적지 않습니다. */
function failed(d: Deps, step: string, e: unknown) {
  const { name, code, message } = (e ?? {}) as { name?: string; code?: string; message?: string };
  const status = /^Gemini \d{3}$/.test(message ?? "") ? message! : [name, code].filter(Boolean).join(" ") || "알 수 없음";
  (d.log ?? ((s, r) => console.error(`[분홍튤립] ${s} 실패: ${r}`)))(step, status);
}

export async function hear(t: Turn, d: Deps): Promise<{ turn?: Turn; notice?: string; said?: Said[] }> {
  if (t.event.type !== "말") return {};
  if (!t.consent.words) return { notice: "동의하지 않으셔서 글을 AI에 보내지 않았어요. 하나씩 여쭤볼게요." };
  try {
    const heard = await d.listen(t.event.text), next = fromSpeech(t.event.text, heard);
    const sheet = merge(t.sheet, next);
    // 이미 확인한 값과 같은 말은 다시 묻지 않습니다.
    const said = Object.keys(next).flatMap((cell) => (sheet[cell]!.s === "들음" ? [{ cell, v: next[cell]!.v, quote: heard[cell].quote }] : sheet[cell]!.other ? [{ cell, v: next[cell]!.v, quote: heard[cell].quote, before: sheet[cell]!.v }] : []));
    return { turn: { ...t, sheet }, said, ...(!Object.keys(next).length && { notice: "잘 못 알아들었어요. 하나씩 여쭤볼게요." }) };
  } catch (e) {
    failed(d, "글 듣기", e);
    return { notice: "글을 이해하지 못했어요. 하나씩 여쭤볼게요." };
  }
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

/** 원하는 동네 한 줄. 읽은 조건은 사건표에 적지 않고 확인 화면으로만 보냅니다. */
export async function hearWish(t: Turn, d: Deps): Promise<{ screen?: AnyScreen; notice?: string }> {
  if (t.event.type !== "동네 말") return {};
  if (!t.consent.words) return { notice: "동의하지 않으셔서 글을 AI에 보내지 않았어요. 아래에서 골라 주세요." };
  const { text } = t.event;
  try {
    return { screen: { kind: "동네 확인", text, ...review(text, await d.wish(text), t.sheet["업종"]?.v) } };
  } catch (e) {
    failed(d, "동네 글 듣기", e);
    return { notice: "글을 이해하지 못했어요. 아래에서 골라 주세요." };
  }
}

/** 첫 기준으로 줄을 세우고, 값이 같을 때만 두 번째 기준을 봅니다. 그래도 같으면 가까운 곳이 먼저입니다. */
export function neighborhoods(dongs: Dong[], o: Want & { industry: string; origin: string }): Dong[] {
  const count = (d: Dong) => d.sub_counts[o.industry] ?? 0;
  const score: Record<Sort, (d: Dong) => number> = { "사람 많음": (d: Dong) => -d.visit_pop!, "가까움": (d: Dong) => d.dist_km, "같은 가게 적음": count, "같은 가게 모임": (d: Dong) => -count(d), "초등학생 많음": (d: Dong) => -d.kids!, "어르신 많음": (d: Dong) => -d.old! };
  const has: Partial<Record<Sort, (d: Dong) => boolean>> = { "사람 많음": (d) => d.visit_pop !== null, "초등학생 많음": (d) => d.kids != null, "어르신 많음": (d) => d.old != null };
  const keys = o.then ? [o.by, o.then] : [o.by];
  return dongs
    // 재개발이 있거나 모르는 동(true, null)은 뺍니다.
    .filter((d) => d.redev_overlap === false && d.dong_code !== o.origin && d.dist_km <= o.km && keys.every((k) => has[k]?.(d) ?? true))
    .sort((a, b) => keys.reduce((n, k) => n || score[k](a) - score[k](b), 0) || a.dist_km - b.dist_km)
    .slice(0, 3);
}

const hold = (what: string): AnyScreen => ({ kind: "판례 보류", message: `${what}에 따라 판결이 정반대가 될 수 있어요. 먼저 확인해 주세요.`, tel: "132" });

// 지금 판례 목록으로는 답할 수 없는 경우. 앱이 전부터 막던 것을 그대로 둡니다.
const NOT_YET: Record<string, [string, string]> = {
  권리: ["빌렸어요", noFit({ projectType: "", tenure: "소유" })],
  요구: ["가게 비우기", "지금은 가게를 비우라고 할 때의 판례만 있어요."],
  "사업 종류": ["재개발", noFit({ projectType: "모름", tenure: "" })],
  "보낸 사람": ["조합", "지금은 조합이 비우라고 할 때의 판례만 찾아 드려요."],
};

/** 판례 1단계: 빠진 칸을 묻고 확인받습니다. 글이나 종이에서 듣기만 한 값은 다시 묻습니다. 확인받았으면 화면 없이 facts만 넘깁니다. */
export function prepare(t: Turn): { screen?: AnyScreen; facts?: Facts } {
  const sheet = sureOnly(t.sheet);
  const v = (cell: string) => sheet[cell]?.v;
  const ask = (id: string) => ({ screen: { kind: "판례 질문" as const, id } });
  for (const id of ["권리", "요구", "사업 종류", "보낸 사람"]) {
    // 새로 들은 값과 다르면 어느 쪽인지 먼저 고릅니다.
    if (!v(id) || sheet[id]!.other) return ask(id);
    if (v(id) !== NOT_YET[id][0]) return { screen: { kind: "판례 보류", message: NOT_YET[id][1], tel: "132" } };
  }
  const doc = otherProject(t.sheet);
  if (doc) return { screen: { kind: "판례 보류", message: `종이에는 "${doc}"(으)로 적혀 있어요. ${NOT_YET["사업 종류"][1]}`, tel: "132" } };
  if (!v("재결서·소장") || sheet["재결서·소장"]!.other) return ask("재결서·소장");
  if (v("재결서·소장") === "모르겠어요") return { screen: hold("재결서나 소장을 받았는지") };
  if (v("재결서·소장") === "받았어요") {
    if (!v("받은 서류")) return ask("받은 서류");
    if (v("받은 서류") === "모르겠어요") return { screen: hold("받은 것이 재결서인지 소장인지") };
  }
  if (!v("공탁") || sheet["공탁"]!.other) return ask("공탁");
  if (v("공탁") === "모르겠어요") return { screen: hold("보상금이 공탁됐는지") };

  const facts: Facts = {
    다툼: "비우기", 상대방: "사업시행자(조합 등)", "사업 종류": "재개발", 권리: "빌려서 장사",
    "보상 단계": v("공탁") === "맡겼대요" ? "공탁됨" : v("재결서·소장") === "받았어요" && v("받은 서류") === "재결서" ? "재결 뒤 지급 전" : v("보상 이야기") === "아직이요" ? "협의 전" : v("보상 이야기") === "이야기가 있어요" ? "협의 중" : "모름",
  };
  if (t.event.type !== "열기" || t.event.tab !== "판례" || !t.event.confirmed) return { screen: { kind: "판례 확인", facts } };
  return { facts };
}

/** 판례 2단계: 앱의 비교(lib/cases.ts)로 고릅니다. AI와 벡터 검색은 쓰지 않습니다. */
export async function findRulings(t: Turn, facts: Facts, d: Deps): Promise<AnyScreen> {
  try {
    const rows = await d.rulings();
    // 공탁 앞뒤의 결론이 반대이므로, 재결서가 없다고 해도 공탁했으면 공탁 뒤의 판결을 고릅니다.
    const found = pickCases("받았어요", t.sheet["공탁"]!.v === "맡겼대요" ? "받았어요" : "아니에요", rows);
    if (typeof found === "string") return { kind: "판례 보류", message: found, tel: "132" };
    const shown = found.similar.length ? [...found.similar, ...(found.opposite ? [found.opposite] : [])] : [];
    const handout: Handout = { facts, links: shown.map(({ case_no, court, url }) => ({ case_no, court, url })), tel: "132" };
    if (!found.similar.length) return { kind: "판례 없음", message: rows.length ? "비슷한 판례를 찾지 못했어요." : NO_RULING, tel: "132", handout };
    return { kind: "판례", ...found, handout };
  } catch (e) {
    failed(d, "판례 찾기", e);
    return { kind: "판례 보류", message: "지금은 판례를 가져오지 못했어요.", tel: "132" };
  }
}

const moveNote = (m: Moves) => `재개발 구역이 있거나 아직 모르는 동은 뺐어요. 방문인구 ${m.asof.visit ?? "기준월 모름"}, 점포 ${m.asof.store} 기준. 거리는 중동5구역에서 잰 것이에요. 장사가 잘될 곳을 예측한 것은 아니에요.`;

export async function move(t: Turn, d: Deps): Promise<AnyScreen> {
  const e = t.event;
  // 업종을 답하면 동네 화면의 처음 값(2km, 사람 많음)으로 보여 줍니다.
  const { km = 2, by = "사람 많음" as const, then: second }: Partial<Want> = (e.type === "열기" && e.tab === "동네") || e.type === "답" || e.type === "동네 말" ? e : {};
  const then = second && fitsThen(by, second) ? second : undefined;
  const industry = t.sheet["업종"]?.v ?? "";
  try {
    const m = await d.moves(industry);
    // 목록에 없는 업종으로 세면 모든 동이 0곳으로 보입니다.
    if (!m.industries.includes(industry)) return { kind: "업종 질문", options: m.industries };
    const list = neighborhoods(m.dongs, { km, by, then, industry, origin: m.origin });
    return { kind: "동네", warning: MOVE_WARNING, list, industry, note: moveNote(m), km, by, then };
  } catch (e) {
    failed(d, "동네 자료", e);
    return { kind: "안내", message: "지금은 동네 자료를 읽지 못했어요. 잠시 뒤 다시 눌러 주세요." };
  }
}
