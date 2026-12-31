"use client";
import { useState } from "react";
import checklist from "@/data/checklist.json";
import help from "@/data/help.json";
import industries from "@/data/industries.json";
import { answerQuestion, type Result } from "@/lib/rules";
import { SHOW, type outcome } from "@/lib/flow";
import type { Saved } from "@/lib/state";
import { Alt, Btn, copyText, Go, Links, Living, Screen } from "./ui";

/** 점검 결과에 기대는 화면들. 답이 비어 있으면 열지 않습니다. */
export const RESULT_SCREENS = ["warn", "todo", "asks", "verdicts", "verdict", "docs", "getdoc", "why", "overview", "report"];
export type Nav = { s: Saved; put: (p: Partial<Saved>) => void; go: (screen: string) => void; back: () => void; o: ReturnType<typeof outcome> };

/** 화면에 보여 줄 말(규칙표 v1.7). 결론은 두 가지로만 보이고, 자세한 이유는 why에 적습니다. */
export const mark = (v: string) => (v === "맞을 수 있음" ? "○" : "?");
export const shown = (v: string | null) => (!v || v === "조문 대조 전" ? "조문 대조 전" : v === "맞을 수 있음" ? "확인됨" : "더 알아볼 것");
export const DISCLAIMER = "\"확인됨\"은 그 조건을 확인했다는 뜻입니다. 요건을 하나씩 살펴본 것이고, 보상을 받을 수 있다는 뜻이 아닙니다. 먼저 조합과 협의하고, 협의가 안 되면 토지수용위원회가 정합니다. 그 결정도 다툴 수 있습니다.";
const label = (id: string) => id.slice(id.indexOf(id.startsWith("문서:") ? ":" : "|") + 1);

const Contacts = () => <ul>{help.contacts.map((c) => <li key={c.name}><a href={c.url} target="_blank" rel="noreferrer">{c.name}</a>: {c.what}{c.tel && <>, 전화 <a href={`tel:${c.tel}`}>{c.tel}</a> ({c.fee})</>}</li>)}</ul>;

