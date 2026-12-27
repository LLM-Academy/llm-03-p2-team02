import { z } from "zod";
import { HttpError, readJson, storeApi } from "@/lib/api";
import { writeListing } from "@/lib/ai";
import { countAiUse } from "@/lib/ai/limit";
import { one, query } from "@/lib/db";
import { removeFrom } from "@/lib/remove";

export const maxDuration = 60;

export const DELETE = removeFrom("listings");

const Body = z.object({
  description_ko: z.string().trim().min(5, "한복을 조금 더 설명해 주세요.").max(3000, "설명은 3,000자까지 쓸 수 있습니다."),
});

/** 한국어 설명을 고쳐 글을 다시 만든다. 이전 승인은 풀린다. */
export const PATCH = storeApi(async (req, id, store) => {
  const { description_ko } = await readJson(req, Body);
  const row = await one("update listings set description_ko = $3, result = null, approved_at = null where id = $1 and store_id = $2 returning id", [id, store.id, description_ko]);
  if (!row) throw new HttpError(404, "글을 찾을 수 없습니다.");
  await countAiUse(store.id);
  const photos = await query<{ data: string }>("select data from photos where listing_id = $1 order by position", [id]);
  const result = await writeListing(description_ko, photos.map((p) => p.data));
  // 그사이 설명이 또 바뀌었으면 옛 설명으로 만든 글을 덮어쓰지 않는다.
  await query("update listings set result = $2 where id = $1 and description_ko = $3", [id, JSON.stringify(result), description_ko]);
  return { id, result };
});
