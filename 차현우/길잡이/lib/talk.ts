import type { Dong } from "./recommend.ts";

/** "말로 시작해 한 장으로 끝나는 화면"(전태환 합친화면 설계)의 1번: AI 없이 단추만으로 끝까지 가는 뼈대. */
export type Answers = Record<string, string>;
export type Cell = { key: string; name: string; ask: string; why?: string; options?: string[]; type?: "date" | "text" };

const DUNNO = "모르겠어요";

/** 내 정리에 나오는 열두 칸 */
export const CELLS: Cell[] = [
  { key: "sender", name: "보낸 사람", ask: "누가 연락했어요?", options: ["조합", "건물주", DUNNO] },
  { key: "demand", name: "요구", ask: "무엇을 해 달라고 했어요?", options: ["가게 비우기", "서류 내기", DUNNO] },
  { key: "sentOn", name: "보낸 날", ask: "종이를 언제 보냈어요?", why: "종이 아래쪽에 적힌 날짜를 봐 주세요.", type: "date" },
  { key: "due", name: "기한", ask: "언제까지 하라고 했어요?", why: "종이에 적힌 날짜를 봐 주세요.", type: "date" },
  { key: "ruling", name: "재결서·소장", ask: "혹시 재결서나 소장을 받으셨어요?", why: "다툴 수 있는 기한이 있어 먼저 여쭤봐요.", options: ["받았어요", "아니에요", DUNNO] },
  { key: "project", name: "사업 종류", ask: "우리 구역은 재개발이 맞나요?", why: "확실하지 않으면 모르겠어요를 눌러 주세요.", options: ["재개발", DUNNO] },
  { key: "right", name: "권리", ask: "가게는 빌려서 하고 계세요?", options: ["빌렸어요", "내 건물이에요", DUNNO] },
  { key: "opened", name: "연 방법", ask: "가게를 직접 차리셨어요?", options: ["직접 차렸어요", "넘겨받았어요", DUNNO] },
  { key: "open", name: "지금 영업", ask: "지금도 가게 문을 여세요?", options: ["영업 중이에요", "쉬고 있어요", "문을 닫았어요"] },
  { key: "use", name: "건물 용도", ask: "서류에 상가로 되어 있나요?", why: "건축물대장에 적혀 있어요.", options: ["상가예요", "주택이에요", DUNNO] },
  { key: "years", name: "영업 기간", ask: "여기서 얼마나 장사하셨어요?", why: "“약 11년”처럼 적으셔도 돼요.", type: "text" },
  { key: "pay", name: "보상 이야기", ask: "보상 이야기가 있었나요?", options: ["아직이요", "이야기 중이에요", DUNNO] },
];
/** 열두 칸에는 없지만, 다음에 가져올 서류를 고르려고 묻습니다. */
const PAPER: Cell = { key: "paper", name: "받은 종이", ask: "받으신 종이가 있으세요?", why: "누가 언제 보냈는지 볼 수 있어요.", options: ["있어요", "없어요", DUNNO] };

export const cell = (key: string) => [...CELLS, PAPER].find((c) => c.key === key);
/** 급한 것부터 묻는 순서 */
const ORDER = ["ruling", "project", "right", "sender", "paper", "pay", "opened", "open", "use"];

export const left = (a: Answers) => ORDER.filter((k) => !a[k]).length;
export const nextAsk = (a: Answers) => ORDER.find((k) => !a[k]) ?? "today";
export const status = (v?: string) => (!v ? "" : v === DUNNO ? "알아볼 것" : "확인");
export const show = (v: string) => v.replace(/^(\d{4})-0?(\d+)-0?(\d+)$/, "$1년 $2월 $3일");

/** 답을 적고 다음 화면을 고릅니다. 새로 바뀐 칸이 맨 뒤로 갑니다. 내 정리에서 고친 것이면 그리로 돌아갑니다. */
export function answer(a: Answers, key: string, value: string, editing: boolean): { a: Answers; at: string } {
  const { [key]: _, ...rest } = a;
  const b = { ...rest, [key]: value };
  if (key === "ruling" && value === "받았어요") return { a: b, at: "urgent" };
  if (editing) return { a: b, at: "all" };
  return { a: b, at: key === "paper" && value === "있어요" ? "dates" : nextAsk(b) };
}

export type Today = { stop: string; act: string; say?: { title: string; text: string }; bring: { name: string; why: string } };

