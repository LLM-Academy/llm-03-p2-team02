"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Exam } from "@/components/Exam";
import { Viewer, type Pic } from "@/components/Viewer";
import { around, locate, type Line, type Spot } from "@/lib/locate";
import { BIZ, EMPTY_BIZ, EMPTY_LEASE, LEASE, readChat, readDoc, type Got } from "@/pipeline/1-read";
import { NAME, say } from "@/pipeline/3-check";
import { left, needStart, NONE, yes, type Answers, type Reported } from "@/pipeline/4-ask";
import { drafts, type ActionId, type Draft } from "@/pipeline/5-draft";
import { approve, type Log } from "@/pipeline/6-approve";
import { run, type Result, type Think } from "@/pipeline/run";
import type { Biz, Change, Lease, Msg } from "@/pipeline/types";

type Doc = "lease" | "biz";
const STEPS = ["올리기", "서류", "약속", "승인"], DOCNAME: Record<Doc, string> = { lease: "임대차계약서", biz: "사업자등록증" };
const STAGE = ["돈과 계약 이야기만 골라요", "AI가 말뜻을 읽어요", "원문, 계약서와 맞춰 봐요"];
const today = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(new Date());
const guess = (ns: string[]) => ns.find((n) => /건물주|집주인|임대인|주인/.test(n)) ?? "";
const WIN = "https://www.scourt.go.kr/sjudge/1782711780550_144300.pdf", VACANT = "https://v.daum.net/v/20260302193005033";
async function shrink(f: File): Promise<Pic | null> { if (!f.type.startsWith("image/")) return null; const src = URL.createObjectURL(f); return new Promise((ok) => { const i = new Image(); i.onload = () => ok({ src, ratio: i.naturalWidth / i.naturalHeight }); i.onerror = () => ok(null); i.src = src; }); }

function Bubbles({ msgs, ids, host }: { msgs: Msg[]; ids: number[]; host: string }) {
  return <ul className="chat">{msgs.filter((m) => ids.includes(m.id)).map((m) => <li key={m.id} className={m.who === host ? "" : "me"}><span>{m.who === host ? "집주인" : m.who} · {+m.date.slice(5, 7)}월 {+m.date.slice(8)}일</span><p>{m.text}</p></li>)}</ul>;
}

