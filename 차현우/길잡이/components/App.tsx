"use client";
import { useEffect, useRef, useState } from "react";
import industries from "@/data/industries.json";
import sample from "@/data/sample_doc.json";
import checklist from "@/data/checklist.json";
import { check, stopReasons, type Input } from "@/lib/rules";
import { FIELDS, fromText, type Extraction, type FieldKey } from "@/lib/extract";
import { canOpen, DATES, gather, required, badDate, clear, HOME_NOTICE, HOME_ZONE, initial, isDemo, isHomeZone, load, permitNeedOf, save, stageOf, STAGES, type Doc, type Edit, type Saved } from "@/lib/state";
import { findZone, ZONE_STAGE, type Where } from "@/lib/zone";
import help from "@/data/help.json";
import { firstPages, MAX } from "@/lib/firstPages";
import { readOnDevice } from "@/lib/deviceRead";
import { Choice, DateField, Living, Tulip } from "./ui";
import AddressSearch from "./AddressSearch";
import Mixups from "./Mixups";
import Reading from "./Reading";
import Results from "./Results";
import Terms from "./Terms";

const SAMPLE = "가상 고시문에서 구역 이름과 날짜를 찾고 있습니다.";
const STEPS = ["사업", "가게", "건물", "문서", "확인", "결과"];

/** 휴대폰 사진은 4MB를 자주 넘으므로 긴 쪽 2400px로 줄여 보냅니다. */
async function shrink(file: File): Promise<File> {
  if (file.type === "application/pdf" && file.size > MAX) return firstPages(file);
  if (!file.type.startsWith("image/") || file.size < 1.5 * 1024 * 1024) return file;
  const bmp = await createImageBitmap(file);
  const r = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * r);
  c.height = Math.round(bmp.height * r);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", 0.85));
  return blob ? new File([blob], file.name, { type: "image/jpeg" }) : file;
}

async function askAI(f: File): Promise<Pick<Doc, "model" | "extraction" | "papers"> | { message: string }> {
  try {
    const form = new FormData();
    form.set("file", f);
    form.set("consent", "yes");
    const res = await fetch("/api/extract", { method: "POST", body: form });
    const body = await res.json().catch(() => null);
    if (res.ok && body?.state === "CONFIRM") return { model: body.model, extraction: body.extraction, papers: body.papers };
    return { message: body?.message ?? "문서를 읽지 못했습니다. 다시 하거나 직접 적어 주세요." };
  } catch {
    return { message: "인터넷 연결을 확인하고 다시 해 주세요." };
  }
}

