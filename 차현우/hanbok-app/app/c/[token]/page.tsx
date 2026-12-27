import Link from "next/link";
import { notFound } from "next/navigation";
import { CustomerPage } from "@/components/CustomerPage";
import { verify } from "@/lib/auth/link";
import { formatDate } from "@/lib/format";
import { one } from "@/lib/db";
import { PART_KEYS, PARTS, type Body } from "@/lib/measure";

export default async function HanbokCard({ params }: PageProps<"/c/[token]">) {
  const { token } = await params;
  const id = verify("card", token);
  const card = id && (await one<{ name_en: string; color_en: string; measurements: Body; delete_after: string }>(
    "select s.name_en, c.color_en, c.measurements, c.delete_after::text from cards c join stores s on s.id = c.store_id where c.id = $1 and c.delete_after >= current_date", [id]));
  if (!card) notFound();
  return (
    <CustomerPage>
      <h1>My hanbok card</h1>
      <section className="hanbok-card">
        <h2>{card.name_en}</h2>
        <p className="color">Your color<strong>{card.color_en}</strong></p>
        <dl>{PART_KEYS.filter((k) => card.measurements[k]).map((k) => (
          <div key={k}><dt>{PARTS[k].en}</dt><dd>{card.measurements[k]}&nbsp;cm</dd></div>
        ))}</dl>
      </section>
      <Link className="button" href={`/inquiry?card=${encodeURIComponent(token)}`}>Order again</Link>
      <p className="fine">Save this link. We delete this card after {formatDate(card.delete_after, "en")}.</p>
    </CustomerPage>
  );
}
