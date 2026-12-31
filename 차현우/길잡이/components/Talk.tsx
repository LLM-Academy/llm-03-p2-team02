"use client";
import { useEffect, useRef, useState } from "react";
import tableJson from "@/data/dong_table.json";
import { landUrl } from "@/lib/land";
import { type Case, pickCases, sameAs, unlike } from "@/lib/cases";
import type { Table as DongTable } from "@/lib/recommend";
import { answer, type Answers, cell, CELLS, docs, left, nextAsk, places, show, type Sort, SORTS, status, today, unknowns } from "@/lib/talk";
import c from "@/app/talk/talk.module.css";
import { copyText } from "./ui";

type Spot = { a: Answers; at: string; editing?: boolean };
type State = Spot & { past: Spot[]; big: boolean; got?: string[] };
const KEY = "bunhong-talk:v1";
const start: State = { a: {}, at: "home", past: [], big: false };

const Mark = () => <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><path d="M16 30V17" stroke="#3f8f5b" strokeWidth="2.5" strokeLinecap="round" /><path d="M16 28c-6 0-9-3-10-8 6 0 9 3 10 8Zm0-3c5 0 8-3 9-7-5 0-8 3-9 7Z" fill="#3f8f5b" /><path d="M8 4c3 1 5 3 8 6 3-3 5-5 8-6v6a8 8 0 0 1-16 0V4Z" fill="#f27a9f" /><path d="M16 2c3 3 4 6 4 9s-2 6-4 7c-2-1-4-4-4-7s1-6 4-9Z" fill="#d92b62" /></svg>;
const dongs = tableJson as unknown as DongTable;
const Call132 = () => <a href="tel:132">132</a>;

export default function Talk() {
  const [s, setS] = useState<State | null>(null);
  const [note, setNote] = useState("");
  const [reading, setReading] = useState(false);
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    let saved: State | null = null;
    try { saved = JSON.parse(localStorage.getItem(KEY) ?? "null"); } catch {}
    setS(saved?.a && saved.at && Array.isArray(saved.past) ? saved : start);
    return () => window.speechSynthesis?.cancel();
  }, []);
  // 저장 공간이 막힌 브라우저에서도 계속 쓸 수 있어야 하므로 실패를 넘깁니다.
  useEffect(() => { if (s) try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} }, [s]);
  useEffect(() => {
    window.speechSynthesis?.cancel();
    setReading(false);
    setNote("");
    if (s && s.at !== "home") main.current?.querySelector<HTMLElement>("h1")?.focus();
    window.scrollTo(0, 0);
  }, [s?.at]);

  if (!s) return null;
  const { a, at } = s;
  const go = (to: Spot) => setS({ ...s, editing: false, ...to, past: [...s.past, { a, at, editing: s.editing }] });
  const move = (to: string) => go({ a, at: to });
  const back = () => { const last = s.past.at(-1); if (last) setS({ ...s, ...last, past: s.past.slice(0, -1) }); };
  const read = () => {
    const speech = window.speechSynthesis;
    if (reading) { speech.cancel(); return setReading(false); }
    const u = new SpeechSynthesisUtterance(main.current?.innerText ?? "");
    u.lang = "ko-KR";
    u.onend = u.onerror = () => setReading(false);
    speech.cancel();
    speech.speak(u);
    setReading(true);
  };
  const q = cell(at);

  return (
    <div className={c.app} data-big={s.big ? "" : undefined}>
      {at !== "home" && (
        <header className={c.head}>
          {at !== "today" && s.past.length > 0 ? <button className={c.small} onClick={back}>‹ 이전</button> : <span className={c.brand}><Mark />분홍튤립</span>}
          <span>
            <button className={c.small} onClick={() => setS({ ...s, big: !s.big })}>{s.big ? "작게" : "크게"}</button>
            {"speechSynthesis" in window && <button className={c.small} aria-pressed={reading} onClick={read}>{reading ? "멈추기" : "듣기"}</button>}
          </span>
        </header>
      )}
      <main ref={main} className={c.main} key={at}>
        {at === "home" && <Home begun={Object.keys(a).length > 0} on={() => move(nextAsk(a))} />}
        {q && <>
          {!s.editing && <Table a={a} />}
          <Ask key={at} q={q} value={a[at] ?? ""} on={(v) => go(answer(a, at, v, !!s.editing))} />
        </>}
        {at === "dates" && <Dates a={a} on={(b) => go({ a: b, at: nextAsk(b) })} />}
        {at === "urgent" && <>
          <Table a={a} />
          <h1 tabIndex={-1}>오늘 안에 132에 전화하세요</h1>
          <p>받은 날과 서류에 적힌 날짜를 함께 말씀하세요. 다툴 수 있는 기한이 정해져 있어요.</p>
          <div className={c.acts}>
            <a className={c.primary} href="tel:132">132에 전화하기</a>
            <button className={c.pick} onClick={() => move(nextAsk(a))}>이어서 할게요</button>
          </div>
        </>}
        {at === "today" && <OnePage a={a} note={note} copy={async (t) => setNote(await copyText(t))} />}
        {at === "bag" && <Bag a={a} got={s.got ?? []} mark={(got) => setS({ ...s, got })} />}
        {at === "move" && <Places />}
        {at === "all" && <All a={a} edit={(key) => go({ a, at: key, editing: true })} wipe={() => { try { localStorage.removeItem(KEY); } catch {} setS({ ...start, big: s.big }); }} />}
      </main>
      {["today", "bag", "move", "all"].includes(at) && (
        <nav className={c.menu} aria-label="메뉴">
          {([["today", "오늘"], ["bag", "보따리"], ["move", "동네"], ["all", "내 정리"]] as const).map(([to, name]) => <button key={to} aria-current={at === to ? "page" : undefined} onClick={() => at !== to && move(to)}>{name}</button>)}
        </nav>
      )}
    </div>
  );
}

