"use client";
import { useEffect, useRef, useState } from "react";
import table from "@/data/dong_table.json";
import type { Found } from "@/lib/cases";
import { fromLetter } from "@/lib/extract";
import { CHECK_HINTS, OPTIONS, QUESTION_TEXT } from "@/lib/graph/content";
import { fitsThen, INDUSTRIES, isDate, PAPER_CELLS, pending, SORTS, type Event, type Sheet, type Sort, type Want } from "@/lib/graph/core";
import type { AnyScreen, Dong } from "@/lib/graph/steps";
import { landUrl } from "@/lib/land";
import type { Step } from "@/lib/state";
import { pack, street, truck, tul3 } from "./art";
import { copyText, Earlier } from "./ui";

export type Consent = { words: boolean; photo: boolean };
type Screen<K extends AnyScreen["kind"]> = Extract<AnyScreen, { kind: K }>;
export type Tab = "오늘" | "내 정리" | "서류" | "전화" | "점검" | "판례" | "동네";
type AnswerTab = Extract<Event, { type: "답" }>["tab"];
/** 화면이 App에 부탁하는 일 */
export type Care = {
  now: Step;
  busy: boolean;
  error: string;
  setError: (s: string) => void;
  /** swap: 지금 화면을 바꿔 치웁니다(이전을 눌러도 되돌아오지 않음). */
  send: (events: Event[], o?: { consent?: Consent; swap?: boolean }) => Promise<void>;
  open: (tab: Tab, swap?: boolean) => void;
  go: (screen: string) => void;
  back: () => void;
  /** want: 동네 탭에서 적은 글이면 지금 고른 조건 */
  tell: (text: string, want?: Want) => void;
  wipe: () => void;
  detail: () => void;
  checked: string[];
  setChecked: (list: string[]) => void;
  /** 주소 검색으로 중동5구역 안이라고 확인했는지 */
  inZone: boolean;
  shrink: (f: File) => Promise<File>;
  read: (f: File, say: (m: string) => void) => Promise<string>;
};

const UNSURE = "모르겠어요";
const DATE_CELLS = ["보낸 날", "기한", "공람 공고일", "영업 시작일", "등록일", "신고일"];
const NAME: Record<string, string> = { 기한: "비우라는 날", "보낸 날": "종이 보낸 날", 권리: "가게", "문서 사업": "종이의 사업" };
const name = (cell: string) => NAME[cell] ?? cell;
/** 부산시 정비사업 통합홈페이지의 중동5 조합 안내에서 이성한 님이 2026-12-31에 확인한 번호 */
const UNION = { tel: "051-747-9308", at: "해운대구 중동1로 17, 7층 조합사무실", url: "https://dynamice.busan.go.kr/home/BARA_0000000030088/main.do" };
const AI = "구글 AI(Gemini)로 보내는 데 동의해요. 무료 등급이라 구글이 서비스 개선에 쓸 수 있어요.";
const choices = (cell: string): string[] => [...((OPTIONS as Record<string, readonly string[]>)[cell] ?? (cell === "업종" ? INDUSTRIES : []))];
const num = (n: number) => n.toLocaleString("ko-KR");
const Call = ({ tel }: { tel: string }) => <a href={`tel:${tel}`}><b>{tel}</b></a>;
const Out = ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) => <a className={className} href={href} target="_blank" rel="noreferrer">{children} (새 창)</a>;
const Status = ({ c }: { c: Care }) => <div role="status">{c.busy && <ul className="work"><li>답을 정리하고 있어요</li></ul>}{!c.busy && c.now.notice && <p className="box">{c.now.notice}</p>}{c.error && <p className="err">{c.error}</p>}</div>;

/* ---------- 내 사건표 ---------- */
const GROUPS: [string, string[]][] = [
  ["비우라는 말", ["재결서·소장", "보낸 사람", "요구", "기한", "보낸 날", "보상 이야기", "공탁"]],
  ["내 가게", ["권리", "업종", "연 방법", "영업 시작일"]],
  ["신고와 건물", ["지금 영업", "사업자등록", "신고증", "건물 용도"]],
];
const ASKED = ["재결서·소장", "보낸 사람", "보상 이야기", "공탁", "권리", "연 방법", "지금 영업", "건물 용도"];

function Cell({ cell, sheet, cur, fix }: { cell: string; sheet: Sheet; cur?: string; fix: (cell: string) => void }) {
  const x = sheet[cell], t = cell === cur ? "ask" : !x ? "no" : x.s === "들음" || x.other ? "new" : x.s === "알아볼 것" ? "un" : "ok";
  const label = { ask: "지금", no: "채우기", new: "확인 전", un: "할 일", ok: "고치기" }[t];
  const inside = <><span className="k">{name(cell)}</span><span className="v">{t === "ask" ? "지금 여쭤보는 중" : x?.v ?? "아직 안 여쭤봤어요"}{x?.other && <small>새로 읽은 값: {x.other}</small>}{t === "un" && CHECK_HINTS[cell] && <small>{CHECK_HINTS[cell]}</small>}</span><span className={`st ${t === "ok" || t === "no" ? "fix" : t}`}>{label}</span></>;
  return <li>{t === "ask" ? <div className="r now">{inside}</div> : <button className={t === "no" ? "none" : t === "new" ? "new" : ""} onClick={() => fix(cell)}>{inside}</button>}</li>;
}

function CaseTable({ c, cur }: { c: Care; cur?: string }) {
  const { sheet } = c.now, known = GROUPS.flatMap((g) => g[1]);
  const rest = Object.keys(sheet).filter((k) => sheet[k] && !known.includes(k));
  const groups = GROUPS.map(([g, cells]) => [g, [...cells.filter((k) => ASKED.includes(k) || sheet[k] || k === cur), ...(g === "신고와 건물" ? rest : [])]] as const);
  const shown = groups.flatMap((g) => g[1]), sure = shown.filter((k) => sheet[k]?.s === "확인").length, left = pending(c.now).length;
  const fix = (k: string) => !c.busy && c.go("fix:" + k);
  const head = <><div className="top"><h2>내 사건표</h2><span>{left ? `더 여쭤볼 것 ${left}개` : "다 여쭤봤어요"}</span></div><div className="meter" role="img" aria-label={`${shown.length}칸 가운데 ${sure}칸 확인`}><i style={{ width: `${(sure / shown.length) * 100}%` }} /></div></>;
  const group = (n: number) => <><p className="grp">{groups[n][0]}</p><ul className="tb">{groups[n][1].map((k) => <Cell key={k} cell={k} sheet={sheet} cur={cur} fix={fix} />)}</ul></>;
  const last = Object.keys(sheet).filter((k) => sheet[k] && k !== cur).slice(-2);
  return (
    <aside className="case" aria-label="내 사건표">
      <div className="mini">{head}<ul className="tb">{last.length ? last.map((k) => <Cell key={k} cell={k} sheet={sheet} fix={fix} />) : <li><div className="r" style={{ gridTemplateColumns: "1fr" }}>답하시면 여기에 정리할게요</div></li>}</ul></div>
      <div className="full">{head}<div className="board"><div>{group(0)}</div><div>{group(1)}{group(2)}</div></div><button className="link" onClick={c.wipe}>처음부터 다시</button></div>
    </aside>
  );
}

