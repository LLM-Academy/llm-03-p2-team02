"use client";
import { useRef, useState } from "react";
import { ErrorText } from "@/components/ErrorText";
import { useSend } from "@/components/useSend";

const MAX_SIDE = 1280;
const MAX_CHARS = 800_000; // app/api/listings의 한도와 같아야 한다

/** 휴대폰 사진을 줄여 JPEG base64로 바꾼다. 위치 정보 같은 숨은 정보도 함께 사라진다. */
async function shrink(file: File): Promise<string> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  let data = "";
  for (const quality of [0.8, 0.6, 0.4, 0.2]) {
    data = canvas.toDataURL("image/jpeg", quality).split(",")[1];
    if (data.length <= MAX_CHARS) break;
  }
  return data;
}

export function NewListing() {
  const { send, busy, error, setError } = useSend();
  const started = useRef("");
  const [formKey, setFormKey] = useState(0);
  const begin = () => { started.current ||= new Date().toISOString(); };

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    begin();
    const f = new FormData(e.currentTarget);
    const files = (f.getAll("photos") as File[]).filter((p) => p.size > 0);
    if (files.length > 5) return setError("사진은 5장까지 올릴 수 있습니다.");
    let photos: string[];
    try {
      photos = await Promise.all(files.map(shrink));
    } catch {
      return setError("열 수 없는 사진이 있습니다. 다른 사진을 골라 주세요.");
    }
    if (await send("/api/listings", { description_ko: f.get("description_ko"), photos, started_at: started.current }, { done: "영어 글을 만들었습니다. 아래에서 뜻을 확인해 주세요." })) {
      started.current = "";
      setFormKey((k) => k + 1);
    }
  }

  return (
    <form key={formKey} onSubmit={submit} onFocus={begin}>
      <label>한복 사진 <small>1장에서 5장까지 고를 수 있습니다.</small><input name="photos" type="file" accept="image/*" multiple required /></label>
      <label>한국어로 설명해 주세요
        <textarea name="description_ko" required minLength={5} maxLength={3000} placeholder="예: 분홍 비단으로 만든 돌 한복이에요. 가격은 25만 원이고 2주 걸려요…" />
      </label>
      <p className="fine">자판의 마이크를 누르고 말로 하셔도 됩니다. 가격은 숫자로 적어 주세요.</p>
      <button disabled={busy}>{busy ? "만드는 중… (1분쯤)" : "영어 글 만들기"}</button>
      {error && <ErrorText>{error}</ErrorText>}
    </form>
  );
}

export function EditDescription({ id, description }: { id: string; description: string }) {
  const { send, busy, error } = useSend();
  return (
    <details>
      <summary>설명을 고쳐서 다시 만들기</summary>
      <form onSubmit={(e) => { e.preventDefault(); send(`/api/listings/${id}`, { description_ko: new FormData(e.currentTarget).get("description_ko") }, { method: "PATCH", done: "다시 만들었습니다. 뜻을 확인해 주세요." }); }}>
        <label>한국어 설명<textarea name="description_ko" required minLength={5} maxLength={3000} defaultValue={description} /></label>
        <button disabled={busy}>{busy ? "만드는 중…" : "다시 만들기"}</button>
        {error && <ErrorText>{error}</ErrorText>}
      </form>
    </details>
  );
}