const Home = ({ begun, on }: { begun: boolean; on: () => void }) => <>
  <h1 className={c.title}>무슨 일이 있으셨어요?</h1>
  <p>하나씩 여쭤볼게요. 눌러서 답해 주세요.</p>
  <div className={c.flower}><Mark /></div>
  <div className={c.acts}>
    <p className={c.fine}><strong>저는 변호사가 아니에요.</strong> 답하신 것은 이 휴대폰에만 남고 밖으로 보내지 않아요.</p>
    <button className={c.primary} onClick={on}>{begun ? "이어서 하기" : "시작하기"}</button>
  </div>
</>;

/** 새로 바뀐 칸부터 네 줄만 보입니다. */
function Table({ a }: { a: Answers }) {
  const rows = Object.keys(a).filter((k) => CELLS.some((x) => x.key === k)).reverse().slice(0, 4);
  return (
    <section className={c.card} aria-label="내 사건표">
      <p className={c.top}><strong>내 사건표</strong><span>{left(a) > 0 && `질문 ${left(a)}개 남음`}</span></p>
      {rows.length ? <dl>{rows.map((k) => <div key={k}><dt>{cell(k)!.name}</dt><dd>{show(a[k])}</dd><dd className={c.state}>{status(a[k])}</dd></div>)}</dl> : <p className={c.fine}>답하시면 여기에 적을게요</p>}
    </section>
  );
}

