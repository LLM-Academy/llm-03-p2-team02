"use client";
import { useEffect, useRef, useState } from "react";
import { Viewer, type Mark, type Pic } from "@/components/Viewer";
import { DOCS, KINDS, guessKind, showDate, toDate, type DocKind, type Read } from "@/lib/docs";
import { around, differ, locate, type Line, type Spot } from "@/lib/locate";
import { check, kindOf, letter, SOURCES, TODO, type All, type Answer, type Finding, type Kind, type Show } from "@/lib/rules";

type By<T> = Record<DocKind, T>;
type Parsed = { rawText: string; secondText: string; lines: Line[] };
type Result = { read: Read; lines: Line[] };
const STEPS = ["올리기", "확인", "결과", "문의"], AT = [0, 1, 1, 2, 3];
const LABEL: Record<Kind, { t: string; i: string; n: string }> = { diff: { t: "서로 달라요", i: "≠", n: "서로 다른 곳" }, unknown: { t: "아직 확인 못 했어요", i: "?", n: "확인 못 한 곳" }, prep: { t: "챙겨 두세요", i: "＋", n: "챙길 서류" } };
const ORDER: Kind[] = ["diff", "unknown", "prep"];
const QS = [
  { k: "permit", q: "허가나 신고를 해야 하는 업종인가요?", h: "음식점, 카페, 미용실, 숙박업, 학원 등은 보통 구청이나 교육청에 신고하거나 허가를 받아요. 가게에 '영업신고증'이나 '허가증'이 걸려 있으면 '네'예요." },
  { k: "illegal", q: "가게가 허가 없이 지은 건물에 있나요?", h: "건물이 '건축물대장'에 올라 있지 않으면 무허가 건물일 수 있어요. 정부24나 구청에서 건축물대장을 확인할 수 있어요. 모르셔도 괜찮아요. 확인할 것으로 적어 둘게요." },
] as const;
const PAIR = ["address", "name"];
const EMPTY = (k: DocKind): Read => ({ fields: Object.fromEntries(DOCS[k].fields.map(([f]) => [f, ""])), quotes: {}, unclear: [], source: "rule" });
const today = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(new Date());
const say = (v: string, t: string) => (t === "date" && v ? `${v.slice(0, 4)}년 ${+v.slice(5, 7)}월 ${+v.slice(8)}일` : v);
const key = (k: DocKind, f: string) => `${k}.${f}`;
const split = (x: string) => { const [k, f] = x.split(".") as [DocKind, string]; return { k, f, d: DOCS[k].fields.find((y) => y[0] === f)! }; };

const picOf = (f: File) => new Promise<Pic | null>((ok) => {
  if (!f.type.startsWith("image/")) return ok(null);
  const src = URL.createObjectURL(f), im = new Image();
  im.onload = () => ok({ src, ratio: im.naturalWidth / im.naturalHeight }); im.onerror = () => ok(null); im.src = src;
});
async function parse(f: File): Promise<Parsed> {
  const fd = new FormData(); fd.append("file", f);
  const a = await (await fetch("/api/parse", { method: "POST", body: fd, signal: AbortSignal.timeout(40000) })).json();
  if (!a.success) throw new Error("unreadable");
  return a.data;
}

function Edit({ id, label, type, value, onSave, onClose }: { id: string; label: string; type: string; value: string; onSave: (v: string) => void; onClose: () => void }) {
  const [raw, setRaw] = useState(type === "date" ? showDate(value) : value), [bad, setBad] = useState(false);
  return <form className="edit" onSubmit={(e) => { e.preventDefault(); const v = type === "date" ? toDate(raw) : raw.trim(); if (!v) return setBad(true); onSave(v); }}>
    <label htmlFor={id}>{label}, 서류에 적힌 대로</label>
    <input id={id} autoFocus value={raw} aria-invalid={bad} aria-describedby={bad ? `${id}-e` : undefined} placeholder={type === "date" ? "예: 2019. 03. 02" : ""} onChange={(e) => { setRaw(e.target.value); setBad(false); }} />
    {bad && <p className="warn" id={`${id}-e`}>{type === "date" ? "연도, 월, 일을 모두 적어 주세요. 예: 2019. 03. 02" : "내용을 적어 주세요."}</p>}
    <div className="acts"><button type="button" className="btn" onClick={onClose}>취소</button><button className="btn pri">저장</button></div>
  </form>;
}

