import Link from "next/link";
import { requireStore } from "@/lib/auth";
import { sampleMode } from "@/lib/ai";
import { DEFAULT_FORM } from "@/lib/fields";
import { listSheets } from "@/lib/inquiry";
import { stage } from "@/lib/sheet";

export default async function MerchantHome() {
  const store = await requireStore();
  const stages = (await listSheets(store.id)).map(stage);
  const n = { mine: stages.filter((s) => s.mine).length, waiting: stages.filter((s) => !s.mine && !s.done).length };
  let ai = "";
  try { if (sampleMode()) ai = "지금은 연습용 예시 답이 나옵니다. AI 키를 넣으면 진짜 답으로 바뀝니다."; } catch { ai = "AI가 아직 연결되지 않았습니다."; }
  return (
    <>
      <h1>{store.name_ko} 사장님, 안녕하세요</h1>
      {ai && <p className="notice">{ai}</p>}
      <h2>오늘 할 일</h2>
      <ul className="todo">
        <li><Link href="/merchant/inquiries"><b>{n.mine}</b><span>사장님이 하실 일<small>{n.mine ? "질문을 보내거나 견적을 적어 주세요" : "모두 하셨습니다"}</small></span></Link></li>
        <li><Link href="/merchant/inquiries"><b>{n.waiting}</b><span>손님을 기다리는 주문서<small>손님이 답하면 위로 올라옵니다</small></span></Link></li>
      </ul>
      <h2>우리 가게 양식</h2>
      <p>꼭 받아야 하는 치수: {(store.form.length ? store.form : DEFAULT_FORM).map((f) => f.ko).join(", ")}</p>
      <p><Link href="/merchant/form">치수와 재는 법 고치기</Link></p>
    </>
  );
}
