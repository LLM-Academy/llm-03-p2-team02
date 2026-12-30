"use client";
import { useEffect, useRef, useState } from "react";
import tableJson from "@/data/dong_table.json";
import checklist from "@/data/checklist.json";
import help from "@/data/help.json";
import stages from "@/data/stages.json";
import pkg from "@/package.json";
import { answerQuestion, check, holdReasons, homeUse, RULES_VERSION, stopReasons, type State, type Verdict } from "@/lib/rules";
import { canUseVisitors, recommend, type Priority, type Table } from "@/lib/recommend";
import { landUrl } from "@/lib/land";
import { isHomeZone, keepPast, STAGES, today, type Saved } from "@/lib/state";
import { ZONE_STAGE } from "@/lib/zone";
import industries from "@/data/industries.json";
import notice from "@/data/notice_p8.json";
import Mixups from "./Mixups";
import Terms from "./Terms";

const SHOW = process.env.NEXT_PUBLIC_SHOW_UNVERIFIED === "1";
const table = tableJson as unknown as Table & { meta: { sample?: boolean; school_year: number; school_radius_km: number } };
const MARK: Record<Verdict, string> = { "맞을 수 있음": "○", "맞지 않을 수 있음": "△", "확인 필요": "?", "확인 불가": "–" };
const PRIORITY: { value: Priority; label: string }[] = [
  { value: "few_competitors", label: "경쟁 점포가 적은 곳" },
  { value: "clustered", label: "같은 업종이 모여 있는 곳" },
  { value: "near", label: "단골이 따라올 수 있게 가까운 곳" },
  { value: "students", label: "주변에 학생이 많은 곳" },
  { value: "visitors", label: "오가는 사람이 많은 곳" },
];
const RECO_ERROR: Record<string, string> = {
  TOO_FEW_CANDIDATES: "이 거리 안에는 비교할 동네가 세 곳이 안 됩니다. 거리를 넓혀 보세요.",
  ZERO_STDDEV: "이 조건으로는 동네끼리 차이가 없습니다. 다른 조건을 골라 보세요.",
  ZERO_TOTAL_STORES: "점포 자료가 비어 있는 동네가 있어 계산하지 못했습니다.",
  VISIT_POP_UNAVAILABLE: "이 거리 안에는 오가는 사람 수를 모르는 동네가 있습니다. 거리를 5km 안으로 줄이거나 다른 조건을 골라 보세요.",
  UNKNOWN_INDUSTRY: "이 업종은 동네 자료에 없습니다. 다른 업종을 골라 보세요.",
};
// 업종마다 먼저 볼 조건은 합본 기획안 7장의 가설입니다. 인터뷰로 확인되지 않았습니다.
const suggest = (industry: string): Priority => (industry === "김밥/만두/분식" ? "students" : industry === "카페" ? "visitors" : "few_competitors");
const REQUEST = "안녕하세요. 구역 안에서 가게를 빌려 영업하고 있습니다. 이주와 보상 때 내야 하는 서류 목록과 제출 기한이 적힌 안내문을 받을 수 있을까요? 정비구역을 처음 지정할 때의 주민공람 공고일과 감정평가 일정도 알려 주시면 고맙겠습니다.";
type Tab = "점검" | "서류" | "동네";
const pct = (x: number) => (x * 100).toFixed(1) + "%";
const people = (x: number) => Math.round(x).toLocaleString() + "명";
const METRIC: Record<Priority, { name: string; order: string; show: (x: number) => string }> = {
  few_competitors: { name: "같은 업종 비중", order: "낮을수록", show: pct },
  clustered: { name: "같은 업종 비중", order: "높을수록", show: pct },
  near: { name: "중동5구역에서 거리", order: "가까울수록", show: (x) => x.toFixed(2) + "km" },
  students: { name: `${table.meta.school_radius_km}km 안 초·중·고 학생`, order: "많을수록", show: people },
  visitors: { name: "하루 평균 방문인구", order: "많을수록", show: people },
};