function Ask({ q, value, on }: { q: NonNullable<ReturnType<typeof cell>>; value: string; on: (v: string) => void }) {
  const [v, setV] = useState(value);
  if (q.options) return <>
    <h1 tabIndex={-1}>{q.ask}</h1>
    {q.why && <p>{q.why}</p>}
    <div className={c.acts}>{q.options.map((o) => <button key={o} className={c.pick} aria-pressed={value === o} onClick={() => on(o)}>{o}</button>)}</div>
  </>;
  return (
    <form className={c.form} onSubmit={(e) => { e.preventDefault(); if (v.trim()) on(v.trim()); }}>
      <h1 tabIndex={-1} id="ask">{q.ask}</h1>
      <p>{q.why}</p>
      <input aria-labelledby="ask" type={q.type} required maxLength={30} min="1950-01-01" max="2099-12-31" value={v} onChange={(e) => setV(e.target.value)} />
      <div className={c.acts}>
        <button className={c.primary}>저장</button>
        <button type="button" className={c.pick} onClick={() => on("모르겠어요")}>모르겠어요</button>
      </div>
    </form>
  );
}

/** 카메라가 생기기 전까지는 종이의 두 날짜를 직접 적습니다. 비워 두어도 넘어갑니다. */
function Dates({ a, on }: { a: Answers; on: (a: Answers) => void }) {
  const [d, setD] = useState({ sentOn: a.sentOn ?? "", due: a.due ?? "" });
  const filled = Object.fromEntries(Object.entries(d).filter(([, v]) => v));
  return (
    <form className={c.form} onSubmit={(e) => { e.preventDefault(); on({ ...a, ...filled }); }}>
      <h1 tabIndex={-1}>종이를 보고 날짜를 적어 주세요</h1>
      <p>안 보이는 날짜는 비워 두세요.</p>
      {([["sentOn", "보낸 날"], ["due", "언제까지 하라는 날"]] as const).map(([k, name]) => <label key={k}>{name}<input type="date" min="1950-01-01" max="2099-12-31" value={/^\d/.test(d[k]) ? d[k] : ""} onChange={(e) => setD({ ...d, [k]: e.target.value })} /></label>)}
      <div className={c.acts}>
        <button className={c.primary}>다음</button>
        <button type="button" className={c.pick} onClick={() => on(a)}>나중에 할게요</button>
      </div>
    </form>
  );
}

function OnePage({ a, note, copy }: { a: Answers; note: string; copy: (t: string) => void }) {
  const t = today(a);
  return <>
    <h1 tabIndex={-1} className={c.title}>오늘의 한 장</h1>
    <section className={c.stop}><h2>하면 안 되는 일</h2><p>{t.stop}</p></section>
    <section className={c.card}>
      <h2>해야 할 일</h2><p className={c.act}>{t.act}</p>
      {t.say && <div className={c.say}><p className={c.top}><strong>{t.say.title}</strong><button className={c.small} onClick={() => copy(t.say!.text)}>복사</button></p><p>{t.say.text}</p></div>}
      <p role="status" className={c.fine}>{note}</p>
    </section>
    <section className={c.card}><h2>다음에 가져올 서류</h2><p className={c.act}>{t.bring.name}</p><p>{t.bring.why}</p></section>
    <p className={c.fine}>법률 자문이 아니에요. 어려우면 법률구조공단 <Call132 />. 위 문구는 확인 전 예시예요.</p>
  </>;
}

const PHONES = [
  { name: "대한법률구조공단", what: "보상과 계약 상담", tel: "132" },
  { name: "국세상담센터", what: "폐업과 이전 신고", tel: "126" },
  { name: "정부24", what: "서류 떼기가 안 될 때", tel: "1588-2188" },
];

