import { z } from "zod";
import { api, HttpError, readJson } from "@/lib/api";
import { currentStore } from "@/lib/auth";
import { verify } from "@/lib/auth/link";
import { one } from "@/lib/db";
import { getSheet, keepUntil } from "@/lib/inquiry";
import { quoteProblems } from "@/lib/sheet";

const Body = z.object({ version: z.number().int(), token: z.string().optional() });

/** token이 있으면 손님, 없으면 상인의 확인이다. 화면에서 본 version만 확인할 수 있다. */
export const POST = api(async (req, id) => {
  const { version, token } = await readJson(req, Body);

  if (token !== undefined) {
    if (verify("inquiry", token) !== id) throw new HttpError(403, "This link is not valid.");
    const row = await one(
      `update inquiries set customer_confirmed_at = coalesce(customer_confirmed_at, now())
       where id = $1 and version = $2 and merchant_confirmed_at is not null and delete_after >= current_date returning customer_confirmed_at`,
      [id, version],
    );
    if (!row) throw new HttpError(409, "This order sheet has changed. Please check it again.");
    return row;
  }

  const store = await currentStore();
  if (!store) throw new HttpError(401, "가게 전용 링크로 다시 들어와 주세요.");
  const s = await getSheet(id, store.id);
  if (!s) throw new HttpError(404, "주문서를 찾을 수 없습니다.");
  const problems = quoteProblems(s);
  if (problems.length) throw new HttpError(409, problems.join(" / "));
  const row = await one(
    `update inquiries set merchant_confirmed_at = coalesce(merchant_confirmed_at, now()), first_approved_at = coalesce(first_approved_at, now()), delete_after = ${keepUntil("due_date")}
     where id = $1 and version = $2 and version = $3 returning merchant_confirmed_at`,
    [id, version, s.version],
  );
  if (!row) throw new HttpError(409, "주문서가 그사이 바뀌었습니다. 다시 보고 눌러 주세요.");
  return row;
});
