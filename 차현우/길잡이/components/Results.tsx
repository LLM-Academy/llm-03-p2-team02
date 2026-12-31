"use client";
import { useRef, useState } from "react";
import checklist from "@/data/checklist.json";
import help from "@/data/help.json";
import pkg from "@/package.json";
import stages from "@/data/stages.json";
import { answerQuestion, RULES_VERSION, type State } from "@/lib/rules";
import { outcome, SHOW } from "@/lib/flow";
import { gather, isDemo, STAGES, today, type Saved } from "@/lib/state";
import { ZONE_STAGE } from "@/lib/zone";
import industries from "@/data/industries.json";
import notice from "@/data/notice_p8.json";
import Mixups from "./Mixups";
import { Links, Living, REQUEST } from "./ui";
import Terms from "./Terms";
import { MARK } from "./Found";
import { run, type MoveState } from "./Move";

type Tab = "점검" | "서류";
export default function Results({ s, put, back, move }: { s: Saved; put: (p: Partial<Saved>) => void; back: () => void; move: MoveState }) {
  const i = s.input;
  const { stop, results, hold, isSample, isHome, reported, stage, guide, moving, papers, asks, items } = outcome(s);
  const [tab, setTab] = useState<Tab>("점검");
  const [q, setQ] = useState("");
  const [answer, setAnswer] = useState<{ q: string; state: State; text: string } | null>(null);
  const [copied, setCopied] = useState("");
  const body = useRef<HTMLDivElement>(null);
  const state: State = hold.length ? "HOLD" : "RESULT";
  const stageAt = STAGES.indexOf(stage);
  const older = s.past.filter((x) => x.rules !== RULES_VERSION);
  const tip = industries.items.find((x) => x.small === i.industry)?.tip;
  const unknown = [!i.noticeDate && !stop.length && "공람 공고일", !stage && !stop.length && "사업 단계", i.projectType === "모름" && "사업 종류"].filter(Boolean) as string[];
  const packed = items.filter((id) => s.checked.includes(id)).length;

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
    const { reco, error: recoErr } = run(move);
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
        <p className="stage">{reported ? "고시문에 따르면 지금" : "지금"} 단계는 <strong>{stage}</strong>입니다.{STAGES[stageAt + 1] && <> 보통 다음은 {STAGES[stageAt + 1]}입니다.</>} 일정은 조합에 확인하세요.</p>
      )}
      {isHome && <p className="notice">중동5구역 관리처분계획인가 고시일: <strong>2026년 12월 23일</strong> (<a href={ZONE_STAGE.source} target="_blank" rel="noreferrer">{ZONE_STAGE.notice} 원문 보기, 새 창</a>). 보상 요건의 기준 날짜인 공람 공고일과는 다른 날짜입니다.</p>}
      {isHome && <p className="notice"><strong>조합은 2026년 10월에 보상계획을 두 차례 공개했습니다</strong>(조합 공고 제2026-11호 10월 7일~22일, 제2026-12호 10월 21일~11월 5일). 공고문에 영업권이 적혀 있지만, 세입자의 영업권이 모두 들어가는지는 분명하지 않습니다. 내 가게가 들어 있는지 조합에 물어보세요. 협의와 지급이 끝났는지는 확인하지 못했습니다.</p>}
      {guide && (
        <section>
          <h2>이 단계에서 챙길 것</h2>
          <ul>{guide.items.map((g) => <li key={g.text}>{g.text} <small className="small">근거: {g.law}<Links list={g.links} /></small></li>)}</ul>
          <p className="small">{stages.checked}에 국가법령정보센터의 조문을 보고 쉽게 줄여 쓴 안내입니다. 법률 상담이 아니니 실제로 하기 전에 조합이나 상담 창구에 확인하세요.</p>
          {moving && <Mixups where="7. 결과: 관리처분계획인가·이주" input={i} />}
        </section>
      )}
    </>
  );

  return (
    <div ref={body}>
      <h1 tabIndex={-1}>{stop.length ? <>보상 점검은 <i>여기서 멈춥니다</i></> : <>확인할 것을 <i>정리했습니다</i></>}</h1>
      {isSample && <p className="banner"><strong>시연용 가상 날짜로 연습한 결과입니다.</strong> 실제 구역의 날짜가 아니고, 중동5구역의 점검 결과도 아닙니다.</p>}

      {isDemo() && !isSample && <p className="banner"><strong>시연용 가상 가게의 점검 결과입니다.</strong> 가게의 업종과 날짜는 미리 채운 값이고, 실제 사장님의 정보가 아닙니다.</p>}

      <div className="tabs no-print" role="group" aria-label="볼 내용">
        {((stop.length ? ["점검"] : ["점검", "서류"]) as Tab[]).map((t) => <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>{{ 점검: "지금 할 일", 서류: "챙길 서류" }[t]}</button>)}
      </div>

      <div className="on-print" hidden={tab !== "점검"}>
          <section className="sheet" aria-labelledby="all-h"><h2 id="all-h">한 장으로 모은 내 답</h2><dl>{gather(s).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></section>
          {moving && now}
          {hold.length > 0 && (
            <section className="hold" aria-labelledby="hold-h">
              <h2 id="hold-h">먼저 확인할 것이 있습니다</h2>
              <ul>{hold.map((r) => <li key={r}>{r}</li>)}</ul>
              {unknown.length > 0 && <><h3>아직 모르는 것</h3><p>{unknown.join(", ")}</p></>}
              <h3>물어볼 곳</h3>
              <p>우리 구역 조합 사무실, 구청의 정비사업 담당 부서</p>
            </section>
          )}

          {!stop.length && (
            <>
              {!moving && now}
              {SHOW && results.some((r) => !r.verified) && <p className="banner"><strong>개발용 화면입니다.</strong> 법 조문 대조가 끝나지 않은 항목의 결과도 보입니다. 사장님에게 보여 주지 마세요.</p>}
              {results.some((r) => !r.verdict) && <p className="notice">"조문 대조 전" 항목은 담당자가 근거 법 조문을 원문과 직접 맞춰 보기 전이라 결과를 보여 드리지 않습니다. 준비 자료와 물어볼 말만 참고하세요.</p>}
              <section>
                <h2>영업보상 요건</h2>
                <ul className="checks">
                  {results.map((r) => (
                    <li key={r.id}>
                      <div className="check-h"><h3>{r.title}</h3>{r.verdict ? <span className="verdict"><i aria-hidden="true">{MARK[r.verdict]}</i>{r.verdict}</span> : <span className="verdict">조문 대조 전</span>}</div>
                      {r.why && <p>{r.why}</p>}
                      {r.id === "B03" && r.verdict === "확인 필요" && tip && <p>{tip}</p>}
                      <details open={!r.verdict}><summary>준비 자료와 물어볼 말</summary>
                        <p>준비 자료: {r.prep.join(", ")}</p><p>물어볼 말: “{r.ask}”</p>
                        <p className="small">{r.law && <>근거: {r.law}.<Links list={r.links} /> </>}확인 상태: {r.status}</p>
                      </details>
                    </li>
                  ))}
                </ul>
              </section>
              <Living />
              <p className="notice">요건을 하나씩 살펴본 것이고, 보상을 받을 수 있다는 뜻이 아닙니다. 먼저 조합과 협의하고, 협의가 안 되면 토지수용위원회가 정합니다. 그 결정도 다툴 수 있습니다.</p>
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
              {notice.rows.map((x) => <details key={x.who}><summary>{x.who}</summary><p>{x.text}</p><p>물어볼 말: &ldquo;{x.ask}&rdquo;</p><p className="small">근거: {x.law}</p></details>)}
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
          {checklist.groups.map((g) => (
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

      <nav className="nav no-print"><button className="plain" onClick={back}>답 고치기</button><button className="plain" onClick={print}>점검 결과와 서류 목록 인쇄하기</button></nav>
      <p className="small">규칙 버전 {RULES_VERSION}. <button className="link no-print" onClick={download}>시험용 결과 파일 받기</button></p>
    </div>
  );
}