/** 가게를 비우라고 할 때의 판례. 목록만 받아 오고, 고르는 일은 휴대폰 안에서 합니다. */
function Cases({ a }: { a: Answers }) {
  const [rows, setRows] = useState<Case[] | "wait" | "fail">("wait");
  useEffect(() => { fetch("/api/cases").then((r) => (r.ok ? r.json() : Promise.reject())).then(setRows, () => setRows("fail")); }, []);
  const found = Array.isArray(rows) ? pickCases(a, rows) : null;
  const none = <>아직 보여 드릴 판례가 없어요. 법률구조공단 <Call132 />에 물어보세요.</>;
  return <>
    <h2>조합이 가게를 비우라고 할 때</h2>
    <div role="status">{rows === "wait" ? <p>판례를 가져오고 있어요</p> : rows === "fail" ? <p className={c.warn}>{none}</p> : typeof found === "string" ? <p className={c.warn}>{found}</p> : !found!.similar.length && <p className={c.warn}>{none}</p>}</div>
    {found && typeof found !== "string" && found.similar.length > 0 && <>
      {found.similar.map((x) => <CaseCard key={x.case_no} title="비슷한 판례" x={x} />)}
      {found.opposite ? <CaseCard title="결과가 다른 판례" x={found.opposite} /> : <p>결과가 다른 판례는 아직 못 찾았어요.</p>}
      <p className={c.fine}>내 가게의 결과를 알려 주는 것은 아니에요. 비우기 전에 <Call132 />에 물어보세요.</p>
    </>}
  </>;
}

const CaseCard = ({ title, x }: { title: string; x: Case }) => (
  <section className={c.card}>
    <h2>{title}{!x.reviewed && " · 사람 확인 전"}</h2>
    <dl>{[["결과", x.result], ["법원의 말", `“${x.quote}”`], ["같은 점", sameAs(x)], ["다른 점", unlike(x)], ["그 뒤", x.status]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd className={c.long}>{v}</dd></div>)}
      <div><dt>판결문</dt><dd className={c.long}><a href={x.url} target="_blank" rel="noreferrer">{x.court} {x.case_no} (새 창)</a><br />{show(x.decided_on)}</dd></div>
    </dl>
  </section>
);

function Bag({ a, got, mark }: { a: Answers; got: string[]; mark: (got: string[]) => void }) {
  const [tab, setTab] = useState<"서류" | "전화" | "판례">("서류");
  const list = docs(a), ask = unknowns(a);
  return <>
    <h1 tabIndex={-1} className={c.title}>보따리</h1>
    <div className={c.chips} role="group" aria-label="볼 것">{(["서류", "전화", "판례"] as const).map((t) => <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>{t}</button>)}</div>
    {tab === "서류" ? <>
      <p aria-live="polite">{list.filter((d) => got.includes(d.name)).length}/{list.length} 준비</p>
      <ul className={c.card}>{list.map((d) => (
        <li key={d.name}>
          <label className={c.tick}><input type="checkbox" checked={got.includes(d.name)} onChange={(e) => mark(e.target.checked ? [...got, d.name] : got.filter((x) => x !== d.name))} /><span>{d.name}<small>{d.why}</small></span></label>
          {d.link && <a className={c.small} href={d.link.url} target="_blank" rel="noreferrer" aria-label={`${d.name} ${d.link.name} (새 창)`}>{d.link.name}</a>}
        </li>
      ))}</ul>
      {ask.length > 0 && <section className={c.warn}><strong>더 알아볼 것</strong>{ask.map((x) => <p key={x.name}><strong>{x.name}</strong> {x.find}</p>)}</section>}
      <p className={c.fine}>조합마다 달라요. 조합 안내문을 받으면 그 목록이 먼저예요.</p>
    </> : tab === "전화" ? <>
      <ul className={c.card}>{PHONES.map((x) => <li key={x.tel}><span>{x.name}<small>{x.what}</small></span><a className={c.small} href={`tel:${x.tel}`} aria-label={`${x.name} ${x.tel}에 전화하기`}>{x.tel}</a></li>)}</ul>
      <p className={c.fine}>조합 번호는 조합이 보낸 종이에 적혀 있어요. 없으면 구청의 정비사업 담당 부서에 물어보세요.</p>
    </> : <Cases a={a} />}
  </>;
}

