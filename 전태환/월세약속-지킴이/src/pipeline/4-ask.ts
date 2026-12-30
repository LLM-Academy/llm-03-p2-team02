import type { Checked } from "./3-check";
import type { Change, Diff } from "./types";
/* 4단계 묻기: 모르는 것은 지어내지 않고 멈춰서 묻는다. 물음은 꼭 필요한 것만 만든다. */
export type Reported = "yes" | "no" | "unknown";
export interface Answers { ok: Record<string, boolean>; start: Record<string, string>; right: "lease" | "biz" | "unknown" | ""; reported: Reported | "" }
export const NONE: Answers = { ok: {}, start: {}, right: "", reported: "" };
/** 시작하는 달이 꼭 필요한데 대화에 없는 것 */
export const needStart = (c: Change) => c.item !== "end" && !c.start;
export function left(ch: Checked, ds: Diff[], a: Answers): number {
  const all = [...ch.changes, ...ch.waiting]; let n = all.filter((c) => a.ok[c.key] === undefined).length;
  n += all.filter((c) => a.ok[c.key] && needStart(c) && !a.start[c.key]).length;
  if (ds.some((d) => d.id === "address") && !a.right) n++; if (yes(ch, a).length && !a.reported) n++; return n;
}
/** 사람이 맞다고 한 것만 다음 단계로 간다. 같은 항목을 둘 다 맞다고 하면 마지막 말을 따른다. */
export function yes(ch: Checked, a: Answers): Change[] {
  const m = new Map<string, Change>(); for (const c of [...ch.changes, ...ch.waiting].sort((x, y) => Math.max(...x.ids) - Math.max(...y.ids))) if (a.ok[c.key]) m.set(c.item, { ...c, start: c.start || a.start[c.key] || "" }); return [...m.values()];
}
