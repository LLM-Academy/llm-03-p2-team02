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

export const Tulip = () => <svg className="tulip" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 29V18M16 25C9 25 5 22 3 17c7 0 11 3 13 8ZM16 22c5-1 9-5 10-9-6 1-9 4-10 9ZM7 5c3 1 6 4 9 8 3-4 6-7 9-8v5a9 9 0 0 1-18 0ZM11 8l5-5 5 5" /></svg>;

export const Links = ({ list }: { list?: { name: string; url: string }[] }) => <>{list?.map((x) => <span key={x.url}> <a href={x.url} target="_blank" rel="noreferrer">{x.name} (새 창)</a></span>)}</>;

/** 팀 결정사항 8번의 문구. 첫 질문 화면과 결과 화면에 같이 씁니다. */
export const Living = () => <p className="notice"><strong>가게에서 살기도 하시나요?</strong> 주거이전비와 이사비는 이 서비스에서 확인하지 않습니다. 조합이나 구청에 따로 확인하세요.</p>;
