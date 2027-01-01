"use client";
import { useEffect, useRef, useState } from "react";
import industries from "@/data/industries.json";
import sample from "@/data/sample_doc.json";
import { badDate, clear, HOME_NOTICE, HOME_ZONE, initial, isDemo, isHomeZone, load, keepPast, permitNeedOf, save, stageOf, STAGES, today, type Doc, type Edit, type Saved, type Step } from "@/lib/state";
import { applies, firstGap, nextScreen, outcome, progress, stops } from "@/lib/flow";
import { FIELDS, fromText, type Extraction, type FieldKey } from "@/lib/extract";
import { toInput } from "@/lib/graph/check";
import { otherProject, type Event, type Want } from "@/lib/graph/core";
import { RULES_VERSION, type Input } from "@/lib/rules";
import { findZone, ZONE_STAGE, type Where } from "@/lib/zone";
import { firstPages, MAX } from "@/lib/firstPages";
import { readOnDevice } from "@/lib/deviceRead";
import { Alt, Btn, Choice, copyText, DateField, Go, Living, Pick, REQUEST, Screen } from "./ui";
import AddressSearch from "./AddressSearch";
import CareView, { navOf, Photo, Words, type Care, type Consent, type Tab } from "./Care";
import Cases from "./Cases";
import Found, { resetKept, RESULT_SCREENS, type Nav } from "./Found";
import Move, { MOVE_SCREENS, startMove, type MoveState } from "./Move";
import Landing from "./Landing";
import Mixups from "./Mixups";
import Reading from "./Reading";
import Results from "./Results";
import Terms from "./Terms";

