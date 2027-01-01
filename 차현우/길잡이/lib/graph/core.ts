// 이하은 님의 `이하은/분홍튤립/랭그래프/src`(2027-01-01 판)를 사이트용으로 복사해 고친 것입니다. 원본은 그대로 둡니다.
// 코드가 정하는 부분. AI도 DB도 부르지 않습니다.
import industries from "../../data/industries.json" with { type: "json" };
import { datesIn } from "../extract.ts";
import { BRING_WHY, CARDS, FREE, OPTIONS, type Card } from "./content.ts";

/** asked에 남기는 표시: 종이를 읽었고 아직 "다 맞아요"를 누르지 않음 */
export const PAPER_READ = "종이 읽음";
/** 종이에서 읽는 칸은 세 가지뿐입니다. */
export const PAPER_CELLS = ["보낸 사람", "기한", "보낸 날"];
// 재개발이 아닌 사업인지. "소규모재개발"처럼 재개발이 들어 있어도 앞의 네 낱말이 있으면 다른 사업입니다.
// "정비사업"처럼 종류를 알 수 없는 말은 다른 사업으로 치지 않습니다.
const isOther = (name: string) => /재건축|촉진|소규모|가로\s*주택/.test(name) || (!name.includes("재개발") && name !== "모르겠어요" && !/^(도시\s*)?(및\s*주거환경\s*)?정비\s*(사업|구역)?$/.test(name.trim()));
/** 종이나 사건표에 적힌 재개발이 아닌 사업 */
export const otherProject = (sheet: Sheet) => [sheet["문서 사업"]?.v, sheet["문서 사업"]?.other].find((x) => !!x && isOther(x));
/** 기한이 이만큼 남았거나 지났으면 마음 놓는 안내를 내지 않습니다. 7일은 제안이며 팀이 정할 값입니다. */
export const NEAR_DAYS = 7;

/** other: 이미 확인한 값과 다르게 새 종이에서 읽힌 값. 사장님이 고르면 사라집니다. */
export type Cell = { v: string; s: "들음" | "확인" | "알아볼 것"; other?: string; alt?: string }; // alt: 흐린 날짜의 다른 후보
export type Sheet = Record<string, Cell | undefined>;
export const SORTS = ["사람 많음", "가까움", "같은 가게 모임", "같은 가게 적음", "초등학생 많음", "어르신 많음"] as const;
export type Sort = (typeof SORTS)[number];
/** 동네를 찾는 조건. then은 by의 값이 같을 때만 쓰는 두 번째 기준입니다. */
export type Want = { km: number; by: Sort; then?: Sort };
export const MAX_KM = 20;
/** 두 번째 기준으로 쓸 수 있는지. 같은 기준이나 "모인 곳과 적은 곳"처럼 반대인 짝은 안 됩니다. */
export const fitsThen = (by: Sort, then: Sort) => by !== then && !(by.startsWith("같은 가게") && then.startsWith("같은 가게"));
export type Event =
  | { type: "시작" }
  | { type: "말"; text: string }
  | { type: "말 확인"; keep: string[]; drop: string[] } // 글에서 들은 값 가운데 맞는 칸과 아닌 칸
  | { type: "종이"; data: string; mime: string }
  | { type: "종이값"; values: Record<string, string> } // 휴대폰에서 읽은 값
  | { type: "종이 적음"; values: Record<string, string> } // 사장님이 종이를 보고 직접 적은 값
  | { type: "종이 확인" }
  | { type: "나중에" } // 종이를 나중에
  | { type: "답"; cell: string; value: string; tab?: "내 정리" | "판례" | "동네" | "점검"; km?: number; by?: Sort; then?: Sort } // tab: 탭 안에서 답하면 그 탭에 남음. km, by, then: 동네 탭에서 고른 조건
  | { type: "열기"; tab: "오늘" | "내 정리" | "서류" | "전화" | "점검" }
  | ({ type: "동네 말"; text: string } & Want) // 원하는 동네 한 줄. km, by, then은 지금 화면의 조건
  | ({ type: "열기"; tab: "동네" } & Want)
  | { type: "열기"; tab: "판례"; confirmed?: boolean };
export type Turn = { event: Event; consent: { words: boolean; photo: boolean }; sheet: Sheet; asked: string[]; blurry: string[] };

