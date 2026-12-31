"use client";
import { useEffect, useState } from "react";
import { FREE, OPTIONS, QUESTION_TEXT } from "@/lib/graph/content";
import type { Event, Sheet, Turn } from "@/lib/graph/core";
import type { AnyScreen } from "@/lib/graph/steps";
import { landUrl } from "@/lib/land";
import { Card } from "./Cases";
import { Alt, Btn, copyText, Go, Screen } from "./ui";

type Step = { screen: AnyScreen; sheet: Sheet; asked: string[]; blurry: string[]; notice?: string };
/** 지나온 화면. 창을 닫거나 새로 고치면 지워집니다. */
export type SayState = Step[];
type Km = Extract<Event, { tab: "동네"; km: number }>;
type Tab = "오늘" | "내 정리" | "서류" | "전화" | "동네" | "판례";
const TABS: Tab[] = ["오늘", "내 정리", "서류", "전화", "동네", "판례"];
const SORTS: Km["by"][] = ["사람 많음", "가까움", "같은 가게 적음", "같은 가게 모임"];
const AI = "구글 AI(Gemini)로 보내는 데 동의해요. 무료 등급이라 구글이 서비스 개선에 쓸 수 있어요.";
const Call = ({ tel }: { tel: string }) => <a href={`tel:${tel}`}>{tel}</a>;
const choices = (cell: string) => [...((OPTIONS as Record<string, readonly string[]>)[cell] ?? [])];

const base64 = (f: File) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = no; r.readAsDataURL(f); });