/** 이야기 화면의 틀: 왼쪽은 질문 하나, 오른쪽은 사건표 */
function Talk({ c, cur, children }: { c: Care; cur?: string; children: React.ReactNode }) {
  const [text, setText] = useState("");
  const art = cur && GROUPS[0][1].includes(cur) ? truck : cur && GROUPS[1][1].includes(cur) ? street : cur && GROUPS[2][1].includes(cur) ? pack : tul3;
  return (
    <main id="talk">
      <div className="left">
        <div className="log"><div className="m bot"><div className="b">{children}<Status c={c} /></div></div></div>
        <div id="spot" aria-hidden="true" dangerouslySetInnerHTML={{ __html: art }} />
        <div className="dock">
          <button id="kPhoto" disabled={c.busy} onClick={() => c.go("photo")}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8h4l2-3h6l2 3h4v11H3z" /><circle cx="12" cy="13" r="3.6" /></svg><span>사진<span className="onpc"> 올리기</span></span></button>
          <form className="in" onSubmit={(e) => { e.preventDefault(); if (text.trim() && !c.busy) c.tell(text.trim()); }}><label className="sr" htmlFor="txt">분홍튤립에게 적기</label><input id="txt" autoComplete="off" maxLength={500} placeholder="직접 적으셔도 돼요" value={text} onChange={(e) => setText(e.target.value)} /><button className="btn go sm" disabled={c.busy}>보내기</button></form>
        </div>
      </div>
      <CaseTable c={c} cur={cur} />
    </main>
  );
}
const Q = ({ children }: { children: React.ReactNode }) => <h1 className="q" tabIndex={-1}>{children}</h1>;

/** 날짜는 다 고른 뒤에 단추로 보냅니다. 치는 도중의 날짜는 보내지 않습니다. */
function DateAsk({ id, label, value, busy, save }: { id: string; label: string; value?: string; busy: boolean; save: (v: string) => void }) {
  const [v, setV] = useState(value && isDate(value) ? value : "");
  return <form className="field" onSubmit={(e) => { e.preventDefault(); if (v) save(v); }}><label htmlFor={id}>{label}</label><input id={id} type="date" min="1950-01-01" max="2099-12-31" value={v} onChange={(e) => setV(e.target.value)} /><button className="btn go" disabled={busy || !v}>이 날짜가 맞아요</button></form>;
}

/** 칸 하나를 묻습니다. 질문, 고치기, 점검과 판례의 되묻기가 모두 이것을 씁니다. */
function Ask({ c, cell, why, tab, options, swap }: { c: Care; cell: string; why?: string; tab?: AnswerTab; options?: string[]; swap?: boolean }) {
  const [own, setOwn] = useState("");
  const x = c.now.sheet[cell], list = options ?? choices(cell), date = DATE_CELLS.includes(cell);
  const say = (value: string) => c.send([{ type: "답", cell, value, ...(tab && { tab }) }], { swap });
  return (
    <Talk c={c} cur={cell}>
      <Q>{QUESTION_TEXT[cell] ?? `${name(cell)}을(를) 고쳐 주세요`}</Q>
      {why && <p data-say>{why}</p>}
      {x?.s === "들음" && <p className="box">“{x.v}”(으)로 들었어요. 맞는 답을 눌러 주세요.</p>}
      {x?.other && <p className="box">전에는 “{x.v}”, 새로 들은 말은 “{x.other}”예요. 맞는 쪽을 골라 주세요.</p>}
      {date && <><DateAsk id="d" label={name(cell)} value={x?.v} busy={c.busy} save={say} /><p className="note">“2021년 8월”처럼 대략만 알면 “모르겠어요”를 눌러 주세요. 짐작한 날짜를 넣으면 결과가 틀릴 수 있어요.</p></>}
      {list.length > 8
        ? <><div className="sel"><label className="sr" htmlFor="pick">{name(cell)}</label><select id="pick" value={list.includes(x?.v ?? "") ? x!.v : ""} disabled={c.busy} onChange={(e) => e.target.value && say(e.target.value)}><option value="">골라 주세요</option>{list.map((o) => <option key={o}>{o}</option>)}</select></div></>
        : <div className="ask">{[...list, ...(date ? [UNSURE] : [])].map((o) => <button key={o} className="btn" disabled={c.busy} aria-pressed={x?.v === o} onClick={() => say(o)}>{o}</button>)}</div>}
      {(cell === "보낸 사람" || (!list.length && !date)) && <form className="own" style={{ marginTop: ".8rem" }} onSubmit={(e) => { e.preventDefault(); if (own.trim()) say(own.trim()); }}><label className="sr" htmlFor="own">직접 적기</label><input id="own" autoComplete="off" maxLength={60} placeholder={cell === "보낸 사람" ? "다른 곳이면 적어 주세요 (예: 구청)" : "직접 적어 주세요"} value={own} onChange={(e) => setOwn(e.target.value)} /><button className="btn sm go" disabled={c.busy || !own.trim()}>적기</button></form>}
      {cell === "공람 공고일" && <p><button className="link" disabled={c.busy} onClick={() => c.go("addr")}>가게 주소로 찾아보기</button></p>}
    </Talk>
  );
}

/* ---------- 글과 종이 ---------- */
export function Words({ c, text, move, agree, refuse }: { c: Care; text: string; move?: boolean; agree: () => void; refuse: () => void }) {
  return (
    <Talk c={c}>
      <p className="said">{text}</p>
      <Q>적으신 글을 AI로 보내도 될까요?</Q>
      <p data-say>구글 AI(Gemini)가 읽고 {move ? "동네를 찾는 조건으로 나눠 담아요" : "알맞은 칸에 나눠 담아요"}. 무료 등급이라 구글이 서비스 개선에 쓸 수 있어요.</p>
      <p className="box"><b>이름, 가게 이름, 주소, 전화번호가 들어 있으면 지우고 다시 적어 주세요.</b></p>
      <div className="ask"><button className="btn go" disabled={c.busy} onClick={agree}>네, 보내 주세요</button><button className="btn" disabled={c.busy} onClick={refuse}>아니요, 눌러서 답할게요</button></div>
    </Talk>
  );
}

const base64 = (f: File) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = no; r.readAsDataURL(f); });