export default function App() {
  const [s, setS] = useState<Saved | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState("");
  const [shot, setShot] = useState("");
  const [found, setFound] = useState<Extraction | null>(null);
  const [docError, setDocError] = useState("");
  const [preview, setPreview] = useState<{ url: string; image: boolean } | null>(null);
  const [addr, setAddr] = useState("");
  const [where, setWhere] = useState<Where | null>(null);
  const [finding, setFinding] = useState<"" | "검색" | "직접" | "실패">("");
  const head = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const uploading = useRef(false);
  const [merging, setMerging] = useState<Saved | null>(null);
  const timer = useRef(0);

  // 저장된 기록은 브라우저에만 있어서 첫 화면을 그린 뒤에 읽습니다.
  useEffect(() => {
    const first = load() ?? initial;
    setS(first);
    // 휴대폰의 뒤로 가기가 앱을 나가지 않고 앞 화면으로 가게 합니다.
    // Next.js가 넣어 둔 값을 지우면 뒤로 갈 때마다 페이지가 새로 고쳐집니다.
    window.history.replaceState({ ...window.history.state, step: first.step }, "");
    const onPop = (e: PopStateEvent) => {
      const step = e.state?.step;
      if (typeof step !== "number") return;
      if (uploading.current) return window.history.pushState({ step: 4 }, "");
      // 가상 문서를 넣거나 결과를 모으는 도중에 뒤로 가면 멈춥니다.
      window.clearTimeout(timer.current);
      setMerging(null);
      setBusy(false);
      moved.current = true;
      setErrors({});
      setDocError("");
      setS((x) => x && { ...x, step: canOpen(x, step) ? step : 1 });
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  useEffect(() => { if (s) save(s); }, [s]);
  useEffect(() => {
    if (!moved.current) return;
    window.scrollTo(0, 0);
    head.current?.focus();
  }, [s?.step]);

  if (!s) return <main className="page" aria-busy="true" />;
  const i = s.input;
  const put = (p: Partial<Saved>) => setS({ ...s, ...p });
  const set = (p: Partial<Input>) => {
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !(k in p))));
    put({ input: { ...i, ...p } });
  };
  const go = (step: number, p: Partial<Saved> = {}) => { moved.current = true; setErrors({}); setDocError(""); if (step !== s.step) window.history.pushState({ step }, ""); put({ ...p, step }); };

  /** 도로명으로 먼저 찾고, 없으면 지번으로 찾습니다. */
  function locate(...names: string[]) {
    const all = names.filter(Boolean).map(findZone);
    if (!all.length) return;
    const w = { ...(all.find((x) => x.side !== "unknown") ?? all[0]), nearby: [...new Set(all.flatMap((x) => x.nearby))] };
    setWhere(w);
    if (w.side === "in") set({ projectType: "재개발" });
    else if (where?.side === "in") set({ projectType: "" });
  }

  const dontKnow = (k: keyof Input, label = "날짜를 모릅니다") => ({ label, on: !!i.unknown?.includes(k), set: (on: boolean) => set({ [k]: "", unknown: [...(i.unknown ?? []).filter((x) => x !== k), ...(on ? [k] : [])] }) });

  function need(keys: (keyof Input)[], text: Partial<Record<keyof Input, string>> = {}): boolean {
    const e = Object.fromEntries([
      ...keys.filter((k) => !i[k] && !i.unknown?.includes(k)).map((k) => [k, text[k] ?? "하나를 골라 주세요."]),
      ...(DATES[s!.step] ?? []).filter((k) => i[k] && badDate(i[k] as string)).map((k) => [k, "날짜를 다시 확인해 주세요. 오늘보다 뒤이거나 너무 오래된 날짜입니다."]),
    ]);
    setErrors(e);
    if (Object.keys(e).length) requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-error] input, [data-error] select")?.focus());
    return Object.keys(e).length === 0;
  }

  function next() {
    if (s!.step === 1 && need(required(1, i))) {
      if (i.tenure !== "소유") return go(stopReasons(i).length ? 6 : 2);
      setMerging(s);
      setBusy(true);
      window.scrollTo(0, 0);
      later(3500, () => { setMerging(null); setBusy(false); go(6); });
    }
    if (s!.step === 2 && need(required(2, i), { industry: "업종을 골라 주세요.", startDate: "영업을 시작한 날을 적거나 \"날짜를 모릅니다\"를 골라 주세요.", regDate: "사업자등록일을 적거나 \"날짜를 모릅니다\"를 골라 주세요." })) go(3);
    if (s!.step === 3 && need(required(3, i))) go(4);
    if (s!.step === 4) go(5);
  }

  async function upload(file: File) {
    setDocError("");
    setBusy(true);
    uploading.current = true;
    const photo = !/pdf/.test(file.type) && !/\.pdf$/i.test(file.name);
    let f = file, message = "";
    const seen = photo ? URL.createObjectURL(file) : "";
    setShot(seen);
    setFound(null);
    setReading("문서에서 글자가 있는 곳을 찾고 있습니다.");
    const done = async (doc: Omit<Doc, "name">) => {
      setFound(doc.extraction);
      await new Promise<void>((ok) => later(2400, ok));
      if (preview) URL.revokeObjectURL(preview.url);
      setPreview({ url: URL.createObjectURL(f), image: photo });
      addDoc({ name: f.name, ...doc });
    };
    try {
      // 동의하지 않은 문서는 어떤 경우에도 밖으로 보내지 않습니다.
      if (consent) {
        setReading("AI가 문서를 읽고 있습니다. 길면 1분쯤 걸립니다.");
        f = await shrink(file).catch(() => file);
        const sent = f.size > MAX ? { message: "파일이 4MB보다 큽니다. 날짜가 적힌 쪽만 사진으로 찍어 올려 주세요." } : await askAI(f);
        if ("extraction" in sent) return await done({ source: "AI", ...sent });
        message = sent.message;
      }
      if (!photo) return setDocError(message || "PDF는 AI로만 읽을 수 있어 위의 동의가 필요합니다. 동의하지 않으려면 날짜가 적힌 쪽을 사진으로 찍어 올려 주세요.");
      const { text, model } = await readOnDevice(file, setReading);
      const { extraction, papers } = fromText(text);
      if (!papers.length && FIELDS.every((k) => !extraction[k].value)) return setDocError("사진에서 구역 이름이나 날짜를 찾지 못했습니다. 밝은 곳에서 글자가 크게 나오게 다시 찍거나, 문서를 보며 직접 적어 주세요.");
      await done({ source: "기기", model, extraction, papers });
    } catch {
      setDocError("사진을 읽지 못했습니다. JPG나 PNG 사진으로 다시 올리거나, 문서를 보며 직접 적어 주세요.");
    } finally {
      if (seen) URL.revokeObjectURL(seen);
      setShot("");
      setBusy(false);
      uploading.current = false;
    }
  }

  const pick = (e: React.ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) upload(f); };

  // 문서가 바뀌면 그 문서에서 가져온 값도 비웁니다.
  const withDocs = (docs: Doc[]): Partial<Saved> => ({ docs, edits: [], approved: false, zoneName: "", stage: "", docType: "", input: { ...i, noticeDate: "" } });

  function addDoc(doc: Doc) {
    // 예시와 실제 문서가 섞이지 않게, 예시는 항상 혼자 씁니다.
    const docs = doc.source === "예시" ? [doc] : [...s!.docs.filter((d) => d.source !== "예시"), doc];
    go(5, withDocs(docs));
  }

  // 움직임 줄이기를 켠 기기에서는 기다리지 않고 바로 넘어갑니다.
  const later = (ms: number, then: () => void) => { timer.current = window.setTimeout(then, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : ms); };

  function addSample() {
    setDocError("");
    setReading(SAMPLE);
    setFound(null);
    setBusy(true);
    later(3200, () => { setFound(sample.extraction as Extraction); later(2400, () => { setBusy(false); addDoc({ name: sample.title, source: "예시", model: null, extraction: sample.extraction as Extraction, papers: sample.papers }); }); });
  }

  /** 확인이 끝난 값을 먼저 저장하고, 답한 것을 한 장으로 모으는 모습을 보여 준 뒤 결과를 엽니다. */
  function finish(p: Partial<Saved>) {
    const all = { ...s!, ...p, approved: true };
    setS(all);
    setMerging(all);
    setBusy(true);
    window.scrollTo(0, 0);
    later(4600, () => { setMerging(null); setBusy(false); go(6, all); });
  }

  return (
    <>
      <header className="top">
        <div className="top-in">
          <button className="brand" title="새로 고침" onClick={() => window.location.reload()}><Tulip />분홍튤립</button>
          {s.step > 0 && <button className="wipe" disabled={busy} onClick={() => { if (!window.confirm("적은 내용을 모두 지울까요?")) return; if (preview) URL.revokeObjectURL(preview.url); clear(); setPreview(null); setConsent(false); setAddr(""); setWhere(null); setFinding(""); go(0, initial); }}>기록 지우기</button>}
        </div>
        {s.step > 0 && <ol className="steps" aria-label="진행 단계">
          {STEPS.map((t, k) => (
            <li key={t} data-on={k < s.step && canOpen(s, k + 1) ? "" : undefined}><button aria-current={k + 1 === s.step ? "step" : undefined} disabled={busy || !canOpen(s, k + 1)} onClick={() => go(k + 1)}>{t}</button></li>
          ))}
        </ol>}
      </header>

      <main className="page">
        {s.step === 0 && (
          <>
            <div className="hero">
              <img src="/shop.webp" alt="" width={1672} height={941} />
              <div className="hero-copy">
                <h1 ref={head} tabIndex={-1}>가게는 옮겨도,<br />장사는 이어지도록<b aria-hidden="true">.</b></h1>
                <p className="lead">가게를 비우기 전에 확인할 것을 챙겨 드립니다. 해운대구 중동5구역에서 가게를 빌려 장사하는 소매점·음식점 사장님을 위한 도구입니다.</p>
                <button className="primary" onClick={() => go(1)}>시작하기</button>
                <p className="small">답한 내용은 이 휴대폰(브라우저)에만 저장됩니다.</p>
              </div>
            </div>
            <h2>이런 것을 챙겨 드립니다</h2>
            <ul className="gets">
              <li>영업보상을 받을 때 따지는 요건과 준비 자료</li>
              <li>이주할 때 챙길 서류 목록</li>
              <li>고른 조건에 가까운 동네 세 곳 비교</li>
            </ul>
            <p className="notice">보상을 받을 수 있는지, 얼마인지는 알려 드리지 않습니다. 먼저 조합과 협의하고, 협의가 안 되면 토지수용위원회가 정합니다. 그 결정도 다툴 수 있습니다.</p>
            <section>
              <h2>자주 하는 오해</h2>
              {help.myths.map((m) => <details key={m.wrong}><summary>&ldquo;{m.wrong}&rdquo;</summary><p>{m.right}</p><p className="small">근거: {m.law}. 사람이 원문과 다시 맞춰 보기 전입니다.</p></details>)}
            </section>
          </>
        )}

        {s.step === 1 && !merging && (
          <>
            <h1 ref={head} tabIndex={-1}>우리 가게가 <i>구역 안인가요?</i></h1>
            <form className="field" onSubmit={(e) => { e.preventDefault(); locate(addr.trim()); }}>
              <h2 className="label">가게 주소</h2>
              <p className="hint" id="ad-h">건너뛰어도 됩니다. 검색하는 말은 카카오 주소 서비스로 전송됩니다. 분홍튤립은 주소를 저장하지 않습니다.</p>
              <button type="button" className="primary" aria-expanded={finding === "검색"} onClick={() => setFinding(finding === "검색" ? "" : "검색")}>{finding === "검색" ? "주소 검색 닫기" : addr ? "주소 다시 검색하기" : "주소 검색하기"}</button>
              {finding === "검색" && <AddressSearch onFail={() => setFinding("실패")} onPick={(road, lot) => { setFinding(""); setAddr(road || lot); locate(road, lot); }} />}
              {finding === "실패" && <p className="error" role="alert">주소 검색을 열지 못했습니다. 아래에 직접 적어 주세요.</p>}
              {addr && finding !== "직접" && finding !== "실패" && <p className="picked"><strong>{addr}</strong> <a href={"https://map.kakao.com/link/search/" + encodeURIComponent(addr)} target="_blank" rel="noreferrer">지도에서 보기 (새 창)</a></p>}
              {(finding === "" || finding === "검색") && <button type="button" className="link" onClick={() => setFinding("직접")}>주소를 직접 적을게요</button>}
              {(finding === "직접" || finding === "실패") && <>
              <label className="label sr" htmlFor="ad">가게 주소</label>
              <input id="ad" type="text" maxLength={100} autoComplete="off" aria-describedby="ad-h" value={addr} onChange={(e) => { setAddr(e.target.value); if (where?.side === "in") set({ projectType: "" }); setWhere(null); }} placeholder="예: 해운대구 중동 785-8" />
              <button className="plain">구역 확인하기</button></>}
              <div aria-live="polite">{where && (
                <div className="notice">
                  {where.side === "in" && <><p><strong>고시 도면으로 보면 중동5구역 안입니다.</strong> 아래 사업은 재개발로 골라 두었습니다.</p><p>{ZONE_STAGE.noticed}에 {ZONE_STAGE.name}가 고시됐습니다. 지금 단계는 조합에 확인하세요. <a href={ZONE_STAGE.source} target="_blank" rel="noreferrer">{ZONE_STAGE.notice} 원문 보기 (새 창)</a></p></>}
                  {where.side === "edge" && <p><strong>중동5구역 경계에 붙어 있는 주소입니다.</strong> 안인지 밖인지 정하지 않았습니다. 조합이나 구청에 확인하세요.</p>}
                  {where.side === "out" && <p><strong>고시 도면으로 보면 중동5구역 밖입니다.</strong></p>}
                  {where.side === "unknown" && <p><strong>이 주소가 구역 안인지 확인하지 못했습니다.</strong> 구역 밖이라는 뜻이 아닙니다. 지번 주소나 도로명 주소로 다시 적어 보세요.</p>}
                  {where.side !== "in" && where.nearby.length > 0 && <p>같은 동네에 있는 재개발 구역: {where.nearby.join(", ")}. 이 구역들은 경계 자료가 없어 안인지 말씀드릴 수 없습니다.</p>}
                  {where.side !== "in" && <p>이 서비스의 동네 추천은 중동5구역에서 잰 거리로 순서를 정합니다. 다른 곳의 가게라면 순서가 맞지 않습니다.</p>}
                  {where.side !== "in" && <p><a href="https://www.eum.go.kr" target="_blank" rel="noreferrer">토지이음에서 주소로 찾아보기</a>. 구청 정비사업 담당 부서에서도 확인할 수 있습니다.</p>}
                </div>
              )}</div>
            </form>
            <Choice legend="우리 동네에서 하는 사업" hint="조합에서 받은 문서 제목에 적혀 있습니다." value={i.projectType} onChange={(v) => set({ projectType: v })} error={errors.projectType}
              options={[{ value: "재개발", label: "재개발" }, { value: "재정비촉진지구", label: "재정비촉진지구(뉴타운)" }, { value: "기타", label: "그 밖의 사업" }, { value: "모름", label: "잘 모르겠어요" }]} />
            <Choice legend="가게는 빌린 건가요, 내 것인가요?" value={i.tenure} onChange={(v) => set({ tenure: v })} error={errors.tenure}
              options={[{ value: "임차", label: "빌려서 장사합니다" }, { value: "소유", label: "내 가게입니다" }]} />
            <div role="status">{i.tenure === "소유" && <p className="notice owner">가게 주인의 보상은 이 서비스에서 점검하지 않습니다. <strong>다음</strong>을 누르면 이유와 동네 비교로 넘어갑니다.</p>}</div>
            <Living />
          </>
        )}

        {s.step === 2 && (
          <>
            <h1 ref={head} tabIndex={-1}>가게에 대해 <i>알려 주세요</i></h1>
            <div className="field" data-error={errors.industry ? "" : undefined}>
              <label className="label" htmlFor="ind">업종</label>
              <p className="hint" id="ind-h">가장 가까운 것을 고르세요.</p>
              <select id="ind" value={i.industry} aria-invalid={!!errors.industry} aria-describedby={errors.industry ? "ind-h ind-e" : "ind-h"} onChange={(e) => set({ industry: e.target.value, permitNeed: permitNeedOf(e.target.value) })}>
                <option value="">고르기</option>
                {["음식", "소매"].map((b) => (
                  <optgroup key={b} label={b}>{industries.items.filter((x) => x.big === b).map((x) => <option key={x.small} value={x.small}>{x.small}</option>)}</optgroup>
                ))}
              </select>
              {errors.industry && <p className="error" id="ind-e">{errors.industry}</p>}
            </div>
            <DateField label="이 자리에서 내 이름으로 영업을 시작한 날" hint="정확히 모르면 임대차계약서의 시작일을 참고하세요." value={i.startDate} onChange={(v) => set({ startDate: v })} error={errors.startDate} unknown={dontKnow("startDate")} />
            <Choice legend="가게를 인수하거나 상속받았나요?" value={i.takeover} onChange={(v) => set({ takeover: v })} error={errors.takeover} options={[{ value: "아니오", label: "아닙니다" }, { value: "예", label: "그렇습니다" }, { value: "모름", label: "잘 모르겠어요" }]} />
            <Choice legend="사업자등록을 했나요?" value={i.registered} onChange={(v) => set({ registered: v, ...(v === "아니오" ? { regDate: "" } : {}) })} error={errors.registered} options={[{ value: "예", label: "했습니다" }, { value: "아니오", label: "안 했습니다" }]} />
            {i.registered === "예" && <DateField label="사업자등록일" hint="사업자등록증에 적혀 있습니다." value={i.regDate} onChange={(v) => set({ regDate: v })} error={errors.regDate} unknown={dontKnow("regDate")} />}
            <Choice legend="지금 영업하고 있나요?" value={i.operating} onChange={(v) => set({ operating: v })} error={errors.operating} options={[{ value: "영업 중", label: "영업 중" }, { value: "휴업 중", label: "쉬고 있음" }, { value: "폐업", label: "문을 닫음" }]} />
          </>
        )}

        {s.step === 3 && (
          <>
            <h1 ref={head} tabIndex={-1}>신고와 건물을 <i>확인합니다</i></h1>
            <Choice legend="영업신고증이나 허가증이 있나요?" hint="담배 가게는 담배소매인 지정서를 말합니다." value={i.permit} onChange={(v) => set({ permit: v, ...(v === "있음" ? {} : { permitDate: "" }) })} error={errors.permit} options={[{ value: "있음", label: "있습니다" }, { value: "없음", label: "없습니다" }, { value: "모름", label: "잘 모르겠어요" }]} />
            {i.permit === "있음" && <DateField label="신고(허가)를 받은 날" hint="신고증이나 허가증에 적혀 있습니다. 모르면 비워 두세요." value={i.permitDate} onChange={(v) => set({ permitDate: v })} error={errors.permitDate} />}
            <Choice legend="건축물대장에 적힌 건물 용도" hint="건축물대장은 정부24(gov.kr)에서 볼 수 있습니다." value={i.buildingUse} onChange={(v) => set({ buildingUse: v })} error={errors.buildingUse}
              options={[{ value: "상가용", label: "상가용", note: "근린생활시설, 판매시설 등" }, { value: "주거용", label: "주거용", note: "단독주택, 공동주택 등" }, { value: "상가와 주거 함께", label: "상가와 주거가 함께 적혀 있음" }, { value: "모름", label: "아직 확인 못 했어요" }]} />
            <Choice legend="무허가 건물이거나, 허가 없이 용도를 바꾼 건물인가요?" value={i.unlicensed} onChange={(v) => set({ unlicensed: v })} error={errors.unlicensed} options={[{ value: "아니오", label: "아닙니다" }, { value: "예", label: "그렇습니다" }, { value: "모름", label: "잘 모르겠어요" }]} />
            {i.unlicensed === "예" && <Choice legend="1989년 1월 24일에도 이미 무허가 건물이었거나 허가 없이 용도를 바꾼 상태였나요?" hint="이때 이미 있던 건물은 기준이 달라질 수 있습니다." value={i.old1989} onChange={(v) => set({ old1989: v })} error={errors.old1989} options={[{ value: "예", label: "네" }, { value: "아니오", label: "아니요, 그 뒤입니다" }, { value: "모름", label: "잘 모르겠어요" }]} />}
            <Mixups where="4. 신고와 건물 확인" input={i} />
          </>
        )}

        {s.step === 4 && (
          <>
            <h1 ref={head} tabIndex={-1}>문서를 찍어 <i>올려 주세요</i></h1>
            <p className="lead">구역 이름, 공람 공고일, 사업 단계를 찾아 드립니다. 맞는지는 다음 화면에서 직접 확인합니다.</p>
            <p className="notice">아래 칸을 켜지 않으면 사진은 <strong>이 휴대폰 안에서만</strong> 읽고 밖으로 보내지 않습니다. 처음 한 번은 약 30MB를 내려받으니 와이파이에서 쓰는 것이 좋습니다.</p>
            {/* shortcut: Gemini 무료 등급이라 개인에게 온 문서는 AI로 보내지 않게 안내합니다. 유료 키로 바꾸면 이 안내를 고칩니다. */}
            <label className="consent">
              <input type="checkbox" checked={consent} disabled={busy} onChange={(e) => setConsent(e.target.checked)} />
              <span><strong>AI로 읽기 (선택)</strong> 공개된 고시문이나 가상 문서에만 쓰세요. 문서가 외부 AI(구글 Gemini)로 보내지는 데 동의합니다. 무료 등급이라 구글이 서비스 개선에 쓸 수 있습니다. <strong>조합이 사장님께 보낸 안내문이나 개인정보가 있는 문서에는 켜지 마세요.</strong> PDF는 이 칸을 켜야 읽을 수 있습니다.</span>
            </label>
            {busy ? <p className="sr">문서를 읽는 중입니다</p> : (
              <div className="files">
                <label className="file"><input type="file" accept="image/*" capture="environment" onChange={pick} /><span>문서 촬영하기</span></label>
                <label className="file"><input type="file" accept={consent ? "application/pdf,image/*" : "image/*"} onChange={pick} /><span>{consent ? "사진이나 PDF 고르기" : "사진 고르기"}</span></label>
              </div>
            )}
            <div aria-live="polite">{busy && (reading === SAMPLE
              ? <Reading message={SAMPLE} found={found} note="연습용 가상 문서입니다. AI로 읽는 것이 아니라 미리 적어 둔 값을 보여 드립니다."><Paper text={sample.pages[0]} /></Reading>
              : <Reading url={shot} onBroken={() => setShot("")} message={reading} found={found} note="화면을 닫지 마세요. 읽은 값이 맞는지는 다음 화면에서 확인합니다." />)}{docError && <p className="error">{docError}</p>}</div>
            <div className="or">
              <button className="plain" disabled={busy} onClick={() => go(5, s.docs.some((d) => d.source === "예시") ? withDocs([]) : { approved: false })}>문서를 보며 직접 적기</button>
              {!s.docs.some((d) => d.source !== "예시") && <button className="plain" disabled={busy} onClick={addSample}>가상 문서로 연습해 보기</button>}
            </div>
          </>
        )}

        {merging && (
          <div className="merge" role="status">
            <h1>{merging.input.tenure === "소유" ? <>이유와 동네 비교로 <i>넘어갑니다</i></> : <>결과를 <i>정리하고 있습니다</i></>}</h1>
            <ul className="doing">{jobs(merging).map((x, n) => <li key={x} style={{ "--n": n } as React.CSSProperties}>{x}</li>)}</ul>
            <ol>{gather(merging).map(([k, v], n) => <li key={k} style={{ "--n": n } as React.CSSProperties}><strong>{k}</strong><span>{v}</span></li>)}</ol>
          </div>
        )}
        {s.step === 5 && !merging && <Confirm key={s.docs.length} zoneHint={where?.side === "out" || where?.side === "unknown" ? "" : HOME_ZONE} s={s} head={head} preview={preview} put={put} onRemove={(d) => put(withDocs(s.docs.filter((x) => x !== d)))} onMore={() => go(4)} onDone={finish} />}
        {s.step === 6 && <Results s={s} head={head} put={put} back={(n) => go(n)} />}

        {s.step >= 1 && s.step <= 5 && !merging && (
          <nav className="nav">
            <button className="plain" disabled={busy} onClick={() => go(s.step - 1)}>이전</button>
            {(s.step <= 3 || (s.step === 4 && canOpen(s, 5))) && <button className="primary" disabled={busy} onClick={next}>다음</button>}
          </nav>
        )}
        <footer className="small">이 서비스는 재개발 보상을 준비할 때 확인할 것을 안내합니다. 보상 여부와 금액은 판정하지 않으며, 법률 상담이나 감정평가를 대신하지 않습니다.</footer>
      </main>
    </>
  );
}


