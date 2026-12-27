import { after } from "next/server";
import { HttpError } from "./api.ts";
import { one } from "./db/index.ts";
import { runIntake } from "./intake.ts";
import { underLimit } from "./limit.ts";

/** 저장을 먼저 끝내고 뒤에서 AI로 읽는다. 실패해도 글은 남고, 상인 화면에서 다시 정리할 수 있다. */
export const readLater = (id: string) => after(() => runIntake(id).catch((e) => console.error("정리 실패", id, e)));

const MESSAGES_PER_ORDER = 60; // AI가 지난 글을 매번 다시 읽으므로 한 주문의 글 수도 막는다

/** 링크를 가진 사람이 되풀이해 보내 저장 공간과 AI 비용을 늘리는 것을 막는다. */
export async function limitPosts(s: { id: string; store_id: string }) {
  const sent = await one<{ n: number }>("select count(*)::int as n from messages where inquiry_id = $1 and from_customer", [s.id]);
  if (sent!.n >= MESSAGES_PER_ORDER || !(await underLimit(`post:${s.id}`, 20)) || !(await underLimit(`posts:${s.store_id}`, 200))) throw new HttpError(429, "Too many changes today. Please try again tomorrow or contact the shop.");
}