export function Photo({ c, swap, setShot }: { c: Care; swap?: boolean; setShot: (url: string) => void }) {
  const [ai, setAi] = useState(false);
  const [consent, setConsent] = useState(false);
  const [work, setWork] = useState("");
  const [v, setV] = useState<Record<string, string>>({});
  const set = (k: string, x: string) => { c.setError(""); setV({ ...v, [k]: x }); };
  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    c.setError("");
    if (!f.type.startsWith("image/")) return c.setError("사진만 읽을 수 있어요. 날짜가 적힌 쪽을 사진으로 찍어 주세요.");
    if (ai && !consent) return c.setError("사진을 AI로 보내려면 먼저 동의해 주세요.");
    setShot(URL.createObjectURL(f));
    try {
      if (ai) {
        const small = await c.shrink(f).catch(() => f);
        if (small.size > 2_900_000) return c.setError("사진이 너무 커요. 날짜가 적힌 곳만 다시 찍어 주세요.");
        if (!/^image\/(jpeg|png|webp)$/.test(small.type)) return c.setError("JPG나 PNG 사진만 읽을 수 있어요.");
        return await c.send([{ type: "종이", data: await base64(small), mime: small.type }], { consent: { words: false, photo: true }, swap });
      }
      setWork("사진을 읽을 준비를 하고 있어요");
      const values = fromLetter(await c.read(f, setWork));
      setWork("");
      if (!Object.keys(values).length) return c.setError("종이에서 읽은 것이 없어요. 밝은 곳에서 다시 찍거나, 아래에 직접 적어 주세요.");
      await c.send([{ type: "종이값", values }], { swap });
    } catch {
      c.setError("사진을 읽지 못했어요. 다시 찍거나, 아래에 직접 적어 주세요.");
    } finally {
      setWork("");
    }
  }
  const off = c.busy || !!work;
  return (
    <Talk c={c} cur="기한">
      <Q>받으신 종이를 찍어 주세요</Q>
      <p data-say>누가 언제 보냈고, 언제까지 비우라는지 같이 볼게요.</p>
      <p className="box">이름, 주소, 전화번호, 계좌번호는 가리고 찍어 주세요. {ai ? <b>조합이 사장님께 보낸 진짜 안내문은 AI로 읽지 마세요. 가상 문서나 공개된 문서만 읽을 수 있어요.</b> : "사진은 이 기기 안에서만 읽고 밖으로 보내지 않아요."}</p>
      {work ? <ul className="work" role="status"><li>{work}</li></ul> : (
        <div className="ask">
          <label className="btn go pickfile"><input type="file" accept="image/*" capture="environment" disabled={off} onChange={pick} /><span>사진 찍기</span></label>
          <label className="btn pickfile"><input type="file" accept="image/*" disabled={off} onChange={pick} /><span>사진 고르기</span></label>
          <button className="btn" disabled={off} onClick={() => c.send([{ type: "나중에" }], { swap })}>종이가 없어요, 나중에 할게요</button>
        </div>
      )}
      <details style={{ marginTop: "1.2rem" }}><summary>종이를 보고 직접 적기</summary><div>
        <div className="field"><label htmlFor="pf">보낸 사람</label><div className="sel"><select id="pf" value={v["보낸 사람"] ?? ""} onChange={(e) => set("보낸 사람", e.target.value)}><option value="">모르겠어요</option><option>조합</option><option>건물주</option></select></div></div>
        <div className="field"><label htmlFor="pu">비우라는 날</label><input id="pu" type="date" value={v["기한"] ?? ""} onChange={(e) => set("기한", e.target.value)} /></div>
        <div className="field"><label htmlFor="ps">종이를 보낸 날</label><input id="ps" type="date" value={v["보낸 날"] ?? ""} onChange={(e) => set("보낸 날", e.target.value)} /></div>
        <button className="btn go" disabled={off} onClick={() => { const values = Object.fromEntries(Object.entries(v).filter(([, x]) => x)); if (Object.keys(values).length) c.send([{ type: "종이 적음", values }], { swap }); else c.setError("하나라도 적어 주세요."); }}>이대로 적기</button>
      </div></details>
      <details><summary>AI로 읽기 (연습용 종이만)</summary><div>
        <label className="agree"><input type="checkbox" checked={ai} onChange={(e) => { setAi(e.target.checked); c.setError(""); }} /><span>가상 문서나 공개된 문서를 AI로 읽을게요.</span></label>
        {ai && <label className="agree"><input type="checkbox" checked={consent} onChange={(e) => { setConsent(e.target.checked); c.setError(""); }} /><span>사진을 {AI}</span></label>}
      </div></details>
    </Talk>
  );
}

function Said({ c, x }: { c: Care; x: Screen<"말 확인"> }) {
  const [off, setOff] = useState<string[]>([]);
  return (
    <Talk c={c}>
      <Q>이렇게 정리했어요. 맞나요?</Q>
      <p data-say>틀린 줄은 ‘아니에요’를 눌러 빼 주세요.</p>
      <ul className="rows">{x.rows.map((r) => { const no = off.includes(r.cell); return <li key={r.cell} className={no ? "off" : ""}><span className="k">{name(r.cell)}</span><span className="v">{r.v}</span><button className="link" aria-pressed={no} aria-label={`${name(r.cell)} ${no ? "되돌리기" : "아니에요"}`} onClick={() => setOff(no ? off.filter((k) => k !== r.cell) : [...off, r.cell])}>{no ? "되돌리기" : "아니에요"}</button><q>“{r.quote}”{r.before && `. 전에는 ${r.before}(으)로 적으셨어요.`}</q></li>; })}</ul>
      <div className="ask"><button className="btn go" disabled={c.busy} onClick={() => c.send([{ type: "말 확인", keep: x.rows.map((r) => r.cell).filter((k) => !off.includes(k)), drop: off }])}>{off.length ? "나머지는 맞아요" : "네, 맞아요"}</button></div>
    </Talk>
  );
}

