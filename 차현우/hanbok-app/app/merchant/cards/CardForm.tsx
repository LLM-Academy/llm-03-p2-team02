"use client";
import { ErrorText } from "@/components/ErrorText";
import { useSend } from "@/components/useSend";
import { PART_KEYS, PARTS } from "@/lib/measure";

const COLORS = [["분홍", "Pink"], ["진자주", "Deep purple"], ["빨강", "Red"], ["남색", "Navy"], ["하늘색", "Sky blue"], ["초록", "Green"], ["노랑", "Yellow"], ["상아색", "Ivory"]];

export function CardForm() {
  const { send, busy, error } = useSend();

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const measurements = Object.fromEntries(PART_KEYS.filter((k) => f.get(k)).map((k) => [k, Number(f.get(k))]));
    if (await send("/api/cards", { label: f.get("label"), color_en: f.get("color_en"), measurements, consent: f.has("consent") }, { done: "카드를 만들었습니다. 아래에서 링크를 복사해 주세요." })) form.reset();
  }

  return (
    <form onSubmit={submit}>
      <label>구분할 별명 <small>손님 이름은 적지 마세요.</small><input name="label" required maxLength={50} placeholder="예: 12월 30일 오후 손님…" autoComplete="off" /></label>
      <label>어울린 색<select name="color_en">{COLORS.map(([ko, en]) => <option key={en} value={en}>{ko}</option>)}</select></label>
      <fieldset>
        <legend>치수 <small>cm로, 하나 이상 적어 주세요.</small></legend>
        {PART_KEYS.map((k) => <label key={k}>{PARTS[k].ko}<input name={k} type="number" inputMode="decimal" step="0.1" min="0.1" max="300" /></label>)}
      </fieldset>
      <label className="check"><input type="checkbox" name="consent" required /><span>손님에게 치수를 14일 동안 보관한다고 알리고 동의를 받았습니다.</span></label>
      <button disabled={busy}>{busy ? "저장 중…" : "카드 만들기"}</button>
      {error && <ErrorText>{error}</ErrorText>}
    </form>
  );
}