const EMPTY: Step = { screen: { kind: "안내", message: "" }, sheet: {}, asked: [], blurry: [] };
const isCare = (x: string) => x === "care" || x === "words" || x === "photo" || x.startsWith("fix:");
const SAMPLE = "가상 고시문에서 구역 이름과 날짜를 찾고 있습니다.";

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
  const [error, setError] = useState("");
  const [consent, setConsent] = useState(false);
  const [method, setMethod] = useState<"기기" | "AI">("기기");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState("");
  const [shot, setShot] = useState("");
  const [found, setFound] = useState<Extraction | null>(null);
  const [docError, setDocError] = useState("");
  const [preview, setPreview] = useState<{ url: string; image: boolean } | null>(null);
  const [addr, setAddr] = useState("");
  const [where, setWhere] = useState<Where | null>(null);
  const [finding, setFinding] = useState<"" | "검색" | "직접" | "실패">("");
  const [move, setMove] = useState<MoveState | null>(null);
  /** 이야기: 서버에 묻는 중인지, AI로 보낼지 묻고 있는 글, 이번에 받은 동의, 올린 종이 사진. 저장하지 않습니다. */
  const [asking, setAsking] = useState(false);
  const [told, setTold] = useState<{ text: string; want?: Want }>({ text: "" });
  const [wordsOk, setWordsOk] = useState(false);
  const [paperShot, setPaperShot] = useState("");
  const [big, setBig] = useState(false);
  const [voice, setVoice] = useState(false);
  /** 아직 저장하지 않은 날짜와 메모. 화면을 옮기면 비웁니다. */
  const [draft, setDraft] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [copied, setCopied] = useState("");
  const uploading = useRef(false);
  const timer = useRef(0);
  /** 이 화면을 연 뒤 방문 기록에 넣은 수 */
  const pushed = useRef(0);
  const moved = useRef(false);
  /** 답 확인 화면에서 "고치기"로 온 경우, 답한 뒤 확인 화면으로 돌아갑니다. */
  const fix = useRef(false);

  // 저장된 기록은 브라우저에만 있어서 첫 화면을 그린 뒤에 읽습니다.
  useEffect(() => {
    const first = load() ?? initial;
    setS(first);
    // 휴대폰의 뒤로 가기가 앱을 나가지 않고 앞 화면으로 가게 합니다.
    // Next.js가 넣어 둔 값을 지우면 뒤로 갈 때마다 페이지가 새로 고쳐집니다.
    window.history.replaceState({ ...window.history.state, depth: first.trail.length }, "");
    const onPop = (e: PopStateEvent) => {
      const depth = e.state?.depth;
      if (typeof depth !== "number") return;
      if (uploading.current) return window.history.pushState({ depth: depth + 1 }, "");
      // 가상 문서를 넣는 도중에 뒤로 가면 멈춥니다.
      window.clearTimeout(timer.current);
      setBusy(false);
      pushed.current = Math.max(0, pushed.current - 1);
      moved.current = true;
      setError("");
      setDocError("");
      setDraft(null);
      setS((x) => { if (!x) return x; const trail = x.trail.slice(0, depth); return { ...x, trail, steps: x.steps.slice(0, trail.filter((y) => y === "care").length) }; });
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  useEffect(() => { if (s) save(s); }, [s]);
  const at = s?.trail.at(-1) ?? "start";
  useEffect(() => {
    if (!moved.current) return;
    window.scrollTo(0, 0);
    document.querySelector<HTMLElement>("main h1")?.focus({ preventScroll: true });
  }, [s?.trail.length, s?.steps, busy]);
  useEffect(() => { document.documentElement.classList.toggle("big", big); }, [big]);
  // 듣기를 켜 두면 화면이 바뀔 때마다 제목과 중요한 글을 읽어 줍니다.
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    speechSynthesis.cancel();
    if (!voice) return;
    const u = new SpeechSynthesisUtterance([...document.querySelectorAll("main h1, main [data-say]")].map((e) => e.textContent).join(". "));
    u.lang = "ko-KR"; u.rate = .95;
    speechSynthesis.speak(u);
    return () => speechSynthesis.cancel();
  }, [voice, s?.trail.length, s?.steps]);

  // 규칙이 바뀐 뒤 다시 열어도 예전 결과를 볼 수 있게 버전과 함께 남깁니다.
  useEffect(() => {
    if (!s || !RESULT_SCREENS.includes(at)) return;
    const { results, isSample } = outcome(s);
    if (!results.length) return;
    const past = keepPast(s.past, { rules: RULES_VERSION, date: today(), noticeDate: s.input.noticeDate, sample: isSample, results: results.map((r) => ({ title: r.title, verdict: r.verdict ?? "조문 대조 전" })) });
    if (JSON.stringify(past) !== JSON.stringify(s.past)) setS({ ...s, past });
  });

  if (!s) return <main className="page" aria-busy="true" />;
  const i = s.input;
  // 한 번 누를 때 저장과 이동이 이어지므로, 늘 직전 기록에 덧붙입니다.
  const put = (p: Partial<Saved>) => setS((x) => x && { ...x, ...p });
  const set = (p: Partial<Input>) => { setError(""); setS((x) => x && { ...x, input: { ...x.input, ...p } }); };
  const go = (screen: string, base?: Saved) => {
    moved.current = true;
    setError("");
    setDocError("");
    setDraft(null);
    setCopied("");
    pushed.current += 1;
    window.history.pushState({ depth: (base ?? s).trail.length + 1 }, "");
    setS((x) => { const b = base ?? x!; return { ...b, trail: [...b.trail, screen] }; });
  };
  const back = () => {
    fix.current = false;
    if (pushed.current > 0) window.history.back();
    else { moved.current = true; const trail = s.trail.slice(0, -1); window.history.replaceState({ ...window.history.state, depth: trail.length }, ""); put({ trail, steps: s.steps.slice(0, trail.filter((x) => x === "care").length) }); }
  };

  /* ---------- 이야기(lib/graph) ---------- */
  const now = s.steps.at(-1) ?? EMPTY;
  /** 사건표를 서버에 보내 다음 화면을 받습니다. 여러 개를 보내면 마지막 화면만 보여 줍니다. */
  async function send(events: Event[], { consent = { words: false, photo: false }, swap = false }: { consent?: Consent; swap?: boolean } = {}) {
    if (uploading.current) return;
    setError("");
    setAsking(true);
    uploading.current = true;
    try {
      let next = now;
      for (const event of events) {
        const res = await fetch("/api/turn", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event, consent, sheet: next.sheet, asked: next.asked, blurry: next.blurry }) });
        const body = await res.json().catch(() => null);
        if (!res.ok || !body?.screen) return setError(body?.message ?? "지금은 답을 처리하지 못했어요. 잠시 뒤 다시 눌러 주세요.");
        next = { screen: body.screen, sheet: body.sheet, asked: body.asked, blurry: body.blurry, notice: body.notice };
      }
      // 브라우저에 남길 것이 커지지 않게, 동네는 보여 줄 세 곳과 고른 업종만 둡니다.
      const x = next.screen;
      if (x.kind === "동네") next = { ...next, screen: { ...x, list: x.list.slice(0, 3).map((d) => ({ ...d, sub_counts: { [x.industry]: d.sub_counts[x.industry] ?? 0 } })) } };
      const last = s!.trail.at(-1);
      const trail = swap ? s!.trail.slice(0, -1) : s!.trail, steps = swap && last === "care" ? s!.steps.slice(0, -1) : s!.steps;
      if (swap) { moved.current = true; window.history.replaceState({ ...window.history.state, depth: trail.length + 1 }, ""); put({ trail: [...trail, "care"], steps: [...steps, next] }); }
      else go("care", { ...s!, steps: [...steps, next] });
    } catch {
      setError("인터넷 연결을 확인하고 다시 눌러 주세요.");
    } finally {
      uploading.current = false;
      setAsking(false);
    }
  }
  const open = (tab: Tab) => send([tab === "동네" ? { type: "열기", tab, km: 2, by: "사람 많음" } : { type: "열기", tab }]);
  const heard = ({ text, want }: typeof told): Event => (want ? { type: "동네 말", text, ...want } : { type: "말", text });
  const tell = (text: string, want?: Want) => {
    if (wordsOk) return void send([heard({ text, want })], { consent: { words: true, photo: false } });
    setTold({ text, want });
    go("words");
  };
  /** 이야기에서 답한 것을 자세한 점검에 채워 두 번 묻지 않습니다. 비어 있는 것만 이어서 묻습니다. */
  function detail() {
    const got = Object.fromEntries(Object.entries(toInput(now.sheet, today())).filter(([, v]) => v)) as Partial<Input>;
    const unknown = ([["공람 공고일", "noticeDate"], ["영업 시작일", "startDate"], ["등록일", "regDate"]] as const).filter(([cell]) => now.sheet[cell]?.v === "모르겠어요").map(([, k]) => k);
    const input: Input = { ...i, ...got, unknown: [...new Set([...(i.unknown ?? []).filter((k) => !got[k as keyof Input]), ...unknown])] };
    const home = s!.side === "in" ? { zoneName: s!.zoneName || HOME_ZONE, stage: s!.stage || ZONE_STAGE.name } : {};
    // 종이에 다른 사업이 적혀 있으면 이야기의 점검처럼 여기서도 멈춥니다.
    const docType = otherProject(now.sheet) || (s!.docs.length ? s!.docType : "");
    const n = { ...s!, ...home, input, docType };
    fix.current = true;
    go(stops(n).length ? "stop" : firstGap(n) || "answers", n);
  }
  /** 도로명으로 먼저 찾고, 없으면 지번으로 찾습니다. */
  function locate(...names: string[]) {
    const all = names.filter(Boolean).map(findZone);
    if (!all.length) return;
    const w = { ...(all.find((x) => x.side !== "unknown") ?? all[0]), nearby: [...new Set(all.flatMap((x) => x.nearby))] };
    setWhere(w);
    const projectType: Input["projectType"] = w.side === "in" ? "재개발" : s!.side === "in" ? "" : i.projectType;
    go("zone", { ...s!, side: w.side, input: { ...i, projectType } });
  }


  /** 답을 넣은 새 기록으로 다음 화면을 정합니다. */
  const answer = (input: Partial<Input> = {}, p: Partial<Saved> = {}) => {
    const n = { ...s, ...p, input: { ...i, ...input } };
    if (!fix.current) return go(nextScreen(id, n), n);
    const gap = stops(n).length ? "stop" : firstGap(n);
    if (!gap) fix.current = false;
    go(gap || "answers", n);
  };

  const later = (ms: number, then: () => void) => { timer.current = window.setTimeout(then, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : ms); };

  // 문서가 바뀌면 그 문서에서 가져온 값도 비웁니다.
  const withDocs = (docs: Doc[]): Saved => ({ ...s, docs, edits: [], approved: false, zoneName: "", stage: "", docType: "", input: { ...i, noticeDate: "" } });

  function addDoc(doc: Doc) {
    // 예시와 실제 문서가 섞이지 않게, 예시는 항상 혼자 씁니다.
    const docs = doc.source === "예시" ? [doc] : [...s!.docs.filter((d) => d.source !== "예시"), doc];
    setFile(null);
    go("date", withDocs(docs));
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

  const pick = (e: React.ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; setFile(f); setMethod(/pdf/.test(f.type) ? "AI" : "기기"); setConsent(false); go("method"); };

  function addSample() {
    setDocError("");
    setReading(SAMPLE);
    setFound(null);
    setBusy(true);
    later(3200, () => { setFound(sample.extraction as Extraction); later(2400, () => { setBusy(false); addDoc({ name: sample.title, source: "예시", model: null, extraction: sample.extraction as Extraction, papers: sample.papers }); }); });
  }

  const wipe = () => { if (!window.confirm("적은 내용을 모두 지울까요?")) return; if (preview) URL.revokeObjectURL(preview.url); clear(); setPreview(null); setConsent(false); setFile(null); setAddr(""); setWhere(null); setFinding(""); setMove(null); setTold({ text: "" }); setWordsOk(false); setPaperShot(""); fix.current = false; setDraft(null); setNote(null); resetKept(); pushed.current = 0; window.history.replaceState({ ...window.history.state, depth: 0 }, ""); setS(initial); };

  const o = outcome(s);
  const mv = move ?? startMove(i.industry || (now.sheet["업종"]?.v ?? ""));
  const nav: Nav = { s, put, go, back, o };
  // 빠진 답이 있으면 결과 대신 그 질문을 보여 줍니다.
  let id = RESULT_SCREENS.includes(at) && !o.stop.length && firstGap(s) ? firstGap(s) : at;
  if (id === "method" && !file) id = "paper";
  // 글은 저장하지 않으므로, 새로 고친 뒤에는 그 앞의 이야기로 돌아갑니다.
  if (id === "words" && !told.text) id = s.steps.length ? "care" : "start";
  if (id === "zone" && !s.side) id = "addr";
  // 동네 조건은 저장하지 않으므로, 새로 고친 뒤에는 조건부터 다시 고릅니다.
  if (MOVE_SCREENS.includes(id) && !move) id = "find";

  const found_ = (k: FieldKey) => {
    const seen = new Set<string>();
    return s.docs.flatMap((d) => { const f = d.extraction[k]; if (!f.value || seen.has(f.value)) return []; seen.add(f.value); return [{ ...f, value: f.value, doc: d.name }]; });
  };
  // 문서끼리 값이 다르면 미리 채우지 않고 사용자가 고르게 합니다.
  const first = (k: FieldKey) => { const f = found_(k); return f.length === 1 ? f[0].value : ""; };
  const source = (k: FieldKey) => found_(k).map((f) => (
    <div key={f.value}>
      <p className="source"><span className="sr">문서 원문: </span><mark>{f.quote}</mark><small>{f.doc}{f.page ? `, ${f.page}쪽` : ""}</small></p>
      <Terms text={f.quote ?? ""} />
    </div>
  ));
  const isSample = o.isSample;

  const askDate = (k: "startDate" | "regDate" | "permitDate", title: string, lead: string, extra?: React.ReactNode) => (
    <Screen title={title} lead={lead}
      acts={<Btn onClick={() => {
        if (i[k] && badDate(i[k])) return setError("날짜를 다시 확인해 주세요. 오늘보다 뒤이거나 너무 오래된 날짜입니다.");
        if (!i[k] && k !== "permitDate") return setError("날짜를 고르거나 \"날짜를 몰라요\"를 눌러 주세요.");
        answer({ unknown: (i.unknown ?? []).filter((x) => x !== k) });
      }}>다음</Btn>}
      links={<Go onClick={() => answer({ [k]: "", unknown: [...(i.unknown ?? []).filter((x) => x !== k), k] })}>날짜를 몰라요</Go>}>
      <DateField label={{ startDate: "시작한 날", regDate: "등록한 날", permitDate: "신고(허가)한 날" }[k]} value={i[k]} onChange={(v) => set({ [k]: v })} error={error} />
      <p className="small">&ldquo;2021년 8월&rdquo;처럼 대략만 알면 &ldquo;날짜를 몰라요&rdquo;를 눌러 주세요. 짐작한 날짜를 넣으면 결과가 틀릴 수 있어요.</p>
      {extra}
    </Screen>
  );

  const questions = () => {
    if (busy) return (
      <Screen tag={method === "AI" && reading !== SAMPLE ? "AI 담당자" : undefined} title="종이를 읽고 있어요">
        <div aria-live="polite">{reading === SAMPLE
          ? <Reading message={SAMPLE} found={found} note="연습용 가상 문서입니다. AI로 읽는 것이 아니라 미리 적어 둔 값을 보여 드립니다."><Paper text={sample.pages[0]} /></Reading>
          : <Reading url={shot} onBroken={() => setShot("")} message={reading} found={found} note="화면을 닫지 마세요. 읽은 값이 맞는지는 다음 화면에서 확인합니다." />}</div>
      </Screen>
    );

    switch (id) {
      case "addr": return (
        <Screen title="가게 주소를 알려 주세요" lead="재개발 구역인지 볼게요. 주소는 저장하지 않아요."
          acts={<Btn aria-expanded={finding === "검색"} onClick={() => setFinding(finding === "검색" ? "" : "검색")}>{finding === "검색" ? "주소 검색 닫기" : "주소 검색하기"}</Btn>}
          links={<><Go onClick={() => setFinding("직접")}>직접 적을게요</Go><Go onClick={() => { if (isCare(s.trail.at(-2) ?? "")) return back(); setWhere(null); answer({}, { side: "" }); }}>건너뛰기</Go></>}>
          <p className="small">검색하는 말은 카카오 주소 서비스로 가요.</p>
          {finding === "검색" && <AddressSearch onFail={() => setFinding("실패")} onPick={(road, lot) => { setFinding(""); setAddr(road || lot); locate(road, lot); }} />}
          {finding === "실패" && <p className="error" role="alert">주소 검색을 열지 못했습니다. 아래에 직접 적어 주세요.</p>}
          {(finding === "직접" || finding === "실패") && (
            <form className="field" onSubmit={(e) => { e.preventDefault(); if (addr.trim()) locate(addr.trim()); }}>
              <label className="label sr" htmlFor="ad">가게 주소</label>
              <input id="ad" type="text" maxLength={100} autoComplete="off" value={addr} onChange={(e) => setAddr(e.target.value)} placeholder="예: 해운대구 중동 785-8" />
              <button className="plain">구역 확인하기</button>
            </form>
          )}
        </Screen>
      );
      case "zone": {
        const title = { in: "재개발 구역 안에 있어요", edge: "구역 경계에 붙어 있어요", out: "중동5구역 밖이에요", unknown: "구역 안인지 확인하지 못했어요", "": "" }[s.side];
        return (
          <Screen tag={s.side === "in" ? HOME_ZONE : undefined} title={title}
            acts={<Btn disabled={asking} onClick={() => {
              if (s.trail.at(-3) !== "care" && !s.trail.at(-3)?.startsWith("fix:")) return answer();
              const tab = now.screen.kind === "점검 질문" ? { tab: "점검" as const } : now.screen.kind === "전화" ? { tab: "내 정리" as const } : {};
              send(s.side === "in" ? [{ type: "답", cell: "공람 공고일", value: HOME_NOTICE.date, ...tab }, { type: "답", cell: "사업 종류", value: "재개발", ...tab }] : [tab.tab === "점검" ? { type: "열기", tab: "점검" } : { type: "시작" }]);
            }}>{s.side === "in" ? "네, 이 구역이에요" : "다음"}</Btn>}
            links={<Go onClick={back}>주소 다시 찾기</Go>}>
            {error && <p className="error" role="alert">{error}</p>}
            {addr && <p><a href={"https://map.kakao.com/link/search/" + encodeURIComponent(addr)} target="_blank" rel="noreferrer">지도에서 보기 (새 창)</a></p>}
            {s.side === "in" && <><p>주민에게 처음 알린 날(공람 공고일)은 {HOME_NOTICE.label}이에요. {HOME_NOTICE.no}에서 확인했어요.</p><p>고시 도면으로 본 결과예요. {ZONE_STAGE.noticed}에 {ZONE_STAGE.name}가 고시됐어요. 지금 단계는 조합에 확인하세요.</p><p><a href={ZONE_STAGE.source} target="_blank" rel="noreferrer">{ZONE_STAGE.notice} 원문 보기 (새 창)</a></p></>}
            {s.side === "edge" && <p>안인지 밖인지 정하지 않았어요. 조합이나 구청에 확인하세요.</p>}
            {s.side === "out" && <p>고시 도면으로 본 결과예요.</p>}
            {s.side === "unknown" && <p>구역 밖이라는 뜻이 아니에요. 지번 주소나 도로명 주소로 다시 적어 보세요.</p>}
            {s.side !== "in" && !!where?.nearby.length && <p>같은 동네에 있는 재개발 구역: {where.nearby.join(", ")}. 이 구역들은 경계 자료가 없어 안인지 말씀드릴 수 없어요.</p>}
            {s.side !== "in" && <><p>이 서비스의 동네 추천은 중동5구역에서 잰 거리로 순서를 정해요. 다른 곳의 가게라면 순서가 맞지 않아요.</p><p><a href="https://www.eum.go.kr" target="_blank" rel="noreferrer">토지이음에서 주소로 찾아보기</a>. 구청 정비사업 담당 부서에서도 확인할 수 있어요.</p></>}
          </Screen>
        );
      }
      case "project": return (
        <Screen title="어떤 사업인가요?" lead="받은 종이의 제목에 적혀 있어요."
          acts={<Btn onClick={() => (i.projectType ? answer() : setError("하나를 골라 주세요."))}>다음</Btn>}>
          <Choice hideLegend legend="우리 동네에서 하는 사업" value={i.projectType} onChange={(v) => set({ projectType: v })} error={error}
            options={[{ value: "재개발", label: "재개발" }, { value: "재정비촉진지구", label: "재정비촉진지구(뉴타운)" }, { value: "기타", label: "그 밖의 사업" }, { value: "모름", label: "잘 모르겠어요" }]} />
        </Screen>
      );
      case "paper": return (
        <Screen title="받은 종이가 있나요?" lead="찍어 주시면 중요한 날짜를 찾아 드려요."
          acts={<><label className="file"><input type="file" accept="image/*" capture="environment" onChange={pick} /><span>사진 찍기</span></label><label className="file"><input type="file" accept="application/pdf,image/*" onChange={pick} /><span>사진이나 PDF 고르기</span></label></>}
          links={<><Go onClick={() => answer({}, withDocs([]))}>종이가 없어요, 직접 적을게요</Go>{!s.docs.some((d) => d.source !== "예시") && <Go onClick={addSample}>가상 문서로 연습해 보기</Go>}{s.docs.length > 0 && <Go onClick={() => go("date")}>올린 문서 그대로 쓰기</Go>}</>} />
      );
      case "method": return (
        <Screen title="어떻게 읽을까요?" lead={file?.name}
          acts={<Btn onClick={() => {
            if (method === "AI" && !consent) return setError("AI로 읽으려면 동의가 필요합니다.");
            if (method === "기기" && /pdf/.test(file!.type)) return setError("PDF는 AI로만 읽을 수 있어요. 동의하지 않으려면 날짜가 적힌 쪽을 사진으로 찍어 올려 주세요.");
            upload(file!);
          }}>읽기 시작</Btn>}
          links={<Go onClick={back}>취소</Go>}>
          <Choice hideLegend legend="읽는 방법" value={method} onChange={(v) => { setMethod(v); setError(""); if (v === "기기") setConsent(false); }} error={error}
            options={[{ value: "기기", label: "휴대폰 안에서만 읽기", note: "밖으로 보내지 않아요. 처음 한 번은 약 30MB를 내려받아요." }, { value: "AI", label: "AI로 읽기", note: "공개된 고시문이나 가상 문서만. 구글 AI로 보내요." }]} />
          {method === "AI" && <>
            {/* shortcut: Gemini 무료 등급이라 개인에게 온 문서는 AI로 보내지 않게 안내합니다. 유료 키로 바꾸면 이 안내를 고칩니다. */}
            <label className="consent"><input type="checkbox" checked={consent} onChange={(e) => { setConsent(e.target.checked); setError(""); }} /><span>문서를 외부 AI(구글 Gemini)로 보내는 데 동의해요. 무료 등급이라 구글이 서비스 개선에 쓸 수 있어요.</span></label>
            <p className="small"><strong>조합이 사장님께 보낸 안내문이나 개인정보가 있는 문서는 AI로 읽지 마세요.</strong></p>
          </>}
          {docError && <p className="error" role="alert">{docError}</p>}
        </Screen>
      );
      case "date": return dateScreen();
      case "zonename": return (
        <Screen title="구역 이름이 뭔가요?" lead="종이나 조합 문자에 적혀 있어요."
          acts={<Btn onClick={() => {
            const zone = (document.getElementById("zn") as HTMLInputElement).value.trim();
            // 중동5 날짜를 채운 뒤 다른 구역으로 바꾸면 그 날짜를 다시 묻습니다.
            if (zone && !isHomeZone(zone) && i.noticeDate === HOME_NOTICE.date && !found_("noticeDate").length) return go("date", { ...s, zoneName: zone, approved: false, input: { ...i, noticeDate: "" } });
            answer({}, { zoneName: zone });
          }}>다음</Btn>}
          links={<Go onClick={() => answer({}, { zoneName: "" })}>잘 모르겠어요</Go>}>
          {source("zoneName")}
          <label className="label sr" htmlFor="zn">구역 이름</label>
          <input id="zn" type="text" maxLength={50} defaultValue={s.zoneName || first("zoneName") || (s.side === "in" ? HOME_ZONE : "")} placeholder="예: 중동5구역" />
        </Screen>
      );
      case "stage": {
        const read = stageOf(first("stage"));
        const now = s.stage || read;
        return (
          <Screen title="지금 어디까지 왔나요?" lead="종이나 조합 문자에 적혀 있어요."
            acts={<Btn onClick={() => answer({}, { stage: now })}>다음</Btn>}
            links={<Go onClick={() => answer({}, { stage: "" })}>잘 모르겠어요</Go>}>
            {source("stage")}
            {!isSample && isHomeZone(s.zoneName) && <p className="notice">중동5구역은 {ZONE_STAGE.noticed}에 {ZONE_STAGE.name}가 고시됐어요.</p>}
            <div className="stages" role="radiogroup" aria-label="사업 단계">
              {STAGES.map((x, k) => (
                <label key={x} data-past={k < STAGES.indexOf(now) ? "" : undefined}>
                  <input type="radio" name="stage" checked={now === x} onChange={() => put({ stage: x })} />
                  <span><small>{k + 1}단계</small> {x}{read === x && <em>문서에 적힌 단계</em>}</span>
                </label>
              ))}
            </div>
            {STAGES[STAGES.indexOf(now) + 1] && now && <p className="notice">보통 다음은 {STAGES[STAGES.indexOf(now) + 1]}이에요. 일정은 조합에 확인하세요.</p>}
          </Screen>
        );
      }
      case "letter": return (
        <Screen title="조합에 안내문을 달라고 하세요" lead="아래 글을 문자로 보내면 돼요."
          acts={<><Btn onClick={async () => setCopied(await copyText(REQUEST))}>글 복사하기</Btn><Alt onClick={() => answer()}>보냈어요</Alt></>}
          links={<Go onClick={() => answer()}>나중에 할게요</Go>}>
          <p className="notice">{REQUEST}</p>
          <p className="small" aria-live="polite">{copied}</p>
        </Screen>
      );
      case "tenure": return (
        <Screen title="가게는 빌린 건가요?" lead="내 가게라면 보상 점검은 하지 않고 동네 찾기로 가요."
          acts={<Pick options={[["임차", "빌려서 장사해요"], ["소유", "내 가게예요"]]} value={i.tenure} onPick={(v) => answer({ tenure: v })} />}
          links={<Go onClick={() => answer({ tenure: "모름" })}>잘 모르겠어요</Go>}>
          <Living />
        </Screen>
      );
      case "industry": return (
        <Screen title="어떤 장사를 하세요?" lead="가장 가까운 것을 골라 주세요."
          acts={<Btn onClick={() => (i.industry ? answer() : setError("업종을 골라 주세요."))}>다음</Btn>}>
          <label className="label sr" htmlFor="ind">업종</label>
          <select id="ind" value={i.industry} onChange={(e) => set({ industry: e.target.value, permitNeed: permitNeedOf(e.target.value) })}>
            <option value="">고르기</option>
            {["음식", "소매"].map((b) => <optgroup key={b} label={b}>{industries.items.filter((x) => x.big === b).map((x) => <option key={x.small} value={x.small}>{x.small}</option>)}</optgroup>)}
          </select>
          {error && <p className="error" role="alert">{error}</p>}
        </Screen>
      );
      case "takeover": return (
        <Screen title="다른 분이 하던 가게를 넘겨받으셨나요?" lead="상속받은 가게도 &quot;네&quot;를 눌러 주세요."
          acts={<Pick options={[["예", "네"], ["아니오", "아니요"]]} value={i.takeover} onPick={(v) => answer({ takeover: v })} />}
          links={<Go onClick={() => answer({ takeover: "모름" })}>잘 모르겠어요</Go>} />
      );
      case "startDate": return askDate("startDate", "내 이름으로 장사를 시작한 날은요?", "전 주인이 시작한 날이 아니에요. 모르면 임대차계약서의 시작일을 보세요.");
      case "registered": return (
        <Screen title="사업자등록을 하셨나요?" lead="세무서에 가게를 등록하는 일이에요."
          acts={<Pick options={[["예", "했어요"], ["아니오", "안 했어요"]]} value={i.registered} onPick={(v) => answer({ registered: v, ...(v === "아니오" ? { regDate: "" } : {}) })} />} />
      );
      case "regDate": return askDate("regDate", "사업자등록일을 알려 주세요", "사업자등록증에 적혀 있어요.",
        i.startDate && <button className="link" onClick={() => set({ regDate: i.startDate })}>시작한 날과 같아요</button>);
      case "operating": return (
        <Screen title="지금 장사하고 계신가요?"
          acts={<Pick options={[["영업 중", "장사하고 있어요"], ["휴업 중", "쉬고 있어요"], ["폐업", "문을 닫았어요"]]} value={i.operating} onPick={(v) => answer({ operating: v })} />} />
      );
      case "permit": return (
        <Screen title="영업신고증이나 허가증이 있나요?" lead="사업자등록증과 달라요. 담배 가게는 담배소매인 지정서를 말해요."
          acts={<Pick options={[["있음", "있어요"], ["없음", "없어요"]]} value={i.permit} onPick={(v) => answer({ permit: v, ...(v === "있음" ? {} : { permitDate: "" }) })} />}
          links={<Go onClick={() => answer({ permit: "모름", permitDate: "" })}>잘 모르겠어요</Go>}>
          <Mixups where="4. 신고와 건물 확인" input={i} />
        </Screen>
      );
      case "permitDate": return askDate("permitDate", "신고(허가)한 날을 알려 주세요", "신고증이나 허가증에 적혀 있어요.");
      case "use": return (
        <Screen title="건물 용도가 뭐라고 적혀 있나요?" lead="건축물대장에서 볼 수 있어요."
          acts={<Btn onClick={() => (i.buildingUse ? answer() : setError("하나를 골라 주세요."))}>다음</Btn>}>
          <Choice hideLegend legend="건축물대장에 적힌 용도" value={i.buildingUse} onChange={(v) => set({ buildingUse: v })} error={error}
            options={[{ value: "상가용", label: "상가용", note: "근린생활시설, 판매시설 등" }, { value: "주거용", label: "주거용", note: "단독주택, 공동주택 등" }, { value: "상가와 주거 함께", label: "둘 다 적혀 있어요" }, { value: "모름", label: "아직 확인 못 했어요" }]} />
          <p><a href="https://www.gov.kr" target="_blank" rel="noreferrer">정부24에서 보기 (새 창)</a></p>
        </Screen>
      );
      case "unlicensed": return (
        <Screen title="허가 없이 짓거나 용도를 바꾼 건물인가요?" lead="모르면 구청에 물어볼 수 있어요."
          acts={<Pick options={[["예", "그래요"], ["아니오", "아니에요"]]} value={i.unlicensed} onPick={(v) => answer({ unlicensed: v })} />}
          links={<Go onClick={() => answer({ unlicensed: "모름" })}>잘 모르겠어요</Go>} />
      );
      case "old1989": return (
        <Screen title="1989년 1월 24일에도 그런 상태였나요?" lead="이날 이미 있던 건물은 기준이 달라질 수 있어요."
          acts={<Pick options={[["예", "네"], ["아니오", "아니요, 그 뒤예요"]]} value={i.old1989} onPick={(v) => answer({ old1989: v })} />}
          links={<Go onClick={() => answer({ old1989: "모름" })}>잘 모르겠어요</Go>} />
      );
      default: return answers();
    }
  };

  const dateScreen = () => {
    const dates = found_("noticeDate");
    const date = draft ?? (i.noticeDate || first("noticeDate"));
    const setDate = (v: string) => { setDraft(v); setError(""); };
    // 날짜를 미리 채우지 않고, 출처를 본 사용자가 눌러야 채웁니다.
    const isHome = !isSample && (s!.side === "in" || isHomeZone(s!.zoneName) || (found_("zoneName").length > 0 && found_("zoneName").every((f) => isHomeZone(f.value))));
    const onDevice = s!.docs.some((d) => d.source === "기기");
    const ai = s!.docs.some((d) => d.source === "AI");
    const done = (v: string) => {
      const wrong = !v ? "" : badDate(v) ? "날짜를 다시 확인해 주세요. 오늘보다 뒤이거나 너무 오래된 날짜입니다."
        : found_("designationDate").some((f) => f.value === v) ? "이 날짜는 문서에 적힌 정비구역 지정일입니다. 공람 공고일은 지정하기 전에 공고한 날입니다. 모르면 \"잘 모르겠어요\"를 눌러 주세요." : "";
      if (wrong) return setError(wrong);
      answer({ noticeDate: v, unknown: (i.unknown ?? []).filter((x) => x !== "noticeDate") }, { approved: true, docType: found_("projectType").map((x) => x.value).join(", ") });
    };
    return (
      <Screen tag={ai && dates.length ? "AI 담당자" : undefined}
        title={dates.length ? "이 날짜가 맞나요?" : "처음 알린 날을 적어 주세요"}
        lead={<>정비구역으로 정하기 전에 주민에게 처음 알린 날(공람 공고일)이에요. <strong>정비구역 지정일과 달라요.</strong></>}
        acts={<Btn onClick={() => (date ? done(date) : setError("날짜를 고르거나 \"잘 모르겠어요\"를 눌러 주세요."))}>{dates.length ? "네, 맞아요" : "다음"}</Btn>}
        links={<><Go onClick={() => go("paper")}>종이 더 올리기</Go><Go onClick={() => done("")}>잘 모르겠어요</Go></>}>
        {isSample && (
          <div className="banner"><strong>시연용 가상 날짜와 문서입니다.</strong> 실제 구역이 아니고, AI가 읽은 것이 아니라 미리 적어 둔 값입니다.{isDemo() && " 가게 정보도 시연용으로 채운 가상 가게입니다."}
            <details><summary>넣은 가상 고시문 보기</summary>{sample.pages.map((p, k) => <div key={k}><Paper text={p} page={k + 1} /><Terms text={p} /></div>)}</details>
          </div>
        )}
        {onDevice && <p className="banner"><strong>휴대폰이 읽은 글자는 틀릴 수 있습니다.</strong> 사진 속 날짜와 숫자를 직접 맞춰 보세요.</p>}
        {dates.length > 1 && <Choice legend="문서마다 날짜가 다릅니다. 어느 것이 맞나요?" value={date} onChange={setDate} options={dates.map((d) => ({ value: d.value, label: d.value, note: d.doc }))} />}
        <label className="label sr" htmlFor="nd">공람 공고일</label>
        <input id="nd" type="date" value={date} aria-invalid={!!error} onChange={(e) => setDate(e.target.value)} />
        {error && <p className="error" role="alert">{error}</p>}
        {source("noticeDate")}
        {!dates.length && s!.docs.length > 0 && <p className="small">문서에서 찾지 못했습니다. 알고 있으면 적어 주세요.</p>}
        {isHome && (
          <div className="notice"><strong>중동5구역의 공람 공고일은 {HOME_NOTICE.label}입니다.</strong> {HOME_NOTICE.no}에서 확인했습니다. 그 뒤에 다시 공람했는지는 확인하지 못했으니 해운대구청에 물어보세요.
            {date !== HOME_NOTICE.date && <> <button className="link" onClick={() => setDate(HOME_NOTICE.date)}>이 날짜로 채우기</button></>}
          </div>
        )}
        {!isHome && !dates.length && !isSample && <p className="small">구청에 정비구역을 처음 지정할 때의 주민공람 공고문을 물어보세요. 지정 고시문에는 이 날짜가 없을 수 있습니다.</p>}
        {preview && !isSample && s!.docs.length > 0 && (preview.image ? <details className="orig" open={onDevice}><summary>올린 사진 보기</summary><img src={preview.url} alt="올린 문서 사진" /></details> : <p><a href={preview.url} target="_blank" rel="noreferrer">올린 PDF 열기</a></p>)}
        {!isSample && s!.docs.map((d, k) => <p key={k} className="small">{d.name}{d.extraction.projectType.value && ` (사업 종류: ${d.extraction.projectType.value})`} <button className="link" onClick={() => setS(withDocs(s!.docs.filter((x) => x !== d)))}>이 문서 빼기</button></p>)}
        {s!.docs.some((d) => d.papers?.length) && (
          <details><summary>문서에 적힌 서류</summary>
            {s!.docs.flatMap((d, n) => (d.papers ?? []).map((p) => (
              <div key={n + p.name}>
                <p><strong>{p.name}</strong> <button className="link" aria-label={`${p.name} 빼기`} onClick={() => put({ docs: s!.docs.map((x) => (x === d ? { ...x, papers: x.papers!.filter((y) => y !== p) } : x)) })}>빼기</button></p>
                <p className="source"><span className="sr">문서 원문: </span><mark>{p.quote}</mark><small>{d.name}{p.page ? `, ${p.page}쪽` : ""}</small></p>
              </div>
            )))}
          </details>
        )}
        <Mixups where="6. 문서 확인" input={i} />
      </Screen>
    );
  };

  const answers = () => {
    const reason = note ?? s!.edits[0]?.reason ?? "";
    const show = (v: string) => v || "모름";
    const rows: [string, string, string][] = [
      ["project", "사업", i.projectType === "모름" ? "모름" : i.projectType], ["tenure", "가게", i.tenure === "소유" ? "내 가게" : i.tenure === "모름" ? "모름" : "빌림"], ["zonename", "구역", show(s!.zoneName)], ["stage", "단계", show(s!.stage)], ["date", "알린 날", show(i.noticeDate) + (isSample && i.noticeDate ? " (가상)" : "")],
      ["industry", "업종", i.industry], ["takeover", "넘겨받은 가게", i.takeover === "예" ? "네" : i.takeover === "아니오" ? "아니요" : "모름"], ["startDate", "시작한 날", show(i.startDate)],
      ["registered", "사업자등록", i.registered === "예" ? "했어요" : "안 했어요"], ["regDate", "등록한 날", show(i.regDate)], ["operating", "지금 영업", i.operating],
      ["permit", "영업신고", i.permit === "있음" ? "있어요" : i.permit === "없음" ? "없어요" : "모름"], ["permitDate", "신고한 날", show(i.permitDate)], ["use", "건물 용도", i.buildingUse],
      ["unlicensed", "무허가", i.unlicensed === "예" ? "그래요" : i.unlicensed === "아니오" ? "아니에요" : "모름"], ["old1989", "1989년에도", i.old1989 === "예" ? "네" : i.old1989 === "아니오" ? "그 뒤" : "모름"],
    ];
    const vals: [FieldKey, string][] = [["zoneName", s!.zoneName], ["noticeDate", i.noticeDate], ["stage", s!.stage]];
    const changed = vals.filter(([k, v]) => { const f = found_(k); return f.length > 0 && !f.some((x) => (k === "stage" ? stageOf(x.value) : x.value) === v); });
    return (
      <Screen title="이렇게 답하셨어요"
        acts={<Btn onClick={() => {
          fix.current = false;
          resetKept();
          const edits: Edit[] = changed.map(([field, to]) => ({ field, from: found_(field).map((x) => x.value).join(" / "), to, reason }));
          const n = { ...s!, edits };
          const r = outcome(n);
          go(r.stop.length ? "stop" : r.moving && i.operating !== "폐업" ? "warn" : "todo", n);
        }}>맞아요. 정리해 주세요</Btn>}
        links={<Go onClick={wipe}>처음부터 다시</Go>}>
        <ul className="rows">{rows.filter(([k]) => applies(k, s!)).map(([k, label, v]) => <li key={k}><span>{label}</span><strong>{v}</strong><button className="chip" aria-label={`${label} 고치기`} onClick={() => { fix.current = !firstGap(s); go(k); }}>고치기</button></li>)}</ul>
        {changed.length > 0 && <div className="field"><label className="label" htmlFor="rs">문서와 다르게 바꾼 이유 (안 적어도 돼요)</label><input id="rs" type="text" maxLength={200} value={reason} placeholder="예: 조합에 전화로 확인함" onChange={(e) => setNote(e.target.value)} /></div>}
      </Screen>
    );
  };

  const screen = id === "report" ? <Results s={s} put={put} back={() => go("answers")} move={mv} />
    : id === "stop" || RESULT_SCREENS.includes(id) || id === "ask" ? <Found id={id} nav={nav} wipe={wipe} />
    : id === "cases" ? <Cases input={i} back={back} />
    : MOVE_SCREENS.includes(id) ? <Move id={id} nav={nav} move={mv} setMove={setMove} />
    : questions();

  const landing = id === "start", care = isCare(id);
  const c: Care = {
    // 알림은 그 답을 받은 화면에서만 보여 줍니다.
    now: id === "care" ? now : { ...now, notice: undefined }, busy: asking, error, setError, send, open, go, back, tell, wipe, detail, shrink,
    checked: s.checked, setChecked: (checked) => put({ checked }), inZone: s.side === "in",
    read: async (f, say) => { uploading.current = true; try { return (await readOnDevice(f, say)).text; } finally { uploading.current = false; } },
  };
  const here = care && id === "care" ? navOf(now.screen.kind) : "";
  const pageView = care && !!here;
  const reset = () => { if (!landing) go("start"); };

  return (
    <>
      <div className="tl" data-v={landing ? "landing" : "in"}>
        <header>
          {!landing && <button id="back" disabled={busy || asking} onClick={back}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4l-8 8 8 8" /></svg>이전</button>}
          <button className="brand" aria-label="분홍튤립 첫 화면" disabled={busy || asking} onClick={reset}><svg viewBox="-46 -102 92 104" aria-hidden="true"><path d="M0 0C-40 0-52-35-44-70C-42-84-36-94-30-100C-18-88-8-74 0-60C8-74 18-88 30-100C36-94 42-84 44-70C52-35 40 0 0 0Z" fill="#d8426e" /><path d="M0 0C-30-8-34-50 0-96C34-50 30-8 0 0Z" fill="#f7b6c5" /></svg>분홍튤립</button>
          <nav id="nav" aria-label="차림" hidden={landing || undefined} data-page={pageView ? "" : undefined}>
            {([["오늘", "오늘", "M5 3h14v18H5zM9 12l2.2 2.4L15.5 9.5"], ["서류", "보따리", "M5 10h14l1.5 10.500h-17zM8.5 10c-2-6 2-6 3.5-2c1.5-4 5.5-4 3.5 2"], ["동네", "동네", "M12 21c-4-5-6.5-8-6.5-11.500a6.5 6.5 0 0113 0C18.5 13 16 16 12 21z"], ["내 정리", "내 정리", "M4 4h16v16H4zM4 9.500h16M4 14.800h16M10 9.500V20"]] as const).map(([tab, label, d]) => <button key={tab} disabled={busy || asking} aria-current={here === tab ? "page" : undefined} onClick={() => here !== tab && open(tab)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>{label}</button>)}
          </nav>
          <div className="tools">
            <button className="t" aria-pressed={big} onClick={() => setBig(!big)}>크게</button>
            <button className="t" aria-pressed={voice} title="화면 글을 소리로 읽어 드려요" onClick={() => setVoice(!voice)}>듣기</button>
            {care && !pageView && <button className="btn sm onph" disabled={asking} onClick={() => open("내 정리")}>내 정리</button>}
          </div>
        </header>
      </div>
      {landing ? <div className="tl">
        {error && <p className="err" role="alert" style={{ textAlign: "center" }}>{error}</p>}
        <Landing begun={s.steps.length > 0} demo={isDemo()} busy={asking} start={(text) => (text ? tell(text) : send([{ type: "시작" }]))} paper={() => go("photo")} move={() => open("동네")} resume={() => send([{ type: "시작" }])} check={() => go("addr")} />
      </div>
      : care ? <div className="tl" key={id + s.trail.length + (now.screen.kind === "동네" || now.screen.kind === "업종 질문" ? "" : s.steps.length)}>
        {id === "words" ? <Words c={told.want ? { ...c, tell: (text) => tell(text, told.want) } : c} text={told.text} move={!!told.want} agree={() => { setWordsOk(true); send([heard(told)], { consent: { words: true, photo: false }, swap: true }); }} refuse={() => (told.want ? back() : send([{ type: "시작" }], { swap: true }))} />
          : id === "photo" ? <Photo c={c} swap setShot={setPaperShot} />
          : <CareView c={c} fix={id.startsWith("fix:") ? id.slice(4) : undefined} shot={paperShot} setShot={setPaperShot} />}
      </div>
      : <div className="old">
        <div className="page no-print" style={{ paddingBottom: 0 }}><div className="bar-row"><div className="progress" role="progressbar" aria-label="진행" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress(id) * 100)}><i style={{ width: `${progress(id) * 100}%` }} /></div>
          <div className="more-links"><button className="link" disabled={busy || id === "cases"} onClick={() => go("cases")}>판례</button><button className="link" disabled={busy || id === "ask"} onClick={() => go("ask")}>물어보기</button></div></div></div>
        <main className="page" key={id + s.trail.length}>
          {(isSample || isDemo()) && id !== "report" && id !== "date" && RESULT_SCREENS.includes(id) && <p className="banner small">{isSample ? "시연용 가상 날짜로 연습한 결과입니다. 실제 구역의 점검 결과가 아닙니다." : "시연용 가상 가게입니다. 실제 사장님의 정보가 아닙니다."}</p>}
          {screen}
        </main>
      </div>}
      <div className="tl"><div className="disc">이 서비스는 재개발 보상을 준비할 때 확인할 것을 안내합니다. 보상 여부와 금액은 판정하지 않으며, 법률 상담을 대신하지 않습니다.</div></div>
    </>
  );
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
