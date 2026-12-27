import { query } from "./db/index.ts";
import type { Sheet } from "./sheet.ts";

/** 삭제 예정일: 찾는 날(date 값)이나 마지막으로 바뀐 날에서 14일 뒤. 아무리 고쳐도 문의한 날부터 KEEP_MAX일을 넘지 않는다. */
export const KEEP_MAX = 400;
export const keepUntil = (date: string, created = "created_at::date") => `least(greatest(current_date, ${date}) + 14, ${created} + ${KEEP_MAX})`;

/** 기한이 지난 주문서는 아직 지워지기 전이라도 열리지 않는다. */
const SELECT = `select i.id, i.store_id, s.name_ko, s.name_en, i.no, i.email, i.item, i.question, i.needed_by::text, i.fields, i.intake, i.measured, i.wearer_at, i.waived,
  i.can_make, i.fabric_ko, i.note_ko, i.translation, i.price_krw, i.due_date::text, i.version, i.merchant_confirmed_at, i.customer_confirmed_at,
  i.created_at, i.opened_at, i.first_approved_at, i.delete_after::text,
  (select max(m.approved_at) from messages m where m.inquiry_id = i.id and not m.from_customer) as shop_at,
  (select count(*)::int from messages m where m.inquiry_id = i.id and m.from_customer) as customer_messages,
  greatest(i.created_at, i.wearer_at, (select max(m.created_at) from messages m where m.inquiry_id = i.id and m.from_customer)) as customer_at
  from inquiries i join stores s on s.id = i.store_id where i.delete_after >= current_date`;

/** 손님과 착용자는 링크로 확인한 id만, 상인은 storeId까지 넣어 부른다. */
export const getSheet = async (id: string, storeId?: string): Promise<Sheet | undefined> =>
  /^[0-9a-f-]{36}$/i.test(id) ? (await query<Sheet>(`${SELECT} and i.id = $1 and ($2::uuid is null or i.store_id = $2)`, [id, storeId ?? null]))[0] : undefined;

/** 새 문의가 밀려나지 않게 최근 200건을 고르고, 오래된 것부터 보여 준다. */
export const listSheets = async (storeId: string) => (await query<Sheet>(`${SELECT} and i.store_id = $1 order by i.created_at desc limit 200`, [storeId])).reverse();

export type Message = { id: string; answer_ko: string; reply_en: string; back_ko: string | null; approved_at: Date | null; from_customer: boolean; for_wearer: boolean };
export const listMessages = (inquiryId: string) =>
  query<Message>("select id, answer_ko, reply_en, back_ko, approved_at, from_customer, for_wearer from messages where inquiry_id = $1 order by coalesce(approved_at, created_at)", [inquiryId]);

/** 가격 말고 치수와 날짜까지 손님이 이미 말한 것은 답장에 다시 써도 된다. */
export const customerText = (s: Pick<Sheet, "item" | "question" | "needed_by" | "intake">, messages: Message[]) =>
  [s.item, s.question, s.needed_by, ...(s.intake?.pickup_dates ?? []), ...messages.filter((m) => m.from_customer).map((m) => m.reply_en)].join("\n");
