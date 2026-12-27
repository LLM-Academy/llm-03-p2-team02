import { notFound } from "next/navigation";
import { CustomerPage } from "@/components/CustomerPage";
import { verify } from "@/lib/auth/link";
import { formatDate } from "@/lib/format";
import { getSheet, listMessages } from "@/lib/inquiry";
import { fieldStates } from "@/lib/sheet";
import { MeasureForm } from "./MeasureForm";

export const metadata = { title: "Your measurements", referrer: "no-referrer", robots: { index: false } };

/** 착용자에게는 재는 데 필요한 것만 보여 준다. 구매자의 이메일, 가격, 대화는 넘기지 않는다. */
export default async function Wearer({ params }: PageProps<"/w/[token]">) {
  const { token } = await params;
  const id = verify("wearer", token);
  const s = id && (await getSheet(id));
  if (!s) notFound();
  const help = (await listMessages(id)).filter((m) => m.for_wearer && m.approved_at);
  const items = fieldStates(s).map(({ field, status, values }) => ({
    key: field.key, name: field.en, how: field.how_en, status, entry: s.measured[field.key] ?? null,
    said: s.measured[field.key] && status !== "conflict" ? [] : values.filter((v) => v !== values.at(-1) || !s.measured[field.key]),
  }));
  return (
    <CustomerPage>
      <h1>Measurements for your hanbok</h1>
      <p>{s.name_en} in Busan, Korea needs these numbers. Use a soft tape measure, and ask someone to help you if you can.</p>
      {help.length > 0 && <section className="notice"><h2>Extra help</h2>{help.map((m) => <p key={m.id}><strong>{m.from_customer ? "From the buyer:" : `From ${s.name_en}:`}</strong> {m.reply_en}</p>)}</section>}
      {s.customer_confirmed_at
        ? <p className="notice ok"><strong>This order is confirmed.</strong> Contact the shop if a measurement needs to change.</p>
        : <MeasureForm id={s.id} token={token} items={items} saved={!!s.wearer_at} />}
      <p className="fine">Only the shop, our project team and the person who sent you this link can see what you enter. If you write a note, an AI service in the United States translates it for the shop. This page stops working after {formatDate(s.delete_after, "en")}, and we delete the numbers.</p>
    </CustomerPage>
  );
}