function Places() {
  const [km, setKm] = useState(2);
  const [sort, setSort] = useState<Sort>("visitors");
  const [industry, setIndustry] = useState("카페");
  const { origin, store_data_asof, visit_pop_asof, categories } = dongs.meta;
  const list = places(dongs.dongs, origin.dong_code, km, sort, industry);
  const month = (d: string) => d.replace(/^(\d+)-0?(\d+).*/, "$1년 $2월");
  return <>
    <h1 tabIndex={-1} className={c.title}>옮길 동네</h1>
    <p className={c.warn}><strong>2년 안에 근처에서 같은 장사를 하면</strong> 폐업 보상금을 돌려줘야 할 수 있어요. 옮기기 전에 조합에 물어보세요.</p>
    <label className={c.pickOne}>내 가게 업종<select value={industry} onChange={(e) => setIndustry(e.target.value)}>{categories.map((x) => <option key={x.sub_name}>{x.sub_name}</option>)}</select></label>
    <div className={c.chips} role="group" aria-label="중동5구역에서 거리">{[2, 3, 5, 8].map((k) => <button key={k} aria-pressed={km === k} onClick={() => setKm(k)}>{k}km</button>)}</div>
    <div className={c.chips} role="group" aria-label="견주는 기준">{(Object.keys(SORTS) as Sort[]).map((k) => <button key={k} aria-pressed={sort === k} onClick={() => setSort(k)}>{SORTS[k]}</button>)}</div>
    <ol className={c.card} aria-live="polite">{list.map((d, k) => {
      const facts = { pop: `하루 ${d.visit_pop === null ? "방문인구 모름" : Math.round(d.visit_pop).toLocaleString() + "명"}`, dist: `${d.dist_km.toFixed(1)}km`, same: `같은 가게 ${d.sub_counts[industry] ?? 0}곳` };
      const first = sort === "visitors" ? "pop" : sort === "near" ? "dist" : "same";
      return (
        <li key={d.dong_code}>
          <span>{k + 1}. {d.dong_name}<b className={c.big}>{facts[first]}</b><small>{Object.entries(facts).filter(([x]) => x !== first).map(([, v]) => v).join(" · ")}</small></span>
          <a className={c.small} href={landUrl(d.lat, d.lng)} target="_blank" rel="noreferrer" aria-label={`${d.dong_name} 상가를 네이버부동산에서 보기 (새 창)`}>상가 보기</a>
        </li>
      );
    })}</ol>
    {list.length < 3 && <p>이 거리에는 견줄 동네가 {list.length}곳뿐이에요. 거리를 넓혀 보세요.</p>}
    <p className={c.fine}>거리는 중동5구역에서 직선으로 잰 값이에요. 다른 구역이면 맞지 않아요. 재개발 구역이 있거나 아직 모르는 동은 뺐어요. 방문인구 {month(visit_pop_asof ?? "")}, 점포 {show(store_data_asof)} 기준. 장사가 잘될 곳을 예측한 것은 아니에요. 상가는 네이버부동산에서 열려요.</p>
  </>;
}

function All({ a, edit, wipe }: { a: Answers; edit: (key: string) => void; wipe: () => void }) {
  const [sure, setSure] = useState(false);
  return <>
    <h1 tabIndex={-1} className={c.title}>내 정리</h1>
    <p>{CELLS.filter((x) => a[x.key]).length}/{CELLS.length}칸</p>
    <ul className={c.card}>{CELLS.map((x) => (
      <li key={x.key}>
        <span><small>{x.name}{a[x.key] && <> · <b>{status(a[x.key])}</b></>}</small>{a[x.key] ? show(a[x.key]) : <em>아직 몰라요</em>}</span>
        <button className={c.small} aria-label={`${x.name} ${a[x.key] ? "고치기" : "채우기"}`} onClick={() => edit(x.key)}>{a[x.key] ? "고치기" : "채우기"}</button>
      </li>
    ))}</ul>
    <button className={c.pick} onClick={() => (sure ? wipe() : setSure(true))}>{sure ? "정말 지우기" : "처음부터 다시"}</button>
  </>;
}