export default function Results({ s, head, put, back }: { s: Saved; head: React.RefObject<HTMLHeadingElement | null>; put: (p: Partial<Saved>) => void; back: (step: number) => void }) {
  const i = s.input;
  const stop = stopReasons(i, s.docType, s.zoneName);
  const [tab, setTab] = useState<Tab>("점검");
  const [industry, setIndustry] = useState(i.industry || "백반/한정식");
  const [maxKm, setMaxKm] = useState(5);
  const [priority, setPriority] = useState<Priority>(suggest(i.industry));
  const [extra, setExtra] = useState<string[]>([]);
  const [pick, setPick] = useState("");
  const [deposit, setDeposit] = useState("");
  const [rent, setRent] = useState("");
  const [q, setQ] = useState("");
  const [answer, setAnswer] = useState<{ q: string; state: State; text: string } | null>(null);
  const [copied, setCopied] = useState("");
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => setExtra([]), [maxKm, priority, industry]);

  const results = stop.length ? [] : check(i, SHOW);
  const hold = stop.length ? stop : holdReasons(i);
  const state: State = hold.length ? "HOLD" : "RESULT";
  const papers = [...new Set(s.docs.flatMap((d) => (d.papers ?? []).map((p) => p.name)))];
  const isSample = s.docs.some((d) => d.source === "예시");
  // 중동5는 관리처분계획인가가 보도됐으므로, 문서에 더 앞 단계가 적혀 있어도 지금 단계로 안내합니다. 보상 요건에는 쓰지 않습니다.
  const isHome = !isSample && isHomeZone(s.zoneName);
  const reported = isHome && STAGES.indexOf(s.stage) <= STAGES.indexOf(ZONE_STAGE.name);
  const stage = reported ? ZONE_STAGE.name : s.stage;
  const stageAt = STAGES.indexOf(stage);
  const guide = stages.guides.find((g) => g.stages.includes(stage));
  const moving = !!guide?.stages.includes("관리처분계획인가");
  const tip = industries.items.find((x) => x.small === i.industry)?.tip;
  const older = s.past.filter((x) => x.rules !== RULES_VERSION);

  // 규칙이 바뀐 뒤 다시 열어도 예전 결과를 볼 수 있게 버전과 함께 남깁니다.
  useEffect(() => {
    if (!results.length) return;
    const past = keepPast(s.past, { rules: RULES_VERSION, date: today(), noticeDate: i.noticeDate, sample: isSample, results: results.map((r) => ({ title: r.title, verdict: r.verdict ?? "조문 대조 전" })) });
    if (JSON.stringify(past) !== JSON.stringify(s.past)) put({ past });
  });

  let reco: ReturnType<typeof recommend> | null = null;
  let recoErr = "";
  try {
    reco = recommend(table, { industry, maxKm, priority });
  } catch (e) {
    recoErr = RECO_ERROR[(e as Error).message] ?? "계산하지 못했습니다. 조건을 바꿔 보세요.";
  }
  const mid = table.meta.categories.find((c) => c.sub_name === industry)?.mid_name ?? "";
  const home = table.dongs.find((d) => d.dong_code === table.meta.origin.dong_code)!;
  const ranked = reco ? [home, ...reco.results.map((r) => table.dongs.find((d) => d.dong_code === r.dong_code)!)] : [];
  const cols = [...ranked, ...table.dongs.filter((d) => extra.includes(d.dong_code) && !ranked.includes(d))];

  const spot = cols.slice(1).find((d) => d.dong_code === pick) ?? cols[1];
  const budget = [deposit && `보증금 ${Number(deposit).toLocaleString()}만 원 이하`, rent && `월세 ${Number(rent).toLocaleString()}만 원 이하`].filter(Boolean).join(", ");

  const from = s.docs.map((d) => ({ name: d.name, f: d.extraction.noticeDate })).find((x) => x.f.value === i.noticeDate);
  const noticePage = isSample ? " (시연용 가상 날짜)" : from?.f.page ? ` (${from.name}, ${from.f.page}쪽)` : "";
  const known = [["사업", i.projectType], ["구역", s.zoneName], ["사업 단계", s.stage], ["공람 공고일", i.noticeDate && i.noticeDate + noticePage], ["업종", i.industry], ["영업 시작일", i.startDate], ["사업자등록일", i.regDate]].filter(([, v]) => v);
  const unknown = [!i.noticeDate && !stop.length && "공람 공고일", !stage && !stop.length && "사업 단계", i.projectType === "모름" && "사업 종류", i.livesIn === "예" && !homeUse(i) && "살고 있는 곳이 주거로 인정되는지"].filter(Boolean) as string[];
  const groups = checklist.groups.filter((g) => !g.livesOnly || i.livesIn === "예");
  const items = [...papers.map((name) => "문서:" + name), ...groups.flatMap((g) => g.items.map((it) => g.when + "|" + it))];
  const packed = items.filter((id) => s.checked.includes(id)).length;
  const asks = results.filter((r) => r.verdict !== "맞을 수 있음").map((r) => r.ask);

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied("복사했습니다. 문자나 카카오톡에 붙여 넣으세요.");
    } catch {
      setCopied("복사하지 못했습니다. 글을 길게 눌러 복사해 주세요.");
    }
  }

  function print() {
    body.current?.querySelectorAll("details").forEach((d) => { d.open = true; });
    window.print();
  }

  function download() {
    const out = {
      state: answer?.state === "HOLD" ? "HOLD" : state,
      versions: { app: pkg.version, rules: RULES_VERSION, model: s.docs.find((d) => d.model)?.model ?? null },
      showUnverified: SHOW, input: i, zoneName: s.zoneName, stage: s.stage, docs: s.docs, edits: s.edits, reasons: hold,
      results: results.map(({ id, verdict, why, status }) => ({ id, verdict, why, status })), question: answer, recommendationState: reco ? "RESULT" : "ERROR", recommendation: reco ?? { error: recoErr },
      past: s.past, screenText: body.current?.innerText ?? "",
    };
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: "application/json" }));
    a.download = "점검결과.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  const now = !stop.length && (
    <>
      {stageAt >= 0 && (
        <p className="stage">{reported ? "보도에 따르면 지금" : "지금"} 단계는 <strong>{stage}</strong>입니다.{STAGES[stageAt + 1] && <> 보통 다음은 {STAGES[stageAt + 1]}입니다.</>} 일정은 조합에 확인하세요.</p>
      )}
      {isHome && <p className="notice">중동5구역 관리처분계획인가 고시일: <strong>2026년 12월 23일</strong> (보도 기준, 구청에 확인하세요). 보상 요건의 기준 날짜인 공람 공고일과는 다른 날짜입니다. <a href={ZONE_STAGE.source} target="_blank" rel="noreferrer">보도 보기</a></p>}
      {guide && (
        <section>
          <h2>이 단계에서 챙길 것</h2>
          <ul>{guide.items.map((g) => <li key={g.text}>{g.text} <small className="small">근거: {g.law}</small></li>)}</ul>
          <p className="small">{stages.checked}에 국가법령정보센터의 조문을 보고 쉽게 줄여 쓴 안내입니다. 법률 상담이 아니니 실제로 하기 전에 조합이나 상담 창구에 확인하세요.</p>
          {moving && <Mixups where="7. 결과: 관리처분계획인가·이주" input={i} />}
        </section>
      )}
    </>
  );

  return (
    <div ref={body}>
      <h1 ref={head} tabIndex={-1}>{stop.length ? <>보상 점검은 <i>여기서 멈춥니다</i></> : <>확인할 것을 <i>정리했습니다</i></>}</h1>
      {isSample && <p className="banner"><strong>시연용 가상 날짜로 연습한 결과입니다.</strong> 실제 구역의 날짜가 아니고, 중동5구역의 점검 결과도 아닙니다.</p>}

      <div className="tabs no-print" role="group" aria-label="볼 내용">
        {((stop.length ? ["점검", "동네"] : ["점검", "서류", "동네"]) as Tab[]).map((t) => <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>{{ 점검: "지금 할 일", 서류: "챙길 서류", 동네: "옮길 동네" }[t]}</button>)}
      </div>

      <div className="on-print" hidden={tab !== "점검"}>
          {moving && now}
          {hold.length > 0 && (
            <section className="hold" aria-labelledby="hold-h">
              <h2 id="hold-h">먼저 확인할 것이 있습니다</h2>
              <ul>{hold.map((r) => <li key={r}>{r}</li>)}</ul>
              {unknown.length > 0 && <><h3>아직 모르는 것</h3><p>{unknown.join(", ")}</p></>}
              <h3>물어볼 곳</h3>
              <p>우리 구역 조합 사무실, 구청의 정비사업 담당 부서</p>
              {stop.length > 0 && <button className="plain" onClick={() => { setTab("동네"); window.scrollTo(0, 0); head.current?.focus(); }}>옮길 동네는 비교해 볼 수 있습니다</button>}
            </section>
          )}
          {known.length > 0 && <section><h2>확인된 값</h2><dl>{known.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></section>}

          {!stop.length && (
            <>
              {!moving && now}
              {SHOW && results.some((r) => !r.verified) && <p className="banner"><strong>개발용 화면입니다.</strong> 법 조문 대조가 끝나지 않은 항목의 결과도 보입니다. 사장님에게 보여 주지 마세요.</p>}
              {results.some((r) => !r.verdict) && <p className="notice">"조문 대조 전" 항목은 담당자가 근거 법 조문을 원문과 직접 맞춰 보기 전이라 결과를 보여 드리지 않습니다. 준비 자료와 물어볼 말만 참고하세요.</p>}
              {["영업", "주거"].map((g) => {
                const list = results.filter((r) => r.group === g);
                return list.length > 0 && (
                  <section key={g}>
                    <h2>{g === "영업" ? "영업보상 요건" : "가게에서 사는 사장님의 주거 이전 요건"}</h2>
                    <ul className="checks">
                      {list.map((r) => (
                        <li key={r.id}>
                          <div className="check-h"><h3>{r.title}</h3>{r.verdict ? <span className="verdict"><i aria-hidden="true">{MARK[r.verdict]}</i>{r.verdict}</span> : <span className="verdict">조문 대조 전</span>}</div>
                          {r.why && <p>{r.why}</p>}
                          {r.id === "B03" && r.verdict === "확인 필요" && tip && <p>{tip}</p>}
                          <details open={!r.verdict}><summary>준비 자료와 물어볼 말</summary>
                            <p>준비 자료: {r.prep.join(", ")}</p><p>물어볼 말: “{r.ask}”</p>
                            <p className="small">{r.law && <>근거: {r.law}. </>}확인 상태: {r.status}</p>
                          </details>
                        </li>
                      ))}
                    </ul>
                    {g === "주거" && <p className="notice">영업보상과 주거이전비를 함께 받을 수 있는지는 조합에 확인하세요.</p>}
                  </section>
                );
              })}
              <p className="notice">요건을 하나씩 살펴본 것이고, 보상을 받을 수 있다는 뜻이 아닙니다. 결정은 조합과 구청이 합니다.</p>
              {asks.length > 0 && (
                <section>
                  <h2>조합과 구청에 물어볼 말</h2>
                  <ol className="asks">{asks.map((a) => <li key={a}>{a}</li>)}</ol>
                  <button className="plain no-print" onClick={() => copy(asks.map((a, k) => `${k + 1}. ${a}`).join("\n"))}>질문 모두 복사하기</button>
                  <p className="small" aria-live="polite">{copied}</p>
                </section>
              )}
              {s.edits.length > 0 && <details><summary>내가 고친 값 {s.edits.length}개</summary><ul>{s.edits.map((e) => <li key={e.field}>{e.from}에서 {e.to || "모름"}(으)로{e.reason && `. 이유: ${e.reason}`}</li>)}</ul></details>}
            </>
          )}

          {isHome && !stop.length && (
            <section>
              <h2>중동5 고시문 8쪽 쉬운 설명</h2>
              <p>{notice.easy} <small className="small">근거: {notice.law}</small></p>
              <p className="source"><span className="sr">문서 원문: </span><mark>{notice.quote}</mark><small>중동5 정비구역 지정 고시문(2022-05-25), 8쪽</small></p>
              <Terms text={notice.quote} />
              {notice.rows.filter((x) => !x.lives || i.livesIn === "예").map((x) => <details key={x.who}><summary>{x.who}</summary><p>{x.text}</p><p>물어볼 말: &ldquo;{x.ask}&rdquo;</p><p className="small">근거: {x.law}</p></details>)}
              <p className="small">팀이 미리 만든 설명이고, AI가 방금 읽은 결과가 아닙니다. 사람 확인 전입니다. 조례는 2025-10-01 시행본을 보았습니다. 쉬운 설명은 참고용이며, 원문이 기준입니다.</p>
            </section>
          )}

          {older.length > 0 && (
            <section>
              <h2>예전 규칙으로 점검한 결과</h2>
              <p className="small">위의 결과는 지금 규칙({RULES_VERSION})으로 다시 점검한 것입니다. 아래는 예전 결과이니 참고만 하세요.</p>
              {older.map((x) => <details key={x.rules}><summary>규칙 버전 {x.rules}, {x.date} 점검</summary><p>공람 공고일: {x.noticeDate || "모름"}{x.sample && " (시연용 가상 날짜)"}</p><ul>{x.results.map((y) => <li key={y.title}>{y.title}: {y.verdict}</li>)}</ul></details>)}
            </section>
          )}

          <section>
            <h2>상담할 수 있는 곳</h2>
            <ul>{help.contacts.map((c) => <li key={c.name}><a href={c.url} target="_blank" rel="noreferrer">{c.name}</a>: {c.what}{c.tel && <>, 전화 <a href={`tel:${c.tel}`}>{c.tel}</a> ({c.fee})</>}</li>)}</ul>
          </section>

          <section className="no-print">
            <h2>궁금한 점이 있나요?</h2>
            <form onSubmit={(e) => { e.preventDefault(); if (q.trim()) setAnswer({ q: q.trim(), ...answerQuestion(q) }); }}>
              <label className="sr" htmlFor="q">궁금한 점</label>
              <input id="q" type="text" maxLength={200} value={q} onChange={(e) => setQ(e.target.value)} placeholder="예: 보상금은 얼마나 나오나요?" />
              <button className="plain">어디에 물어볼지 보기</button>
            </form>
            <div aria-live="polite">{answer && <p className="notice">{answer.text}</p>}</div>
          </section>
      </div>

      {!stop.length && (
        <div className="on-print pack" hidden={tab !== "서류"}>
          {papers.length > 0 && (
            <section>
              <h2>올린 문서에 적힌 서류{isSample && " (가상 문서)"}</h2>
              <p className="small">이 목록이 아래 일반 목록보다 먼저입니다.</p>
              {papers.map((name) => { const id = "문서:" + name; return <label key={id} className="check"><input type="checkbox" checked={s.checked.includes(id)} onChange={(e) => put({ checked: e.target.checked ? [...s.checked, id] : s.checked.filter((x) => x !== id) })} /><span>{name}</span></label>; })}
            </section>
          )}
          <p className="banner"><strong>{papers.length ? "아래는 일반 목록의 초안입니다." : "초안입니다."}</strong> {checklist.note}</p>
          {groups.map((g) => (
            <section key={g.when}>
              <h2>{g.when}</h2>
              <p className="hint">쓰이는 곳: {g.use}</p>
              {g.items.map((it) => {
                const id = g.when + "|" + it;
                return <label key={id} className="check"><input type="checkbox" checked={s.checked.includes(id)} onChange={(e) => put({ checked: e.target.checked ? [...s.checked, id] : s.checked.filter((x) => x !== id) })} /><span>{it}</span></label>;
              })}
              <Mixups where={"7. 결과: " + g.when} input={i} />
            </section>
          ))}
          <section>
            <h2>조합에 안내문 요청하기</h2>
            <p>안내문을 못 받았다면 이 글을 조합에 보내세요. 받은 안내문의 목록이 위 목록보다 먼저입니다.</p>
            <p className="notice">{REQUEST}</p>
            <button className="plain no-print" onClick={() => copy(REQUEST)}>요청하는 글 복사하기</button>
            <p className="small" aria-live="polite">{copied}</p>
          </section>
          <p className="small">이 서비스는 서류를 대신 쓰거나 내지 않습니다.</p>
          <div className="folder no-print">
            {Array.from({ length: Math.min(packed, 6) }, (_, k) => <s key={k} aria-hidden="true" style={{ left: `${8 + k * 13}%`, rotate: `${((k * 7) % 11) - 5}deg` }} />)}
            <p role="status">나의 준비 파일 <strong>{packed}</strong> / {items.length}{packed === items.length && <em>모두 챙겼습니다</em>}</p>
          </div>
        </div>
      )}

      {tab === "동네" && (
        <div className="no-print">
          {s.zoneName && !isSample && !isHomeZone(s.zoneName) && <p className="banner"><strong>거리는 중동5구역에서 잰 값입니다.</strong> {s.zoneName}에 있는 가게라면 거리와 순서가 맞지 않습니다.</p>}
          {table.meta.sample && <p className="banner"><strong>동네 이름과 숫자는 모두 가상입니다.</strong> 실제 점포 자료를 넣기 전에 화면을 확인하는 용도입니다.</p>}
          <div className="field"><label className="label" htmlFor="ri">업종</label>
            <select id="ri" value={industry} onChange={(e) => { setIndustry(e.target.value); setPriority(suggest(e.target.value)); }}>{table.meta.categories.map((c) => <option key={c.sub_name}>{c.sub_name}</option>)}</select></div>
          <div className="field"><label className="label" htmlFor="rk">지금 가게에서 거리</label>
            <select id="rk" value={maxKm} onChange={(e) => setMaxKm(Number(e.target.value))}>{[2, 3, 5, 8].map((k) => <option key={k} value={k}>{k}km 안</option>)}</select></div>
          <div className="field"><label className="label" htmlFor="rp">가장 중요한 것</label>
            <select id="rp" value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>{PRIORITY.map((p) => <option key={p.value} value={p.value} disabled={p.value === "visitors" && !canUseVisitors(table, maxKm)}>{p.label}{p.value === "visitors" && !canUseVisitors(table, maxKm) ? " (이 거리에는 자료 없음)" : ""}</option>)}</select>
            {suggest(industry) === "students" && <p className="small">분식은 학생 손님이 중요할 수 있어 학교 조건을 먼저 제안합니다. 팀의 짐작이니 바꿔도 됩니다.</p>}
            {suggest(industry) === "visitors" && <p className="small">카페는 오가는 사람이 중요할 수 있어 이 조건을 먼저 제안합니다. 팀의 짐작이니 바꿔도 됩니다.</p>}</div>

          <div aria-live="polite">{recoErr && <p className="error">{recoErr}</p>}{reco && <p className="sr">고른 순서: {reco.results.map((r) => r.dong_name).join(", ")}</p>}</div>
          {reco && (
            <>
              <h2>고른 조건에 가까운 순서</h2>
              <p className="hint">{METRIC[priority].name}: {METRIC[priority].order} 앞에 나옵니다. 거리도 함께 봅니다.</p>
              <ol className="ranks">
                {reco.results.map((r) => {
                  const m = METRIC[priority], v = r.reason.priority_value, avg = r.reason.candidates_mean;
                  const top = Math.max(avg, ...reco!.results.map((x) => x.reason.priority_value));
                  return (
                    <li key={r.dong_code}>
                      <div className="rank-head"><span className="rank-no">{r.rank}<span className="sr">순위</span></span><h3>{r.dong_name}<small>{r.gu}</small></h3></div>
                      <p className="rank-main"><span>{m.name}</span><strong>{m.show(v)}</strong></p>
                      <div className="bar" aria-hidden="true"><i style={{ width: `${(v / top) * 100}%` }} /><b style={{ left: `${(avg / top) * 100}%` }} /></div>
                      <p className="small">세로선은 비교한 {reco!.candidates_count}개 동의 평균 {m.show(avg)}입니다.</p>
                      <dl className="facts">
                        {priority !== "near" && <div><dt>거리</dt><dd>{r.metrics.dist_km}km</dd></div>}
                        <div><dt>같은 업종</dt><dd>{r.metrics.same_count}곳</dd></div>
                        {priority !== "few_competitors" && priority !== "clustered" && <div><dt>전체 점포 중</dt><dd>{pct(r.metrics.same_share)}</dd></div>}
                        {(priority === "few_competitors" || priority === "clustered") && <div><dt>전체 점포</dt><dd>{r.metrics.total_stores.toLocaleString()}곳</dd></div>}
                      </dl>
                      {r.widened_to_mid && <p className="small">같은 업종이 5곳이 안 됩니다. {r.mid_name} 전체로 넓히면 {r.mid_count}곳입니다.</p>}
                      {r.redev_overlap && <p className="error">이 동네에도 재개발 구역이 있습니다: {r.redev_names.join(", ")}</p>}
                      <p className="small">조건 점수 {r.t_score.toFixed(1)} (평균이 50)</p>
                    </li>
                  );
                })}
              </ol>
              <h2>나란히 비교</h2>
              <div className="scroll" tabIndex={0} role="region" aria-label="동네 비교표">
                <table>
                  <thead><tr><th scope="col">항목</th>{cols.map((d, k) => <th scope="col" key={d.dong_code}>{d.dong_name}{k === 0 && <small>지금 동네</small>}</th>)}</tr></thead>
                  <tbody>
                    <tr><th scope="row">거리</th>{cols.map((d) => <td key={d.dong_code}>{d.dist_km}km</td>)}</tr>
                    <tr><th scope="row">같은 업종</th>{cols.map((d) => <td key={d.dong_code}>{d.sub_counts[industry] ?? 0}곳</td>)}</tr>
                    <tr><th scope="row">같은 업종 비중</th>{cols.map((d) => <td key={d.dong_code}>{pct((d.sub_counts[industry] ?? 0) / d.total_stores)}</td>)}</tr>
                    <tr><th scope="row">{mid} 전체</th>{cols.map((d) => <td key={d.dong_code}>{d.mid_counts[mid] ?? 0}곳</td>)}</tr>
                    <tr><th scope="row">전체 점포</th>{cols.map((d) => <td key={d.dong_code}>{d.total_stores.toLocaleString()}곳</td>)}</tr>
                    <tr><th scope="row">{table.meta.school_radius_km}km 안 학교</th>{cols.map((d) => <td key={d.dong_code}>{d.schools.count}곳</td>)}</tr>
                    <tr><th scope="row">{table.meta.school_radius_km}km 안 학생</th>{cols.map((d) => <td key={d.dong_code}>{d.schools.students.toLocaleString()}명</td>)}</tr>
                    <tr><th scope="row">하루 방문인구</th>{cols.map((d) => <td key={d.dong_code}>{d.visit_pop === null ? "모름" : Math.round(d.visit_pop).toLocaleString() + "명"}</td>)}</tr>
                    <tr><th scope="row">재개발 구역</th>{cols.map((d) => <td key={d.dong_code}>{d.redev_overlap === null ? "미확인" : d.redev_overlap ? "있음" : "없음"}</td>)}</tr>
                  </tbody>
                </table>
              </div>
              <p className="small">학교와 가까운 곳에는 열 수 없는 업종이 있을 수 있습니다. 계약하기 전에 교육지원청에 확인하세요.</p>
              <div className="field"><label className="label" htmlFor="ex">생각해 둔 동네 넣어 보기 (세 곳까지)</label>
                <select id="ex" value="" disabled={extra.length >= 3} onChange={(e) => setExtra([...extra, e.target.value])}><option value="">고르기</option>{table.dongs.filter((d) => d.dong_code !== home.dong_code && !cols.includes(d)).map((d) => <option key={d.dong_code} value={d.dong_code}>{d.gu} {d.dong_name}</option>)}</select>
                <p className="small" aria-live="polite">{extra.length > 0 && `위 비교표 오른쪽에 ${extra.length}곳을 넣었습니다.`}</p>
                {extra.length > 0 && <button className="plain" onClick={() => setExtra([])}>넣은 동네 빼기</button>}</div>
              <section>
                <h2>상가 매물 보기</h2>
                <div className="field"><label className="label" htmlFor="ld">매물을 볼 동네</label>
                  <select id="ld" value={spot.dong_code} onChange={(e) => setPick(e.target.value)}>{cols.slice(1).map((d) => <option key={d.dong_code} value={d.dong_code}>{d.gu} {d.dong_name}</option>)}</select></div>
                <div className="field"><label className="label" htmlFor="dp">보증금 한도 (만 원)</label>
                  <input id="dp" type="text" inputMode="numeric" maxLength={7} value={deposit} onChange={(e) => setDeposit(e.target.value.replace(/\D/g, ""))} placeholder="예: 3000" /></div>
                <div className="field"><label className="label" htmlFor="rt">월세 한도 (만 원)</label>
                  <input id="rt" type="text" inputMode="numeric" maxLength={5} value={rent} onChange={(e) => setRent(e.target.value.replace(/\D/g, ""))} placeholder="예: 150" /></div>
                {spot.redev_overlap && <p className="error">이 동네에도 재개발 구역이 있습니다: {spot.redev_names.join(", ")}. 가게 주소가 구역 안인지 먼저 확인하세요.</p>}
                <p aria-live="polite">상가와 월세는 맞춰 두었습니다. {budget ? <>열린 지도에서 &ldquo;가격&rdquo;을 눌러 <strong>{budget}</strong>로 맞춰 보세요.</> : "예산을 적으면 지도에서 맞출 조건을 알려 드립니다."}</p>
                <p><a className="primary" href={landUrl(spot.lat, spot.lng)} target="_blank" rel="noreferrer">네이버부동산에서 {spot.dong_name} 매물 보기 (새 창)</a></p>
                <p className="small">매물 정보는 네이버부동산에서 제공합니다. 이미 나간 매물일 수 있으니 중개사에게 확인하세요.</p>
              </section>
            </>
          )}
          <p className="notice">이 순서는 고른 조건에 가까운 정도일 뿐이고 매출이나 성공을 뜻하지 않습니다. 임대료와 매출은 순위에 들어 있지 않습니다. 꼭 직접 가 보고 정하세요. 자료: 소상공인시장진흥공단 상가(상권)정보, {table.meta.store_data_asof} 기준. 거리는 중동5구역 가운데에서 그 동네 점포들의 가운데까지 직선으로 쟀습니다. 방문인구: 부산광역시 일평균 생활인구수(통신사 자료), {table.meta.visit_pop_asof} 기준. 해운대구와 수영구만 있습니다. 학교 자료: 한국교육학술정보원 학교알리미, {table.meta.school_year}년 공시. 동네 가운데에서 직선 {table.meta.school_radius_km}km 안을 센 값이라 같은 학교가 여러 동네에 들어갈 수 있습니다. 재개발 구역은 대표 번지가 있는 동네 기준이라 실제 경계와 다를 수 있습니다.</p>
        </div>
      )}

      <nav className="nav no-print"><button className="plain" onClick={() => back(1)}>답 고치기</button><button className="plain" onClick={print}>점검 결과와 서류 목록 인쇄하기</button></nav>
      <p className="small no-print">맨 위의 단계 이름을 누르면 그 화면으로 바로 갑니다.</p>
      <p className="small">규칙 버전 {RULES_VERSION}. <button className="link no-print" onClick={download}>시험용 결과 파일 받기</button></p>
    </div>
  );
}