function PaperCheck({ c, x, shot }: { c: Care; x: Screen<"종이 확인">; shot: string }) {
  const { sheet } = c.now, say = (cell: string, value: string) => c.send([{ type: "답", cell, value }]);
  const hard = [...new Set([...x.clash.map((k) => k.cell), ...x.blurry])];
  return (
    <Talk c={c}>
      <Q>읽은 내용이 맞나요?</Q>
      <p data-say>{hard.length ? "아래 칸은 종이를 보고 꼭 골라 주세요." : "다시 한번 봐 주세요."}</p>
      {shot && <img className="seen" src={shot} alt="올린 종이 사진" />}
      <ul className="rows">{PAPER_CELLS.map((k) => <li key={k} className={hard.includes(k) ? "dim" : ""}><span className="k">{name(k)}</span><span className="v">{sheet[k]?.v ?? "못 읽었어요"}</span><button className="link" disabled={c.busy} aria-label={`${name(k)} 고치기`} onClick={() => c.go("fix:" + k)}>고치기</button></li>)}</ul>
      {hard.map((k) => {
        const clash = x.clash.find((y) => y.cell === k), list = clash ? [clash.before, clash.now] : x.choices?.[k];
        return <div key={k}>{clash && <p className="flag">{name(k)}: 전에 적은 값과 종이의 값이 달라요.</p>}{list ? <div className="ask"><span className="sr">{name(k)}</span>{list.map((v) => <button key={v} className="btn" disabled={c.busy} onClick={() => say(k, v)}>{v}</button>)}</div>
          : DATE_CELLS.includes(k) ? <DateAsk id={"b" + k} label={name(k)} value={sheet[k]?.v} busy={c.busy} save={(v) => say(k, v)} /> : <div className="ask">{choices(k).map((v) => <button key={v} className="btn" disabled={c.busy} onClick={() => say(k, v)}>{v}</button>)}</div>}</div>;
      })}
      {x.project && <p className="box">종이에 “{x.project}”(이)라고 적혀 있어요. 재개발과 보상 기준이 다를 수 있으니 조합이나 구청에 물어보세요. <button className="link" disabled={c.busy} onClick={() => say("문서 사업", "재개발")}>잘못 읽었어요, 재개발이에요</button></p>}
      <div className="ask"><button className="btn go" disabled={c.busy || hard.length > 0} onClick={() => c.send([{ type: "종이 확인" }])}>다 맞아요</button><button className="btn" disabled={c.busy} onClick={() => c.send([{ type: "나중에" }])}>나중에 할게요</button></div>
    </Talk>
  );
}

/* ---------- 오늘의 한 장 ---------- */
function Today({ c, x, toast }: { c: Care; x: Screen<"한 장">; toast: (s: string) => void }) {
  const { card } = x, { sheet } = c.now, call = card.how === "전화", left = pending(c.now).length;
  const unknown = Object.keys(sheet).find((k) => sheet[k]?.s === "알아볼 것" && CHECK_HINTS[k]);
  const paper = card.bring === "조합에서 온 종이";
  return (
    <main className="pg"><h1 tabIndex={-1}>오늘의 한 장</h1><Status c={c} /><div className="tod"><div>
      <section className="slab dont"><p className="cap">하면 안 되는 일</p><h2 data-say>{card.dont}</h2><div className="art" aria-hidden="true" dangerouslySetInnerHTML={{ __html: tul3 }} /></section>
      <section className="slab do"><p className="cap">오늘 할 일 하나</p><h2 data-say>{card.todo}</h2><div className="msg"><small>{call ? "전화해서 이렇게 말하세요" : "이렇게 보내세요"}</small><p className="copy" data-say>{card.say}</p>
        {call && <a className="btn sm go" href="tel:132">132 법률구조공단에 전화하기</a>}
        <button className={`btn sm ${call ? "" : "go"}`} onClick={async () => toast(await copyText(card.say))}>글 복사하기</button>
        {!call && c.inZone && <a className="btn sm" href={`tel:${UNION.tel}`}>조합에 전화하기</a>}</div></section>
      <p className="note" style={{ margin: 0 }}>법률 자문이 아니에요. 어려우면 대한법률구조공단 <Call tel="132" />에 물어보세요. 이 문구는 사람이 법 원문과 맞춰 보기 전이에요.</p>
    </div><div>
      {left > 0 && <section className="slip warm"><h3>{left}가지만 더 여쭤볼게요</h3><p>답해 주시면 알아볼 것이 더 정확해져요.</p><button className="btn sm go" disabled={c.busy} onClick={() => c.send([{ type: "시작" }])}>이어서 답하기</button></section>}
      <section className="slip"><p className="cap">다음에 가져올 서류</p><h3>{card.bring}</h3><p>{card.why}</p><button className="btn sm" disabled={c.busy} onClick={() => (paper ? c.go("photo") : c.open("서류"))}>{paper ? "종이 보여 주기" : "떼는 방법 보기"}</button></section>
      {unknown && <section className="slip"><p className="cap">알아볼 것</p><h3>{name(unknown)}</h3><p>{CHECK_HINTS[unknown]}</p><button className="btn sm" onClick={() => c.go("fix:" + unknown)}>알아냈어요</button></section>}
      <section className="slip"><h3>보상 요건을 하나씩 살펴볼까요?</h3><p>빌린 가게의 영업보상 요건을 답과 견줘 봐요.</p><button className="btn sm" disabled={c.busy} onClick={() => c.open("점검")}>보상 점검하기</button></section>
    </div></div></main>
  );
}

/* ---------- 보따리 ---------- */
const SEGS: Tab[] = ["서류", "전화", "판례", "점검"];
function Bundle({ c, seg, count, children }: { c: Care; seg: Tab; count?: string; children: React.ReactNode }) {
  return <main className="pg" id="bundle"><div className="hd"><h1 tabIndex={-1}>보따리</h1>{count && <span>{count}</span>}</div><div className="seg" style={{ "--n": 4, maxWidth: "40rem" } as React.CSSProperties}>{SEGS.map((t) => <button key={t} className="btn" disabled={c.busy} aria-pressed={t === seg} onClick={() => t !== seg && c.open(t)}>{t}</button>)}</div><Status c={c} />{children}</main>;
}

function Papers({ c, x }: { c: Care; x: Screen<"서류"> }) {
  const key = (n: string) => "보따리|" + n, got = x.items.filter((d) => c.checked.includes(key(d.name))).length;
  return (
    <Bundle c={c} seg="서류" count={`${x.items.length}개 가운데 ${got}개 챙김`}><div className="two"><div>
      <p data-say>챙긴 것에 표시하세요. {x.note}</p>
      {x.items.map((d) => <div className="ck" key={d.name}><label><input type="checkbox" checked={c.checked.includes(key(d.name))} onChange={(e) => c.setChecked(e.target.checked ? [...c.checked, key(d.name)] : c.checked.filter((k) => k !== key(d.name)))} /><span><b>{d.name}</b><small>{d.hint}</small></span></label>{d.link && <div className="how"><Out href={d.link.url}>{d.link.label}</Out></div>}</div>)}
    </div><div>
      {x.check.length > 0 && <section className="slip warm"><h3>더 알아볼 것</h3>{x.check.map((k) => <p key={k.cell}><b>{name(k.cell)}</b>{k.hint && <><br />{k.hint}</>} <button className="link" onClick={() => c.go("fix:" + k.cell)}>알아냈어요</button></p>)}</section>}
      <section className="slip"><h3>때마다 낼 서류가 달라요</h3><p>청구할 때, 비울 때, 옮긴 뒤의 서류는 자세한 점검에서 챙기고 인쇄할 수 있어요.</p><button className="btn sm" onClick={c.detail}>자세한 점검 열기</button></section>
    </div></div></Bundle>
  );
}

