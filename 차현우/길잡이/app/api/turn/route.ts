import people from "@/data/dong_people.json";
import table from "@/data/dong_table.json";
import { loadCases } from "@/lib/case-db";
import { listen, readPaper, wish } from "@/lib/graph/ai";
import type { Turn } from "@/lib/graph/core";
import { createRunTurn } from "@/lib/graph/graph";
import { TurnInput } from "@/lib/graph/input";
import type { Dong } from "@/lib/graph/steps";
import { overLimit } from "@/lib/limit";

export const maxDuration = 60;

const { meta } = table;
const count = people.dongs as Record<string, { kids: number; old: number }>;
const moves = { dongs: table.dongs.map((d) => ({ ...d, ...count[d.dong_code] })) as unknown as Dong[], industries: meta.categories.map((c) => c.sub_name), origin: meta.origin.dong_code, asof: { store: meta.store_data_asof, visit: meta.visit_pop_asof } };
const run = createRunTurn({ listen, wish, readPaper, rulings: loadCases, moves: async () => moves });

/** 이야기 한 차례. 받은 답과 말은 저장하거나 기록하지 않습니다. */
export async function POST(req: Request) {
  if (Number(req.headers.get("content-length") ?? 0) > 4_200_000) return Response.json({ message: "사진이 너무 큽니다." }, { status: 413 });
  const input = TurnInput.safeParse(await req.json().catch(() => null));
  if (!input.success) return Response.json({ message: "답을 받지 못했습니다. 다시 눌러 주세요." }, { status: 400 });
  const { event, consent } = input.data;
  const wait = (((event.type === "말" || event.type === "동네 말") && consent.words) || (event.type === "종이" && consent.photo)) && overLimit(req);
  if (wait) return Response.json({ message: wait }, { status: 429 });
  const r = await run(input.data as Turn);
  return Response.json({ ...r, asked: [...new Set(r.asked)] });
}