export default function App({ think, demo, base = "" }: { think: Think | null; demo?: boolean; base?: string }) {
  const [step, setStep] = useState(0), [exam, setExam] = useState(false), [err, setErr] = useState(""), [busy, setBusy] = useState("");
  const [raw, setRaw] = useState(""), [host, setHost] = useState(""), [sample, setSample] = useState(false);
  const [pics, setPics] = useState<Partial<Record<Doc, Pic | null>>>({}), [spots, setSpots] = useState<Record<string, Spot | null>>({}), [unclear, setUnclear] = useState<string[]>([]), [focus, setFocus] = useState("");
  const [lease, setLease] = useState<Lease>(EMPTY_LEASE), [biz, setBiz] = useState<Biz>(EMPTY_BIZ);
  const [stage, setStage] = useState(0), [sent, setSent] = useState(0), [res, setRes] = useState<Result | null>(null), [a, setA] = useState<Answers>(NONE);
  const [texts, setTexts] = useState<Partial<Record<ActionId, string>>>({}), [off, setOff] = useState<ActionId[]>([]), [log, setLog] = useState<Log[]>([]);
  const head = useRef<HTMLHeadingElement>(null), stop = useRef<AbortController | null>(null);
  const msgs = useMemo(() => readChat(raw, today()), [raw]), names = useMemo(() => [...new Set(msgs.map((m) => m.who))], [msgs]);

  useEffect(() => { const f = (e: PopStateEvent) => { stop.current?.abort(); setStage(0); setExam(false); setStep(e.state?.w ?? 0); setErr(""); scrollTo(0, 0); }; addEventListener("popstate", f); return () => removeEventListener("popstate", f); }, []);
  useEffect(() => { if (step) head.current?.focus({ preventScroll: true }); }, [step, stage === 0]);
  const go = (n: number) => { try { history.pushState({ w: n }, ""); } catch {} setStep(n); setErr(""); scrollTo(0, 0); };
  const back = () => { stop.current?.abort(); setStage(0); setStep((s) => s - 1); try { history.replaceState({ w: step - 1 }, ""); } catch {} setErr(""); scrollTo(0, 0); };
  function chat(t: string) { setRaw(t); setErr(""); const ns = [...new Set(readChat(t, today()).map((m) => m.who))]; setHost((h) => (ns.includes(h) ? h : guess(ns))); }

  function putDoc(k: Doc, g: Got, lines: Line[]) {
    const f = g.fields; if (k === "lease") setLease((x) => ({ ...x, ...f })); else setBiz((x) => ({ ...x, ...f }));
    setSpots((s) => ({ ...s, ...Object.fromEntries(Object.entries(g.quotes).map(([n, q]) => [`${k}.${n}`, locate(lines, q)])) }));
    setUnclear((u) => [...u.filter((x) => !x.startsWith(k)), ...g.unclear.map((n) => `${k}.${n}`)]);
  }
  async function doc(k: Doc, file: File) {
    setErr(""); setBusy(`${DOCNAME[k]}를 두 번 읽고 있어요`); setSample(false);
    try {
      const pic = await shrink(file), fd = new FormData(); fd.append("file", file);
      const r = await (await fetch("/api/parse", { method: "POST", body: fd, signal: AbortSignal.timeout(40000) })).json(); if (!r.success) throw 0;
      setPics((p) => ({ ...p, [k]: pic })); putDoc(k, readDoc(k === "lease" ? LEASE : BIZ, r.data.rawText, r.data.secondText), r.data.lines ?? []);
    } catch { setErr(`${DOCNAME[k]}를 읽지 못했어요. 밝은 곳에서 다시 찍거나 다음 화면에서 직접 적어 주세요.`); } finally { setBusy(""); }
  }
  async function example(file: string) {
    setErr(""); setBusy("예시를 준비하고 있어요");
    try {
      const [t, d] = await Promise.all([fetch(`${base}/samples/${file}.txt`).then((r) => r.text()), fetch(`${base}/samples/docs.json`).then((r) => r.json())]);
      chat(t); for (const k of ["lease", "biz"] as Doc[]) { const b = await (await fetch(`${base}/samples/${k}.png`)).blob(); setPics((p) => ({ ...p, [k]: null })); const pic = await shrink(new File([b], "x.png", { type: "image/png" })); setPics((p) => ({ ...p, [k]: pic })); putDoc(k, d[k].got, d[k].lines); }
      setSample(true); setFocus(d.lease.got.unclear[0] ? `lease.${d.lease.got.unclear[0]}` : ""); go(1);
    } catch { setErr("예시를 불러오지 못했어요. 새로고침해 주세요."); } finally { setBusy(""); }
  }
  async function find() {
    go(2); setRes(null); setA(NONE); setLog([]); setTexts({}); setOff([]); setStage(1); const c = stop.current = new AbortController(), wait = (n: number) => new Promise((r) => setTimeout(r, n));
    await wait(500); const r = await run(msgs, host, lease, biz, think, (n, s) => { setStage(n); setSent(s); }, c.signal); await wait(500); if (stop.current !== c) return; setRes(r); setStage(0);
  }
  const skipAi = () => stop.current?.abort();
  const cs = res ? yes(res.checked, a) : [], todo = res ? left(res.checked, res.diffs, a) : 0;
  const ds: Draft[] = res ? drafts(cs, res.diffs, a, lease, biz, msgs, today()) : [], shown = ds.filter((d) => !off.includes(d.id));
  async function yesDo(d: Draft) {
    const t = texts[d.id] ?? d.text;
    try { const l = await approve(d, t, "person", (x) => navigator.clipboard.writeText(x)); setErr(""); setLog((v) => [...v, l]); } catch { setErr("복사하지 못했어요. 글을 길게 눌러 직접 복사해 주세요."); }
  }
  const done = (id: ActionId) => log.some((l) => l.id === id);
  const ready = msgs.length > 0 && !!host, need = !lease.rent || !lease.endDate || !lease.deposit;
  const field = (k: Doc, [n, label, , type]: (typeof LEASE)[number]) => {
    const id = `${k}.${n}`, o = (k === "lease" ? lease : biz) as unknown as Record<string, string>, v = o[n] ?? "", set = (x: string) => { if (k === "lease") setLease((p) => ({ ...p, [n]: x })); else setBiz((p) => ({ ...p, [n]: x })); };
    const bad = unclear.includes(id);
    return <div key={id} className={`f${bad ? " bad" : ""}`}><label htmlFor={id}>{label}</label>
      {type === "money" ? <div className="unit"><input id={id} inputMode="numeric" value={v ? String(+v / 1e4) : ""} onFocus={() => setFocus(id)} onChange={(e) => { const x = e.target.value.replace(/[^\d.]/g, ""); set(x ? String(Math.round(+x * 1e4)) : ""); }} /><span>만 원</span></div>
        : <input id={id} type={type === "date" || type === "end" ? "date" : "text"} value={v} onFocus={() => setFocus(id)} onChange={(e) => set(e.target.value)} />}
      {bad && <div className="chkrow"><p>{v ? "글자가 또렷하지 않아요. 사진과 같은지 봐 주세요." : "읽지 못했어요. 직접 적어 주세요."}</p>{v && <button onClick={() => { setUnclear((u) => u.filter((x) => x !== id)); }}>맞아요</button>}</div>}</div>;
  };
  const fk = focus.split(".")[0] as Doc, spot = spots[focus];

  if (exam) return <><Top step={-1} /><Exam think={think} demo={demo} onBack={() => { setExam(false); scrollTo(0, 0); }} /></>;
  const card = (c: Change) => { const ok = a.ok[c.key], w = c.status === "waiting"; return <li key={c.key} className={`card ${ok === false ? "no" : ""}`}>
    <p className={`tag ${w ? "y" : "b"}`}>{w ? "합의했는지 확실하지 않아요" : res!.engine === "rule" ? "낱말 규칙으로 찾았어요" : c.sure ? "AI와 규칙이 같은 답을 냈어요" : "AI만 찾았어요. 더 꼼꼼히 봐 주세요"}</p>
    <h2>{NAME[c.item]}</h2><p className="move"><s>{say(c.item, c.before)}</s><span aria-label="에서">→</span><b>{say(c.item, c.after)}</b></p>
    {c.item !== "end" && c.start && <p className="from">{+c.start.slice(0, 4)}년 {+c.start.slice(5)}월부터{c.until && (c.until === c.start ? " 한 달만" : ` ${+c.until.slice(5)}월까지만`)}</p>}
    <h3>대화에서 찾은 말</h3><Bubbles msgs={msgs} ids={c.ids} host={host} />
    <div className="yn" role="group" aria-label={`${NAME[c.item]} 확인`}><button aria-pressed={ok === false} onClick={() => setA({ ...a, ok: { ...a.ok, [c.key]: false } })}>아니에요</button><button aria-pressed={ok === true} onClick={() => setA({ ...a, ok: { ...a.ok, [c.key]: true } })}>{w ? "합의했어요" : "맞아요"}</button></div>
    {ok && needStart(c) && <div className="f"><label htmlFor={`s${c.key}`}>언제부터 바뀌나요? 대화에서 찾지 못했어요</label><input id={`s${c.key}`} type="month" value={a.start[c.key] ?? ""} onChange={(e) => setA({ ...a, start: { ...a.start, [c.key]: e.target.value } })} /></div>}</li>; };

  return <><Top step={step} />
    {sample && step > 0 && <p className="note">지어낸 예시로 보고 있어요.</p>}
    <main className="wrap">
      {step === 0 && <div className="home"><section>
        <h1 ref={head} tabIndex={-1}>카톡으로 바꾼 월세, 서류로 남겨 드려요</h1><p className="lead">집주인과 나눈 대화에서 바뀐 약속을 찾아, 확인 문자와 변경 계약서, 신고할 내용까지 준비해요.</p>
        <figure className="proof" aria-label="예: 카톡의 월세 10만원 빼 드릴게요가 월세 100만 원에서 90만 원이라는 서류가 됨"><p className="say">1월부터 월세 10만원 빼 드릴게요</p><div className="sheet"><span>변경 계약서 초안</span><p>월세 100만 원 → <b>90만 원</b></p><span>2027년 1월부터</span></div></figure>
        <div className="why"><h2>왜 남겨야 하나요?</h2><p>말로만 한 약속은 <b>건물 주인이 바뀌면 인정받지 못할 수 있어요.</b> <a href={WIN} target="_blank" rel="noreferrer">2026년 6월 대법원 판결</a></p><p>남포동은 가게 다섯 곳 중 한 곳꼴로 비어 있어요(공실률 22.2%, 2025년 4분기). <a href={VACANT} target="_blank" rel="noreferrer">부산일보</a></p></div>
      </section><section>
        <div className="try"><h2>예시로 먼저 해보기</h2><p>지어낸 카톡과 서류예요.</p><button className="btn pri" disabled={!!busy} onClick={() => example("chat")}>예시로 시작하기</button><button className="btn" disabled={!!busy} onClick={() => example("chat-hard")}>돌려 말한 카톡으로 해보기</button></div>
        <h2 className="mt">내 카톡으로 하기</h2>
        <div className="f"><label htmlFor="chat">집주인과 나눈 카톡</label><textarea id="chat" className="paste" value={raw} placeholder={"집주인: 다음 달부터 월세 10만원 깎아 드릴게요\n나: 감사합니다"} onChange={(e) => { setSample(false); chat(e.target.value); }} />
          <div className="pickers"><label>대화 파일 고르기<input type="file" accept=".txt,text/plain" aria-label="카카오톡 대화 파일 고르기" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) { setSample(false); chat((await f.text()).slice(-60000)); } }} /></label></div>
          <details className="help"><summary>대화 파일은 어떻게 받나요?</summary><p>카카오톡 대화방 오른쪽 위 메뉴 → 설정(톱니바퀴) → 대화 내용 내보내기에서 글자만 저장하세요. 휴대폰이나 버전에 따라 메뉴 이름이 다를 수 있어요. 짧으면 위 칸에 &quot;집주인: 내용&quot;처럼 직접 적어도 돼요.</p></details></div>
        {raw && !msgs.length && <p className="warn">누가 한 말인지 찾지 못했어요. &quot;집주인: 내용&quot;처럼 이름을 앞에 적어 주세요.</p>}
        {names.length > 0 && <fieldset className="who"><legend>누가 집주인인가요?</legend><div className="opts">{names.slice(0, 6).map((n) => <label key={n}><input type="radio" name="host" checked={host === n} onChange={() => setHost(n)} /><span>{n}</span></label>)}</div></fieldset>}
        {!demo && (["lease", "biz"] as Doc[]).map((k) => <div key={k} className="f"><label>{DOCNAME[k]} <small>{k === "biz" ? "없어도 돼요" : "다음 화면에서 직접 적어도 돼요"}</small></label><div className="pickers"><label>{pics[k] !== undefined ? "바꾸기" : "사진 고르기"}<input type="file" disabled={!!busy} accept="image/png,image/jpeg,application/pdf" aria-label={`${DOCNAME[k]} 사진 고르기`} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) doc(k, f); }} /></label>{pics[k] !== undefined && <span className="tick" aria-label="올렸어요">✓</span>}</div></div>)}
        <div className="priv"><h3>내 카톡은 어떻게 되나요?</h3><p>{think ? `돈과 계약 이야기가 나온 부분만 AI 회사(${demo ? "Anthropic" : "Groq"})로 보내요. 전화번호와 계좌번호는 가리고 보내요. 이 앱은 대화를 저장하지 않아요.` : "AI가 연결되지 않아 이 앱 안에서만 읽어요. 저장하지 않아요."} 시험 중이니 진짜 이름이나 개인정보는 넣지 마세요.</p></div>
        <button className="link" onClick={() => { setExam(true); scrollTo(0, 0); }}>얼마나 정확한지 시험 결과 보기</button>
      </section></div>}

      {step === 1 && <><h1 ref={head} tabIndex={-1}>{pics.lease || pics.biz ? "읽은 내용이 맞나요?" : "처음 계약 내용을 적어 주세요"}</h1><p className="lead">바뀐 약속을 처음 계약과 비교할 때 써요.</p><div className="split"><aside>{pics[fk] ? <Viewer pic={pics[fk]} name={DOCNAME[fk]} target={spot?.line ?? null} marks={spot ? [{ ...around(spot.value), tone: unclear.includes(focus) ? "yellow" : "blue" }] : []} /> : <p className="nopic">칸을 누르면 원본 사진에서 그 자리를 보여 줘요. 직접 적을 때는 사진이 없어요.</p>}</aside>
        <section>
          <h2 className="mt">임대차계약서</h2>{[LEASE[4], LEASE[3], LEASE[6], LEASE[2], LEASE[0], LEASE[1]].map((x) => field("lease", x))}
          <h2 className="mt">사업자등록증 <small>없으면 비워 두세요</small></h2>{BIZ.map((x) => field("biz", x))}</section></div></>}

      {step === 2 && stage > 0 && <section className="narrow"><h1 ref={head} tabIndex={-1}>바뀐 약속을 찾고 있어요</h1><ol className="stages" aria-live="polite">{STAGE.map((s, i) => (i === 1 && !think ? null : <li key={s} className={stage > i + 1 ? "ok" : stage === i + 1 ? "now" : ""}><i aria-hidden="true">{stage > i + 1 ? "✓" : i + 1}</i><div><b>{s}</b>{i === 0 && stage > 1 && <p>대화 {msgs.length}줄 중 {sent}줄을 골랐어요</p>}{i === 1 && stage === 2 && <p>처음에는 AI를 써도 되는지 묻는 창이 뜰 수 있어요</p>}</div></li>))}</ol>{stage === 2 && <button className="btn" onClick={skipAi}>AI 없이 보기</button>}</section>}
      {step === 2 && stage === 0 && res && <section className="narrow">
        <h1 ref={head} tabIndex={-1}>{res.checked.changes.length ? `바뀐 약속을 ${res.checked.changes.length}개 찾았어요` : res.checked.waiting.length ? "확실하지 않은 약속이 있어요" : "바뀐 약속을 찾지 못했어요"}</h1>
        <p className="lead">{res.checked.changes.length + res.checked.waiting.length ? "대화를 보고 맞는지 골라 주세요. 맞다고 한 것만 서류에 넣어요." : "월세, 보증금, 계약기간을 바꾸기로 한 말이 없었어요. 있는데 못 찾았다면 그 부분만 붙여 넣어 다시 해보세요."}</p>
        {think && res.engine === "rule" && <p className="warnbox">이번에는 AI를 쓰지 못해 낱말 규칙으로만 찾았어요. 돌려 말한 약속은 놓치거나 틀릴 수 있어요.</p>}
        <ol className="cards">{[...res.checked.changes, ...res.checked.waiting].map(card)}
          {res.diffs.map((d) => <li key={d.id} className="card diffc"><p className="tag r">서류끼리 달라요</p><h2>{d.title}</h2><dl><div><dt>임대차계약서</dt><dd>{mark(d.lease, d.biz)}</dd></div><div><dt>사업자등록증</dt><dd>{mark(d.biz, d.lease)}</dd></div></dl>
            {d.id === "address" ? <fieldset><legend>실제 가게 주소는 어느 쪽인가요?</legend><div className="opts">{([["lease", "계약서가 맞아요"], ["biz", "사업자등록증이 맞아요"], ["unknown", "모르겠어요"]] as const).map(([v, t]) => <label key={v}><input type="radio" name="right" checked={a.right === v} onChange={() => setA({ ...a, right: v })} /><span>{t}</span></label>)}</div>{a.right === "biz" && <p className="hint">계약서를 고쳐야 해요. 집주인에게 주소를 바로잡자고 말해 보세요.</p>}</fieldset> : <p className="hint">가게를 빌린 사람과 사업자 이름이 왜 다른지 확인해 보세요.</p>}</li>)}
          {cs.length > 0 && <li className="card"><h2>바뀐 내용을 세무서에 신고했나요?</h2><div className="opts">{([["yes", "신고했어요"], ["no", "안 했어요"], ["unknown", "잘 모르겠어요"]] as [Reported, string][]).map(([v, t]) => <label key={v}><input type="radio" name="rep" checked={a.reported === v} onChange={() => setA({ ...a, reported: v })} /><span>{t}</span></label>)}</div></li>}</ol>
        <Help /></section>}

      {step === 3 && res && <section className="narrow"><h1 ref={head} tabIndex={-1}>{shown.length ? `서류 ${shown.length}개를 준비했어요` : "준비할 서류가 없어요"}</h1><p className="lead">읽고 고친 뒤 하나씩 승인하세요. 승인하기 전에는 아무 일도 일어나지 않아요.</p>
        <ol className="cards">{shown.map((d) => <li key={d.id} className="card"><h2>{d.title}</h2><p className="sub">{d.why}</p>
          <textarea aria-label={d.title} rows={(texts[d.id] ?? d.text).split("\n").length + 2} value={texts[d.id] ?? d.text} onChange={(e) => { setTexts({ ...texts, [d.id]: e.target.value }); setLog((l) => l.filter((x) => x.id !== d.id)); }} />
          {d.from.length > 0 && <details className="help"><summary>근거가 된 대화 보기</summary><Bubbles msgs={msgs} ids={d.from} host={host} /></details>}
          <p className="does">{d.does}</p>
          {done(d.id) ? <p className="sent" role="status"><span className="tick">✓</span>승인하고 복사했어요<button onClick={() => yesDo(d)}>다시 복사</button></p> : <div className="yn"><button onClick={() => setOff([...off, d.id])}>필요 없어요</button><button className="go" onClick={() => yesDo(d)}>승인하고 복사</button></div>}</li>)}</ol>
        {off.length > 0 && <button className="link" onClick={() => setOff([])}>뺀 서류 다시 보기</button>}
        <div className="log"><h2>기록</h2>{log.length ? <ul>{log.map((l, i) => <li key={i}><span>{l.at}</span> {l.what}{l.edited ? " (직접 고친 글)" : ""}</li>)}</ul> : <p>승인한 일이 여기에 남아요. 창을 닫으면 사라져요.</p>}</div>
        <Help /></section>}
      {busy && <p className="busy" role="status">{busy}</p>}{err && <p className="err" role="alert">{err}</p>}
    </main>
    {(step > 0 || raw) && stage === 0 && <div className="bar"><div className="wrap">
      {step > 0 && <button className="btn" onClick={back}>이전</button>}
      {step === 0 && <button className="btn pri" disabled={!ready || !!busy} onClick={() => go(1)}>{!msgs.length ? "대화를 넣어 주세요" : !host ? "집주인을 골라 주세요" : "다음"}</button>}
      {step === 1 && <button className="btn pri" disabled={need || unclear.some((u) => /rent|deposit|endDate/.test(u))} onClick={find}>{need ? "월세, 보증금, 끝나는 날이 필요해요" : unclear.some((u) => /rent|deposit|endDate/.test(u)) ? "노란 칸을 확인해 주세요" : "바뀐 약속 찾기"}</button>}
      {step === 2 && res && <button className="btn pri" disabled={todo > 0 || !ds.length} onClick={() => { setTexts({}); setOff([]); setLog([]); go(3); }}>{todo ? `${todo}가지 남았어요` : ds.length ? "서류 준비하기" : "만들 서류가 없어요"}</button>}
      {step === 3 && <button className="btn" onClick={() => { setRaw(""); setHost(""); setLease(EMPTY_LEASE); setBiz(EMPTY_BIZ); setPics({}); setUnclear([]); setSample(false); setRes(null); go(0); }}>처음으로</button>}
    </div></div>}
  </>;
}
function mark(x: string, y: string) { const n = (s: string) => s.replace(/[,.]/g, ""), o = y.split(/\s+/).map(n); return x.split(/\s+/).map((w, i) => <span key={i}>{o.includes(n(w)) ? w : <><mark>{n(w)}</mark>{w.slice(n(w).length)}</>} </span>); }
const Help = () => <p className="consult">이 앱은 법률 상담이 아니에요. 헷갈리면 <b>대한법률구조공단 부산지부 임대차분쟁조정위원회</b> <a href="tel:0517113430">051-711-3430</a>에 물어보세요.</p>;
const Top = ({ step }: { step: number }) => <header><div className="wrap"><b>월세약속 지킴이</b>{step >= 0 && <ol aria-label="진행 단계">{STEPS.map((s, i) => <li key={s} className={i <= step ? "on" : ""} aria-current={i === step ? "step" : undefined}>{s}</li>)}</ol>}</div></header>;
