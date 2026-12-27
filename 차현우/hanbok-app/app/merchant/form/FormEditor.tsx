"use client";
import { ErrorText } from "@/components/ErrorText";
import { useSend } from "@/components/useSend";
import type { Field } from "@/lib/fields";

export function FormEditor({ mine, rest }: { mine: Field[]; rest: Field[] }) {
  const { send, busy, error } = useSend();

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const fields: { key?: string; ko: unknown; how_ko: unknown }[] = [...mine, ...rest].filter((x) => f.has(`${x.key}.on`)).map((x) => ({ key: x.key, ko: x.ko, how_ko: f.get(`${x.key}.how`) }));
    if (String(f.get("new.ko")).trim()) fields.push({ ko: f.get("new.ko"), how_ko: f.get("new.how") });
    await send("/api/form", { fields }, { method: "PUT", done: "양식을 저장했습니다. 새 문의부터 쓰입니다." });
  }

  const row = (x: Field, on: boolean) => (
    <fieldset className="part" key={x.key}>
      <label className="check"><input type="checkbox" name={`${x.key}.on`} defaultChecked={on} /><strong>{x.ko}</strong></label>
      <div className="how">
        <label>재는 법<textarea name={`${x.key}.how`} maxLength={300} defaultValue={x.how_ko} /></label>
        <details><summary>영어로 나가는 글 보기</summary><p className="text" lang="en"><strong>{x.en}</strong>{"\n"}{x.how_en}</p>{x.back_ko && <p>뜻: {x.back_ko}</p>}</details>
      </div>
    </fieldset>
  );
  return (
    <form onSubmit={submit}>
      {mine.map((x) => row(x, true))}
      {rest.map((x) => row(x, false))}
      <fieldset>
        <legend>목록에 없는 치수 더하기</legend>
        <label>이름<input name="new.ko" maxLength={30} placeholder="예: 저고리 길이…" autoComplete="off" /></label>
        <label>재는 법<textarea name="new.how" maxLength={300} placeholder="예: 목 뒤 뼈부터 허리 위까지 잽니다…" /></label>
      </fieldset>
      <button disabled={busy}>{busy ? "저장 중… (1분쯤)" : "양식 저장"}</button>
      {error && <ErrorText>{error}</ErrorText>}
    </form>
  );
}
