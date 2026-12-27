import { z } from "zod";
import { HttpError, readJson, storeApi } from "@/lib/api";
import { one, query } from "@/lib/db";
import { customerText, getSheet, listMessages } from "@/lib/inquiry";
import { replyProblems } from "@/lib/ai/guard";

const Body = z.object({ message_id: z.uuid() });

export const POST = storeApi(async (req, id, store) => {
  const { message_id } = await readJson(req, Body);
  const s = await getSheet(id, store.id);
  const messages = s ? await listMessages(id) : [];
  const m = messages.find((x) => x.id === message_id && !x.from_customer);
  if (!s || !m) throw new HttpError(404, "답장을 찾을 수 없습니다.");
  const problems = replyProblems(m.reply_en, m.answer_ko, customerText(s, messages));
  if (problems.length) throw new HttpError(409, problems.join(" / "));
  const row = await one<{ approved_at: Date }>("update messages set approved_at = coalesce(approved_at, now()) where id = $1 returning approved_at", [message_id]);
  if (!row) throw new HttpError(409, "질문이 그사이 바뀌었습니다. 새 질문을 보고 다시 눌러 주세요.");
  await query("update inquiries set first_approved_at = coalesce(first_approved_at, now()) where id = $1", [id]);
  return row;
});