function Phones({ c, x, toast }: { c: Care; x: Screen<"전화">; toast: (s: string) => void }) {
  const say = "안녕하세요. 재개발 구역 안에서 장사하고 있습니다. 이주와 보상 때 내야 하는 서류 목록과 제출 기한이 적힌 안내문을 받을 수 있을까요? 제 가게가 영업보상 조사 대상에 들어 있는지, 보상 절차가 어디까지 왔는지도 알려 주시면 고맙겠습니다.";
  return (
    <Bundle c={c} seg="전화"><div className="two"><div>
      {x.items.map((p) => { const mine = p.name === "조합" && c.inZone, tel = mine ? UNION.tel : p.tel; return <div className="tel" key={p.name}><span><b data-say>{mine ? "중동5구역 재개발 조합" : p.name}</b><small>{mine ? UNION.at : p.hint}</small></span>{tel && <a href={`tel:${tel}`}>{tel}</a>}</div>; })}
      {c.inZone ? <p className="note">조합 번호는 부산시 정비사업 통합홈페이지에서 2026년 12월 31일에 확인했어요. <Out href={UNION.url}>조합 웹페이지</Out></p> : <p className="note">가게가 중동5구역 안이면 조합 번호를 알려 드려요. <button className="link" onClick={() => c.go("addr")}>주소로 찾아보기</button></p>}
    </div><section className="slip"><p className="cap">조합에 길게 물어볼 때</p><p>{say}</p><button className="btn sm go" onClick={async () => toast(await copyText(say))}>글 복사하기</button></section></div></Bundle>
  );
}

const Ruling = ({ r, opposite }: { r: Found; opposite?: boolean }) => (
  <div className="place">{opposite && <p className="flag">결과가 다른 판례도 같이 보세요</p>}{r.point && <p><b>다툰 점</b> {r.point}</p>}<b>{r.result}</b><p>법원의 말: “{r.quote}”</p>{r.same && <p><b>같은 점</b> {r.same}</p>}{r.diff && <p><span className="flag">다른 점</span> {r.diff}</p>}{r.status && <p><b>그 뒤</b> {r.status}</p>}<Out href={r.url}>{r.court} {r.case_no} 판결문 보기</Out><Earlier list={r.earlier} /></div>
);

function Law({ c, x }: { c: Care; x: Screen<"판례 확인" | "판례 보류" | "판례 없음" | "판례"> }) {
  return (
    <Bundle c={c} seg="판례">
      {x.kind === "판례 확인" ? <><h2>이 사정으로 찾을까요?</h2><ul className="rows">{Object.entries(x.facts).map(([k, v]) => <li key={k}><span className="k">{k}</span><span className="v">{v}</span></li>)}</ul><div className="cta"><button className="btn go" disabled={c.busy} onClick={() => c.send([{ type: "열기", tab: "판례", confirmed: true }])}>네, 찾아 주세요</button><button className="btn" disabled={c.busy} onClick={() => c.open("내 정리")}>달라요, 고칠게요</button></div></>
        : x.kind === "판례" ? <><div className="two">{x.similar.map((r) => <Ruling key={r.row_no ?? r.case_no} r={r} />)}{x.opposite ? <Ruling r={x.opposite} opposite /> : <p>첫 번째 판례와 같은 점을 다투고 결과가 다른 판례는 아직 못 찾았어요.</p>}</div>{!!x.more?.length && <details><summary>같은 다툼의 판례 {x.more.length}건 더 보기</summary><div className="two">{x.more.map((r) => <Ruling key={r.row_no} r={r} />)}</div></details>}</>
        : <div className="box" data-say>{x.message} 궁금한 점은 <Call tel={x.tel} />에 물어보세요.</div>}
      <p className="note">내 가게의 결과를 알려 주는 것은 아니에요. 결정하기 전에 법률구조공단 132에 물어보세요.</p>
    </Bundle>
  );
}

function Check({ c, x }: { c: Care; x: Screen<"점검" | "점검 멈춤"> }) {
  return (
    <Bundle c={c} seg="점검">
      {x.kind === "점검 멈춤" ? <><h2>지금은 점검할 수 없어요</h2><div className="box">{x.reasons.map((r) => <p key={r} data-say>{r}</p>)}{x.guide && <p>{x.guide}</p>}<p>궁금한 점은 <Call tel={x.tel} />에 물어보세요.</p></div><div className="cta">{x.project && <button className="btn" disabled={c.busy} onClick={() => c.send([{ type: "답", cell: "문서 사업", value: "재개발", tab: "점검" }])}>종이를 잘못 읽었어요, 재개발이에요</button>}<button className="btn" disabled={c.busy} onClick={() => c.open("내 정리")}>답 고치기</button></div></>
        : <><h2>공개된 요건과 견줘 봤어요</h2>
          {x.hold.length > 0 && <div className="box">{x.hold.map((h) => <p key={h}>{h}</p>)}</div>}
          {x.results.map((r) => <details key={r.title}><summary><span>{r.title}</span><span className={`tag ${r.label === "확인됨" ? "rule" : "you2"}`} style={{ marginLeft: "auto" }}>{r.label}</span></summary><div><p>{r.why}</p>{r.prep.length > 0 && <p><b>준비할 것</b> {r.prep.join(", ")}</p>}<p><b>물어볼 말</b> {r.ask}</p></div></details>)}
          <p className="note" data-say>{x.note}</p><p className="note">가게에서 살기도 하시면 주거이전비와 이사비는 조합이나 구청에 따로 확인하세요.</p>
          <div className="cta"><button className="btn go" onClick={c.detail}>자세한 점검과 상담 자료 만들기</button></div></>}
    </Bundle>
  );
}

/* ---------- 내 정리 ---------- */
function Note({ c, x }: { c: Care; x: Screen<"내 정리"> }) {
  const half = Math.ceil(x.rows.length / 2), fix = (k: string) => !c.busy && c.go("fix:" + k), { sheet } = c.now;
  const list = (rows: { cell: string }[]) => <ul className="tb">{rows.map((r) => <Cell key={r.cell} cell={r.cell} sheet={sheet} fix={fix} />)}</ul>;
  const left = pending(c.now).length;
  return (
    <main className="pg"><div className="hd"><h1 tabIndex={-1}>내 정리</h1><span data-say>{x.total}칸 가운데 {x.filled}칸 채움</span></div><Status c={c} /><p>틀린 곳은 눌러서 고치세요. 다 채우지 않아도 오늘의 한 장은 나와요.</p>
      <div className="two"><div>{list(x.rows.slice(0, half))}</div><div>{list(x.rows.slice(half))}</div></div>
      {x.extra.length > 0 && <><p className="grp">더 답하신 것</p>{list(x.extra)}</>}
      <div className="cta"><button className="btn go" disabled={c.busy} onClick={() => (left ? c.send([{ type: "시작" }]) : c.open("오늘"))}>{left ? "질문에 이어서 답하기" : "오늘의 한 장 보기"}</button><button className="btn" disabled={c.busy} onClick={() => c.open("점검")}>보상 점검하기</button><button className="link" onClick={c.wipe}>처음부터 다시</button></div>
    </main>
  );
}