const ORDER = ["재결서·소장", "사업 종류", "권리", "보낸 사람", "종이", "보상 이야기", "공탁", "연 방법", "지금 영업", "건물 용도"];
const DATES = ["보낸 날", "기한", "공람 공고일", "영업 시작일", "등록일", "신고일"];
/** 사건표 값의 최대 길이. 입력 검사(input.ts)도 같은 값을 씁니다. */
export const MAX_VALUE = 60;
const options = (cell: string): readonly string[] | undefined => (Object.hasOwn(OPTIONS, cell) ? (OPTIONS as Record<string, readonly string[]>)[cell] : undefined);
const fits = (cell: string, value: string) => !!value && (options(cell)?.includes(value) ?? (FREE as readonly string[]).includes(cell));
export const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v);
const without = (list: string[], x: string) => list.filter((a) => a !== x);
const withMark = (list: string[], x: string) => [...without(list, x), x];

/** 사장님이 누른 답. 보기에 없는 답과 날짜가 아닌 날짜는 받지 않습니다. */
export function fromAnswer(cell: string, value: string): Sheet {
  // 보낸 사람은 단추에 없으면 직접 써도 받습니다. AI가 읽은 값은 fromPaper에서 보기만 받습니다.
  const written = cell === "보낸 사람" && !!value.trim();
  if ((!written && !fits(cell, value)) || (DATES.includes(cell) && value !== "모르겠어요" && !isDate(value))) return {};
  return { [cell]: { v: value, s: value === "모르겠어요" ? "알아볼 것" : "확인" } };
}

/** 확인한 값은 덮지 않습니다. 새로 읽은 값이 다르면 버리지 않고 other에 함께 둡니다. */
export function merge(sheet: Sheet, next: Sheet): Sheet {
  const out = { ...sheet };
  for (const [cell, c] of Object.entries(next)) {
    if (!c) continue;
    const old = out[cell];
    if (c.s !== "들음" || old?.s !== "확인") out[cell] = c;
    else out[cell] = old.v === c.v ? { v: old.v, s: old.s } : { ...old, other: c.v };
  }
  return out;
}

/** 글에서 듣는 칸. 종이의 사업 이름과 공람 공고일은 글로 받지 않습니다. */
export const SPOKEN = ["재결서·소장", "요구", "보낸 사람", "기한", "보낸 날", "보상 이야기", "공탁", "사업 종류", "권리", "업종", "영업 시작일", "연 방법", "지금 영업", "사업자등록", "신고증", "건물 용도"];
export const INDUSTRIES: string[] = industries.items.map((x) => x.small);

/** 글에 그대로 있는 인용이 붙고 보기에 맞는 값만 "들음"으로 남깁니다. 날짜는 연·월·일을 모두 적었을 때만 받습니다. */
export function fromSpeech(text: string, heard: Record<string, { value: string; quote: string }>): Sheet {
  const out: Sheet = {};
  for (const cell of SPOKEN) {
    const h = Object.hasOwn(heard, cell) ? heard[cell] : undefined;
    if (!h?.value || !h.quote || !text.includes(h.quote) || h.value === "모르겠어요" || !fits(cell, h.value)) continue;
    if (DATES.includes(cell) && !datesIn(h.quote).includes(h.value)) continue;
    if (cell === "업종" && !INDUSTRIES.includes(h.value)) continue;
    out[cell] = { v: h.value, s: "들음" };
  }
  return out;
}

/** 사장님이 아직 맞다고 하지 않은 값을 뺀 사건표. 판례와 점검은 이것만 봅니다. */
export const sureOnly = (sheet: Sheet): Sheet => Object.fromEntries(Object.entries(sheet).filter(([, c]) => c && c.s !== "들음"));

