import { connection } from "next/server";
import { CustomerPage } from "@/components/CustomerPage";
import { verify } from "@/lib/auth/link";
import { one, query } from "@/lib/db";
import { PART_KEYS, PARTS, type Body } from "@/lib/measure";
import { LATER } from "@/lib/later";
import { InquiryForm } from "./InquiryForm";

export const metadata = { title: "Ask a hanbok maker" };

export default async function InquiryPage({ searchParams }: PageProps<"/inquiry">) {
  await connection();
  const { store, card } = await searchParams;
  const stores = await query<{ id: string; name_en: string }>("select id, name_en from stores order by created_at, name_en");

  // 내 한복 카드의 「다시 주문」으로 들어오면 내용을 미리 채운다.
  const cardId = LATER && verify("card", typeof card === "string" ? card : undefined);
  const saved = cardId ? await one<{ store_id: string; color_en: string; measurements: Body }>("select store_id, color_en, measurements from cards where id = $1 and delete_after >= current_date", [cardId]) : undefined;
  const question = saved
    ? `I would like to order from my hanbok card.\nColor: ${saved.color_en}\n${PART_KEYS.filter((k) => saved.measurements[k]).map((k) => `${PARTS[k].en}: ${saved.measurements[k]} cm`).join("\n")}\n`
    : "";

  return (
    <CustomerPage>
      <h1>Ask a hanbok maker</h1>
      <p>This is a question, not an order. After you send it, you get a link for the person who will wear the hanbok, so they can enter their own measurements.</p>
      <InquiryForm stores={stores} storeId={saved?.store_id ?? (typeof store === "string" ? store : "")} question={question} />
    </CustomerPage>
  );
}
