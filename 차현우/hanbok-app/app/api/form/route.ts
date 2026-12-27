import { z } from "zod";
import { readJson, storeApi } from "@/lib/api";
import { translateGuide } from "@/lib/ai";
import { countAiUse } from "@/lib/ai/limit";
import { query } from "@/lib/db";
import { CATALOG, type Field } from "@/lib/fields";

export const maxDuration = 60;

const Body = z.object({
  fields: z.array(z.object({
    key: z.string().max(40).optional(),
    ko: z.string().trim().min(1, "치수 이름을 적어 주세요.").max(30, "치수 이름은 30자까지 쓸 수 있습니다."),
    how_ko: z.string().trim().min(5, "재는 법을 적어 주세요.").max(300, "재는 법은 300자까지 쓸 수 있습니다."),
  })).min(1, "치수를 하나 이상 골라 주세요.").max(12, "치수는 12개까지 받을 수 있습니다."),
});

/** 가게 양식을 저장한다. 바뀐 글만 영어로 옮긴다. 이미 온 주문은 그때의 양식을 그대로 쓴다. */
export const PUT = storeApi(async (req, _id, store) => {
  const b = await readJson(req, Body);
  const known = [...store.form, ...CATALOG];
  const same = (f: { key?: string; ko: string; how_ko: string }) => known.find((k) => k.key === f.key && k.ko === f.ko && k.how_ko === f.how_ko);
  const changed = b.fields.filter((f) => !same(f));
  if (changed.length) await countAiUse(store.id);
  const english = changed.length ? await translateGuide(changed) : [];
  const form: Field[] = b.fields.map((f) => same(f) ?? { key: known.some((k) => k.key === f.key) ? f.key! : `own-${crypto.randomUUID().slice(0, 8)}`, ko: f.ko, how_ko: f.how_ko, ...english[changed.indexOf(f)] });
  await query("update stores set form = $2 where id = $1", [store.id, JSON.stringify(form.filter((f, n) => form.findIndex((x) => x.key === f.key) === n))]);
  return { count: form.length };
});
