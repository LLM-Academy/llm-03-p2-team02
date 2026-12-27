"use client";
import { CustomerPage } from "@/components/CustomerPage";

export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <CustomerPage>
      <h1>This page did not load</h1>
      <p>Your information is safe. Check your connection and try again.</p>
      <button type="button" onClick={() => retry()}>Try again</button>
    </CustomerPage>
  );
}
