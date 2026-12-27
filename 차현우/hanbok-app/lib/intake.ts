import { ground, question } from "./ai/ground.ts";
import { backTranslate, readInquiry } from "./ai/index.ts";
import { query } from "./db/index.ts";
import { customerText, getSheet, keepUntil, listMessages } from "./inquiry.ts";
import type { Intake } from "./sheet.ts";

/** jsonb는 열쇠의 순서를 바꿔 저장하므로 값만 늘어놓고 비교한다. */
const facts = (i: Intake | null) => JSON.stringify(i && [i.wearer?.en, i.wearer?.ko, i.color?.en, i.color?.ko, i.pickup_dates, i.said.map((v) => [v.key, v.value, v.unit])]);

/** 손님 글을 모두 다시 읽어 주문서를 채우고, 빠진 것을 묻는 초안을 만든다. 상인이 승인해야 손님에게 보인다. */
export async function runIntake(id: string): Promise<void> {
  const [s, messages] = [await getSheet(id), await listMessages(id)];
  if (!s || s.customer_confirmed_at) return;
  const answers = messages.filter((m) => m.from_customer).map((m) => m.reply_en);
  const texts = [s.question, ...answers];
  const q = { item: s.item, texts, fields: s.fields, needed_by: s.needed_by, today: new Date().toISOString().slice(0, 10) };
  const reading = await readInquiry(q);
  const { intake, dropped } = ground(reading, q);
  if (dropped.length) console.warn("원문에 없어 버린 값", id, dropped.length);

  // 내용이 달라졌을 때만 확인을 푼다. 그사이 새 글이 왔거나 다른 정리가 먼저 끝났으면 저장하지 않는다.
  const [row] = await query<{ measured: typeof s.measured; waived: string[] }>(
    `update inquiries set intake = $2, delete_after = ${keepUntil("$3::date")},
       version = version + $4::int, merchant_confirmed_at = case when $4::int = 1 then null else merchant_confirmed_at end
     where id = $1 and customer_confirmed_at is null and (select count(*) from messages where inquiry_id = $1 and from_customer) = $5
       and intake is not distinct from $6::jsonb
     returning measured, waived`,
    [id, JSON.stringify({ ...intake, read: answers.length }), intake.pickup_dates.at(-1) ?? null, facts(intake) === facts(s.intake) ? 0 : 1, answers.length, s.intake && JSON.stringify(s.intake)],
  );
  if (!row) return;
  const now = { fields: s.fields, intake, ...row };
  let draft = s.can_make !== false ? question(now) : null;
  if (draft && reading.question_en) {
    // 상인이 볼 한국어 뜻은 손님 글을 모르는 별도 번역에서 받는다. 손님 글에 숨은 지시가 뜻을 속이지 못하게 한다.
    const question_ko = await backTranslate(reading.question_en).catch(() => "");
    draft = question(now, { question_en: reading.question_en, question_ko }, customerText({ ...s, intake }, messages));
  }
  await saveDraft(id, draft);
}

/** AI 질문 초안은 주문서마다 하나만 둔다. */
export async function saveDraft(id: string, draft: ReturnType<typeof question>) {
  await dropDrafts(id);
  if (draft) await query("insert into messages (inquiry_id, answer_ko, reply_en, back_ko) values ($1, '', $2, $3)", [id, draft.reply_en, draft.back_ko]);
}

/** 상황이 바뀌어 맞지 않게 된 AI 질문 초안을 치운다. */
export const dropDrafts = (id: string) => query("delete from messages where inquiry_id = $1 and approved_at is null and answer_ko = '' and not from_customer", [id]);