export default function Say({ steps, setSteps, close, shrink }: { steps: SayState; setSteps: (s: SayState) => void; close: () => void; shrink: (f: File) => Promise<File> }) {
  const [text, setText] = useState("");
  const [words, setWords] = useState(false);
  const [photo, setPhoto] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [paper, setPaper] = useState({ from: "", until: "", sent: "" });
  const [edit, setEdit] = useState("");
  const [near, setNear] = useState<{ km: number; by: Km["by"] }>({ km: 2, by: "사람 많음" });
  const [copied, setCopied] = useState("");
  const now = steps.at(-1);
  useEffect(() => { window.scrollTo(0, 0); document.querySelector<HTMLElement>("main h1")?.focus({ preventScroll: true }); }, [steps.length, edit]);

  async function send(event: Event, consent = { words: false, photo: false }) {
    setBusy(true);
    setError("");
    setCopied("");
    try {
      const turn: Turn = { event, consent, sheet: now?.sheet ?? {}, asked: now?.asked ?? [], blurry: now?.blurry ?? [] };
      const res = await fetch("/api/turn", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(turn) });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.screen) return setError(body?.message ?? "지금은 답을 처리하지 못했어요. 잠시 뒤 다시 눌러 주세요.");
      setEdit("");
      setSteps([...steps, body]);
    } catch {
      setError("인터넷 연결을 확인하고 다시 눌러 주세요.");
    } finally {
      setBusy(false);
    }
  }
  async function read(f?: File) {
    if (!f) return;
    if (!photo) return setError("사진을 AI로 읽으려면 먼저 동의해 주세요.");
    const small = await shrink(f).catch(() => f);
    if (small.size > 2_900_000) return setError("사진이 너무 커요. 날짜가 적힌 곳만 다시 찍어 주세요.");
    if (!/^image\/(jpeg|png|webp)$/.test(small.type)) return setError("JPG나 PNG 사진만 읽을 수 있어요.");
    send({ type: "종이", data: await base64(small), mime: small.type }, { words: false, photo: true });
  }
  const open = (tab: Tab) => send(tab === "동네" ? { type: "열기", tab, ...near } : { type: "열기", tab });
  const back = <Go onClick={() => (edit ? setEdit("") : setSteps(steps.slice(0, -1)))}>앞 화면으로</Go>;
  const say = <div role="status">{busy && <p className="notice">잠시만요. 답을 정리하고 있어요.</p>}{!busy && now?.notice && <p className="notice">{now.notice}</p>}{error && <p className="error">{error}</p>}</div>;
  const heard = (cell: string) => (now?.sheet[cell]?.s === "들음" ? now.sheet[cell]!.v : "");
  const buttons = (cell: string, tab?: "내 정리" | "판례") => choices(cell).map((v) => <button key={v} className="plain" disabled={busy} aria-pressed={now?.sheet[cell]?.v === v} onClick={() => send({ type: "답", cell, value: v, ...(tab && { tab }) })}>{v}</button>);
  const guess = (cell: string) => heard(cell) && <p className="notice">AI는 “{heard(cell)}”(으)로 이해했어요. 맞는 답을 눌러 주세요.</p>;

  if (!now) return (
    <Screen title="무슨 일인지 적어 주세요" lead="조합이나 건물주에게 들은 대로 적으면 돼요."
      acts={<><Btn disabled={busy} onClick={() => (!text.trim() ? setError("무슨 일인지 한 줄만 적어 주세요.") : !words ? setError("AI로 보내려면 동의가 필요해요. 동의하지 않으면 단추로 할 수 있어요.") : send({ type: "말", text: text.trim() }, { words: true, photo: false }))}>보내기</Btn><Alt disabled={busy} onClick={() => send({ type: "시작" })}>적지 않고 단추로 할게요</Alt></>}
      links={<Go onClick={close}>닫기</Go>}>
      <label className="sr" htmlFor="say">무슨 일인지</label>
      <textarea id="say" rows={4} maxLength={500} value={text} onChange={(e) => { setText(e.target.value); setError(""); }} placeholder="예: 조합에서 다음 달까지 가게를 비우래요." />
      <label className="consent"><input type="checkbox" checked={words} onChange={(e) => { setWords(e.target.checked); setError(""); }} /><span>적은 글을 {AI}</span></label>
      <p className="small"><strong>이름, 가게 이름, 주소, 전화번호는 적지 마세요.</strong> 고른 답은 다음 화면을 정하려고 우리 서버로 보내지만 저장하지 않아요. 새로 고치면 지워져요.</p>
      {say}
    </Screen>
  );

  const x = now.screen;
  const tabs = <nav className="chips" aria-label="볼 것">{TABS.map((t) => <button key={t} className="chip" disabled={busy} onClick={() => open(t)}>{t}</button>)}</nav>;
  const page = (title: string, children: React.ReactNode, acts?: React.ReactNode) => <Screen title={title} acts={acts} links={<>{back}<Go onClick={close}>닫기</Go></>}>{tabs}{say}{children}</Screen>;

  if (edit) return <Screen title={QUESTION_TEXT[edit]} acts={buttons(edit, "내 정리")} links={back}>{guess(edit)}{say}</Screen>;

  switch (x.kind) {
    case "긴급": return (
      <Screen warn tag="잠깐만요" title={x.title} acts={<><a className="primary" href={`tel:${x.tel}`}>{x.tel}에 전화하기</a><Alt disabled={busy} onClick={() => send({ type: "시작" })}>이어서 할게요</Alt></>} links={back}>
        <p>재결서나 소장에는 다툴 수 있는 기한이 있어요. 받은 날을 적어 두세요.</p>{say}
      </Screen>
    );
    case "질문": return x.id !== "종이" ? (
      <Screen tag={`${x.left}개 남았어요`} title={QUESTION_TEXT[x.id]} acts={buttons(x.id)} links={back}>{guess(x.id)}{say}</Screen>
    ) : (
      <Screen tag={`${x.left}개 남았어요`} title="받은 종이에 뭐라고 적혀 있나요?" lead="아는 것만 적으면 돼요."
        acts={<><Btn disabled={busy} onClick={() => { const values = Object.fromEntries(Object.entries({ "보낸 사람": paper.from, 기한: paper.until, "보낸 날": paper.sent }).filter(([, v]) => v)); if (Object.keys(values).length) send({ type: "종이값", values }); else setError("하나라도 적거나 “종이가 없어요”를 눌러 주세요."); }}>다음</Btn><Alt disabled={busy} onClick={() => send({ type: "나중에" })}>종이가 없어요, 나중에 할게요</Alt></>} links={back}>
        <label className="label" htmlFor="pf">보낸 사람</label>
        <select id="pf" value={paper.from} onChange={(e) => setPaper({ ...paper, from: e.target.value })}><option value="">모르겠어요</option><option>조합</option><option>건물주</option></select>
        <label className="label" htmlFor="pu">비우라는 날</label>
        <input id="pu" type="date" value={paper.until} onChange={(e) => setPaper({ ...paper, until: e.target.value })} />
        <label className="label" htmlFor="ps">종이를 보낸 날</label>
        <input id="ps" type="date" value={paper.sent} onChange={(e) => setPaper({ ...paper, sent: e.target.value })} />
        <details><summary>연습용 종이를 AI로 읽기</summary>
          <p className="small"><strong>조합이 사장님께 보낸 진짜 안내문은 올리지 마세요.</strong> 가상 문서나 공개된 문서만 읽을 수 있어요.</p>
          <label className="consent"><input type="checkbox" checked={photo} onChange={(e) => { setPhoto(e.target.checked); setError(""); }} /><span>사진을 {AI}</span></label>
          <label className="file"><input type="file" accept="image/*" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; read(f); }} /><span>사진 고르기</span></label>
        </details>
        {say}
      </Screen>
    );
    case "종이 확인": return (
      <Screen tag="AI가 읽었어요" title="읽은 내용이 맞나요?" lead={x.blurry.length ? "잘 안 보이는 칸은 종이를 보고 골라 주세요." : undefined}
        acts={<><Btn disabled={busy || x.blurry.length > 0} onClick={() => send({ type: "종이 확인" })}>다 맞아요</Btn><Alt disabled={busy} onClick={() => send({ type: "나중에" })}>나중에 할게요</Alt></>} links={back}>
        {["보낸 사람", "기한", "보낸 날"].map((c) => <div className="field" key={c}>
          <label className="label" htmlFor={"r" + c}>{c === "기한" ? "비우라는 날" : c}{x.blurry.includes(c) && " · 확인해 주세요"}</label>
          {c === "보낸 사람" ? <select id={"r" + c} disabled={busy} value={now.sheet[c]?.v ?? ""} onChange={(e) => e.target.value && send({ type: "답", cell: c, value: e.target.value })}><option value="">못 읽었어요</option>{choices(c).map((v) => <option key={v}>{v}</option>)}</select>
            : <DateBox id={"r" + c} disabled={busy} value={now.sheet[c]?.v ?? ""} save={(v) => send({ type: "답", cell: c, value: v })} />}
        </div>)}{say}
      </Screen>
    );
    case "한 장": return page("오늘의 한 장", <>
      <section className="sheet"><h2>하면 안 되는 일</h2><p>{x.card.dont}</p><h2>오늘 할 일</h2><p>{x.card.todo}</p><h2>이렇게 말하세요</h2><p>“{x.card.say}”</p><h2>챙길 것</h2><p>{x.card.bring}</p></section>
      <p className="small" aria-live="polite">{copied || "사람 확인 전 문구예요. 법률 상담이 아니니 실제로 하기 전에 132에 물어보세요."}</p>
    </>, <Btn onClick={async () => setCopied(await copyText(x.card.say))}>할 말 복사하기</Btn>);
    case "내 정리": return page("내 정리", <ul className="rows">{[...Object.keys(OPTIONS), ...FREE].filter((c) => choices(c).length || now.sheet[c]).map((c) => <li key={c}><span>{c}</span><strong>{now.sheet[c]?.v ?? "아직 몰라요"}{now.sheet[c]?.s === "들음" && " (확인 전)"}</strong>{choices(c).length > 0 && <button className="chip" aria-label={`${c} 고치기`} onClick={() => setEdit(c)}>고치기</button>}</li>)}</ul>);
    case "서류": return page("챙길 서류", <><ul>{x.items.map((d) => <li key={d}>{d}</li>)}</ul><p className="small">조합마다 달라요. 조합 안내문을 받으면 그 목록이 먼저예요.</p>{x.check.length > 0 && <p className="notice">더 알아볼 것: {x.check.join(", ")}</p>}</>);
    case "전화": return page("전화할 곳", <ul>{x.items.map((p) => <li key={p.tel}>{p.name} <Call tel={p.tel} /></li>)}</ul>);
    case "업종 질문": return page("어떤 장사를 하세요?", <><label className="sr" htmlFor="ind">업종</label><select id="ind" value="" disabled={busy} onChange={(e) => send({ type: "답", cell: "업종", value: e.target.value, tab: "동네" })}><option value="">고르기</option>{x.options.map((o) => <option key={o}>{o}</option>)}</select></>);
    case "동네": return page("옮길 동네", <>
      <p className="notice">{x.warning}</p>
      <label className="label" htmlFor="km">거리</label><select id="km" disabled={busy} value={near.km} onChange={(e) => { const n = { ...near, km: Number(e.target.value) }; setNear(n); send({ type: "열기", tab: "동네", ...n }); }}>{[2, 3, 5, 8].map((k) => <option key={k} value={k}>{k}km 안</option>)}</select>
      <label className="label" htmlFor="by">순서</label><select id="by" disabled={busy} value={near.by} onChange={(e) => { const n = { ...near, by: e.target.value as Km["by"] }; setNear(n); send({ type: "열기", tab: "동네", ...n }); }}>{SORTS.map((k) => <option key={k}>{k}</option>)}</select>
      <ol>{x.list.map((d) => <li key={d.dong_code}><strong>{d.dong_name}</strong> {d.dist_km.toFixed(1)}km, 하루 방문인구 {d.visit_pop === null ? "모름" : Math.round(d.visit_pop).toLocaleString() + "명"}, {x.industry} {d.sub_counts[x.industry] ?? 0}곳. <a href={landUrl(d.lat, d.lng)} target="_blank" rel="noreferrer">상가 보기 (새 창)</a></li>)}</ol>
      {!x.list.length && <p>이 거리에는 보여 드릴 동네가 없어요. 거리를 넓혀 보세요.</p>}
      <p className="small">{x.note}</p>
    </>);
    case "판례 질문": return <Screen tag="판례를 찾기 전에" title={QUESTION_TEXT[x.id]} acts={buttons(x.id, "판례")} links={back}>{guess(x.id)}{say}</Screen>;
    case "판례": return page("비슷한 판례", <>{x.similar.map((r) => <Card key={r.case_no} title="비슷한 판례" x={r} />)}{x.opposite ? <Card title="결과가 다른 판례" x={x.opposite} /> : <p>결과가 다른 판례는 아직 못 찾았어요.</p>}<p className="notice">내 가게의 결과를 알려 주는 것은 아니에요. 비우기 전에 법률구조공단 <Call tel="132" />에 물어보세요.</p></>);
    case "판례 보류": case "판례 없음": return page("비슷한 판례", <p className="notice">{x.message} 법률구조공단 <Call tel={x.tel} />에 물어보세요.</p>);
    case "안내": return page("안내", <p className="notice">{x.message}</p>);
  }
}

/** 날짜를 다 고른 뒤에 저장합니다. 치는 도중의 날짜는 보내지 않습니다. */
function DateBox({ id, value, save, disabled }: { id: string; value: string; save: (v: string) => void; disabled: boolean }) {
  const [v, setV] = useState(/^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "");
  return <><input id={id} type="date" value={v} disabled={disabled} onChange={(e) => setV(e.target.value)} /><button className="link" disabled={disabled || !v} onClick={() => save(v)}>이 날짜가 맞아요</button></>;
}
