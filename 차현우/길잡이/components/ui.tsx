"use client";
import { useId } from "react";

export function Choice<T extends string>({ legend, hint, options, value, onChange, error }: { legend: string; hint?: string; options: { value: T; label: string; note?: string }[]; value: T | ""; onChange: (v: T) => void; error?: string }) {
  const id = useId();
  return (
    <fieldset className="field" aria-describedby={[hint && id + "h", error && id + "e"].filter(Boolean).join(" ") || undefined} data-error={error ? "" : undefined}>
      <legend>{legend}</legend>
      {hint && <p className="hint" id={id + "h"}>{hint}</p>}
      <div className="choices">
        {options.map((o) => (
          <label key={o.value} className="choice">
            <input type="radio" name={id} checked={value === o.value} onChange={() => onChange(o.value)} />
            <span>{o.label}{o.note && <small>{o.note}</small>}</span>
          </label>
        ))}
      </div>
      {error && <p className="error" id={id + "e"}>{error}</p>}
    </fieldset>
  );
}

export function DateField({ label, hint, value, onChange, error, unknown }: { label: string; hint?: string; value: string; onChange: (v: string) => void; error?: string; unknown?: { label: string; on: boolean; set: (on: boolean) => void } }) {
  const id = useId();
  return (
    <div className="field" data-error={error ? "" : undefined}>
      <label className="label" htmlFor={id}>{label}</label>
      {hint && <p className="hint" id={id + "h"}>{hint}</p>}
      <input id={id} type="date" min="1950-01-01" max="2099-12-31" value={value} disabled={unknown?.on} onChange={(e) => onChange(e.target.value)} aria-invalid={!!error} aria-describedby={[hint && id + "h", error && id + "e"].filter(Boolean).join(" ") || undefined} />
      {unknown && <label className="check"><input type="checkbox" checked={unknown.on} onChange={(e) => unknown.set(e.target.checked)} /><span>{unknown.label}</span></label>}
      {error && <p className="error" id={id + "e"}>{error}</p>}
    </div>
  );
}
