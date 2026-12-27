"use client";
import { useEffect, useState } from "react";

/** 어느 화면에서든 부르면 아래쪽에 잠깐 나타난다. */
export const toast = (message: string) => window.dispatchEvent(new CustomEvent("toast", { detail: message }));

export function Toast() {
  const [message, setMessage] = useState("");
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const show = (e: Event) => {
      setMessage((e as CustomEvent<string>).detail);
      clearTimeout(timer);
      timer = setTimeout(() => setMessage(""), 5000);
    };
    window.addEventListener("toast", show);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("toast", show);
    };
  }, []);
  return <div className="toast" role="status">{message && <p>{message}</p>}</div>;
}