/* ---------- 옮길 동네 ---------- */
const BY: Record<Sort, [string, React.ReactNode]> = {
  "사람 많음": ["사람 많은 곳", <><circle cx="9" cy="8" r="3" /><path d="M3.5 19c0-7 11-7 11 0" /><circle cx="17" cy="9" r="2.3" /><path d="M16.5 13.500c3 0 4.5 2 4.5 5" /></>],
  가까움: ["가까운 곳", <path d="M3 11l9-7 9 7M6 9.500V20h12V9.500M10 20v-5h4v5" />],
  "같은 가게 모임": ["비슷한 가게가 모인 곳", <path d="M2.5 9h6v10h-6zM9 9h6v10H9zM15.5 9h6v10h-6zM2.5 9l1-4h17l1 4" />],
  "같은 가게 적음": ["비슷한 가게가 적은 곳", <><path d="M8 9h8v10H8zM8 9l1-4h6l1 4" /><path d="M2.5 19h3M18.5 19h3" /></>],
  "초등학생 많음": ["초등학생 많은 곳", <path d="M6 20V10a6 6 0 0112 0v10zM9 20v-5h6v5M9.5 4.500V3h5v1.5" />],
  "어르신 많음": ["어르신 많은 곳", <><circle cx="10" cy="6" r="3" /><path d="M5 20c0-11 10-11 10 0M18 20v-8a2 2 0 00-3-1.5" /></>],
};
const HOME = table.meta.origin;
const KMS = [2, 3, 5, 8];
/** 찾는 거리. 글로 적은 1.5km처럼 단추에 없는 거리도 함께 보여 줍니다. */
const kms = (km: number) => (!km || KMS.includes(km) ? KMS : [...KMS, km].sort((a, b) => a - b));
const Then = ({ id, by, then, busy, pick }: { id: string; by?: Sort; then?: Sort; busy: boolean; pick: (then?: Sort) => void }) => <><h2><label htmlFor={id}>그다음으로 볼 것은요?</label></h2><div className="sel"><select id={id} value={then ?? ""} disabled={busy || !by} onChange={(e) => pick((e.target.value || undefined) as Sort | undefined)}><option value="">없어요</option>{by && SORTS.filter((k) => fitsThen(by, k)).map((k) => <option key={k} value={k}>{BY[k][0]}</option>)}</select></div></>;

/** 글에서 읽은 조건을 보여 주고, 고치거나 빈 곳을 채운 뒤에만 찾습니다. */
function WishCheck({ c, x }: { c: Care; x: Screen<"동네 확인"> }) {
  const [v, setV] = useState({ industry: x.industry, km: x.km, by: x.by, then: x.then });
  const { industry, km, by, then } = v;
  const empty = [!industry && "업종", !km && "거리", !by && "찾는 기준"].filter(Boolean);
  const first = (k?: Sort) => setV({ ...v, by: k, then: k && then && fitsThen(k, then) ? then : undefined });
  return (
    <main className="pg"><h1 tabIndex={-1}>이렇게 찾을까요?</h1>
      <p className="said">{x.text}</p>
      <p data-say>{empty.length ? `아직 모르는 것이 있어요. 직접 골라 주세요: ${empty.join(", ")}` : "다르면 고쳐 주세요."}</p>
      {x.cannot.length > 0 && <p className="box" data-say>이 조건은 자료가 없어 빼고 찾아요: <b>{x.cannot.join(", ")}</b></p>}
      {x.tip && <p className="box" data-say>{x.tip}</p>}<Status c={c} />
      <form className="wish" onSubmit={(e) => { e.preventDefault(); if (by && !empty.length) c.send([{ type: "답", cell: "업종", value: industry, tab: "동네", km, by, then }], { swap: true }); }}>
        <h2><label htmlFor="wi">어떤 장사를 하세요?</label></h2><div className="sel"><select id="wi" value={industry} onChange={(e) => setV({ ...v, industry: e.target.value })}><option value="">골라 주세요</option>{INDUSTRIES.map((o) => <option key={o}>{o}</option>)}</select></div>
        <h2><label htmlFor="wk">중동5구역에서 몇 km까지 볼까요?</label></h2><div className="sel"><select id="wk" value={km || ""} onChange={(e) => setV({ ...v, km: Number(e.target.value) })}><option value="">골라 주세요</option>{kms(x.km).map((n) => <option key={n} value={n}>{n}km</option>)}</select></div>
        <h2><label htmlFor="wb">어떤 곳을 먼저 볼까요?</label></h2><div className="sel"><select id="wb" value={by ?? ""} onChange={(e) => first((e.target.value || undefined) as Sort | undefined)}><option value="">골라 주세요</option>{SORTS.map((k) => <option key={k} value={k}>{BY[k][0]}</option>)}</select></div>
        <Then id="wt" by={by} then={then} busy={c.busy} pick={(k) => setV({ ...v, then: k })} />
        <div className="cta"><button className="btn go" disabled={c.busy || !!empty.length}>이대로 찾기</button><button type="button" className="btn" disabled={c.busy} onClick={c.back}>그만두기</button></div>
      </form>
    </main>
  );
}