export default function Found({ id, nav, wipe }: { id: string; nav: Nav; wipe: () => void }) {
  const { s, put, go, back, o } = nav;
  const i = s.input;
  const [step, setStep] = useKept("todo");
  const [doc, setDoc] = useKept("doc");
  const [picked, setPicked] = useKept("rule");
  const [copied, setCopied] = useState("");
  const [q, setQ] = useState("");
  const [answer, setAnswer] = useState("");

  const unsure = o.hold.length > 0 && <p className="banner">{o.hold.join(" ")}</p>;
  const docs = [...o.papers.map((n) => "문서:" + n), // 올린 문서에 같은 이름이 있으면 두 번 묻지 않습니다.
  ...checklist.groups[0].items.filter((it) => !o.papers.includes(it)).map((it) => checklist.groups[0].when + "|" + it)];
  const rule: Result | undefined = o.results[picked] ?? o.results[0];
  const copy = async (text: string) => setCopied(await copyText(text));
  const check = (item: string, on: boolean) => put({ checked: on ? [...new Set([...s.checked, item])] : s.checked.filter((x) => x !== item) });
  const firstOpen = o.results.findIndex((r) => r.verdict !== "맞을 수 있음");
  const openRule = () => { setPicked(Math.max(0, firstOpen)); go("verdict"); };

  const todos: { title: string; text?: string; law?: string; links?: { name: string; url: string }[]; act: [string, () => void] }[] = [
    ...(o.asks.length ? [{ title: "조합에 물어보세요", text: o.asks[0], act: ["물어볼 말 보기", () => go("asks")] as [string, () => void] }] : []),
    { title: "서류를 챙기세요", text: "무엇이 있는지 한 장씩 확인해요.", act: ["서류 확인하기", () => { setDoc(0); go("docs"); }] },
    ...(o.guide?.items ?? []).map((g) => ({ title: "이 단계에서 챙길 것", text: g.text, law: g.law, links: "links" in g ? g.links : undefined, act: ["보상 요건 보기", () => go("verdicts")] as [string, () => void] })),
  ];

  if (id === "ask") return (
    <Screen title="궁금한 점이 있나요?" lead="AI가 답하지 않아요. 어디에 물어볼지 알려 드려요."
      acts={<Btn onClick={back}>닫기</Btn>} links={<Go onClick={wipe}>기록 지우기</Go>}>
      <form onSubmit={(e) => { e.preventDefault(); if (q.trim()) setAnswer(answerQuestion(q).text); }}>
        <label className="sr" htmlFor="q">궁금한 점</label>
        <input id="q" type="text" maxLength={200} value={q} onChange={(e) => setQ(e.target.value)} placeholder="예: 보상금은 얼마나 나오나요?" />
        <button className="plain">어디에 물어볼지 보기</button>
      </form>
      <div aria-live="polite">{answer && <p className="notice">{answer}</p>}</div>
      <h2>상담할 수 있는 곳</h2>
      <Contacts />
      <h2>자주 하는 오해</h2>
      {help.myths.map((m) => <details key={m.wrong}><summary>&ldquo;{m.wrong}&rdquo;</summary><p>{m.right}</p><p className="small">근거: {m.law}. 사람이 원문과 다시 맞춰 보기 전입니다.</p></details>)}
    </Screen>
  );

  if (id === "stop") return (
    <Screen warn tag="잠깐만요" title="보상 점검은 여기서 멈춰요"
      acts={<><Btn onClick={() => go("find")}>옮길 동네 찾기</Btn><Alt onClick={back}>답 고치기</Alt></>}
      links={<Go onClick={() => go("report")}>정리한 내용 보기</Go>}>
      <ul>{o.stop.map((r) => <li key={r}>{r}</li>)}</ul>
      <h2>물어볼 곳</h2>
      <p>우리 구역 조합 사무실, 구청의 정비사업 담당 부서</p>
      <Contacts />
      <Living />
    </Screen>
  );

  if (id === "warn") return (
    <Screen warn tag="잠깐만요" title="가게를 비우기 전에 보상이 끝났는지 확인하세요"
      lead="관리처분계획인가가 고시되면 원칙적으로 건물을 쓸 수 없어요. 다만 법에 따른 손실보상이 끝나지 않은 경우는 예외예요."
      acts={<Btn onClick={() => go("todo")}>알겠어요</Btn>}>
      <p className="small">근거: 도시정비법 제81조 제1항. 쉽게 줄여 쓴 안내이니 실제로 하기 전에 조합이나 상담 창구에 확인하세요.</p>
    </Screen>
  );

  if (id === "todo") {
    const n = Math.min(step, todos.length - 1), t = todos[n];
    return (
      <Screen tag={`할 일 ${todos.length}개 중 ${n + 1}번째`} title={t.title} lead={t.text}
        acts={<><Btn onClick={t.act[1]}>{t.act[0]}</Btn><Alt onClick={() => (n + 1 < todos.length ? setStep(n + 1) : go("verdicts"))}>했어요. 다음</Alt></>}
        links={<><Go onClick={() => go("report")}>전체 보기</Go>{n > 0 && <Go onClick={() => setStep(n - 1)}>앞의 할 일</Go>}</>}>
        {t.law && <p className="small">근거: {t.law}<Links list={t.links} /></p>}
        <div className="dots" aria-hidden="true">{todos.map((_, k) => <i key={k} data-on={k <= n ? "" : undefined} />)}</div>
        {unsure}
      </Screen>
    );
  }

  if (id === "asks") return (
    <Screen title="이렇게 물어보세요" acts={<><Btn onClick={() => copy(o.asks.map((a, k) => `${k + 1}. ${a}`).join("\n"))}>모두 복사하기</Btn><Alt onClick={back}>물어봤어요</Alt></>}>
      <ol className="asks">{o.asks.map((a) => <li key={a}>{a}</li>)}</ol>
      <p className="small" aria-live="polite">{copied}</p>
    </Screen>
  );

  if (id === "verdicts") return (
    <Screen title="보상 요건을 살펴봤어요"
      acts={<><Btn onClick={openRule}>{firstOpen < 0 ? "요건 자세히 보기" : "확인할 것 보기"}</Btn><Alt onClick={() => go("find")}>옮길 동네 찾기</Alt></>}
      links={<><Go onClick={back}>이전으로</Go><Go onClick={() => go("report")}>전체 보기</Go></>}>
      {unsure}
      {SHOW && o.results.some((r) => !r.verified) && <p className="banner"><strong>개발용 화면입니다.</strong> 법 조문 대조가 끝나지 않은 항목의 결과도 보입니다. 사장님에게 보여 주지 마세요.</p>}
      <ul className="rows">{o.results.map((r, k) => <li key={r.id}><button className="row" onClick={() => { setPicked(k); go("verdict"); }}><span>{r.title}</span><strong className={r.verdict === "맞을 수 있음" ? undefined : "no"}>{r.verdict && <i aria-hidden="true">{mark(r.verdict)}</i>} {shown(r.verdict)} ›</strong></button></li>)}</ul>
      <p className="small">{DISCLAIMER}</p>
      <Living />
    </Screen>
  );

  if (id === "verdict" && rule) return (
    <Screen tag={shown(rule.verdict)} title={rule.title} lead={rule.why || undefined}
      acts={<><Btn onClick={() => { setDoc(0); go("docs"); }}>서류 챙기기</Btn><Alt onClick={() => copy(rule.ask)}>물어볼 말 복사하기</Alt></>}
      links={<Go onClick={back}>다른 요건 보기</Go>}>
      {rule.id === "B03" && rule.verdict === "확인 필요" && <p>{industries.items.find((x) => x.small === i.industry)?.tip}</p>}
      <p className="notice">준비할 것: {rule.prep.join(", ")}</p>
      <p className="notice">물어볼 말: &ldquo;{rule.ask}&rdquo;</p>
      <p className="small">{rule.law && <>근거: {rule.law}.<Links list={rule.links} /> </>}확인 상태: {rule.status}</p>
      <p className="small" aria-live="polite">{copied}</p>
    </Screen>
  );

  const n = Math.min(doc, docs.length - 1), item = docs[n];
  const nextDoc = () => (n + 1 < docs.length ? (setDoc(n + 1), id === "getdoc" && back()) : go("overview"));

  if (id === "docs") return (
    <Screen tag={`서류 ${docs.length}개 중 ${n + 1}번째`} title={<>{label(item)}, 있나요?</>}
      acts={<><Alt onClick={() => { check(item, true); nextDoc(); }}>있어요</Alt><Alt onClick={() => { check(item, false); if (item.includes("건축물대장")) go("getdoc"); else nextDoc(); }}>없어요</Alt></>}
      links={<><Go onClick={nextDoc}>잘 모르겠어요</Go><Go onClick={() => go("why")}>왜 필요해요?</Go></>}>
      <p className="small">{checklist.note}</p>
    </Screen>
  );

  if (id === "getdoc") return (
    <Screen title="건축물대장은 정부24에서 볼 수 있어요" lead="구청에서도 확인할 수 있어요."
      acts={<><a className="primary" href="https://www.gov.kr" target="_blank" rel="noreferrer">정부24 열기 (새 창)</a><Alt onClick={() => { check(item, true); nextDoc(); }}>챙겼어요</Alt></>}
      links={<Go onClick={nextDoc}>나중에 할게요</Go>} />
  );

  if (id === "why") return (
    <Screen tag="왜 필요해요?" title="공람 공고일 전부터 장사했는지 봐요" acts={<Btn onClick={back}>알겠어요</Btn>}>
      <p className="notice">우리 구역의 공람 공고일: <strong>{i.noticeDate || "아직 몰라요"}</strong></p>
      <p>그 전부터 적법한 장소에서 계속 장사했다는 것을 서류로 보여 줘야 해요.</p>
      <p className="small">근거: 토지보상법 시행규칙 제45조. 사람 확인 전입니다.</p>
    </Screen>
  );

  if (id === "overview") {
    const have = docs.filter((d) => s.checked.includes(d)).length;
    const next = docs.find((d) => !s.checked.includes(d));
    return (
      <Screen title={`${docs.length}개 중 ${have}개를 챙겼어요`} lead={next ? `다음: ${label(next)}` : "이 단계의 서류를 모두 챙겼어요."}
        acts={<><Btn onClick={() => go("verdicts")}>보상 요건 보기</Btn><Alt onClick={() => go("find")}>옮길 동네 찾기</Alt></>}
        links={<Go onClick={() => go("report")}>전체 서류 보고 인쇄하기</Go>}>
        {docs.map((d) => <label key={d} className="check"><input type="checkbox" checked={s.checked.includes(d)} onChange={(e) => check(d, e.target.checked)} /><span>{label(d)}</span></label>)}
      </Screen>
    );
  }
  return null;
}

/** 화면을 옮겨도 남는 번호. 저장하지 않으며 새로 고치면 0입니다. */
const kept: Record<string, number> = {};
export const resetKept = () => { for (const k in kept) delete kept[k]; };
function useKept(key: string): [number, (v: number) => void] {
  const [v, set] = useState(kept[key] ?? 0);
  return [v, (n) => { kept[key] = n; set(n); }];
}
