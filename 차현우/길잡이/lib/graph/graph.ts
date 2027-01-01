// 이하은 님의 `이하은/분홍튤립/랭그래프/src`(2027-01-01 판)를 사이트용으로 복사해 고친 것입니다. 원본은 그대로 둡니다.
// LangGraph로 잇는 곳. 무엇을 누를 때마다 한 번 돕니다. checkpointer는 없습니다(사건표는 브라우저가 가집니다).
// 노드 하나는 일 하나만 합니다. 어디로 갈지는 화살표(input, where, search)만 정합니다.
import { END, START, StateGraph, StateSchema } from "@langchain/langgraph";
import * as z from "zod";
import { checkup } from "./check.ts";
import { apply, card, clashes, otherProject, pending, tabOf, where, type Sheet, type Turn } from "./core.ts";
import { CHECK_HINTS, DOCUMENT_NOTE, DOCUMENTS, PHONES, QUESTION_WHY, SUMMARY_CELLS, URGENT_BODY } from "./content.ts";
import { TurnInput } from "./input.ts";
import { findRulings, hear, hearWish, move, prepare, readPaper, type AnyScreen, type Deps, type Facts, type Said } from "./steps.ts";

const State = new StateSchema({
  turn: z.custom<Turn>(),
  notice: z.custom<string>().optional(),
  facts: z.custom<Facts>().optional(), // 판례준비가 판례검색에 넘기는 다섯 칸
  said: z.custom<Said[]>().optional(), // 듣기가 말확인에 넘기는 값
  screen: z.custom<AnyScreen>().optional(),
});
type S = typeof State.State;
type Out = { turn?: Turn; notice?: string; facts?: Facts; said?: Said[]; screen?: AnyScreen };

const koreaToday = () => new Date(Date.now() + 9 * 3_600_000).toISOString().slice(0, 10);

const choices = (sheet: Sheet) => {
  const found = Object.entries(sheet).flatMap(([cell, c]) => (c?.alt ? [[cell, [c.v, c.alt]]] : []));
  return found.length ? { choices: Object.fromEntries(found) as Record<string, string[]> } : {};
};
const summary = (sheet: Sheet): AnyScreen => {
  const rows = SUMMARY_CELLS.map((cell) => ({ cell, ...sheet[cell] }));
  // 열두 칸 밖의 답(공탁, 점검용 답 등)도 여기서 고칠 수 있어야 합니다.
  const extra = Object.keys(sheet).filter((cell) => !SUMMARY_CELLS.includes(cell) && sheet[cell]).map((cell) => ({ cell, ...sheet[cell] }));
  return { kind: "내 정리", rows, extra, filled: rows.filter((r) => r.v).length, total: rows.length };
};

// 화살표 1: 글과 종이 사진만 AI가 봅니다.
// 정효림 님의 한 줄 동네 찾기는 사건표와 섞이지 않게 따로 듣습니다.
const input = ({ turn }: S) => (turn.event.type === "말" ? "듣기" : turn.event.type === "종이" ? "읽기" : turn.event.type === "동네 말" ? "동네듣기" : "반영");
// 화살표 3: 사장님이 다섯 칸을 확인한 뒤에만 찾습니다.
const search = ({ screen }: S) => (screen ? END : "판례검색");

