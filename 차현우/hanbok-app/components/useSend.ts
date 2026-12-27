"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "./Toast";

/** API를 부르고 화면을 새로 고친다. 성공하면 done을 알리고, 실패하면 null을 돌려주며 error에 이유를 담는다. */
export function useSend() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function send<T = unknown>(url: string, body: unknown = {}, { method = "POST", done = "" } = {}): Promise<T | null> {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        setError(data?.error ?? "연결에 실패했습니다. / Connection failed. Please try again.");
        return null;
      }
      if (done) toast(done);
      return data as T;
    } catch {
      setError("인터넷 연결을 확인해 주세요. / Please check your connection.");
      return null;
    } finally {
      setBusy(false);
      router.refresh();
    }
  }
  return { send, busy, error, setError };
}
