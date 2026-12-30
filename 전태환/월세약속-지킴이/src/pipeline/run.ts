import { trim } from "./1-read";
import { findByRule } from "./2-find";
import { check, compare, outcome, type Checked } from "./3-check";
import type { Biz, Diff, Lease, Msg, Outcome, Raw } from "./types";
/** 말뜻을 읽는 AI. 어떤 AI를 쓰든 이 모양만 맞추면 된다. 못 쓰면 null */
export type Think = (msgs: Msg[], landlord: string, signal?: AbortSignal) => Promise<Raw[] | null>;
export interface Result { checked: Checked; diffs: Diff[]; outcome: Outcome; engine: "ai" | "rule"; sent: number }
/** 2~3단계를 차례로 돌린다. AI가 실패하면 규칙으로 찾은 것으로 이어 간다. */
export async function run(msgs: Msg[], landlord: string, lease: Lease, biz: Biz, think: Think | null, tell: (n: number, sent: number) => void, signal?: AbortSignal): Promise<Result> {
  const some = trim(msgs); tell(1, some.length); const rule = findByRule(some, landlord); let ai: Raw[] | null = null;
  if (think && some.length) { tell(2, some.length); try { ai = await think(some, landlord, signal); } catch { ai = null; } }
  tell(3, some.length); const checked = check(ai ?? rule, ai ? rule : null, some, lease, landlord), diffs = compare(lease, biz);
  return { checked, diffs, outcome: outcome(checked, diffs), engine: ai ? "ai" : "rule", sent: ai ? some.length : 0 };
}
