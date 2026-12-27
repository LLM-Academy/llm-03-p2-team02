import { one } from "./db/index.ts";

/** 오늘 key를 한 번 더 쓴다. 한도를 넘으면 false. 세기와 막기가 한 문장이라 동시에 몰려도 넘지 않는다. */
export async function underLimit(key: string, limit: number): Promise<boolean> {
  return !!(await one(
    `insert into usage (key) values ($1)
     on conflict (key, day) do update set count = usage.count + 1 where usage.count < $2 returning count`,
    [key, limit],
  ));
}