function Move({ c, x }: { c: Care; x: Screen<"동네" | "업종 질문"> }) {
  const ready = x.kind === "동네", km = ready ? x.km : 2, by: Sort = ready ? x.by : "사람 많음", then = ready ? x.then : undefined, ind = ready ? x.industry : "";
  const [line, setLine] = useState("");
  const set = (o: Partial<Want>) => { const w = { km, by, then, ...o }; return c.send([{ type: "열기", tab: "동네", ...w, then: w.then && fitsThen(w.by, w.then) ? w.then : undefined }], { swap: true }); };
  const top = ready ? x.list.slice(0, 3) : [], same = (d: Dong) => d.sub_counts[ind] ?? 0;
  const VAL: Record<Sort, (d: Dong) => number> = { "사람 많음": (d) => d.visit_pop ?? 0, 가까움: (d) => -d.dist_km, "같은 가게 모임": same, "같은 가게 적음": (d) => -same(d), "초등학생 많음": (d) => d.kids ?? 0, "어르신 많음": (d) => d.old ?? 0 };
  const big = (k: Sort, d: Dong) => ({ "사람 많음": d.visit_pop === null ? "방문인구 모름" : `하루 ${num(Math.round(d.visit_pop))}명`, 가까움: `약 ${d.dist_km.toFixed(1)}km`, "같은 가게 모임": `${ind} ${same(d)}곳`, "같은 가게 적음": `${ind} ${same(d)}곳`, "초등학생 많음": `초등학생 ${num(d.kids ?? 0)}명`, "어르신 많음": `65세 이상 ${num(d.old ?? 0)}명` })[k];
  const shops = [by, then].some((k) => k?.startsWith("같은 가게"));
  const facts = (d: Dong) => [d.gu, ...[...new Set<Sort>([...(then ? [then] : []), "사람 많음", "가까움", ...(shops ? [] : ["같은 가게 모임" as const])])].filter((k) => k !== by).map((k) => big(k, d))].filter(Boolean).join(", ");
  // 좋은 점과 아쉬운 점은 보이는 후보끼리의 숫자 차이만 말합니다.
  const SAY: Record<Sort, (n: number, more: boolean) => string> = {
    "사람 많음": (n, m) => `오가는 사람이 하루 ${num(Math.round(n))}명 더 ${m ? "많아요" : "적어요"}`, 가까움: (n, m) => `${num(Math.round(n * 1000))}m 더 ${m ? "가까워요" : "멀어요"}`,
    "같은 가게 모임": (n, m) => `${ind} 가게가 ${n}곳 더 ${m ? "많아요" : "적어요"}`, "같은 가게 적음": (n, m) => `${ind} 가게가 ${n}곳 더 ${m ? "적어요" : "많아요"}`,
    "초등학생 많음": (n, m) => `주변 초등학생이 ${num(n)}명 더 ${m ? "많아요" : "적어요"}`, "어르신 많음": (n, m) => `65세 이상 주민이 ${num(n)}명 더 ${m ? "많아요" : "적어요"}`,
  };
  const diff = (d: Dong, sign: 1 | -1) => {
    for (const k of new Set<Sort>([by, ...(then ? [then] : []), "사람 많음", "가까움", ...(shops ? [] : ["같은 가게 적음" as const])])) {
      if (k === "사람 많음" && top.some((t) => t.visit_pop === null)) continue;
      const best = top.filter((t) => t !== d).map((t) => [t, VAL[k](d) - VAL[k](t)] as const).filter(([, n]) => n * sign > 0).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
      if (best) return `${best[0].dong_name}보다 ${SAY[k](Math.abs(best[1]), sign > 0)}`;
    }
  };
  const ProCon = ({ d }: { d: Dong }) => { const good = diff(d, 1), bad = diff(d, -1); return <ul className="pc">{good && <li><b>좋은 점</b><span>{good}</span></li>}{bad && <li><b className="flag">아쉬운 점</b><span>{bad}</span></li>}</ul>; };
  const shop = (d: Dong, cls?: string) => d.lat && d.lng ? <Out className={cls} href={landUrl(d.lat, d.lng)}>이 동네 상가 보기</Out> : null;
  return (
    <main className="pg"><h1 tabIndex={-1}>옮길 동네 찾기</h1>
      {ready && <div className="box" style={{ marginTop: 0 }} data-say>{x.warning}</div>}<Status c={c} />
      <div className="mv"><div>
        <form className="own" onSubmit={(e) => { e.preventDefault(); if (line.trim() && !c.busy) c.tell(line.trim(), { km, by, then }); }}><label className="sr" htmlFor="mvTxt">원하는 동네를 한 줄로 적기</label><input id="mvTxt" maxLength={200} autoComplete="off" placeholder="한 줄로: 5km 안에 카페 몰린 데" value={line} onChange={(e) => setLine(e.target.value)} /><button className="btn sm go" disabled={c.busy || !line.trim()}>찾기</button></form>
        {ready && <><h2>어떤 곳이 좋으세요?</h2><div className="seg by">{(Object.keys(BY) as Sort[]).map((k) => <button key={k} className="btn" disabled={c.busy} aria-pressed={by === k} onClick={() => set({ by: k })}><svg viewBox="0 0 24 24" aria-hidden="true">{BY[k][1]}</svg>{BY[k][0]}</button>)}</div>
          <Then id="then" by={by} then={then} busy={c.busy} pick={(k) => set({ then: k })} />{then && <p className="note">“{BY[by][0]}”의 숫자가 같을 때만 “{BY[then][0]}” 순서로 봐요.</p>}
          <h2>얼마나 가까우면 좋을까요?</h2><div className="seg" style={{ "--n": kms(km).length } as React.CSSProperties}>{kms(km).map((n) => <button key={n} className="btn" disabled={c.busy} aria-pressed={km === n} onClick={() => set({ km: n })}>{n}km</button>)}</div></>}
        <h2><label htmlFor="ind">어떤 장사를 하세요?</label></h2><div className="sel"><select id="ind" value={ind} disabled={c.busy} onChange={(e) => e.target.value && c.send([{ type: "답", cell: "업종", value: e.target.value, tab: "동네", km, by, then }], { swap: true })}><option value="">골라 주세요</option>{(x.kind === "업종 질문" ? x.options : INDUSTRIES).map((o) => <option key={o}>{o}</option>)}</select></div>
        {ready && <button className="link" onClick={() => c.go("find")}>보증금과 월세까지 넣어 찾기</button>}
      </div><div id="res">
        {!ready ? <div className="box">먼저 어떤 장사를 하시는지 골라 주세요. 비슷한 가게를 세어 드릴게요.</div> : !top.length ? <div className="box">이 거리에는 보여 드릴 동네가 없어요. 거리를 넓혀 보세요.</div> : <>
          <div className="map"><Map top={top} km={km} /></div>
          <div><div className="win" data-r="0"><p className="cap">1. {BY[by][0]}</p><div className="nm" data-say>{top[0].dong_name}</div><div className="n" data-say>{big(by, top[0])}</div><div>{facts(top[0])}</div><ProCon d={top[0]} />{shop(top[0], "btn sm")}</div>
            {top.slice(1).map((d, k) => <div className="nth" key={d.dong_code} data-r={k + 1}><span className="nm">{k + 2}. {d.dong_name}</span><span className="n">{big(by, d)}</span><div>{facts(d)}</div><div><ProCon d={d} />{shop(d)}</div></div>)}</div></>}
        {ready && <p className="note"><b>또 옮기시면 안 되니까요.</b> 재개발 구역이 있거나 아직 모르는 동네는 빼고 찾아요. 지도에는 ×로 적었어요. {x.note} 초등학생은 2026년 동 중심 1km 안, 65세 이상은 2025년 11월 기준이에요.</p>}
      </div></div>
    </main>
  );
}

