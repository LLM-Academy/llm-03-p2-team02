import { HttpError, storeApi } from "./api.ts";
import { one } from "./db/index.ts";

/** 가게가 자기 기록 하나를 지운다. */
export function removeFrom(table: "listings" | "inquiries" | "cards") {
  return storeApi(async (_req, id, store) => {
    const row = await one(`delete from ${table} where id = $1 and store_id = $2 returning id`, [id, store.id]);
    if (!row) throw new HttpError(404, "이미 지웠거나 찾을 수 없습니다.");
    return row;
  });
}
