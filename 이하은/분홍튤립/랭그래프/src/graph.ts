// LangGraph로 잇는 곳. 무엇을 누를 때마다 한 번 돕니다. checkpointer는 없습니다(사건표는 브라우저가 가집니다).
import { END, START, StateGraph, StateSchema } from "@langchain/langgraph";
import * as z from "zod";
import { agentNodes, type AgentState } from "./agent.ts";
import { apply, type Sheet, type Turn } from "./core.ts";
import { hear, read, render, type AnyScreen, type Deps } from "./steps.ts";

const State = new StateSchema({
  turn: z.custom<Turn>(),
  notice: z.custom<string>().optional(),
  screen: z.custom<AnyScreen>().optional(),
  agent: z.custom<AgentState>().optional(),
});
type S = typeof State.State;

// 들어온 입력에 따라: AI가 듣거나 읽거나, 바로 사건표에 반영합니다.
const input = ({ turn }: S) => (turn.event.type === "말" || turn.event.type === "동네 상담" ? "듣기" : turn.event.type === "종이" ? "읽기" : "반영");

// 사건표가 정리된 뒤 갈 곳. 코드가 정합니다.
const branch = ({ turn: { event: e, sheet, asked } }: S) => {
  // 재결서·소장을 받았으면 동네보다 132 안내가 먼저입니다.
  if (e.type === "동네 상담") return sheet["재결서·소장"]?.v === "받았어요" && !asked.includes("긴급") ? "질문흐름" : "동네에이전트";
  const tab = e.type === "열기" || e.type === "답" ? e.tab : undefined;
  return tab === "판례" ? "판례" : tab === "동네" ? "옮길동네" : tab === "오늘" ? "오늘의한장" : tab ? "보따리" : "질문흐름";
};

// ① 동네 상담만 AI가 도구를 부르며 되풀이합니다. 횟수는 코드가 막습니다(agent.ts).
const next = ({ agent }: S) => (agent?.call ? "동네도구" : END);

// 다툼이 보이면 ②를 권합니다. 보상을 받는지는 판정하지 않습니다.
const dispute = (s: Sheet) => (!!s["요구"] && s["요구"].v !== "그 밖") || s["재결서·소장"]?.v === "받았어요" || !!s["기한"];

export function buildGraph(d: Deps) {
  const guide = agentNodes(d);
  const screen = async ({ turn }: S) => {
    const r = await render(turn, d);
    return { screen: r.screen, turn: { ...turn, asked: r.asked } };
  };
  const places = ["질문흐름", "오늘의한장", "옮길동네", "판례", "보따리"] as const;
  const g = new StateGraph(State)
    .addNode("듣기", ({ turn }: S) => hear(turn, d))
    .addNode("읽기", ({ turn }: S) => read(turn, d))
    .addNode("반영", ({ turn }: S) => ({ turn: apply(turn) }))
    .addNode("질문흐름", screen)
    .addNode("오늘의한장", screen)
    .addNode("옮길동네", screen)
    .addNode("판례", screen)
    .addNode("보따리", screen)
    .addNode("동네에이전트", guide.think)
    .addNode("동네도구", guide.search)
    .addConditionalEdges(START, input, ["듣기", "읽기", "반영"])
    .addEdge("듣기", "반영")
    .addEdge("읽기", "반영")
    .addConditionalEdges("반영", branch, [...places, "동네에이전트"])
    .addConditionalEdges("동네에이전트", next, ["동네도구", END])
    .addEdge("동네도구", "동네에이전트");
  for (const place of places) g.addEdge(place, END);
  return g.compile();
}

/** 앱 서버가 부르는 곳 하나. 돌려준 sheet, asked, blurry는 다음 차례에 다시 보내 주세요. */
export function createRunTurn(d: Deps) {
  const graph = buildGraph(d);
  return async (turn: Turn) => {
    const out = await graph.invoke({ turn });
    const t = out.turn as Turn;
    const screen = out.screen as AnyScreen;
    const suggest: "판례" | "동네" | undefined = screen.kind.startsWith("판례") ? (screen.kind === "판례" || screen.kind === "판례 없음" ? "동네" : undefined) : dispute(t.sheet) ? "판례" : undefined;
    return { screen, suggest, sheet: t.sheet, asked: t.asked, blurry: t.blurry, notice: out.notice as string | undefined };
  };
}