/** 결과 화면이 실제로 하는 일만 적습니다. 수는 이 사장님의 답에서 셉니다. */
function jobs(s: Saved): string[] {
  const papers = new Set(s.docs.flatMap((d) => (d.papers ?? []).map((p) => p.name))).size + checklist.groups.flatMap((g) => g.items).length;
  return [
    `답한 내용 ${gather(s).length}가지를 한 장으로 모으기`,
    ...(stopReasons(s.input, s.docType, s.zoneName).length ? [s.input.tenure === "소유" ? "보상을 점검하지 않는 이유 정리하기" : "재개발 기준으로 볼 수 있는지 확인하기"] : [`영업보상 요건 ${check(s.input, false).length}개와 맞춰 보기`, `챙길 서류 ${papers}개 정리하기`]),
    "옮길 동네의 점포 자료 비교하기",
  ];
}

/** 가상 문서를 고시문처럼 보여 줍니다. 번호나 쌍점이 없는 짧은 줄(제목, 고시 번호, 날짜, 보낸 사람)은 가운데로 모읍니다. */
function Paper({ text, page }: { text: string; page?: number }) {
  return (
    <p className="paper form">
      {text.split("\n").map((line, k) => <span key={k} className={!line ? "gap" : /(고시|안내)$/.test(line) ? "mid title" : /^(?!\d+\. |[가-하]\. )[^:]{1,39}$/.test(line) ? "mid" : undefined}>{line}</span>)}
      {page && <small>{page}쪽</small>}
    </p>
  );
}

