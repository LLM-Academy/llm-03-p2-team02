"use client";
import Link from "next/link";
import { ErrorText } from "@/components/ErrorText";
import { useSend } from "@/components/useSend";
import type { Entry, Status, Unit } from "@/lib/sheet";

type Item = { key: string; name: string; how: string; status: Status; entry: Entry | null; said: { value: number; unit: Unit | null }[] };
const show = (v: { value: number; unit: Unit | null }) => `${v.value}${v.unit ? ` ${v.unit}` : ""}`;

export function MeasureForm({ id, token, items, saved }: { id: string; token: string; items: Item[]; saved: boolean }) {
  const { send, busy, error } = useSend();

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const values = Object.fromEntries(items.map(({ key }) => {
      const value = f.get(`${key}.value`);
      return [key, { ...(value && { value: Number(value) }), unit: f.get(`${key}.unit`) ?? undefined, cannot: f.has(`${key}.cannot`), again: f.has(`${key}.again`) }];
    }));
    const r = await send<{ open: number }>(`/api/inquiries/${id}/measure`, { token, values, note: f.get("note"), consent: f.has("consent") }, { done: "Saved. Thank you!" });
    if (r) {
      (form.elements.namedItem("note") as HTMLTextAreaElement).value = "";
      form.scrollIntoView({ block: "start" });
    }
  }

  const waiting = items.filter((i) => i.status === "conflict" || i.status === "unit");
  return (
    <form onSubmit={submit} className="measure">
      {saved && <p className={waiting.length ? "notice" : "notice ok"} role="status">{waiting.length ? <><strong>Saved, but please check again:</strong> {waiting.map((i) => i.name.toLowerCase()).join(", ")}.</> : <><strong>Saved.</strong> You can still change your numbers here.</>}</p>}
      {items.map((i) => {
        const start = i.entry ?? (i.said.length === 1 ? i.said[0] : null);
        return (
          <fieldset key={i.key}>
            <legend>{i.name}</legend>
            <p id={`${i.key}-how`}>{i.how}</p>
            {i.said.length > 0 && (
              <p className={i.status === "provided" ? "fine" : "check-again"}>
                {i.status === "conflict" ? <>The buyer’s message says {i.said.map(show).join(" and ")}{i.entry?.value ? <>, but you entered {i.entry.value} {i.entry.unit}</> : null}. Please measure again.</>
                  : i.status === "unit" ? <>The buyer’s message says {show(i.said[0])} without a unit. Is it cm or inches?</>
                  : <>The buyer’s message says {show(i.said[0])}. Change it if it is wrong.</>}
              </p>
            )}
            <div className="amount">
              <input name={`${i.key}.value`} type="number" inputMode="decimal" step="0.1" min="1" max="250" aria-label={`${i.name}, number`} aria-describedby={`${i.key}-how`} defaultValue={start?.value} />
              {(["cm", "in"] as const).map((u) => <label key={u}><input type="radio" name={`${i.key}.unit`} value={u} defaultChecked={start?.unit === u} />{u === "cm" ? "cm" : "inches"}</label>)}
            </div>
            {i.status === "conflict" && <label className="check"><input type="checkbox" name={`${i.key}.again`} /><span>I measured again. My number is correct.</span></label>}
            <label className="check cannot"><input type="checkbox" name={`${i.key}.cannot`} defaultChecked={i.entry?.cannot} /><span>I can’t measure this. Please help me.</span></label>
          </fieldset>
        );
      })}
      <label>Note to the shop <small>Optional. Tell them what was hard to measure.</small><textarea name="note" maxLength={1000} /></label>
      <label className="check">
        <input type="checkbox" name="consent" required />
        <span>These are my measurements, or I have the wearer’s permission. I agree to share them with the shop and the buyer. <Link href="/privacy" target="_blank">Privacy notice</Link></span>
      </label>
      <button disabled={busy}>{busy ? "Saving…" : "Save measurements"}</button>
      {error && <ErrorText>{error}</ErrorText>}
    </form>
  );
}
