import type { Field } from "./fields.ts";
import { factProblems, priceProblems } from "./ai/guard.ts";
import type { QuoteText } from "./ai/schema.ts";

export type Unit = "cm" | "in";
export type Two = { ko: string; en: string };
/** 손님 글에서 읽은 치수. 단위가 적혀 있지 않으면 null이고, 짐작하지 않는다. */
export type Said = { key: string; value: number; unit: Unit | null };
export type Intake = { summary_ko: string; item_ko: string; wearer: Two | null; color: Two | null; pickup_dates: string[]; said: Said[]; read?: number /* 여기까지 읽은 손님 글 수 */ };
/** 착용자가 직접 넣은 치수. again은 값이 달라 다시 재고도 이 값이 맞다고 한 표시다. */
export type Entry = { value?: number; unit?: Unit; cannot?: boolean; again?: boolean };

export type Sheet = {
  id: string; store_id: string; name_ko: string; name_en: string; no: number; email: string; item: string; question: string; needed_by: string | null;
  fields: Field[]; intake: Intake | null; measured: Record<string, Entry>; wearer_at: Date | null; waived: string[];
  can_make: boolean | null; fabric_ko: string | null; note_ko: string; translation: QuoteText | null; price_krw: number | null; due_date: string | null;
  version: number; merchant_confirmed_at: Date | null; customer_confirmed_at: Date | null;
  created_at: Date; opened_at: Date | null; first_approved_at: Date | null; delete_after: string;
  shop_at: Date | null; customer_at: Date; customer_messages: number;
};

export const toCm = (value: number, unit: Unit) => Math.round((unit === "in" ? value * 2.54 : value) * 10) / 10;
export const sheetNo = (no: number) => `H-${String(no).padStart(2, "0")}`;

const SAME_CM = 1; // 인치를 옮기며 생기는 차이까지는 같은 값으로 본다
export type Status = "provided" | "missing" | "unit" | "conflict" | "held" | "waived";
export type FieldState = { field: Field; status: Status; values: { value: number; unit: Unit | null }[] };

export function fieldStates(s: Pick<Sheet, "fields" | "intake" | "measured" | "waived">): FieldState[] {
  return s.fields.map((field) => {
    const all = (s.intake?.said ?? []).filter((v) => v.key === field.key);
    // 단위 없이 쓴 값을 나중에 단위와 함께 다시 쓰면 그 답으로 풀린다.
    const said = all.filter((v) => v.unit || !all.some((o) => o.unit && o.value === v.value));
    const mine = s.measured[field.key];
    const far = (a: number, b: number) => Math.abs(a - b) > SAME_CM;
    const base = (): [Status, FieldState["values"]] => {
      if (mine?.cannot) return ["held", []];
      if (mine?.value && mine.unit) {
        const cm = toCm(mine.value, mine.unit);
        const value = { value: mine.value, unit: mine.unit };
        const other = said.find((v) => (v.unit ? far(toCm(v.value, v.unit), cm) : far(v.value, cm) && far(toCm(v.value, "in"), cm)));
        return other && !mine.again ? ["conflict", [other, value]] : ["provided", [value]];
      }
      if (!said.length) return ["missing", []];
      const known = said.filter((v) => v.unit);
      if (known.length < said.length) return ["unit", said];
      return known.some((v) => far(toCm(v.value, v.unit!), toCm(known[0].value, known[0].unit!))) ? ["conflict", said] : ["provided", [known[0]]];
    };
    const [status, values] = base();
    return { field, values, status: status !== "provided" && s.waived.includes(field.key) ? "waived" : status };
  });
}
export const isOpen = (f: FieldState) => f.status !== "provided" && f.status !== "waived";

/** 다음에 누가 무엇을 할 차례인지. mine이면 상인 차례다. */
export function stage(s: Sheet): { ko: string; mine: boolean; done: boolean } {
  const unread = (since: Date) => s.customer_at > since && (!s.shop_at || s.customer_at > s.shop_at);
  if (s.customer_confirmed_at) return unread(s.customer_confirmed_at) ? { ko: "확정한 손님이 글을 남겼어요", mine: true, done: false } : { ko: "주문 확정", mine: false, done: true };
  if (s.can_make === false) return { ko: "만들 수 없다고 알렸어요", mine: false, done: true };
  if (s.merchant_confirmed_at) return unread(s.merchant_confirmed_at) ? { ko: "손님이 글을 남겼어요", mine: true, done: false } : { ko: "손님 확인을 기다려요", mine: false, done: false };
  if (s.can_make && s.price_krw && unread(s.created_at)) return { ko: "손님 글을 읽고 견적을 다시 확인해 주세요", mine: true, done: false };
  if (s.fields.length && !fieldStates(s).some(isOpen)) return { ko: "견적을 적어 주세요", mine: true, done: false };
  if (s.shop_at && s.shop_at >= s.customer_at) return { ko: "손님 답을 기다려요", mine: false, done: false };
  return { ko: s.shop_at ? "손님이 답을 보냈어요" : "빠진 것을 물어봐 주세요", mine: true, done: false };
}

/** 상인이 견적을 보내지 못하는 이유. 비어 있으면 보낼 수 있다. */
export function quoteProblems(s: Sheet): string[] {
  const problems = fieldStates(s).filter(isOpen).map((f) => `${f.field.ko}: 값이 아직 확실하지 않습니다.`);
  if (!s.can_make || !s.fabric_ko || !s.price_krw || !s.due_date) return [...problems, "원단, 가격, 찾는 날을 저장해 주세요."];
  if (!s.translation) return [...problems, "영어 번역이 아직 없습니다. 견적을 다시 저장해 주세요."];
  const en = `${s.translation.fabric_en}\n${s.translation.note_en}`;
  const ko = `${s.fabric_ko}\n${s.note_ko}`;
  return [...problems, ...priceProblems(en, `${ko}\n${s.price_krw}원`), ...factProblems(en, `${ko}\n${s.due_date}`)];
}
