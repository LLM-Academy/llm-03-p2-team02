"use client";
import { ErrorText } from "./ErrorText";
import { useSend } from "./useSend";

export function ActionButton({ url, body, method, label, busyLabel = "처리 중…", done, disabled, plain }: { url: string; body?: unknown; method?: string; label: string; busyLabel?: string; done: string; disabled?: boolean; plain?: boolean }) {
  const { send, busy, error } = useSend();
  return (
    <>
      <button type="button" className={plain ? "plain" : undefined} disabled={disabled || busy} onClick={() => send(url, body, { method, done })}>{busy ? busyLabel : label}</button>
      {error && <ErrorText>{error}</ErrorText>}
    </>
  );
}