/** 종이에서 읽은 값을 사건표에 "들음"으로 적습니다. 쓸 값이 없으면 undefined. */
export function fromPaper(t: Turn, found: Record<string, { value: string; sure: boolean; alt?: string }>): Turn | undefined {
  const values: Sheet = {};
  const unsure: string[] = [];
  for (const cell of PAPER_CELLS) {
    const r = Object.hasOwn(found, cell) ? found[cell] : undefined;
    // 종이에서 못 알아봤다는 답("모르겠어요")은 값으로 적지 않습니다.
    if (!r || !fits(cell, r.value) || r.value === "모르겠어요") continue;
    values[cell] = { v: r.value.slice(0, MAX_VALUE), s: "들음" };
    if (!r.sure && DATES.includes(cell) && r.alt && isDate(r.alt) && r.alt !== r.value) values[cell]!.alt = r.alt;
    // 흐리거나, 너무 길거나, 날짜 칸인데 날짜가 아니면 꼭 확인받습니다.
    if (!r.sure || r.value.length > MAX_VALUE || (DATES.includes(cell) && !isDate(r.value))) unsure.push(cell);
  }
  // 사업 이름은 재개발이 아닐 때만 적습니다. 점검을 멈추고 마음 놓는 안내를 막는 데만 씁니다.
  const name = Object.hasOwn(found, "문서 사업") ? found["문서 사업"].value.slice(0, MAX_VALUE) : "";
  const project: Sheet = name ? { "문서 사업": { v: name, s: "들음" } } : {};
  const odd: Sheet = otherProject(project) ? project : {};
  if (!Object.keys(values).length) return Object.keys(odd).length ? { ...t, sheet: merge(t.sheet, odd) } : undefined;
  const sheet = merge(t.sheet, { ...values, ...odd });
  // 이번에 다시 읽히지 않은 "들음" 값은 "다 맞아요" 한 번에 넘기지 않고 따로 확인받습니다.
  const stale = PAPER_CELLS.filter((cell) => !values[cell] && sheet[cell]?.s === "들음");
  return { ...t, sheet, blurry: [...unsure, ...stale], asked: withMark(t.asked, PAPER_READ) };
}

/** 확인한 값과 새 종이의 값이 다른 칸 */
export const clashes = (sheet: Sheet) => PAPER_CELLS.flatMap((cell) => (sheet[cell]?.other ? [{ cell, before: sheet[cell]!.v, now: sheet[cell]!.other! }] : []));

/** 단추 답과 종이 확인을 사건표에 반영합니다. */
export function apply(t: Turn): Turn {
  const e = t.event;
  if (e.type === "답") {
    // 종이에서 읽힌 값(v, other)은 날짜 모양이 아니어도 고를 수 있습니다. 그런 기한은 마음 놓는 안내를 막습니다.
    const had = t.sheet[e.cell];
    const fromThePaper = !!e.value && e.value !== "모르겠어요" && (e.value === had?.other || (e.value === had?.v && had.s === "들음"));
    // 직접 쓴 "○○구역 조합"은 조합입니다. 다른 사업의 조합은 쓴 그대로 둡니다.
    const union = e.cell === "보낸 사람" && e.value.trim().endsWith("조합") && !/재건축|촉진|소규모|가로\s*주택/.test(e.value);
    const next: Sheet = fromThePaper ? { [e.cell]: { v: e.value, s: "확인" } } : fromAnswer(e.cell, union ? "조합" : e.value);
    if (!next[e.cell]) return t;
    // 재결서 답을 고쳤다가 다시 "받았어요"로 바꾸면 긴급 안내도 다시 나와야 합니다.
    const asked = e.cell === "재결서·소장" && e.value !== "받았어요" ? without(t.asked, "긴급") : t.asked;
    return { ...t, asked, sheet: merge(t.sheet, next), blurry: without(t.blurry, e.cell) };
  }
  if (e.type === "말 확인") {
    const sheet = { ...t.sheet };
    for (const cell of SPOKEN) {
      const c = sheet[cell], keep = e.keep.includes(cell);
      if (!c || (!keep && !e.drop.includes(cell))) continue;
      if (c.s === "들음") sheet[cell] = keep ? { v: c.v, s: "확인" } : undefined;
      else if (c.other) sheet[cell] = { v: keep ? c.other : c.v, s: c.s };
    }
    for (const cell of Object.keys(sheet)) if (!sheet[cell]) delete sheet[cell];
    return { ...t, sheet, blurry: t.blurry.filter((c) => !e.keep.includes(c)), asked: t.sheet["재결서·소장"]?.v !== sheet["재결서·소장"]?.v ? without(t.asked, "긴급") : t.asked };
  }
  if (e.type === "종이 적음") {
    const next: Sheet = {};
    for (const cell of PAPER_CELLS) if (Object.hasOwn(e.values, cell)) Object.assign(next, fromAnswer(cell, e.values[cell]));
    return { ...t, sheet: merge(t.sheet, next), blurry: [], asked: withMark(without(t.asked, PAPER_READ), "종이") };
  }
  // 휴대폰에서 읽은 날짜는 덜 정확할 수 있어 꼭 확인받습니다.
  if (e.type === "종이값") return fromPaper(t, Object.fromEntries(Object.entries(e.values).map(([cell, value]) => [cell, { value, sure: !DATES.includes(cell) }]))) ?? t;
  if (e.type === "종이 확인") {
    if (t.blurry.length || clashes(t.sheet).length || !t.asked.includes(PAPER_READ)) return t;
    const sheet = { ...t.sheet };
    for (const cell of PAPER_CELLS) if (sheet[cell]?.s === "들음") sheet[cell] = { v: sheet[cell]!.v, s: "확인" };
    return { ...t, sheet, asked: withMark(without(t.asked, PAPER_READ), "종이") };
  }
  if (e.type === "나중에") return { ...t, blurry: [], asked: withMark(without(t.asked, PAPER_READ), "종이") };
  return t;
}

