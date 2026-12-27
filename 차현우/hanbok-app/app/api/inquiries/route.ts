import { z } from "zod";
import { api, HttpError, readJson } from "@/lib/api";
import { hmac, sign } from "@/lib/auth/link";
import { one } from "@/lib/db";
import { DEFAULT_FORM } from "@/lib/fields";
import { keepUntil } from "@/lib/inquiry";
import { underLimit } from "@/lib/limit";
import { readLater } from "@/lib/reader";

export const maxDuration = 60;

const PER_PERSON_HOUR = 5;
const STORE_DAY = 100; // AI 비용이 갑자기 커지는 것을 막는 가게별 한도

const Body = z.object({
  store_id: z.uuid("Please choose a shop."),
  email: z.email("Please enter a valid email address.").max(200),
  item: z.string().trim().min(2, "Please tell us what you are looking for.").max(200),
  needed_by: z.union([z.iso.date(), z.literal("")]),
  question: z.string().trim().min(5, "Please write your question.").max(2000, "Please keep your question under 2,000 characters."),
  consent: z.literal(true, "Please agree to the privacy notice."),
});

// shortcut: 여러 IP로 하루 한도를 채우면 그 가게의 접수가 막힘, 스팸이 실제로 오면 봇 확인을 붙일 것
export const POST = api(async (req) => {
  const b = await readJson(req, Body);
  const ip = hmac(`ip:${req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local"}`);
  const hour = new Date().getUTCHours();
  if (!(await underLimit(`${ip}:${hour}`, PER_PERSON_HOUR)) || !(await underLimit(`inquiries:${b.store_id}`, STORE_DAY))) throw new HttpError(429, "We have received too many messages. Please try again later.");

  const needed_by = b.needed_by || null;
  // 문의와 함께 주문서가 생긴다. 번호 세기와 저장이 한 문장이라 동시에 와도 번호가 겹치지 않는다.
  const row = await one<{ id: string }>(
    `with s as (update stores set last_no = last_no + 1 where id = $1 returning id, last_no, form)
     insert into inquiries (store_id, no, fields, email, item, needed_by, question, delete_after)
     select id, last_no, case when form = '[]' then $6::jsonb else form end, $2, $3, $4::date, $5, ${keepUntil("$4::date", "current_date")} from s returning id`,
    [b.store_id, b.email, b.item, needed_by, b.question, JSON.stringify(DEFAULT_FORM)],
  );
  if (!row) throw new HttpError(400, "Please choose a shop.");
  readLater(row.id);
  return { link: `/q/${sign("inquiry", row.id)}` };
});
