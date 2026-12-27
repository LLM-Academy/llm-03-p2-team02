import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/ActionButton";
import { CopyButton } from "@/components/CopyButton";
import { DeleteButton } from "@/components/DeleteButton";
import { ErrorText } from "@/components/ErrorText";
import { OrderSheet } from "@/components/OrderSheet";
import { replyProblems } from "@/lib/ai/guard";
import { requireStore } from "@/lib/auth";
import { sign } from "@/lib/auth/link";
import { query } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { customerText, getSheet, listMessages, type Message } from "@/lib/inquiry";
import { fieldStates, isOpen, quoteProblems, stage } from "@/lib/sheet";
import { AnswerForm } from "./AnswerForm";
import { QuoteForm } from "./QuoteForm";

function Reply({ id, m, known }: { id: string; m: Message; known: string }) {
  const problems = m.approved_at ? [] : replyProblems(m.reply_en, m.answer_ko, known);
  return (
    <section className={m.approved_at ? "reply" : "reply draft"}>
      <h3>{m.approved_at ? "보낸 글" : m.answer_ko ? "보내기 전에 뜻을 확인해 주세요" : "AI가 빠진 것을 물을 글을 준비했어요"}</h3>
      <p className="text">{m.back_ko ?? "직접 쓴 영어라 한국어 뜻이 없습니다. 영어를 아는 팀원과 확인해 주세요."}</p>
      <details>
        <summary>영어로 나가는 글 보기</summary>
        <p className="text" lang="en">{m.reply_en}</p>
        {m.answer_ko && <p>내가 쓴 글: {m.answer_ko}</p>}
      </details>
      {problems.map((p) => <ErrorText key={p}>{p}</ErrorText>)}
      {!m.approved_at && <ActionButton url={`/api/inquiries/${id}/approve`} body={{ message_id: m.id }} label="뜻이 맞아요, 보내기" busyLabel="보내는 중…" done="손님 화면에 글이 올라갔습니다." disabled={problems.length > 0} />}
    </section>
  );
}

