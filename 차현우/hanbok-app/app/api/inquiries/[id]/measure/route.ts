import { z } from "zod";
import { api, HttpError, readJson } from "@/lib/api";
import { verify } from "@/lib/auth/link";
import { one, query } from "@/lib/db";
import { getSheet, keepUntil } from "@/lib/inquiry";
import { saveDraft } from "@/lib/intake";
import { question } from "@/lib/ai/ground";
import { limitPosts, readLater } from "@/lib/reader";
import { fieldStates, isOpen, toCm, type Entry } from "@/lib/sheet";

export const maxDuration = 60;

const Body = z.object({
  token: z.string(),
  values: z.record(z.string(), z.object({ value: z.number().optional(), unit: z.enum(["cm", "in"]).optional(), cannot: z.boolean().optional(), again: z.boolean().optional() })),
  note: z.string().trim().max(1000, "Please keep your note under 1,000 characters."),
  consent: z.literal(true, "Please agree to share your measurements with the shop."),
});

/** 착용자가 치수를 직접 넣는다. 내용이 바뀌므로 양쪽 확인이 풀린다. */
export const POST = api(async (req, id) => {
  const b = await readJson(req, Body);
  if (verify("wearer", b.token) !== id) throw new HttpError(403, "This link is not valid.");
  const s = await getSheet(id);
  if (!s) throw new HttpError(404, "This order is no longer available.");
  if (s.customer_confirmed_at) throw new HttpError(409, "This order is already confirmed. Please contact the shop to change it.");

  const measured: Record<string, Entry> = {};
  for (const { key, en } of s.fields) {
    const v = b.values[key];
    if (v?.cannot) measured[key] = { cannot: true };
    else if (v?.value !== undefined) {
      if (!v.unit) throw new HttpError(400, `${en}: please choose cm or inches.`);
      const cm = toCm(v.value, v.unit);
      if (cm < 5 || cm > 250) throw new HttpError(400, `${en}: ${v.value} ${v.unit} does not look right. Please check the number and the unit.`);
      const before = s.measured[key];
      const again = v.again || (before?.again && before.value === v.value && before.unit === v.unit); // 이미 다시 잰 값은 또 묻지 않는다
      measured[key] = { value: v.value, unit: v.unit, ...(again && { again: true }) };
    }
  }
  if (!Object.keys(measured).length && !b.note) throw new HttpError(400, "Please enter at least one measurement.");
  await limitPosts(s);

  const row = await one(
    `update inquiries set measured = $2, wearer_at = now(), wearer_consent_at = now(), version = version + 1, merchant_confirmed_at = null,
       delete_after = greatest(delete_after, ${keepUntil("current_date")})
     where id = $1 and customer_confirmed_at is null returning id`,
    [id, JSON.stringify(measured)],
  );
  if (!row) throw new HttpError(409, "This order is already confirmed. Please contact the shop to change it.");
  await saveDraft(id, s.can_make === false ? null : question({ ...s, measured })); // 아직 빠진 것이 있으면 물을 문장을 새로 준비한다
  if (b.note) {
    await query("insert into messages (inquiry_id, answer_ko, reply_en, approved_at, from_customer) values ($1, '', $2, now(), true)", [id, `From the person measuring: ${b.note}`]);
    readLater(id);
  }
  return { open: fieldStates({ ...s, measured }).filter(isOpen).length };
});
