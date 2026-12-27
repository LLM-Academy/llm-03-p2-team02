import { notFound } from "next/navigation";
import { ActionButton } from "@/components/ActionButton";
import { CopyButton } from "@/components/CopyButton";
import { CustomerPage } from "@/components/CustomerPage";
import { OrderSheet } from "@/components/OrderSheet";
import { sign, verify } from "@/lib/auth/link";
import { formatDate } from "@/lib/format";
import { getSheet, listMessages } from "@/lib/inquiry";
import { fieldStates, isOpen } from "@/lib/sheet";
import { MessageForm } from "./MessageForm";

export const metadata = { title: "Your order", referrer: "no-referrer", robots: { index: false } };

export default async function BuyerOrder({ params }: PageProps<"/q/[token]">) {
  const { token } = await params;
  const id = verify("inquiry", token);
  const s = id && (await getSheet(id));
  if (!s) notFound();
  // 승인된 것만 고른다. 초안은 이 화면으로 절대 넘기지 않는다.
  const messages = (await listMessages(id)).filter((m) => m.approved_at);
  const open = fieldStates(s).filter(isOpen).map((f) => f.field.en.toLowerCase());
  const wearer = `/w/${sign("wearer", s.id)}`;
  return (
    <CustomerPage>
      <h1>Your hanbok with {s.name_en}</h1>
      <div className="notice">
        <p><strong>Save this link.</strong> Answers from the shop appear on this page. Keep it to yourself: anyone with it can confirm the order.</p>
        <CopyButton path={`/q/${token}`} label="Copy my link" done="Link copied." failed="Copy the address from your browser instead." />
      </div>

      {s.customer_confirmed_at && <p className="notice ok"><strong>You and the shop have both confirmed this order.</strong> Pick it up at the shop on {formatDate(s.due_date!, "en")}. You pay the shop directly.</p>}
      {s.can_make === false && <p className="notice"><strong>The shop cannot make this order from measurements sent from abroad.</strong> Send a message below if you would like to ask about something else.</p>}
      {!s.intake && <p className="notice">We are filling in the sheet from your message. Reload this page in about a minute.</p>}
      <OrderSheet sheet={s} first="en" />
      {s.merchant_confirmed_at && !s.customer_confirmed_at && (
        <section className="step">
          <h2>Check the sheet and confirm</h2>
          <p>The shop has set the fabric, the price and the date. Until you confirm, this is still a consultation and nothing is ordered.</p>
          <ActionButton url={`/api/inquiries/${s.id}/confirm`} body={{ version: s.version, token }} label="Everything is correct" busyLabel="Confirming…" done="Confirmed. The shop can see it now." />
        </section>
      )}
      {open.length > 0 && s.can_make !== false && !s.customer_confirmed_at && (
        <section className="step">
          <h2>Ask the person who will wear it</h2>
          <p>Still needed: {open.join(", ")}. Send this measuring page to them. It shows the shop’s own guide, and it does not show your email, the price or this page.</p>
          <CopyButton path={wearer} label="Copy the measuring link" done="Link copied. Send it to the person who will wear the hanbok." failed="Open the page and copy its address instead." />
          <p><a href={wearer} target="_blank" rel="noreferrer">Open the measuring page on this device</a></p>
        </section>
      )}

      <h2>Messages</h2>
      <ol className="thread">
        <li className="you"><b>You asked about {s.item}</b><p>{s.question}</p></li>
        {messages.map((m) => <li className={m.from_customer ? "you" : "shop"} key={m.id}><b>{m.from_customer ? "You wrote" : `${s.name_en} wrote`}</b><p>{m.reply_en}</p></li>)}
        {messages.length === 0 && <li className="shop waiting"><b>{s.name_en}</b><p>No answer yet. We will email you when the shop replies.</p></li>}
      </ol>
      <MessageForm id={s.id} token={token} />
    </CustomerPage>
  );
}