export default async function OrderPage({ params }: PageProps<"/merchant/inquiries/[id]">) {
  const store = await requireStore();
  const { id } = await params;
  const s = await getSheet(id, store.id);
  if (!s) notFound();
  const [messages] = await Promise.all([listMessages(id), s.opened_at ? null : query("update inquiries set opened_at = now() where id = $1 and opened_at is null", [id])]);
  const open = fieldStates(s).filter(isOpen);
  const problems = quoteProblems(s);
  const known = customerText(s, messages);
  const wants = s.intake?.pickup_dates.at(-1);
  const drafts = messages.filter((m) => !m.approved_at);
  const sent = messages.filter((m) => m.approved_at);
  const fresh = sent.filter((m) => m.from_customer && (!s.shop_at || m.approved_at! > s.shop_at)); // 상인이 마지막으로 답한 뒤에 온 글
  const behind = !!s.intake && s.customer_messages > (s.intake.read ?? 0);
  return (
    <>
      <p><Link href="/merchant/inquiries">목록으로</Link></p>
      <h1>{stage(s).ko}</h1>
      <p className="text">{s.intake?.summary_ko ?? "AI가 아직 문의를 정리하지 못했습니다. 1분쯤 뒤에도 그대로면 아래 단추를 눌러 주세요."}</p>
      {!s.intake && <ActionButton url={`/api/inquiries/${id}/intake`} label="AI로 정리하기" busyLabel="정리하는 중… (1분쯤)" done="정리했습니다." />}
      <details><summary>손님이 쓴 영어 보기</summary><p className="text" lang="en">{s.item}{"\n\n"}{s.question}</p></details>

      {fresh.length > 0 && (
        <section className="notice">
          <h2>손님이 새로 쓴 글</h2>
          {fresh.map((m) => <p className="text" lang="en" key={m.id}>{m.reply_en}</p>)}
          <p>{behind ? "이 글은 아직 정리하지 못했습니다. 위 요약에 없습니다." : "한국어 뜻은 맨 위 요약에 들어 있습니다."}</p>
          {behind && <ActionButton url={`/api/inquiries/${id}/intake`} label="AI로 정리하기" busyLabel="정리하는 중… (1분쯤)" done="정리했습니다." />}
        </section>
      )}

      <OrderSheet sheet={s} first="ko" draft />

      {drafts.map((m) => <Reply key={m.id} id={id} m={m} known={known} />)}

      <details className="new" open={!drafts.length && open.length > 0}>
        <summary>손님에게 글 보내기</summary>
        <AnswerForm id={id} />
      </details>

        <details className="new" open={!s.merchant_confirmed_at && (!open.length || s.can_make === true)}>
          <summary>{s.customer_confirmed_at ? "확정한 주문 고치기 (손님이 다시 확인해야 해요)" : s.merchant_confirmed_at ? "보낸 견적 고치기" : "견적 쓰기"}</summary>
          {open.length > 0 && <p>아직 확실하지 않은 치수가 있습니다. 답을 기다리거나, 없어도 되는 치수라면 아래에서 표시해 주세요.</p>}
          <QuoteForm sheet={{ id, version: s.version, fabric_ko: s.fabric_ko, price_krw: s.price_krw, due_date: s.due_date, note_ko: s.note_ko, can_make: s.can_make, waived: s.waived }}
            loose={fieldStates(s).filter((f) => f.status !== "provided").map((f) => ({ key: f.field.key, ko: f.field.ko }))} wants={wants} wantsText={wants && formatDate(wants, "ko")} />
          {s.translation && !s.merchant_confirmed_at && s.can_make && (
            <section className="reply draft">
              <h3>손님에게 나가는 뜻을 확인해 주세요</h3>
              <p className="text">{s.translation.back_ko}</p>
              {problems.map((p) => <ErrorText key={p}>{p}</ErrorText>)}
              <ActionButton url={`/api/inquiries/${id}/confirm`} body={{ version: s.version }} label="맞아요, 견적 보내기" busyLabel="보내는 중…" done="견적을 보냈습니다. 손님이 확인하면 확정됩니다." disabled={problems.length > 0} />
            </section>
          )}
          {s.can_make && !s.translation && problems.map((p) => <ErrorText key={p}>{p}</ErrorText>)}
          {s.can_make !== false && !s.customer_confirmed_at && <ActionButton url={`/api/inquiries/${id}`} method="PATCH" body={{ version: s.version, can_make: false }} label="이 주문은 만들 수 없어요" busyLabel="알리는 중…" done="손님 화면에 만들 수 없다고 알렸습니다." plain />}
        </details>

      {sent.length > 0 && <h2>주고받은 글</h2>}
      {sent.map((m) => (m.from_customer
        ? <section className="reply" key={m.id}><h3>손님이 쓴 글</h3><p className="text" lang="en">{m.reply_en}</p></section>
        : <Reply key={m.id} id={id} m={m} known={known} />))}

      <details>
        <summary>팀이 메일 보낼 때, 지울 때</summary>
        <p translate="no">{s.email}</p>
        <CopyButton path={`/q/${sign("inquiry", id)}`} label="구매자 링크 복사" done="링크를 복사했습니다." failed="복사하지 못했습니다. 다시 눌러 주세요." />
        <CopyButton path={`/w/${sign("wearer", id)}`} label="착용자 링크 복사" done="링크를 복사했습니다." failed="복사하지 못했습니다. 다시 눌러 주세요." />
        {s.intake && !s.customer_confirmed_at && <ActionButton url={`/api/inquiries/${id}/intake`} label="AI로 다시 정리하기" busyLabel="정리하는 중… (1분쯤)" done="다시 정리했습니다." plain />}
        <p className="fine">{formatDate(s.delete_after, "ko")}이 지나면 저절로 지워집니다.</p>
        <DeleteButton url={`/api/inquiries/${id}`} back="/merchant/inquiries" warning="이 문의와 치수, 주고받은 글, 주문서를 모두 지울까요?" />
      </details>
    </>
  );
}
