import type { Db } from "./index.ts";
import { ground, question } from "../ai/ground.ts";
import { readByRules } from "../ai/rules.ts";
import type { Listing } from "../ai/schema.ts";
import { DEFAULT_FORM, formOf, type Field } from "../fields.ts";
import type { Entry } from "../sheet.ts";

// 모두 지어낸 예시입니다. 실제 가게, 손님, 가격이 아닙니다.
export const DEMO = {
  store: "00000000-0000-4000-8000-000000000001",
  otherStore: "00000000-0000-4000-8000-000000000002",
  inquiry: "00000000-0000-4000-8000-000000000011",
  conflict: "00000000-0000-4000-8000-000000000012",
  quoted: "00000000-0000-4000-8000-000000000013",
  otherInquiry: "00000000-0000-4000-8000-000000000014",
  card: "00000000-0000-4000-8000-000000000041",
};

const listing: Listing = {
  maps_en: "[Sample] A family hanbok workshop in Busan Jin Market. We make first-birthday and wedding hanbok to order. Ask us about fabric and timing before you visit.",
  instagram_en: "[Sample] A pink silk first-birthday hanbok, cut and sewn in our Busan Jin Market shop. Message us with your date.\n\n#hanbok #dol #busan",
  etsy_title_en: "[Sample] Handmade Korean First Birthday Hanbok, Pink Silk, Made to Order in Busan",
  etsy_description_en: "[Sample] Made to order in our shop in Busan Jin Market.\n\nFabric: silk\nColor: pink\n\nPlease ask about price and timing before ordering.",
  etsy_tags: ["hanbok", "first birthday", "korean dol", "baby hanbok", "busan"],
  back_ko: "[예시] 부산진시장의 가족 한복 공방입니다. 돌 한복과 혼례 한복을 맞춤으로 만듭니다. 분홍 비단 돌 한복이며, 가격과 제작 기간은 먼저 물어봐 달라고 적었습니다.",
  questions_ko: ["제작에 며칠 걸리나요?", "세탁은 어떻게 하나요?"],
};

// 기획안 2쪽의 시연 문의. 두 가게의 양식이 달라서 같은 문의에도 빠진 치수가 다르게 나온다.
const PROPOSAL = "I'd like a pale pink hanbok for my mother. She's 165 cm tall and lives abroad. Could I pick it up in Busan by March 15?";
const OTHER_FORM: Field[] = formOf(["height", "waist", "skirt", "shoulder"]).map((f) => (f.key === "height" ? { ...f, how_ko: "버선이나 얇은 양말만 신고 바닥부터 머리끝까지 잽니다.", how_en: "Wear thin socks only. Measure from the floor to the top of your head." } : f));

type Sample = { id: string; store: string; no: number; form: Field[]; text: string; summary: string; measured?: Record<string, Entry>; quote?: boolean };
const SHEETS: Sample[] = [
  { id: DEMO.inquiry, store: DEMO.store, no: 1, form: DEFAULT_FORM, text: PROPOSAL, summary: "[예시] 해외에 계신 어머니의 연분홍 한복을 맞추고 싶어 합니다. 키는 165cm이고, 3월 15일까지 부산에서 찾기를 바랍니다." },
  { id: DEMO.conflict, store: DEMO.store, no: 2, form: DEFAULT_FORM, text: "Hello! I want an ivory hanbok for my sister. Her height is 160 cm. I can pick it up on April 10.", measured: { height: { value: 163, unit: "cm" }, chest: { value: 34.5, unit: "in" }, arm: { cannot: true } }, summary: "[예시] 자매의 상아색 한복을 문의했습니다. 키를 160cm라고 적었고, 4월 10일에 찾기를 바랍니다." },
  { id: DEMO.quoted, store: DEMO.store, no: 3, form: DEFAULT_FORM, text: "I am looking for a navy hanbok for my father. Pickup in Busan by May 2, please.", measured: { height: { value: 172, unit: "cm" }, chest: { value: 101, unit: "cm" }, arm: { value: 58, unit: "cm" } }, quote: true, summary: "[예시] 아버지의 남색 한복을 5월 2일까지 부산에서 찾고 싶어 합니다." },
  { id: DEMO.otherInquiry, store: DEMO.otherStore, no: 1, form: OTHER_FORM, text: PROPOSAL, summary: "[예시] 해외에 계신 어머니의 연분홍 한복을 맞추고 싶어 합니다. 키는 165cm이고, 3월 15일까지 부산에서 찾기를 바랍니다." },
];

export async function seed(db: Db) {
  if ((await db.query("select 1 from stores limit 1")).rows.length) return;

  await db.query(
    "insert into stores (id, name_ko, name_en, form, last_no) values ($1, '예시 한복집', 'Sample Hanbok Shop', $3, 3), ($2, '예시 옆 가게', 'Sample Shop Next Door', $4, 1)",
    [DEMO.store, DEMO.otherStore, JSON.stringify(DEFAULT_FORM), JSON.stringify(OTHER_FORM)],
  );
  await db.query(
    `insert into listings (store_id, description_ko, result, started_at, approved_at)
     values ($1, '분홍색 비단 돌 한복입니다. 우리 가게에서 직접 만들어요.', $2, now() - interval '12 minutes', now())`,
    [DEMO.store, JSON.stringify(listing)],
  );
  // 화면에 나오는 값도 실제와 같은 길(읽기, 원문 대조, 질문 만들기)로 만든다.
  const today = new Date().toISOString().slice(0, 10);
  for (const s of SHEETS) {
    const q = { item: "Custom hanbok", texts: [s.text], fields: s.form, today, needed_by: null };
    const intake = { ...ground(readByRules(q), q).intake, summary_ko: s.summary };
    const pickup = intake.pickup_dates[0];
    await db.query(
      `insert into inquiries (id, store_id, no, email, item, question, fields, intake, measured, wearer_at, wearer_consent_at, delete_after)
       values ($1, $2, $3, 'guest' || $3::int || '@example.com', $4, $5, $6, $7, $8, $9, $9, $10::date + 14)`,
      [s.id, s.store, s.no, q.item, s.text, JSON.stringify(s.form), JSON.stringify(intake), JSON.stringify(s.measured ?? {}), s.measured ? new Date() : null, pickup],
    );
    const ask = question({ fields: s.form, intake, measured: s.measured ?? {}, waived: [] });
    if (ask) await db.query("insert into messages (inquiry_id, answer_ko, reply_en, back_ko) values ($1, '', $2, $3)", [s.id, ask.reply_en, ask.back_ko]);
    if (s.quote) await db.query(
      `update inquiries set can_make = true, fabric_ko = '남색 양단', note_ko = '찾아가기 전에 가게에서 원단을 한 번 확인해 주세요.', price_krw = 450000, due_date = $2::date - 5, version = 2,
         translation = $3, opened_at = now() - interval '9 minutes', first_approved_at = now(), merchant_confirmed_at = now() where id = $1`,
      [s.id, pickup, JSON.stringify({ fabric_en: "[Sample] Navy silk brocade", note_en: "[Sample] Please check the fabric at the shop before you take it home.", back_ko: "[예시] 남색 비단 양단. 가져가기 전에 가게에서 원단을 확인해 주세요." })],
    );
  }
  await db.query(
    "insert into cards (id, store_id, label, color_en, measurements) values ($1, $2, '12월 체험 1번', 'Deep purple', $3)",
    [DEMO.card, DEMO.store, JSON.stringify({ height: 165, chest: 88, sleeve: 56 })],
  );
}