export function buildGraph(d: Deps) {
  const today = d.today ?? koreaToday;
  return new StateGraph(State)
    .addNode("듣기", ({ turn }: S): Promise<Out> => hear(turn, d))
    .addNode("읽기", ({ turn }: S): Promise<Out> => readPaper(turn, d))
    .addNode("동네듣기", ({ turn }: S): Promise<Out> => hearWish(turn, d))
    .addNode("반영", ({ turn }: S): Out => ({ turn: apply(turn) }))
    .addNode("긴급", ({ turn }: S): Out => ({
      screen: { kind: "긴급", title: "오늘 안에 132에 전화하세요", body: URGENT_BODY, tel: "132", back: tabOf(turn.event) },
      turn: { ...turn, asked: [...turn.asked, "긴급"] },
    }))
    .addNode("말확인", ({ said }: S): Out => ({ screen: { kind: "말 확인", rows: said! } }))
    .addNode("종이확인", ({ turn }: S): Out => ({ screen: { kind: "종이 확인", blurry: turn.blurry, clash: clashes(turn.sheet), ...choices(turn.sheet), ...(otherProject(turn.sheet) && { project: otherProject(turn.sheet) }) } }))
    .addNode("다음질문", ({ turn }: S): Out => ({ screen: { kind: "질문", id: pending(turn)[0], left: pending(turn).length, ...(QUESTION_WHY[pending(turn)[0]] && { why: QUESTION_WHY[pending(turn)[0]] }) } }))
    .addNode("오늘의한장", ({ turn }: S): Out => ({ screen: { kind: "한 장", card: card(turn.sheet, turn.asked, today()) } }))
    .addNode("내정리", ({ turn }: S): Out => ({ screen: summary(turn.sheet) }))
    .addNode("서류", ({ turn }: S): Out => ({ screen: { kind: "서류", items: DOCUMENTS, check: Object.keys(turn.sheet).filter((c) => turn.sheet[c]!.s === "알아볼 것").map((cell) => ({ cell, hint: CHECK_HINTS[cell] })), note: DOCUMENT_NOTE } }))
    .addNode("전화", (): Out => ({ screen: { kind: "전화", items: PHONES } }))
    .addNode("옮길동네", async ({ turn }: S): Promise<Out> => ({ screen: await move(turn, d) }))
    .addNode("보상점검", ({ turn }: S): Out => ({ screen: checkup(turn.sheet, today()) }))
    .addNode("판례준비", ({ turn }: S): Out => prepare(turn))
    .addNode("판례검색", async ({ turn, facts }: S): Promise<Out> => ({ screen: await findRulings(turn, facts!, d) }))
    .addConditionalEdges(START, input, ["듣기", "읽기", "동네듣기", "반영"])
    .addEdge("듣기", "반영")
    .addEdge("읽기", "반영")
    // 조건을 읽었으면 확인 화면에서 멈추고, 못 읽었으면 보던 동네 화면으로 갑니다.
    .addConditionalEdges("동네듣기", ({ screen }: S) => (screen ? END : "반영"), ["반영", END])
    // 화살표 2: 갈 곳은 core.ts의 where가 정합니다. 글에서 들은 값이 있으면 맞는지부터 묻습니다.
    .addConditionalEdges("반영", ({ turn, said }: S) => (said?.length ? "말확인" : where(turn)), ["말확인", "긴급", "종이확인", "다음질문", "오늘의한장", "내정리", "서류", "전화", "옮길동네", "판례준비", "보상점검"])
    .addConditionalEdges("판례준비", search, ["판례검색", END])
    .addEdge("말확인", END)
    .addEdge("긴급", END)
    .addEdge("종이확인", END)
    .addEdge("다음질문", END)
    .addEdge("오늘의한장", END)
    .addEdge("내정리", END)
    .addEdge("서류", END)
    .addEdge("전화", END)
    .addEdge("옮길동네", END)
    .addEdge("보상점검", END)
    .addEdge("판례검색", END)
    .compile();
}

/** 브라우저가 보낸 값의 모양이 맞지 않을 때. 앱 서버는 400으로 답하고, 화면의 사건표는 그대로 두세요. */
export class BadInput extends Error {}

// 다툼이 보이면 ②를 권합니다. 보상을 받는지는 판정하지 않습니다.
const dispute = (s: Sheet) => (!!s["요구"] && s["요구"].v !== "그 밖") || s["재결서·소장"]?.v === "받았어요" || !!s["기한"];

/** 앱 서버가 부르는 곳 하나. 돌려준 sheet, asked, blurry는 다음 차례에 다시 보내 주세요. */
export function createRunTurn(d: Deps) {
  const graph = buildGraph(d);
  return async (body: Turn) => {
    const checked = TurnInput.safeParse(body);
    if (!checked.success) throw new BadInput("입력의 모양이 맞지 않습니다");
    const out = await graph.invoke({ turn: checked.data as Turn });
    const t = out.turn as Turn;
    const screen = out.screen as AnyScreen;
    const seen = screen.kind === "판례" || screen.kind === "판례 없음";
    const suggest: "판례" | "동네" | undefined = seen ? "동네" : !screen.kind.startsWith("판례") && dispute(t.sheet) ? "판례" : undefined;
    return { screen, suggest, sheet: t.sheet, asked: t.asked, blurry: t.blurry, notice: out.notice as string | undefined };
  };
}