export default function App({ ai, demo }: { ai: boolean; demo?: boolean }) {
  const [step, setStep] = useState(0);
  const [files, setFiles] = useState<Partial<By<File>>>({});
  const [pics, setPics] = useState<Partial<By<Pic | null>>>({});
  const [state, setState] = useState<Partial<By<string>>>({});
  const [now, setNow] = useState<DocKind | null>(null);
  const [skip, setSkip] = useState<DocKind[]>([]);
  const [sorting, setSorting] = useState("");
  const [reads, setReads] = useState<By<Read> | null>(null);
  const [spots, setSpots] = useState<By<Record<string, Spot | null>> | null>(null);
  const [asked, setAsked] = useState<string[]>([]);
  const [seen, setSeen] = useState<string[]>([]);
  const [fixed, setFixed] = useState<string[]>([]);
  const [focus, setFocus] = useState("");
  const [editing, setEditing] = useState("");
  const [ans, setAns] = useState<{ permit?: Answer; illegal?: Answer }>({});
  const [found, setFound] = useState<Finding[]>([]);
  const [look, setLook] = useState<{ f: Finding; i: number } | null>(null);
  const [off, setOff] = useState<string[]>([]);
  const [show, setShow] = useState<Show>({ name: true, shop: true, address: true });
  const [text, setText] = useState("");
  const [touched, setTouched] = useState(false);
  const [sent, setSent] = useState("");
  const [got, setGot] = useState<string[]>([]);
  const [err, setErr] = useState("");
  const [mode, setMode] = useState<"" | "sample" | "backup">("");
  const [share, setShare] = useState(false);
  const cache = useRef(new Map<File, Parsed>()), head = useRef<HTMLHeadingElement>(null), sheet = useRef<HTMLDialogElement>(null);

  useEffect(() => { setShare(!demo && !!navigator.share && matchMedia("(pointer: coarse)").matches); }, [demo]);
  useEffect(() => {
    const back = (e: PopStateEvent) => { setStep(e.state?.step ?? 0); setErr(""); scrollTo(0, 0); };
    addEventListener("popstate", back); return () => removeEventListener("popstate", back);
  }, []);
  useEffect(() => { if (step) head.current?.focus({ preventScroll: true }); }, [step]);
  const go = (n: number) => { try { history.pushState({ step: n }, ""); } catch {} setStep(n); setErr(""); scrollTo(0, 0); };
  const back = () => { setStep((s) => s - 1); try { history.replaceState({ step: step - 1 }, ""); } catch {} setErr(""); scrollTo(0, 0); };

  async function put(k: DocKind, f: File) {
    setErr(""); setMode(""); setSkip((s) => s.filter((x) => x !== k)); setState((s) => ({ ...s, [k]: undefined }));
    const pic = await picOf(f); setFiles((p) => ({ ...p, [k]: f })); setPics((p) => ({ ...p, [k]: pic }));
  }
  async function putMany(list: File[]) {
    setErr(""); let lost = 0; const used: DocKind[] = [];
    for (const [i, f] of list.entries()) {
      setSorting(`${list.length}장 중 ${i + 1}장째 보는 중`);
      try { const d = await parse(f); cache.current.set(f, d); const k = guessKind(d.rawText + d.secondText); if (!k || used.includes(k)) lost++; else { used.push(k); await put(k, f); } } catch { lost++; }
    }
    setSorting(""); if (lost) setErr(`${lost}장은 어떤 서류인지 알 수 없었어요. 아래에서 직접 골라 주세요.`);
  }
  async function trySample() {
    setErr(""); setSorting("예시 서류 준비 중");
    try {
      const fs = await Promise.all(KINDS.map(async (k) => { const r = await fetch(`${demo ? "." : ""}/samples/${k}.png`); if (!r.ok) throw 0; return new File([await r.blob()], `${k}.png`, { type: "image/png" }); }));
      const ps = await Promise.all(fs.map(picOf)), f = Object.fromEntries(KINDS.map((k, i) => [k, fs[i]])) as By<File>;
      setFiles(f); setPics(Object.fromEntries(KINDS.map((k, i) => [k, ps[i]]))); setSkip([]); setMode("sample"); setSorting(""); await read(f, [], "sample");
    } catch { setSorting(""); setErr("예시 서류를 불러오지 못했어요. 새로고침해 주세요."); }
  }
  function open(res: By<Result>) {
    const r = Object.fromEntries(KINDS.map((k) => [k, res[k].read])) as By<Read>;
    const un = KINDS.flatMap((k) => r[k].unclear.map((f) => key(k, f)));
    setReads(r); setSpots(Object.fromEntries(KINDS.map((k) => [k, Object.fromEntries(DOCS[k].fields.map(([f]) => [f, locate(res[k].lines, r[k].quotes[f])]))])) as By<Record<string, Spot | null>>);
    setAsked(un); setSeen([]); setFixed([]); setEditing(""); setAns({}); setFocus(un[0] ?? ""); go(1);
  }
  async function read(fs = files as By<File>, sk = skip, m: string = mode) {
    setErr(""); setState({}); const res = {} as By<Result>, wait = (n: number) => new Promise((r) => setTimeout(r, n));
    const saved = async () => (await fetch(`${demo ? "." : ""}/samples/backup.json`)).json() as Promise<By<Result>>;
    try {
      const pre = demo ? await saved() : null;
      for (const k of KINDS) {
        if (sk.includes(k)) { res[k] = { read: EMPTY(k), lines: [] }; continue; }
        setNow(k); setState((s) => ({ ...s, [k]: "글자를 두 번 읽고 있어요" }));
        if (pre) { await wait(650); setState((s) => ({ ...s, [k]: "두 번 읽은 값을 맞춰 보고 있어요" })); await wait(350); res[k] = pre[k]; }
        else {
          const a = cache.current.get(fs[k]) ?? await parse(fs[k]).catch((e) => { throw e.message === "unreadable" ? new Error(`${DOCS[k].name}을(를) 읽지 못했어요. 밝은 곳에서 반듯하게 다시 찍어 주세요.`) : e; });
          cache.current.set(fs[k], a); setState((s) => ({ ...s, [k]: "두 번 읽은 값을 맞춰 보고 있어요" }));
          const b = await (await fetch("/api/extract", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: k, rawText: a.rawText, secondText: a.secondText }), signal: AbortSignal.timeout(20000) })).json();
          if (!b.success) throw new Error(b.error); res[k] = { read: b.data, lines: a.lines };
        }
        const n = res[k].read.unclear.length; setState((s) => ({ ...s, [k]: n ? `다 읽었어요. ${n}곳은 확인이 필요해요` : "다 읽었어요" }));
      }
      await wait(450); open(res);
    } catch (e) {
      try { if (!m) throw 0; const r = await saved(); setMode("backup"); open(r); }
      catch { setErr(e instanceof Error && e.message.includes("요") ? e.message : "읽다가 멈췄어요. 다시 눌러 주세요."); }
    } finally { setNow(null); }
  }

  const all = () => Object.fromEntries(KINDS.map((k) => [k, reads![k].fields])) as All;
  function save(x: string, v: string) {
    const { k, f, d } = split(x);
    setReads((r) => r && ({ ...r, [k]: { ...r[k], fields: { ...r[k].fields, [f]: v }, quotes: { ...r[k].quotes, [f]: `${d[1]}: ${say(v, d[2])} (직접 고침)` } } }));
    setFixed((s) => [...new Set([...s, x])]); setEditing(""); if (asked.includes(x)) done(x);
  }
  function done(x: string) { const s = [...new Set([...seen, x])]; setSeen(s); setFocus(asked.find((y) => !s.includes(y)) ?? x); }
  function judge() {
    const f = check(all(), Object.fromEntries(KINDS.map((k) => [k, reads![k].quotes])) as All, today(), { permit: ans.permit ?? "unknown", illegal: ans.illegal ?? "unknown" }, skip);
    f.sort((a, b) => ORDER.indexOf(kindOf(a)) - ORDER.indexOf(kindOf(b)));
    const o = f.filter((x) => x.ask && kindOf(x) === "prep" && x.id === "none").map((x) => x.id);
    setFound(f); setOff(o); setTouched(false); setText(letter(all(), f, o, show)); setSent(""); setGot([]);
    const first = f.find((x) => x.level !== "ok" && x.quotes.length); setLook(first ? { f: first, i: 0 } : null); go(3);
  }
  const redo = (o: string[], s: Show) => { setOff(o); setShow(s); setSent(""); setTouched(false); setText(letter(all(), found, o, s)); };
  async function copy() { try { await navigator.clipboard.writeText(text); setErr(""); setSent("copy"); } catch { setErr("복사하지 못했어요. 글을 길게 눌러 직접 복사해 주세요."); } }
  async function send() { if (!share) return copy(); try { await navigator.share({ text }); setSent("share"); } catch (e) { if ((e as Error).name !== "AbortError") copy(); } }
  function calendar() {
    const v = reads!.notice.fields.dueDate, d = v.replaceAll("-", ""), e = new Date(Date.parse(v) + 864e5).toISOString().slice(0, 10).replaceAll("-", "");
    const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//bosang//KO", "BEGIN:VEVENT", `UID:due-${d}@bosang`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, "")}`, `DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${e}`, "SUMMARY:영업보상 서류 제출 마감", "BEGIN:VALARM", "TRIGGER:-P3D", "ACTION:DISPLAY", "DESCRIPTION:영업보상 서류 마감 3일 전", "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" })); a.download = "보상서류-마감.ics"; a.click();
  }

  const spotOf = (q: { doc: DocKind; key: string }) => fixed.includes(key(q.doc, q.key)) ? null : spots?.[q.doc][q.key] ?? null;
  function marks(f: Finding, i: number): Mark[] {
    const s = spotOf(f.quotes[i]); if (!s) return [];
    const o = PAIR.includes(f.id) ? spotOf(f.quotes[1 - i]) : null;
    return [{ ...around(o ? differ(s.value, o.value) : s.value), tone: kindOf(f) === "diff" ? "red" : "yellow" }];
  }
  function peek(f: Finding, i: number) { setLook({ f, i }); if (!matchMedia("(min-width: 960px)").matches) sheet.current?.showModal(); }
  /** 값에서 서로 다른 낱말만 굵은 빨강으로 */
  function words(f: Finding, i: number) {
    const v = (j: number) => reads![f.quotes[j].doc].fields[f.quotes[j].key] ?? "", t = v(i).split(/\s+/), n = (s: string) => s.replace(/[,.]/g, ""), o = v(1 - i).split(/\s+/).map(n);
    return t.map((w, j) => <span key={j}>{o.includes(n(w)) ? w : <><mark>{n(w)}</mark>{w.slice(n(w).length)}</>} </span>);
  }

  const left = asked.filter((x) => !seen.includes(x)), total = KINDS.reduce((n, k) => n + (skip.includes(k) ? 0 : DOCS[k].fields.length), 0);
  const open3 = KINDS.filter((k) => !files[k] && !skip.includes(k)), ready = !open3.length && skip.length < 3;
  const due = found.find((f) => f.id === "due"), late = due?.level === "fix";
  const bad = found.filter((f) => f.level !== "ok" && (f.id !== "due" || late)), good = found.filter((f) => f.level === "ok" && f.id !== "due");
  const asks = found.filter((f) => f.ask), bring = [...new Set(["보상 안내문", "사업자등록증", "임대차계약서", ...bad.map((f) => TODO[f.id]?.bring).filter((x): x is string => !!x)])];
  const viewOf = (tall: boolean) => { const q = look?.f.quotes[look.i]; return q ? <Viewer pic={pics[q.doc]} name={DOCS[q.doc].name} marks={marks(look!.f, look!.i)} target={spotOf(q)?.line ?? null} tall={tall} /> : null; };
  const cur = focus ? split(focus) : null, spot = cur && spots ? spots[cur.k][cur.f] : null;

  return <>
    <header><div className="wrap"><b>보상서류 지킴이</b><ol aria-label="진행 단계">{STEPS.map((s, i) => <li key={s} className={i <= AT[step] ? "on" : ""} aria-current={i === AT[step] ? "step" : undefined}>{s}</li>)}</ol></div></header>
    {mode && <p className="note">{mode === "backup" ? "읽기가 멈춰 미리 준비한 결과를 보여 드려요. 모두 지어낸 서류예요." : "지어낸 예시 서류로 보고 있어요."}</p>}
    <main className="wrap">
      {step === 0 && <div className="home">
        <section><h1 ref={head} tabIndex={-1}>{now ? "서류를 읽고 있어요" : "서류 내기 전에, 놓친 곳을 먼저 찾아 드려요"}</h1>
          <p className="lead">{now ? "보통 몇 초면 끝나요. 화면을 닫지 말아 주세요." : "서류 3장을 서로 맞춰 보고, 다르거나 빠진 곳을 알려 드려요."}</p>
          {!now && <figure className="proof" aria-label="예: 사업자등록증 주소는 바다로 12, 임대차계약서 주소는 바다로 21로 서로 다름">
            <div><span>사업자등록증</span><p>예시구 바다로 <em>12<svg viewBox="0 0 100 50" preserveAspectRatio="none" aria-hidden="true"><path pathLength={1} d="M58 4C28 0 4 10 3 25c-1 15 26 22 52 21 27-1 43-10 42-23C96 9 70 2 40 6" /></svg></em></p></div>
            <div><span>임대차계약서</span><p>예시구 바다로 <em>21<svg viewBox="0 0 100 50" preserveAspectRatio="none" aria-hidden="true"><path pathLength={1} d="M58 4C28 0 4 10 3 25c-1 15 26 22 52 21 27-1 43-10 42-23C96 9 70 2 40 6" /></svg></em></p></div>
            <figcaption>이런 작은 차이를 찾아요</figcaption></figure>}
        </section>
        <section className="docs"><h2>{demo ? "예시 서류 3장으로 해보세요" : "준비할 서류 3장"}</h2>
          <ul aria-live="polite">{KINDS.map((k) => { const no = skip.includes(k), has = files[k] && !no; return <li key={k} className={now === k ? "now" : ""}>
            <span className="thumb">{has && pics[k] ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={pics[k]!.src} alt="" /> : <svg viewBox="0 0 24 30" aria-hidden="true"><path d="M3 1h12l6 6v22H3zM15 1v6h6M7 13h10M7 18h10M7 23h6" /></svg>}</span>
            <div><h3>{DOCS[k].name}</h3><p>{state[k] ?? (no ? "없이 진행해요" : has ? "올렸어요" : DOCS[k].hint)}</p>
              {!demo && !now && <div className="pickers">{no ? <button onClick={() => setSkip((s) => s.filter((x) => x !== k))}>다시 올릴래요</button> : <>
                <label className="cam">촬영<input type="file" accept="image/*" capture="environment" disabled={!!sorting} aria-label={`${DOCS[k].name} 촬영하기`} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) put(k, f); }} /></label>
                <label>{has ? "바꾸기" : "파일 선택"}<input type="file" disabled={!!sorting} aria-label={`${DOCS[k].name} 파일 선택`} accept="image/png,image/jpeg,application/pdf,text/plain" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) put(k, f); }} /></label>
                {!has && <button onClick={() => setSkip((s) => [...s, k])}>없어요</button>}</>}</div>}</div>
            {state[k]?.startsWith("다") || (has && !now) ? <span className="tick" aria-label="완료">✓</span> : null}</li>; })}</ul>
          {!demo && !now && <label className="btn wide">{sorting || "3장 한 번에 고르기"}<input type="file" multiple disabled={!!sorting} accept="image/png,image/jpeg,application/pdf,text/plain" onChange={(e) => { const l = [...(e.target.files ?? [])]; e.target.value = ""; if (l.length) putMany(l); }} /></label>}
          <div className="priv"><h3>내 서류는 어떻게 되나요?</h3><p>{demo ? "이 체험판은 지어낸 서류만 써요. 내 서류를 올리는 기능은 꺼 두었어요." : `사진은 글자를 읽는 동안에만 서버에서 쓰고, 이 앱은 파일로 저장하지 않아요. ${ai ? "읽은 글자는 외부 AI 회사(Groq)로 보내요. 아직 시험판이니 진짜 서류는 올리지 마세요." : "외부 AI로 보내지 않아요."}`}</p></div>
        </section></div>}

      {step === 1 && reads && spots && <div className="split s1">
        <aside>{cur && <Viewer pic={pics[cur.k]} name={DOCS[cur.k].name} target={spot?.line ?? null} marks={spot ? [{ ...around(spot.value), tone: left.includes(focus) ? "yellow" : "blue" }] : []} />}</aside>
        <section><p className="count">{total}개 항목을 읽었어요</p>
          <h1 ref={head} tabIndex={-1}>{left.length ? `${left.length === 1 ? "한" : left.length === 2 ? "두" : left.length === 3 ? "세" : left.length} 곳만 직접 확인해 주세요` : asked.length ? "모두 확인했어요" : "헷갈린 곳 없이 읽었어요"}</h1>
          <p className="lead">{left.length ? "두 번 읽었는데 결과가 달랐어요." : "이제 두 가지만 여쭤볼게요."}</p>
          {left.length > 0 && cur && left.includes(focus) && <div className="ask" key={focus}>
            <p className="what">{DOCS[cur.k].name}의 {cur.d[1]}</p>
            {editing === focus ? <Edit id="fix" label={cur.d[1]} type={cur.d[2]} value={reads[cur.k].fields[cur.f]} onSave={(v) => save(focus, v)} onClose={() => setEditing("")} /> : <>
              <p className="val">{say(reads[cur.k].fields[cur.f], cur.d[2]) || "읽지 못했어요"}</p>
              <div className="acts"><button className="btn" onClick={() => setEditing(focus)}>{reads[cur.k].fields[cur.f] ? "수정할게요" : "직접 적을게요"}</button>{reads[cur.k].fields[cur.f] && <button className="btn pri" onClick={() => done(focus)}>사진과 같아요</button>}</div></>}
          </div>}
          {seen.length > 0 && <ul className="ok" role="status">{seen.map((x) => { const { k, f, d } = split(x); return <li key={x}><span className="tick">✓</span>{d[1]} <b>{say(reads[k].fields[f], d[2])}</b> 확인했어요</li>; })}</ul>}
          <details open={!asked.length}><summary>잘 읽은 {total - asked.length}개 항목 보기</summary>
            {KINDS.filter((k) => !skip.includes(k)).map((k) => <div key={k}><h3>{DOCS[k].name}</h3><ul className="rows">{DOCS[k].fields.filter(([f]) => !asked.includes(key(k, f))).map(([f, n, t]) => { const x = key(k, f); return <li key={f} className={focus === x ? "sel" : ""}>
              {editing === x ? <Edit id={`e-${k}-${f}`} label={n} type={t} value={reads[k].fields[f]} onSave={(v) => save(x, v)} onClose={() => setEditing("")} /> : <>
                <button className="row" aria-label={`${n} ${say(reads[k].fields[f], t)}, 원본에서 보기`} onClick={() => setFocus(x)}><span>{n}</span><b>{say(reads[k].fields[f], t)}</b></button><button className="mini" aria-label={`${n} 수정`} onClick={() => { setFocus(x); setEditing(x); }}>수정</button></>}</li>; })}</ul></div>)}
          </details></section></div>}

      {step === 2 && <section className="narrow"><h1 ref={head} tabIndex={-1}>두 가지만 여쭤볼게요</h1><p className="lead">서류에는 안 적혀 있지만, 준비할 서류가 달라지는 내용이에요.</p>
        {QS.map(({ k, q, h }) => <fieldset key={k}><legend>{q}</legend><details className="help"><summary>어떻게 알 수 있나요?</summary><p>{h}</p></details>
          <div className="opts">{([["yes", "네"], ["no", "아니요"], ["unknown", "모르겠어요"]] as const).map(([v, t]) => <label key={v}><input type="radio" name={k} checked={ans[k] === v} onChange={() => setAns((a) => ({ ...a, [k]: v }))} /><span>{t}</span></label>)}</div></fieldset>)}</section>}

      {step === 3 && reads && <div className="split">
        <aside className="big">{viewOf(true)}</aside>
        <section><h1 ref={head} tabIndex={-1}>{bad.length ? `살펴볼 곳이 ${bad.length}개 있어요` : "서로 다른 곳을 찾지 못했어요"}</h1>
          {bad.length > 0 && <div className="sum"><ul>{ORDER.map((g) => { const n = bad.filter((f) => kindOf(f) === g).length; return n ? <li key={g} className={g}><i aria-hidden="true">{LABEL[g].i}</i>{LABEL[g].n} <b>{n}</b></li> : null; })}</ul>
            <p>먼저 볼 것: <b>{bad[0].title}</b><br />조합에 물어볼 글도 써 두었어요.</p></div>}
          {due && !late && <div className="due"><p><b>{due.title}</b><br />{due.body}까지</p>{!demo && <button className="btn" onClick={calendar}>캘린더에 넣기</button>}</div>}
          <ol className="issues">{bad.map((f) => { const g = kindOf(f), two = f.quotes.length === 2 && PAIR.includes(f.id); return <li key={f.id} className={g}>
            <p className="kind"><i aria-hidden="true">{LABEL[g].i}</i>{f.id === "due" ? "마감을 확인하세요" : LABEL[g].t}</p><h2>{f.title}</h2>
            {two && <dl>{f.quotes.map((q, i) => <div key={i}><dt>{DOCS[q.doc].name}</dt><dd>{words(f, i)}</dd><dd className="go"><button onClick={() => peek(f, i)}>원본 보기</button></dd></div>)}</dl>}
            {!two && f.quotes[0] && <div className="src"><p>{f.quotes[0].text}</p><button onClick={() => peek(f, 0)}>{DOCS[f.quotes[0].doc].name} 원본 보기</button></div>}
            <h3>왜 확인하나요?</h3><p>{f.body}</p><h3>이렇게 하세요</h3><p>{TODO[f.id]?.act}</p></li>; })}</ol>
          {good.length > 0 && <details><summary>문제없이 맞는 것 {good.length}개</summary><ul className="fine">{good.map((f) => <li key={f.id}><b>{f.title}</b><br />{f.body}</li>)}</ul></details>}
          <details><summary>무엇을 기준으로 봤나요?</summary><p>서류에서 읽은 값을 아래 자료로 정한 규칙과 비교했어요. 보상을 받을 수 있는지는 조합이나 전문가가 정해요.</p><ul className="fine">{SOURCES.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{s.label}</a></li>)}</ul></details>
        </section></div>}

      {step === 4 && reads && <div className="split ask4"><section><h1 ref={head} tabIndex={-1}>조합에 물어볼 글을 썼어요</h1><p className="lead">읽어 보고 고친 뒤 보내세요. 누르기 전에는 아무 데도 보내지 않아요.</p>
          <textarea aria-label="조합에 보낼 글" value={text} onChange={(e) => { setText(e.target.value); setTouched(true); setSent(""); }} />
          {sent && <p className="sent" role="status"><span className="tick">✓</span>{sent === "copy" ? "복사했어요. 카톡이나 문자에 붙여 넣으세요." : "보낼 앱으로 넘겼어요."}</p>}</section>
        <section>{touched && <p className="hint">직접 고친 글이에요. 아래를 바꾸면 글을 새로 써서 고친 내용이 사라져요.</p>}
          {asks.length > 0 && <fieldset className="box"><legend>물어볼 것</legend>{asks.map((f) => <label key={f.id} className="chk"><input type="checkbox" checked={!off.includes(f.id)} onChange={() => redo(off.includes(f.id) ? off.filter((x) => x !== f.id) : [...off, f.id], show)} />{f.title}</label>)}</fieldset>}
          <fieldset className="box"><legend>글에 넣을 내 정보</legend>{([["name", "내 이름"], ["shop", "가게 이름"], ["address", "가게 주소"]] as const).map(([k, t]) => <label key={k} className="chk"><input type="checkbox" checked={show[k]} onChange={() => redo(off, { ...show, [k]: !show[k] })} />{t}</label>)}<p className="small">빼면 글에서 바로 사라져요.</p></fieldset>
          <fieldset className="box"><legend>준비할 서류 {got.length}/{bring.length}</legend>{bring.map((x) => <label key={x} className="chk"><input type="checkbox" checked={got.includes(x)} onChange={() => setGot((g) => g.includes(x) ? g.filter((y) => y !== x) : [...g, x])} />{x}</label>)}<p className="small">조합마다 다를 수 있어요. 답장을 받고 한 번 더 맞춰 보세요.</p></fieldset></section></div>}
      {err && <p className="err" role="alert">{err}</p>}
    </main>
    <dialog ref={sheet} aria-label="원본 서류" onClick={(e) => { if (e.target === e.currentTarget) sheet.current?.close(); }}><div>{viewOf(true)}{look && PAIR.includes(look.f.id) && <button className="btn" onClick={() => setLook({ f: look.f, i: 1 - look.i })}>{DOCS[look.f.quotes[1 - look.i].doc].name}도 보기</button>}<button className="btn pri" onClick={() => sheet.current?.close()}>닫기</button></div></dialog>
    <div className="bar"><div className="wrap">
      {step === 0 && <>{!now && (demo || !Object.keys(files).length) && <button className={demo ? "btn pri" : "btn"} disabled={!!sorting} onClick={trySample}>{sorting && demo ? sorting : "예시 서류로 해보기"}</button>}
        {(!demo || now) && <button className="btn pri" disabled={!ready || !!now || !!sorting} onClick={() => read()}>{now ? "읽는 중이에요" : ready ? "서류 확인하기" : skip.length === 3 ? "한 장은 필요해요" : `${open3.length}장 남았어요`}</button>}</>}
      {step > 0 && <button className="btn" onClick={back}>이전</button>}
      {step === 1 && <button className="btn pri" disabled={left.length > 0 || !!editing} onClick={() => go(2)}>{left.length ? `${left.length}곳 남았어요` : "다음"}</button>}
      {step === 2 && <button className="btn pri" disabled={!ans.permit || !ans.illegal} onClick={judge}>{!ans.permit || !ans.illegal ? "두 가지 모두 골라 주세요" : "결과 보기"}</button>}
      {step === 3 && <button className="btn pri" onClick={() => go(4)}>조합에 물어볼 글 보기</button>}
      {step === 4 && share && <button className="btn" onClick={copy}>복사</button>}
      {step === 4 && <button className="btn pri" onClick={send}>{share ? "보낼 앱 고르기" : sent ? "다시 복사하기" : "글 복사하기"}</button>}
    </div></div>
  </>;
}