function Confirm({ s, zoneHint, head, preview, put, onRemove, onMore, onDone }: { s: Saved; zoneHint: string; head: React.RefObject<HTMLHeadingElement | null>; preview: { url: string; image: boolean } | null; put: (p: Partial<Saved>) => void; onRemove: (d: Doc) => void; onMore: () => void; onDone: (p: Partial<Saved>) => void }) {
  const found = (k: FieldKey) => {
    const seen = new Set<string>();
    return s.docs.flatMap((d) => { const f = d.extraction[k]; if (!f.value || seen.has(f.value)) return []; seen.add(f.value); return [{ ...f, value: f.value, doc: d.name }]; });
  };
  // 문서끼리 값이 다르면 미리 채우지 않고 사용자가 고르게 합니다.
  const first = (k: FieldKey) => { const f = found(k); return f.length === 1 ? f[0].value : ""; };
  const [zone, setZone] = useState(s.zoneName || first("zoneName") || (found("zoneName").every((f) => isHomeZone(f.value)) ? zoneHint : ""));
  const [date, setDate] = useState(s.input.noticeDate || first("noticeDate"));
  const [noDate, setNoDate] = useState(s.approved && !s.input.noticeDate);
  const [stage, setStage] = useState(s.stage || stageOf(first("stage")));
  const [reason, setReason] = useState(s.edits[0]?.reason ?? "");
  const [err, setErr] = useState("");
  const isSample = s.docs.some((d) => d.source === "예시");
  const onDevice = s.docs.some((d) => d.source === "기기");

  // 이전 화면에 다녀와도 적은 값이 남도록 바로 저장합니다.
  const pickDate = (v: string) => { setDate(v); setErr(""); put({ approved: false, input: { ...s.input, noticeDate: v } }); };

  const pickStage = (v: string) => { setStage(v); put({ approved: false, stage: v }); };

  const dates = found("noticeDate");
  // 날짜를 미리 채우지 않고, 출처를 본 사용자가 눌러야 채웁니다.
  const isHome = !isSample && isHomeZone(zone);
  const fillHomeNotice = () => {
    setDate(HOME_NOTICE.date); setNoDate(false); setErr("");
    put({ approved: false, zoneName: zone, input: { ...s.input, noticeDate: HOME_NOTICE.date } });
  };
  // 중동5 날짜를 채운 뒤 다른 구역으로 바꾸면 그 날짜를 지웁니다.
  const pickZone = (v: string) => {
    const drop = date === HOME_NOTICE.date && isHomeZone(zone) && !isHomeZone(v) && !dates.length;
    setZone(v);
    if (drop) setDate("");
    put({ approved: false, zoneName: v, ...(drop && { input: { ...s.input, noticeDate: "" } }) });
  };
  const changed = (k: FieldKey, v: string) => { const f = found(k); return f.length > 0 && !f.some((x) => (k === "stage" ? stageOf(x.value) : x.value) === v); };
  const edited = changed("noticeDate", noDate ? "" : date) || changed("zoneName", zone) || changed("stage", stage);

  function done() {
    const wrong = noDate ? "" : !date ? "공람 공고일을 적거나 \"모르겠습니다\"를 골라 주세요."
      : badDate(date) ? "날짜를 다시 확인해 주세요. 오늘보다 뒤이거나 너무 오래된 날짜입니다."
      : found("designationDate").some((f) => f.value === date) ? "이 날짜는 문서에 적힌 정비구역 지정일입니다. 공람 공고일은 지정하기 전에 공고한 날입니다. 모르면 \"모르겠습니다\"를 골라 주세요."
      : "";
    if (wrong) { setErr(wrong); document.getElementById("nd")?.focus(); return; }
    const vals: [FieldKey, string][] = [["zoneName", zone], ["noticeDate", noDate ? "" : date], ["stage", stage]];
    const edits: Edit[] = vals.filter(([k, v]) => changed(k, v)).map(([field, to]) => ({ field, from: found(field).map((x) => x.value).join(" / "), to, reason }));
    onDone({ zoneName: zone, stage, docType: found("projectType").map((x) => x.value).join(", "), edits, input: { ...s.input, noticeDate: noDate ? "" : date } });
  }

  const source = (k: FieldKey) => found(k).map((f) => (
    <div key={f.value}>
      <p className="source">
        <span className="sr">문서 원문: </span><mark>{f.quote}</mark>
        <small>{f.doc}{f.page ? `, ${f.page}쪽` : ""}</small>
      </p>
      <Terms text={f.quote ?? ""} />
    </div>
  ));
  const none = s.docs.length > 0 ? <p className="small">문서에서 찾지 못했습니다. 알고 있으면 적어 주세요.</p> : null;

  return (
    <>
      <h1 ref={head} tabIndex={-1}>{s.docs.length ? <>문서와 맞는지 <i>확인해 주세요</i></> : <>문서를 보며 <i>적어 주세요</i></>}</h1>
      {isSample && (
        <div className="banner"><strong>시연용 가상 날짜와 문서입니다.</strong> 실제 구역이 아니고, AI가 읽은 것이 아니라 미리 적어 둔 값입니다.{isDemo() && " 가게 정보도 시연용으로 채운 가상 가게입니다."}
          <details open><summary>넣은 가상 고시문 보기</summary>{sample.pages.map((p, k) => <div key={k}><Paper text={p} page={k + 1} /><Terms text={p} /></div>)}</details>
        </div>
      )}
      {isDemo() && !isSample && <p className="banner"><strong>시연용 가상 가게입니다.</strong> 가게의 업종과 날짜는 미리 채운 값이고, 실제 사장님의 정보가 아닙니다.</p>}
      {s.docs.length > 0 && !isSample && <p className="lead">{onDevice ? "사진에서" : "AI가"} 찾은 값입니다. 밑줄 친 문장이 읽은 원문입니다. 틀리면 고쳐 주세요.</p>}
      {onDevice && <p className="banner"><strong>휴대폰이 읽은 글자는 틀릴 수 있습니다.</strong> 밑줄 친 문장도 잘못 읽었을 수 있으니, 사진 속 날짜와 숫자를 직접 맞춰 보세요.</p>}
      {preview && !isSample && (preview.image ? <details className="orig" open={onDevice}><summary>올린 사진 보기</summary><img src={preview.url} alt="올린 문서 사진" /></details> : <p><a href={preview.url} target="_blank" rel="noreferrer">올린 PDF 열기</a></p>)}

      <section className="field" data-error={err ? "" : undefined}>
        <h2>공람 공고일{isSample && " (시연용 가상 날짜)"}</h2>
        <p className="hint">정비구역으로 지정하려고 주민에게 처음 알린 날입니다. 보상 요건을 따지는 기준 날짜로 쓰입니다. <strong>정비구역 지정일과 다릅니다.</strong></p>
        {source("noticeDate")}
        {!dates.length && none}
        {isHome && (
          <div className="notice" role="status">
            <strong>중동5구역의 공람 공고일은 {HOME_NOTICE.label}입니다.</strong> {HOME_NOTICE.no}에서 확인했습니다. 그 뒤에 다시 공람했는지는 확인하지 못했으니 해운대구청에 물어보세요.
            {(noDate || date !== HOME_NOTICE.date) && <> <button className="link" onClick={fillHomeNotice}>이 날짜로 채우기</button></>}
          </div>
        )}
        {!isHome && !dates.length && !isSample && <p className="small">구청에 정비구역을 처음 지정할 때의 주민공람 공고문을 물어보세요. 지정 고시문에는 이 날짜가 없을 수 있습니다.</p>}
        {dates.length > 1 && <Choice legend="문서마다 날짜가 다릅니다. 어느 것이 맞나요?" value={date} onChange={(v) => { setNoDate(false); pickDate(v); }} options={dates.map((d) => ({ value: d.value, label: d.value, note: d.doc }))} />}
        <label className="label sr" htmlFor="nd">공람 공고일</label>
        <input id="nd" type="date" value={noDate ? "" : date} disabled={noDate} aria-invalid={!!err} aria-describedby={err ? "nd-e" : undefined} onChange={(e) => pickDate(e.target.value)} />
        <label className="check"><input type="checkbox" checked={noDate} onChange={(e) => { setNoDate(e.target.checked); setErr(""); put({ approved: false }); }} /><span>모르겠습니다</span></label>
        <p className="error" id="nd-e">{err}</p>
      </section>

      <section className="field">
        <h2><label htmlFor="zn">구역 이름</label></h2>
        {found("zoneName").length > 1 && <p className="hint">문서마다 이름이 다릅니다. 같은 구역의 문서인지 확인해 주세요.</p>}
        {source("zoneName")}
        <input id="zn" type="text" maxLength={50} value={zone} onChange={(e) => pickZone(e.target.value)} placeholder="예: 중동5구역" />
      </section>

      <section className="field">
        <h2 id="st-h">우리 구역은 지금 어느 단계인가요?</h2>
        {source("stage")}
        <p className="hint" id="st-n">재개발은 아래 {STAGES.length}단계를 차례로 거칩니다. {stageOf(first("stage")) ? "문서에서 찾은 단계를 골라 두었습니다. 지금과 다르면 맞는 단계를 눌러 주세요." : "지금 단계를 눌러 주세요."}</p>
        <div className="stages" role="radiogroup" aria-labelledby="st-h" aria-describedby="st-n">
          {STAGES.map((x, k) => (
            <label key={x} data-past={k < STAGES.indexOf(stage) ? "" : undefined}>
              <input type="radio" name="stage" value={x} checked={stage === x} onChange={() => pickStage(x)} />
              <span><small>{k + 1}단계</small> {x}{stageOf(first("stage")) === x && <em>문서에 적힌 단계</em>}</span>
            </label>
          ))}
        </div>
        <label className="check"><input type="radio" name="stage" value="" checked={!stage} onChange={() => pickStage("")} /><span>모르겠습니다</span></label>
        {changed("stage", stage) && stageOf(first("stage")) && <p className="notice" role="status">문서에는 <strong>{stageOf(first("stage"))}</strong>(으)로 적혀 있는데 다른 단계를 골랐습니다. <button className="link" onClick={() => pickStage(stageOf(first("stage")))}>문서대로 되돌리기</button></p>}
      </section>

      <Mixups where="6. 문서 확인" input={s.input} />

      {s.docs.some((d) => d.papers?.length) && (
        <section className="field">
          <h2>문서에 적힌 서류</h2>
          <p className="hint">서류 목록 맨 위에 보여 드립니다. 원문과 다르면 빼 주세요.</p>
          {s.docs.flatMap((d, n) => (d.papers ?? []).map((p) => (
            <div key={n + p.name}>
              <p><strong>{p.name}</strong> <button className="link" aria-label={`${p.name} 빼기`} onClick={() => put({ docs: s.docs.map((x) => (x === d ? { ...x, papers: x.papers!.filter((y) => y !== p) } : x)) })}>빼기</button></p>
              <p className="source"><span className="sr">문서 원문: </span><mark>{p.quote}</mark><small>{d.name}{p.page ? `, ${p.page}쪽` : ""}</small></p>
              <Terms text={p.quote} />
            </div>
          )))}
        </section>
      )}

      {edited && (
        <div className="field">
          <label className="label" htmlFor="rs">값을 바꾼 이유 (안 적어도 됩니다)</label>
          <p className="hint" id="rs-h">문서에서 찾은 값과 다르게 바꾸셨습니다. 나중에 알아볼 수 있게 메모를 남기면 결과 화면에 함께 나옵니다.</p>
          <input id="rs" type="text" placeholder="예: 조합에 전화로 확인함" aria-describedby="rs-h" maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
      )}
      {!isSample && s.docs.length > 0 && (
        <section className="field">
          <h2>올린 문서</h2>
          {s.docs.map((d, k) => <p key={k}>{d.name}{d.extraction.projectType.value && ` (사업 종류: ${d.extraction.projectType.value})`} <button className="link" onClick={() => onRemove(d)}>이 문서 빼기</button></p>)}
        </section>
      )}
      {s.docs.length > 0 && !isSample && <button className="plain" onClick={onMore}>문서 하나 더 올리기</button>}
      <button className="primary" onClick={done}>확인했습니다. 결과 보기</button>
    </>
  );
}
