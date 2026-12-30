"use client";
import { useId } from "react";

export function Choice<T extends string>({ legend, hint, options, value, onChange, error, hideLegend }: { hideLegend?: boolean; legend: string; hint?: string; options: { value: T; label: string; note?: string }[]; value: T | ""; onChange: (v: T) => void; error?: string }) {
  const id = useId();
  return (
    <fieldset className="field" aria-describedby={[hint && id + "h", error && id + "e"].filter(Boolean).join(" ") || undefined} data-error={error ? "" : undefined}>
      <legend className={hideLegend ? "sr" : undefined}>{legend}</legend>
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

/** 화면 하나. 단추는 항상 아래쪽에 둡니다. */
export function Screen({ tag, title, lead, warn, children, acts, links }: { tag?: React.ReactNode; title: React.ReactNode; lead?: React.ReactNode; warn?: boolean; children?: React.ReactNode; acts?: React.ReactNode; links?: React.ReactNode }) {
  return (
    <section className="screen" data-warn={warn ? "" : undefined}>
      {tag && <p className="tag">{tag}</p>}
      <h1 tabIndex={-1}>{title}</h1>
      {lead && <p className="lead">{lead}</p>}
      {children}
      {(acts || links) && <div className="acts no-print">{acts}{links && <div className="under">{links}</div>}</div>}
    </section>
  );
}

/** 누르면 바로 다음으로 가는 단추 묶음 */
export const Pick = <T extends string>({ options, value, onPick }: { options: [T, string][]; value: string; onPick: (v: T) => void }) => <>{options.map(([v, label]) => <button key={v} className="plain" aria-pressed={value === v} onClick={() => onPick(v)}>{label}</button>)}</>;

export const Btn = (p: React.ButtonHTMLAttributes<HTMLButtonElement>) => <button type="button" className="primary" {...p} />;
export const Alt = (p: React.ButtonHTMLAttributes<HTMLButtonElement>) => <button type="button" className="plain" {...p} />;
export const Go = (p: React.ButtonHTMLAttributes<HTMLButtonElement>) => <button type="button" className="link" {...p} />;

export const REQUEST = "안녕하세요. 구역 안에서 가게를 빌려 영업하고 있습니다. 이주와 보상 때 내야 하는 서류 목록과 제출 기한이 적힌 안내문을 받을 수 있을까요? 정비구역을 처음 지정할 때의 주민공람 공고일과 감정평가 일정도 알려 주시면 고맙겠습니다.";

export async function copyText(text: string): Promise<string> {
  try {
    await navigator.clipboard.writeText(text);
    return "복사했습니다. 문자나 카카오톡에 붙여 넣으세요.";
  } catch {
    return "복사하지 못했습니다. 글을 길게 눌러 복사해 주세요.";
  }
}
