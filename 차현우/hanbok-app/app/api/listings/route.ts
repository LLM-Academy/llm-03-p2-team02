import { z } from "zod";
import { HttpError, readJson, storeApi } from "@/lib/api";
import { writeListing } from "@/lib/ai";
import { countAiUse } from "@/lib/ai/limit";
import { one, query } from "@/lib/db";

export const maxDuration = 60;

// Vercel은 요청 하나를 약 4.5MB까지만 받는다. 사진 5장이 그 안에 들어가야 한다.
const Body = z.object({
  description_ko: z.string().trim().min(5, "한복을 조금 더 설명해 주세요.").max(3000, "설명은 3,000자까지 쓸 수 있습니다."),
  photos: z
    .array(z.string().max(800_000, "사진이 너무 큽니다.").regex(/^\/9j\/[A-Za-z0-9+/]+=*$/, "JPEG 사진만 올릴 수 있습니다."))
    .min(1, "사진을 1장 이상 올려 주세요.")
    .max(5, "사진은 5장까지 올릴 수 있습니다."),
  started_at: z.iso.datetime(),
});

export const POST = storeApi(async (req, _id, store) => {
  const b = await readJson(req, Body);
  const started = new Date(b.started_at).getTime();
  if (started > Date.now() + 60_000 || started < Date.now() - 86_400_000) throw new HttpError(400, "화면을 새로 열고 다시 해 주세요.");

  // AI가 실패해도 상인이 쓴 내용은 남도록 먼저 저장한다.
  const row = await one<{ id: string }>(
    `with l as (insert into listings (store_id, description_ko, started_at) values ($1, $2, $3) returning id),
          p as (insert into photos (listing_id, position, data)
                select l.id, u.n, u.data from l, unnest($4::text[]) with ordinality as u(data, n))
     select id from l`,
    [store.id, b.description_ko, b.started_at, b.photos],
  );
  await countAiUse(store.id);
  const result = await writeListing(b.description_ko, b.photos);
  await query("update listings set result = $2 where id = $1", [row!.id, JSON.stringify(result)]);
  return { id: row!.id, result };
});
