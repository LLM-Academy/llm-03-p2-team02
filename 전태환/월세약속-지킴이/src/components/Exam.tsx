"use client";
import { useMemo, useRef, useState } from "react";
import { readChat, trim } from "@/pipeline/1-read";
import { findByRule } from "@/pipeline/2-find";
import { check } from "@/pipeline/3-check";
import type { Think } from "@/pipeline/run";
import { CASES, type Case } from "../../test/cases";
import { BASE, HOST, mark } from "../../test/mark";

type R = ReturnType<typeof mark> | "fail";
const read = (c: Case) => readChat(c.chat, c.day ?? "2026-03-10");
/** 시험 화면: 정답을 아는 가상 카톡으로 규칙과 AI를 똑같이 채점한다. */
export function Exam({ think, demo, onBack }: { think: Think | null; demo?: boolean; onBack: () => void }) {
  const [ai, setAi] = useState<Record<number, R>>({}), [now, setNow] = useState(""), stop = useRef(false);
  const rule = useMemo(() => Object.fromEntries(CASES.map((c) => { const m = read(c); return [c.n, mark(c, check(findByRule(m, HOST), null, m, BASE, HOST).changes)]; })), []);
  const hard = CASES.filter((c) => c.n > 40), easy = CASES.filter((c) => c.n <= 40), score = (l: Case[], r: Record<number, R>) => l.filter((c) => { const x = r[c.n]; return x && x !== "fail" && x.ok; }).length;
  const did = (l: Case[]) => l.filter((c) => ai[c.n]).length;
  async function go(list: Case[]) {
    stop.current = false; let bad = 0;
    for (const [i, c] of list.entries()) {
      if (stop.current) break; setNow(`${list.length}개 중 ${i + 1}번째 읽는 중`); const m = trim(read(c)); let r: R = "fail";
      try { const f = m.length ? await think!(m, HOST).catch(() => think!(m, HOST)) : []; if (f) { r = mark(c, check(f, null, m, BASE, HOST).changes); bad = 0; } else bad++; } catch { bad++; }
      setAi((x) => ({ ...x, [c.n]: r })); if (bad >= 2) { setNow("AI가 두 번 이어서 답하지 않아 멈췄어요. 잠시 뒤 다시 해주세요."); return; }
      if (!demo) await new Promise((s) => setTimeout(s, 7000));
    }
    setNow("");
  }
  const row = (t: string, l: Case[], first: string) => <tr><th scope="row">{t}</th><td>{score(l, rule)}/{l.length}</td><td>{did(l) ? `${score(l, ai)}/${did(l)}` : first}</td></tr>;
  const cell = (r?: R) => (!r ? "" : r === "fail" ? "답 없음" : r.ok ? "맞음" : r.extra ? "잘못 찾음" : "놓침");
  return <main className="wrap"><section className="narrow"><h1>얼마나 정확한가요?</h1><p className="lead">정답을 정해 둔 가상 카톡 60개로 재요. 월세, 보증금, 끝나는 날을 하나라도 더 찾거나 덜 찾으면 틀린 것으로 세요.</p>
    <table className="score"><thead><tr><th scope="col">문제</th><th scope="col">낱말 규칙</th><th scope="col">AI</th></tr></thead><tbody>{row("분명하게 말한 카톡", easy, "40/40")}{row("돌려 말한 카톡", hard, "17/20")}</tbody></table>{!Object.keys(ai).length && <p className="hint">AI 점수는 2026년 12월 30일에 Claude로 처음 잰 값이에요. 다시 재면 조금 달라질 수 있어요.</p>}
    <p className="warnbox">카톡은 모두 만든 사람이 지어냈어요. 규칙을 만든 사람과 문제를 낸 사람이 같아서 실제보다 점수가 높게 나올 수 있어요.</p>
    {think ? <><div className="acts2"><button className="btn pri" disabled={!!now && !now.startsWith("AI가")} onClick={() => go(hard)}>돌려 말한 20개를 AI로 시험하기</button><button className="btn" disabled={!!now && !now.startsWith("AI가")} onClick={() => go(easy)}>나머지 40개도 시험하기</button></div><p className="hint">{demo ? "누르는 사람의 Claude 사용량을 써요. " : "Groq 무료 한도에 맞춰 7초에 하나씩 해요. "}{now && <b role="status">{now} </b>}{now && !now.startsWith("AI가") && <button className="link" onClick={() => { stop.current = true; }}>멈추기</button>}</p></> : <p className="hint">AI를 연결하면 여기서 바로 시험할 수 있어요.</p>}
    <h2 className="mt">돌려 말한 카톡 20개</h2><ul className="exam">{hard.map((c) => <li key={c.n}><p>{c.note}</p><details><summary>대화 보기</summary><pre>{c.chat}</pre></details><span className={rule[c.n].ok ? "g" : "x"}>규칙 {cell(rule[c.n])}</span>{ai[c.n] && <span className={ai[c.n] !== "fail" && (ai[c.n] as { ok: boolean }).ok ? "g" : "x"}>AI {cell(ai[c.n])}</span>}</li>)}</ul>
    <button className="btn wide" onClick={onBack}>돌아가기</button></section></main>;
}
