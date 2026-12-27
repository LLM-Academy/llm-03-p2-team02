"use client";
import { ErrorText } from "@/components/ErrorText";
import { useSend } from "@/components/useSend";

export function MessageForm({ id, token }: { id: string; token: string }) {
  const { send, busy, error } = useSend();

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    if (await send(`/api/inquiries/${id}/answer`, { token, text: f.get("text"), for_wearer: f.has("for_wearer") }, { done: "Sent. The shop reads it before you can confirm." })) form.reset();
  }

  return (
    <form onSubmit={submit}>
      <label>Write to the shop <small>Answer a question, or correct something on the sheet.</small><textarea name="text" required minLength={2} maxLength={2000} /></label>
      <label className="check"><input type="checkbox" name="for_wearer" /><span>Also show this on the measuring page, to help the person measuring</span></label>
      <button disabled={busy}>{busy ? "Sending…" : "Send"}</button>
      {error && <ErrorText>{error}</ErrorText>}
    </form>
  );
}