/** 아직 묻지 않았거나, AI가 읽기만 했거나, 두 값이 다른 칸 */
export const pending = (t: Pick<Turn, "sheet" | "asked">): string[] =>
  ORDER.filter((id) => !t.asked.includes(id) && (!t.sheet[id] || t.sheet[id]!.s === "들음" || !!t.sheet[id]!.other));

export type Place = "긴급" | "종이확인" | "다음질문" | "오늘의한장" | "내정리" | "서류" | "전화" | "옮길동네" | "판례준비" | "보상점검";
const TABS = { "오늘": "오늘의한장", "내 정리": "내정리", "서류": "서류", "전화": "전화", "동네": "옮길동네", "판례": "판례준비", "점검": "보상점검" } as const;
export const tabOf = (e: Event) => (e.type === "열기" || e.type === "답" ? e.tab : e.type === "동네 말" ? "동네" as const : undefined);

/** 다음에 갈 노드 하나. 화면을 고르는 곳은 여기 한 곳뿐입니다. */
export function where(t: Turn): Place {
  const tab = tabOf(t.event);
  // 어느 탭에서 답했든 재결서·소장을 받았으면 전화 안내가 먼저입니다. 오늘과 전화 탭은 이미 전화하라고 알려 줍니다.
  if (t.sheet["재결서·소장"]?.v === "받았어요" && !t.asked.includes("긴급") && tab !== "오늘" && tab !== "전화") return "긴급";
  if (tab) return TABS[tab];
  if (t.asked.includes(PAPER_READ)) return "종이확인";
  return pending(t).length ? "다음질문" : "오늘의한장";
}

const near = (date: string, today: string) => !isDate(date) || Date.parse(date) - Date.parse(today) <= NEAR_DAYS * 86_400_000;

/** 오늘의 한 장. today는 YYYY-MM-DD */
export function card(sheet: Sheet, asked: string[], today: string): Card {
  const v = (cell: string) => sheet[cell]?.v;
  // 사장님이 확인했고 새 종이와도 어긋나지 않는 값만 믿습니다.
  const sure = (cell: string) => (sheet[cell]?.s === "확인" && !sheet[cell]!.other ? v(cell) : undefined);
  const deadline = [sheet["기한"]?.v, sheet["기한"]?.other].filter((d) => d !== undefined);
  // "서둘러 비우지 마세요"는 아래가 모두 맞을 때만 냅니다. 하나라도 모르면 132에 묻게 합니다.
  const calm = !otherProject(sheet) && sure("사업 종류") === "재개발" && sure("권리") === "빌렸어요" && sure("보낸 사람") === "조합" && sure("공탁") === "아니에요" && (!sheet["기한"] || (sure("기한") !== undefined && !deadline.some((d) => near(d, today))));
  const id: Card["id"] =
    v("재결서·소장") === "받았어요" ? "받음"
    : sure("재결서·소장") !== "아니에요" ? "모름"
    : v("권리") === "내 건물이에요" ? "내 건물"
    : calm ? "기본"
    : "물어보기";
  const noPaper = asked.includes("종이") && !sheet["보낸 날"];
  const bring = noPaper ? "조합에서 온 종이" : "사업자등록증";
  return { ...CARDS[id], bring, why: BRING_WHY[bring] };
}
