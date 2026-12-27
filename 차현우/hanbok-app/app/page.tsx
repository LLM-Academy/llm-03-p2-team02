import Link from "next/link";
import { connection } from "next/server";
import { CustomerPage } from "@/components/CustomerPage";
import { Jeogori } from "@/components/Jeogori";
import { OrderSheet } from "@/components/OrderSheet";
import type { Listing } from "@/lib/ai/schema";
import { query } from "@/lib/db";
import { DEFAULT_FORM } from "@/lib/fields";
import { LATER } from "@/lib/later";

// 기획안 2쪽의 시연 예시
const EXAMPLE = {
  no: 1, fields: DEFAULT_FORM, measured: {}, waived: [], can_make: null, fabric_ko: null, note_ko: "", translation: null, price_krw: null, due_date: null, merchant_confirmed_at: null, customer_confirmed_at: null,
  intake: { summary_ko: "", item_ko: "한복", wearer: { en: "Mother", ko: "어머니" }, color: { en: "Pale pink", ko: "연분홍" }, pickup_dates: ["2027-03-15"], said: [{ key: "height", value: 165, unit: "cm" as const }] },
};

export default async function Home() {
  await connection();
  const items = !LATER ? [] : await query<{ id: string; store_id: string; name_en: string; result: Listing; photo_id: string | null }>(
    `select l.id, l.store_id, s.name_en, l.result,
       (select p.id from photos p where p.listing_id = l.id order by p.position limit 1) as photo_id
     from listings l join stores s on s.id = l.store_id where l.approved_at is not null order by l.approved_at desc limit 20`,
  );
  return (
    <CustomerPage wide>
      <section className="hero">
        <div>
          <h1>Hanbok from Busan, for family far away</h1>
          <p>You choose it at Busan Jin Market. The person who will wear it enters their own measurements from home, and the shop confirms the fabric, the price and the date.</p>
          <Link className="button gold" href="/inquiry">Ask a hanbok maker</Link>
          <p className="fine">Asking is free. This is a pilot service.</p>
        </div>
        <Jeogori />
      </section>

      <section className="talk" aria-labelledby="how">
        <h2 id="how">Three people, one order sheet</h2>
        <div className="how-grid">
          <ol>
            <li className="you"><b>You, in Busan</b><p>Ask in English. Send the measuring link to your family.</p></li>
            <li className="you"><b>Your family, at home</b><p>Follow the shop’s own guide and enter each number in cm or inches.</p></li>
            <li className="shop"><b>The hanbok maker</b><p>Checks that it can be made, then sets the fabric, price and date.</p></li>
          </ol>
          <div className="example">
            <p className="fine">Example with made-up details</p>
            <OrderSheet sheet={EXAMPLE} first="en" />
          </div>
        </div>
        <p>You and the shop read the same sheet, each in your own language. It stays “In consultation” until you both confirm. You pick the hanbok up at the shop.</p>
      </section>

      {LATER &&       <section className="shops" aria-labelledby="shops">
        <h2 id="shops">From the shops</h2>
        {items.length === 0 && <p>The shops are still preparing their pages. You can already <Link href="/inquiry">send a question</Link>.</p>}
        {items.map((i) => (
          <article key={i.id}>
            {i.photo_id && <img src={`/api/photos/${i.photo_id}`} alt={`Hanbok from ${i.name_en}`} width={480} height={360} loading="lazy" />}
            <div>
              <h3>{i.name_en}</h3>
              <p>{i.result.maps_en}</p>
              <Link href={`/inquiry?store=${i.store_id}`}>Ask {i.name_en}</Link>
            </div>
          </article>
        ))}
      </section>}
    </CustomerPage>
  );
}
