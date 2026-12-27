import { z } from "zod";
import { HttpError, readJson, storeApi } from "@/lib/api";
import { AiError, translateQuote } from "@/lib/ai";
import { countAiUse } from "@/lib/ai/limit";
import { one } from "@/lib/db";
import { getSheet, KEEP_MAX, keepUntil } from "@/lib/inquiry";
import { dropDrafts } from "@/lib/intake";
import { removeFrom } from "@/lib/remove";

export const maxDuration = 60;

export const DELETE = removeFrom("inquiries");

const version = z.number().int();
const Quote = z.object({
  version,
  can_make: z.literal(true, "이 치수와 원단으로 만들 수 있는지 확인해 주세요."),
  fabric_ko: z.string().trim().min(2, "원단을 적어 주세요.").max(200),
  price_krw: z.number("가격을 숫자로 적어 주세요.").int().positive("가격을 적어 주세요.").max(100_000_000, "가격을 확인해 주세요."),
  due_date: z.iso.date("찾는 날을 골라 주세요."),
  note_ko: z.string().trim().max(1000, "안내는 1,000자까지 쓸 수 있습니다."),
  waived: z.array(z.string()).max(20),
});
const Decline = z.object({ version, can_make: z.literal(false) });
const changed = "주문서가 그사이 바뀌었습니다. 바뀐 내용을 보고 다시 눌러 주세요.";

/** 상인이 원단, 가격, 찾는 날을 적거나 만들 수 없다고 알린다. 값을 바꾸면 양쪽 확인이 풀린다. */
export const PATCH = storeApi(async (req, id, store) => {
  const raw = await req.clone().json().catch(() => null);
  if (raw?.can_make === false) {
    const b = await readJson(req, Decline);
    const row = await one(
      `update inquiries set can_make = false, version = version + 1, merchant_confirmed_at = null, customer_confirmed_at = null, first_approved_at = coalesce(first_approved_at, now())
       where id = $1 and store_id = $2 and version = $3 and delete_after >= current_date returning version`,
      [id, store.id, b.version],
    );
    if (!row) throw new HttpError(409, changed);
    await dropDrafts(id);
    return row;
  }

  const b = await readJson(req, Quote);
  const s = await getSheet(id, store.id);
  if (!s) throw new HttpError(404, "주문서를 찾을 수 없습니다.");
  if (s.version !== b.version) throw new HttpError(409, changed);
  if (b.due_date < new Date().toISOString().slice(0, 10)) throw new HttpError(400, "찾는 날이 이미 지났습니다.");
  if (Date.parse(b.due_date) > s.created_at.getTime() + (KEEP_MAX - 14) * 86400_000) throw new HttpError(400, "찾는 날이 너무 멉니다. 1년 안의 날짜로 골라 주세요.");

  // 글이 그대로면(가격이나 날짜만 고침) AI를 다시 부르지 않는다. 번역에 실패해도 저장은 하고, 번역이 없으면 보낼 수 없다.
  let translation = s.fabric_ko === b.fabric_ko && s.note_ko === b.note_ko ? s.translation : null;
  if (!translation) {
    try {
      await countAiUse(store.id);
      translation = await translateQuote(b.fabric_ko, b.note_ko);
    } catch (e) {
      if (!(e instanceof AiError)) throw e;
    }
  }
  const row = await one<{ version: number }>(
    `update inquiries set can_make = true, fabric_ko = $4, price_krw = $5, due_date = $6, note_ko = $7, translation = $8, waived = $9,
       version = version + 1, merchant_confirmed_at = null, customer_confirmed_at = null, delete_after = greatest(delete_after, ${keepUntil("current_date")})
     where id = $1 and store_id = $2 and version = $3 returning version`,
    [id, store.id, b.version, b.fabric_ko, b.price_krw, b.due_date, b.note_ko, translation && JSON.stringify(translation), JSON.stringify(s.fields.map((f) => f.key).filter((k) => b.waived.includes(k)))],
  );
  if (!row) throw new HttpError(409, changed);
  return row;
});