/** 지금 가게에서 본 동네의 자리. 이름이 겹치면 다른 쪽에 적습니다. */
function Map({ top, km }: { top: Dong[]; km: number }) {
  const k = 168 / km, O = { stroke: "#2e2428", strokeWidth: 1.8, strokeLinejoin: "round", strokeLinecap: "round" } as const;
  const xy = (d: { lat: number; lng: number }) => [200 + (d.lng - HOME.lng) * 91.02 * k, 196 - (d.lat - HOME.lat) * 111.19 * k];
  const at = top.flatMap((d) => (d.lat && d.lng ? [{ name: d.dong_name, p: xy({ lat: d.lat, lng: d.lng }) }] : []));
  const used: number[][] = [[164, 170, 72, 54], ...at.map(({ p: [x, y] }) => [x - 13, y - 35, 26, 36])];
  const pins = at.map(({ name, p: [x, y] }, i) => {
    let best = [x + 16, y - 12], score = Infinity, box: number[] = [];
    for (const [dx, dy] of [[16, -12], [-16, -12], [16, 4], [-16, 4], [16, -30], [-16, -30], [16, 20], [-16, 20]]) {
      const lx = x + dx, ly = y + dy, b = [dx > 0 ? lx : lx - 66, ly - 18, 66, 22];
      const s = used.reduce((n, o, j) => (j === i + 1 ? n : n + Math.max(0, Math.min(b[0] + b[2], o[0] + o[2]) - Math.max(b[0], o[0])) * Math.max(0, Math.min(b[1] + b[3], o[1] + o[3]) - Math.max(b[1], o[1]))), b[0] < 2 || b[0] + 66 > 398 ? 1e6 : 0);
      if (s < score) { score = s; best = [lx, ly]; box = b; }
    }
    used.push(box);
    return { name, x, y, lx: best[0], ly: best[1] };
  });
  return (
    <svg viewBox="0 0 400 400" role="img" aria-label={`지금 가게에서 본 ${top.map((d) => d.dong_name).join(", ")}의 자리`}>
      <g fill="#eef4e6" stroke="#2e242866" strokeDasharray="5 6" strokeWidth="1.5"><circle cx="200" cy="196" r="168" /><circle cx="200" cy="196" r="84" fill="#f8fbf2" /></g>
      <g fontSize="13" fill="#6b5d61" textAnchor="middle" fontWeight="600"><text x="200" y="295">{km / 2}km</text><text x="200" y="379">{km}km</text></g>
      {table.dongs.filter((d) => d.dist_km <= km && d.dong_code !== HOME.dong_code && !top.some((t) => t.dong_code === d.dong_code)).map((d) => { const [x, y] = xy(d); return d.redev_overlap === false ? <circle key={d.dong_code} cx={x} cy={y} r="5" fill="#a9c298" stroke="#2e2428" strokeWidth="1.2" /> : <path key={d.dong_code} d={`M${x - 5} ${y - 5}l10 10M${x + 5} ${y - 5}l-10 10`} stroke="#a8371c" strokeWidth="2.4" />; })}
      <g transform="translate(183 171)"><path d="M2 14h30v18H2z" fill="#f3a58c" {...O} /><path d="M0 6h34l2 9H-2z" fill="#d8426e" {...O} /><path d="M13 20h8v12h-8z" fill="#fffdfa" {...O} /></g><text x="200" y="220" textAnchor="middle" fontSize="16" fill="#2e2428" stroke="#f8fbf2" strokeWidth="4" paintOrder="stroke">중동5구역</text>
      {pins.map(({ name, x, y, lx, ly }, i) => <g key={name} className="pin" data-p={i}><path d={`M${x} ${y}C${x - 16} ${y - 16} ${x - 13} ${y - 34} ${x} ${y - 34}C${x + 13} ${y - 34} ${x + 16} ${y - 16} ${x} ${y}Z`} fill={i ? "#f3b0bf" : "#d8426e"} {...O} /><text x={x} y={y - 16} textAnchor="middle" fontSize="16" fill={i ? "#2e2428" : "#fff"}>{i + 1}</text><text x={lx} y={ly} textAnchor={lx < x ? "end" : "start"} fontSize="21" fill="#2e2428" stroke="#fffdfa" strokeWidth="5" paintOrder="stroke">{name}</text></g>)}
    </svg>
  );
}

/* ---------- 화면 고르기 ---------- */
export default function CareView({ c, fix, shot, setShot }: { c: Care; fix?: string; shot: string; setShot: (url: string) => void }) {
  const [toast, setToast] = useState("");
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const say = (t: string) => { setToast(t); window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setToast(""), 2800); };
  const x = c.now.screen;
  // 내 정리에서 고치면 내 정리로, 다른 곳에서 고치면 다음 질문이나 오늘의 한 장으로 갑니다.
  if (fix) return <Ask key={fix} c={c} cell={fix} tab={x.kind === "내 정리" ? "내 정리" : undefined} why={CHECK_HINTS[fix]} swap />;
  const body = (() => {
    switch (x.kind) {
      case "긴급": return <Talk c={c} cur="재결서·소장"><div className="urge"><Q>{x.title}</Q><p data-say>{x.body}</p></div><div className="ask"><a className="btn go" href={`tel:${x.tel}`}>{x.tel}에 전화하기</a><button className="btn" disabled={c.busy} onClick={() => (x.back ? c.open(x.back as Tab) : c.send([{ type: "시작" }]))}>이어서 할게요</button></div></Talk>;
      case "질문": return x.id === "종이" ? <Photo c={c} setShot={setShot} /> : <Ask c={c} cell={x.id} why={x.why} />;
      case "점검 질문": return <Ask c={c} cell={x.id} tab="점검" options={x.options} why={CHECK_HINTS[x.id] ?? "보상 요건을 살펴보려고 여쭤봐요."} />;
      case "판례 질문": return <Ask c={c} cell={x.id} tab="판례" why="판례를 찾기 전에 꼭 확인해야 해요." />;
      case "말 확인": return <Said c={c} x={x} />;
      case "종이 확인": return <PaperCheck c={c} x={x} shot={shot} />;
      case "한 장": return <Today c={c} x={x} toast={say} />;
      case "내 정리": return <Note c={c} x={x} />;
      case "서류": return <Papers c={c} x={x} />;
      case "전화": return <Phones c={c} x={x} toast={say} />;
      case "점검": case "점검 멈춤": return <Check c={c} x={x} />;
      case "판례": case "판례 확인": case "판례 보류": case "판례 없음": return <Law c={c} x={x} />;
      case "동네": case "업종 질문": return <Move c={c} x={x} />;
      case "동네 확인": return <WishCheck c={c} x={x} />;
      case "안내": return <main className="pg"><h1 tabIndex={-1}>잠깐만요</h1><Status c={c} /><p className="box">{x.message}</p></main>;
    }
  })();
  return <>{body}{toast && <div className="toast" role="status">{toast}</div>}</>;
}

/** 아래(컴퓨터는 위) 차림에서 지금 어디인지 */
export const navOf = (kind: AnyScreen["kind"]): "오늘" | "서류" | "동네" | "내 정리" | "" =>
  kind === "한 장" ? "오늘" : kind === "내 정리" ? "내 정리" : kind === "동네" || kind === "업종 질문" || kind === "동네 확인" ? "동네" : ["서류", "전화", "점검", "점검 멈춤", "판례", "판례 확인", "판례 보류", "판례 없음"].includes(kind) ? "서류" : "";
