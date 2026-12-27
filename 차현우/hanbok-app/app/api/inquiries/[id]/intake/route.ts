import { HttpError, storeApi } from "@/lib/api";
import { countAiUse } from "@/lib/ai/limit";
import { getSheet } from "@/lib/inquiry";
import { runIntake } from "@/lib/intake";

export const maxDuration = 60;

/** 상인이 누르면 손님 글을 다시 읽어 주문서와 질문을 새로 만든다. */
export const POST = storeApi(async (_req, id, store) => {
  if (!(await getSheet(id, store.id))) throw new HttpError(404, "문의를 찾을 수 없습니다.");
  await countAiUse(store.id);
  await runIntake(id);
  return { ok: true };
});
