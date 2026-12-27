"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ErrorText } from "./ErrorText";
import { useSend } from "./useSend";

export function DeleteButton({ url, warning, back }: { url: string; warning: string; back?: string }) {
  const { send, busy, error } = useSend();
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  if (!asking) return <button type="button" className="quiet" onClick={() => setAsking(true)}>지우기</button>;
  return (
    <div className="ask">
      <p role="alert">{warning} 되돌릴 수 없습니다.</p>
      <button type="button" className="danger" disabled={busy} onClick={async () => { if ((await send(url, {}, { method: "DELETE", done: "지웠습니다." })) && back) router.replace(back); }}>{busy ? "지우는 중…" : "네, 지웁니다"}</button>
      <button type="button" className="plain" disabled={busy} onClick={() => setAsking(false)}>그만두기</button>
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  );
}
