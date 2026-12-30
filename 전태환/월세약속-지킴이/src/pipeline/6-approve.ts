import type { ActionId, Draft } from "./5-draft";
/* 6단계 승인과 기록: 정해 둔 세 가지 일만 할 수 있고, 사람이 승인해야 실행된다. 승인한 글이 바뀌면 다시 승인해야 한다. */
export const ALLOWED: Record<ActionId, string> = { message: "확인 문자 복사", paper: "변경 계약서 복사", report: "정정 신고 내용 복사" };
export interface Log { at: string; id: ActionId; what: string; edited: boolean; from: number[] }
export async function approve(d: Draft, text: string, by: "person", run: (t: string) => Promise<void>): Promise<Log> {
  if (by !== "person" || !ALLOWED[d.id]) throw new Error("승인하지 않은 일이에요."); await run(text);
  return { at: new Date().toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" }), id: d.id, what: ALLOWED[d.id], edited: text !== d.text, from: d.from };
}
