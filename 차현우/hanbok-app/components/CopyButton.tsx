"use client";
import { toast } from "./Toast";

/** path가 있으면 앞에 사이트 주소를 붙여 복사한다. */
export function CopyButton({ text, path, label, done, failed }: { text?: string; path?: string; label: string; done: string; failed: string }) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(path ? location.origin + path : (text ?? ""));
      toast(done);
    } catch {
      toast(failed);
    }
  }
  return <button type="button" className="plain" onClick={copy}>{label}</button>;
}
