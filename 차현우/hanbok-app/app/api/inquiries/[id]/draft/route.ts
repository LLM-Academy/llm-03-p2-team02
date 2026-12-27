import { z } from "zod";
import { HttpError, readJson, storeApi } from "@/lib/api";
import { draftReply } from "@/lib/ai";
import { countAiUse } from "@/lib/ai/limit";
import { one } from "@/lib/db";
import { getSheet } from "@/lib/inquiry";

export const maxDuration = 60;

const Body = z.object({
  answer_ko: z.string().trim().min(2, "답을 적어 주세요.").max(2000, "답은 2,000자까지 쓸 수 있습니다."),
  // AI가 안 될 때 팀이 직접 쓰는 영어 답장
  reply_en: z.string().trim().min(2).max(4000).optional(),
  for_wearer: z.boolean().default(false),
});

/** 답장 초안을 만든다. 승인하기 전에는 손님에게 보이지 않는다. */
export const POST = storeApi(async (req, id, store) => {
  const b = await readJson(req, Body);
  const q = await getSheet(id, store.id);
  if (!q) throw new HttpError(404, "문의를 찾을 수 없습니다.");
  if (!b.reply_en) await countAiUse(store.id);
  const r = b.reply_en ? { reply_en: b.reply_en, back_ko: null } : await draftReply(q.question, b.answer_ko);
  const row = await one<{ id: string }>(
    "insert into messages (inquiry_id, answer_ko, reply_en, back_ko, for_wearer) values ($1, $2, $3, $4, $5) returning id",
    [id, b.answer_ko, r.reply_en, r.back_ko, b.for_wearer],
  );
  return { message_id: row!.id, ...r };
});
