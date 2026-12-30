"use client";
import App from "@/components/App";
import type { Think } from "@/pipeline/run";
const think: Think = async (msgs, landlord, signal) => {
  const r = await (await fetch("/api/find", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ msgs, landlord }), signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(45000)]) : AbortSignal.timeout(45000) })).json();
  return r.ok ? r.found : null;
};
export default function Home({ ai }: { ai: boolean }) { return <App think={ai ? think : null} />; }
