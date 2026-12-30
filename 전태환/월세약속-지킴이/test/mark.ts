import type { Change, Lease } from "../src/pipeline/types";
import type { Case } from "./cases";
export const HOST = "집";
export const BASE: Lease = { landlord: "집", tenant: "나", address: "", deposit: "20000000", rent: "1000000", startDate: "2025-03-01", endDate: "2027-02-28" };
/** 합의된 최종 내용이 정답과 똑같아야 맞음. 하나라도 더 찾거나 덜 찾으면 틀림 */
export function mark(c: Case, cs: Change[]) {
  const want: Record<string, string> = {}; if (c.want.r !== undefined) want.rent = String(c.want.r); if (c.want.d !== undefined) want.deposit = String(c.want.d); if (c.want.e) want.end = c.want.e;
  const got = Object.fromEntries(cs.map((x) => [x.item, x.after]));
  const extra = Object.keys(got).some((k) => got[k] !== want[k]), missed = Object.keys(want).some((k) => got[k] !== want[k]);
  return { ok: !extra && !missed, extra, missed, got, start: !c.want.s || cs.some((x) => x.item === "rent" && x.start === c.want.s) };
}
