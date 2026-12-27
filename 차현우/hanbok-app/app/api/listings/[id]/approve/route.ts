import { HttpError, storeApi } from "@/lib/api";
import { listingProblems } from "@/lib/ai/guard";
import type { Listing } from "@/lib/ai/schema";
import { one } from "@/lib/db";

export const POST = storeApi(async (_req, id, store) => {
  const row = await one<{ description_ko: string; result: Listing | null }>(
    "select description_ko, result from listings where id = $1 and store_id = $2",
    [id, store.id],
  );
  if (!row?.result) throw new HttpError(404, "승인할 글이 없습니다.");
  const problems = listingProblems(row.result, row.description_ko);
  if (problems.length) throw new HttpError(409, problems.join(" / "));
  // 화면을 보는 동안 글이 바뀌었으면 승인하지 않는다.
  const done = await one<{ approved_at: Date }>(
    "update listings set approved_at = now() where id = $1 and description_ko = $2 and result = $3::jsonb returning approved_at",
    [id, row.description_ko, JSON.stringify(row.result)],
  );
  if (!done) throw new HttpError(409, "글이 바뀌었습니다. 다시 확인해 주세요.");
  return done;
});
