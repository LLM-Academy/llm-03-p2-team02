"use client";
import { ErrorText } from "@/components/ErrorText";
import { useSend } from "@/components/useSend";

export function AnswerForm({ id }: { id: string }) {
  const { send, busy, error } = useSend();

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const reply_en = String(f.get("reply_en") ?? "").trim();
    if (await send(`/api/inquiries/${id}/draft`, { answer_ko: f.get("answer_ko"), for_wearer: f.has("for_wearer"), ...(reply_en && { reply_en }) }, { done: "영어로 옮겼습니다. 뜻을 확인하고 보내 주세요." })) form.reset();
  }

  return (
    <form onSubmit={submit}>
      <label>한국어로 쓰기 <small>자판의 마이크를 누르고 말로 하셔도 됩니다.</small>
        <textarea name="answer_ko" required minLength={2} maxLength={2000} placeholder="예: 팔을 내리고 어깨 끝부터 손목뼈까지 재 주세요…" />
      </label>
      <label className="check"><input type="checkbox" name="for_wearer" /><span>재는 법 설명입니다. 치수를 넣는 가족 화면에도 보여 주세요.</span></label>
      <details>
        <summary>AI 없이 영어로 직접 쓰기</summary>
        <label>영어 답장<textarea name="reply_en" lang="en" maxLength={4000} /></label>
      </details>
      <button disabled={busy}>{busy ? "만드는 중… (1분쯤)" : "영어로 옮기기"}</button>
      {error && <ErrorText>{error}</ErrorText>}
    </form>
  );
}
