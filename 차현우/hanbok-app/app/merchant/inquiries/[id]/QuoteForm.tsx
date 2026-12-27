"use client";
import { useState } from "react";
import { ErrorText } from "@/components/ErrorText";
import { useSend } from "@/components/useSend";
import type { Sheet } from "@/lib/sheet";

type Quote = Pick<Sheet, "id" | "version" | "fabric_ko" | "price_krw" | "due_date" | "note_ko" | "can_make" | "waived">;

export function QuoteForm({ sheet: s, loose, wants, wantsText }: { sheet: Quote; loose: { key: string; ko: string }[]; wants?: string; wantsText?: string }) {
  const { send, busy, error } = useSend();
  const [due, setDue] = useState(s.due_date ?? "");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    await send(`/api/inquiries/${s.id}`, {
      version: s.version, can_make: f.has("can_make") || undefined, fabric_ko: f.get("fabric_ko"), price_krw: Number(f.get("price_krw")), due_date: f.get("due_date"), note_ko: f.get("note_ko"), waived: f.getAll("waived"),
    }, { method: "PATCH", done: "저장했습니다. 아래에서 뜻을 확인하고 보내 주세요." });
  }

  return (
    <form onSubmit={submit}>
      <label>원단<input name="fabric_ko" required minLength={2} maxLength={200} defaultValue={s.fabric_ko ?? ""} placeholder="예: 연분홍 본견 저고리감…" autoComplete="off" /></label>
      <label>가격 (원)<input name="price_krw" type="number" inputMode="numeric" required min={1} max={100000000} defaultValue={s.price_krw ?? ""} /></label>
      <label>가게에서 찾는 날 {wantsText && <small>손님은 {wantsText}까지 바랍니다.</small>}<input name="due_date" type="date" required value={due} onChange={(e) => setDue(e.target.value)} /></label>
      {wants && due > wants && <p className="check-again" role="status">손님이 바라는 날보다 늦습니다. 손님에게 먼저 알려 주세요.</p>}
      <label>안내할 말 <small>없으면 비워 두세요.</small><textarea name="note_ko" maxLength={1000} defaultValue={s.note_ko} /></label>
      {loose.length > 0 && (
        <fieldset>
          <legend>없어도 만들 수 있는 치수</legend>
          {loose.map((f) => <label className="check" key={f.key}><input type="checkbox" name="waived" value={f.key} defaultChecked={s.waived.includes(f.key)} /><span>{f.ko} 없이 만들 수 있습니다</span></label>)}
        </fieldset>
      )}
      <label className="check"><input type="checkbox" name="can_make" required defaultChecked={s.can_make === true} /><span>이 치수와 원단으로 만들 수 있는지 직접 확인했습니다.</span></label>
      <button disabled={busy}>{busy ? "저장 중… (1분쯤)" : "저장하고 영어로 옮기기"}</button>
      {error && <ErrorText>{error}</ErrorText>}
    </form>
  );
}
