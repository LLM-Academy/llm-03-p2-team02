import { CopyButton } from "@/components/CopyButton";
import { DeleteButton } from "@/components/DeleteButton";
import { requireStore } from "@/lib/auth";
import { sign } from "@/lib/auth/link";
import { query } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { PART_KEYS, PARTS, type Body } from "@/lib/measure";
import { CardForm } from "./CardForm";

export default async function Cards() {
  const store = await requireStore();
  const cards = await query<{ id: string; label: string; color_en: string; measurements: Body; delete_after: string }>(
    "select id, label, color_en, measurements, delete_after::text from cards where store_id = $1 order by created_at desc limit 100", [store.id]);
  return (
    <>
      <h1>내 한복 카드 만들기</h1>
      <p>체험한 손님의 치수를 저장하고 링크를 드리면, 귀국한 뒤에도 다시 주문할 수 있습니다.</p>
      <CardForm />
      <h2>만든 카드 <span className="count">{cards.length}</span></h2>
      {cards.length === 0 && <p>아직 만든 카드가 없습니다.</p>}
      {cards.map((c) => (
        <article className="item" key={c.id}>
          <h3>{c.label}</h3>
          <p>{PART_KEYS.filter((k) => c.measurements[k]).map((k) => `${PARTS[k].ko} ${c.measurements[k]}cm`).join(", ")}</p>
          <p className="fine">{formatDate(c.delete_after, "ko")}이 지나면 지워집니다.</p>
          <CopyButton path={`/c/${sign("card", c.id)}`} label="손님 카드 링크 복사" done="링크를 복사했습니다." failed="복사하지 못했습니다. 다시 눌러 주세요." />
          <DeleteButton url={`/api/cards/${c.id}`} warning="이 카드를 지울까요? 손님 링크도 열리지 않게 됩니다." />
        </article>
      ))}
    </>
  );
}
