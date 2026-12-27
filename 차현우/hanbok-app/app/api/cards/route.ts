import { z } from "zod";
import { readJson, storeApi } from "@/lib/api";
import { sign } from "@/lib/auth/link";
import { one } from "@/lib/db";
import { PART_KEYS } from "@/lib/measure";

const cm = z.number("치수는 숫자로 적어 주세요.").positive("치수는 0보다 커야 합니다.").max(300, "치수가 너무 큽니다.");
const BodyInput = z.partialRecord(z.enum(PART_KEYS), cm);

const Body = z.object({
  label: z.string().trim().min(1, "구분할 별명을 적어 주세요.").max(50),
  color_en: z.string().trim().min(2, "어울린 색을 골라 주세요.").max(50),
  measurements: BodyInput.refine((m) => Object.keys(m).length > 0, "치수를 하나 이상 적어 주세요."),
  consent: z.literal(true, "손님에게 치수를 보관해도 되는지 먼저 물어봐 주세요."),
});

export const POST = storeApi(async (req, _id, store) => {
  const b = await readJson(req, Body);
  const row = await one<{ id: string }>("insert into cards (store_id, label, color_en, measurements) values ($1, $2, $3, $4) returning id", [
    store.id, b.label, b.color_en, JSON.stringify(b.measurements),
  ]);
  return { link: `/c/${sign("card", row!.id)}` };
});
