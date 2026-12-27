import { z } from "zod";
import { api, HttpError, readJson } from "@/lib/api";
import { verify } from "@/lib/auth/link";
import { query } from "@/lib/db";
import { getSheet } from "@/lib/inquiry";
import { limitPosts, readLater } from "@/lib/reader";

export const maxDuration = 60;

const Body = z.object({
  token: z.string(),
  text: z.string().trim().min(2, "Please write your message.").max(2000, "Please keep it under 2,000 characters."),
  for_wearer: z.boolean(),
});

/** 구매자가 상인 질문에 답하거나, 재는 사람에게 설명을 남긴다. */
export const POST = api(async (req, id) => {
  const b = await readJson(req, Body);
  if (verify("inquiry", b.token) !== id) throw new HttpError(403, "This link is not valid.");
  const s = await getSheet(id);
  if (!s) throw new HttpError(404, "This order is no longer available.");
  await limitPosts(s);
  // 고쳐 달라는 글일 수 있으므로 상인이 읽고 다시 보내야 확정할 수 있다. 만들 수 없다고 한 주문이면 상담을 다시 연다.
  await query(
    `with m as (insert into messages (inquiry_id, answer_ko, reply_en, approved_at, from_customer, for_wearer) values ($1, '', $2, now(), true, $3))
     update inquiries set version = version + 1, merchant_confirmed_at = null, can_make = case when can_make then true end where id = $1 and customer_confirmed_at is null`,
    [id, b.text, b.for_wearer],
  );
  readLater(id);
  return { ok: true };
});
