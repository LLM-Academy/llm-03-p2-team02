"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ErrorText } from "@/components/ErrorText";
import { useSend } from "@/components/useSend";

export function InquiryForm({ stores, storeId, question }: { stores: { id: string; name_en: string }[]; storeId: string; question: string }) {
  const { send, busy, error } = useSend();
  const router = useRouter();

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const done = await send<{ link: string }>("/api/inquiries", { ...Object.fromEntries(f), consent: f.has("consent") });
    if (done) router.push(done.link);
  }

  return (
    <form onSubmit={submit}>
      <label>Shop
        <select name="store_id" defaultValue={stores.some((s) => s.id === storeId) ? storeId : stores[0]?.id}>
          {stores.map((s) => <option key={s.id} value={s.id}>{s.name_en}</option>)}
        </select>
      </label>
      <label>What are you looking for?
        <input name="item" required minLength={2} maxLength={200} placeholder="Hanbok for my mother…" autoComplete="off" defaultValue={question ? "Hanbok from my card" : ""} />
      </label>
      <label>When would you like to pick it up in Busan? <small>Optional. This is a request, and the shop sets the final date.</small><input name="needed_by" type="date" /></label>
      <label>Your question <small>Tell us who will wear it, the color, and any measurements you know. Always write cm or inches.</small><textarea name="question" required minLength={5} maxLength={2000} defaultValue={question} /></label>
      <label>Email<input name="email" type="email" required maxLength={200} autoComplete="email" spellCheck={false} /></label>
      <label className="check">
        <input type="checkbox" name="consent" required />
        <span>I have the wearer’s permission to share their details. I agree that my message is shared with the shop and processed by an AI service in the United States. <Link href="/privacy" target="_blank">Privacy notice</Link></span>
      </label>
      <button disabled={busy}>{busy ? "Sending…" : "Send my question"}</button>
      {error && <ErrorText>{error}</ErrorText>}
    </form>
  );
}