/** 오늘의 한 장. 문구는 모두 사람 확인 전 예시입니다. (추가)라고 적은 두 경우는 설계에 없어 더했습니다. */
export function today(a: Answers): Today {
  const bring = a.paper === "있어요"
    ? { name: "사업자등록증", why: "언제부터 장사했는지 볼 수 있어요" }
    : { name: a.sender === "건물주" ? "건물주가 보낸 종이" : "조합에서 온 종이", why: "누가 언제 보냈는지 볼 수 있어요" };
  const alone = "혼자 정해서 비우거나 버티지 마세요.";
  const call = "전화해서 이렇게 말하세요", send = "이렇게 보내세요";
  if (a.ruling === "받았어요") return { stop: alone, act: "받은 날을 적고, 오늘 132에 전화하세요.", say: { title: call, text: "재결서나 소장을 받았어요. 언제까지 무엇을 해야 하나요?" }, bring };
  if (a.ruling !== "아니에요") return { stop: alone, act: "재결서나 소장이 왔는지 조합에 물어보세요.", say: { title: send, text: "저에게 재결서나 소장을 보내셨나요? 보낸 날도 알려 주세요." }, bring };
  if (a.right === "내 건물이에요") return { stop: "내용을 모르는 종이에 서명하지 마세요.", act: "내 가게인 경우를 132에 먼저 물어보세요.", say: { title: call, text: `${a.project === "재개발" ? "재개발" : "정비사업"} 구역에 제 가게가 있어요. 무엇부터 챙겨야 하나요?` }, bring };
  // (추가) 재개발이 아니면 보상 규칙이 달라 "보상이 끝나기 전" 문구를 쓰지 않습니다.
  if (a.project !== "재개발") return { stop: alone, act: "우리 구역이 재개발이 맞는지 조합에 물어보세요.", say: { title: send, text: "우리 구역이 재개발 구역이 맞나요? 무슨 사업인지 글로 알려 주세요." }, bring };
  // (추가)
  if (a.right !== "빌렸어요") return { stop: alone, act: "임대차계약서가 있는지 찾아보세요.", bring: { name: "임대차계약서", why: "빌린 가게인지 볼 수 있어요" } };
  return { stop: "보상 이야기가 끝나기 전에 서둘러 비우지 마세요.", act: "보상이 어디까지 왔는지 조합에 글로 물어보세요.", say: { title: send, text: "보상이 어디까지 왔는지, 언제까지 비워야 하는지 글로 알려 주세요." }, bring };
}

export const SORTS = { visitors: "사람 많음", near: "가까움", few: "같은 가게 적음", many: "같은 가게 모임" };
export type Sort = keyof typeof SORTS;

/** 옮길 동네. 점수를 매기지 않고 고른 숫자 하나로만 줄을 세웁니다. 재개발 구역이 있거나 아직 모르는 동은 뺍니다. */
export function places(dongs: Dong[], home: string, km: number, sort: Sort, industry: string) {
  const by = { visitors: (d: Dong) => -(d.visit_pop ?? -1), near: (d: Dong) => d.dist_km, few: (d: Dong) => d.sub_counts[industry] ?? 0, many: (d: Dong) => -(d.sub_counts[industry] ?? 0) }[sort];
  return dongs.filter((d) => d.dong_code !== home && d.dist_km <= km && d.redev_overlap === false).sort((x, y) => by(x) - by(y) || x.dist_km - y.dist_km).slice(0, 3);
}

export type Doc = { name: string; why: string; link?: { name: string; url: string } };
const DOCS: Doc[] = [
  { name: "임대차계약서", why: "없으면 중개사무소에 사본 부탁" },
  { name: "사업자등록증", why: "잃어버렸으면 증명을 떼요", link: { name: "떼기", url: "https://www.gov.kr/mw/AA020InfoCappView.do?CappBizCD=12100000016" } },
  { name: "영업신고증", why: "음식점만. 구청에 물어보기" },
  { name: "부가세 신고 자료", why: "언제부터 장사했는지 보여 줘요", link: { name: "홈택스", url: "https://www.hometax.go.kr/" } },
  { name: "건축물대장", why: "건물 용도가 적혀 있어요", link: { name: "떼기", url: "https://www.gov.kr/mw/AA020InfoCappView.do?CappBizCD=15000000098" } },
];
/** 내 건물이면 임대차계약서가 없습니다. */
export const docs = (a: Answers) => DOCS.filter((d) => d.name !== "임대차계약서" || a.right !== "내 건물이에요");

const FIND: Record<string, string> = {
  ruling: "조합에 물어보세요. 등기로 온 종이가 있는지도 찾아보세요.", project: "조합이나 구청에 물어보세요.", right: "임대차계약서가 있는지 찾아보세요.",
  sender: "연락 온 종이나 문자의 이름을 보세요.", demand: "받은 종이를 다시 보거나 보낸 곳에 물어보세요.", sentOn: "종이 아래쪽 날짜를 보세요.", due: "보낸 곳에 글로 물어보세요.",
  opened: "가게를 열 때 쓴 계약서를 찾아보세요.", use: "건축물대장에 적혀 있어요.", years: "사업자등록증의 개업일을 보세요.", pay: "조합에 글로 물어보세요.",
};
/** 모르겠다고 답한 칸과 알아볼 곳 */
export const unknowns = (a: Answers) => CELLS.filter((x) => a[x.key] === DUNNO).map((x) => ({ name: x.name, find: FIND[x.key] }));
