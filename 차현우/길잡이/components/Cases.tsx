"use client";
import { useEffect, useState } from "react";
import { type Case, type Got, noFit, pickCases, sameAs, unlike } from "@/lib/cases";
import type { Input } from "@/lib/rules";
import { Btn, Choice, Screen } from "./ui";

const GOT = (["받았어요", "아니에요", "모르겠어요"] as const).map((v) => ({ value: v, label: v }));
const Call = () => <a href="tel:132">132</a>;

export default function Cases({ input, back }: { input: Input; back: () => void }) {
  const [rows, setRows] = useState<Case[] | "wait" | "fail">("wait");
  const [ruling, setRuling] = useState<Got>("");
  const [deposit, setDeposit] = useState<Got>("");
  useEffect(() => { fetch("/api/cases").then((r) => (r.ok ? r.json() : Promise.reject())).then(setRows, () => setRows("fail")); }, []);

  const stop = noFit(input);
  const ready = !stop && ruling && (ruling !== "받았어요" || deposit);
  const found = ready ? pickCases(ruling, deposit, Array.isArray(rows) ? rows : []) : null;
  const list = found && typeof found !== "string" && found.similar.length ? found : null;
  const say = stop || (!found ? "" : typeof found === "string" ? found : rows === "wait" ? "판례를 가져오고 있어요." : !list ? <>아직 보여 드릴 판례가 없어요. 법률구조공단 <Call />에 물어보세요.</> : "");

  return (
    <Screen title="비슷한 판례 보기" lead="재개발 구역에서 빌린 가게를 조합이 비우라고 할 때의 판결이에요." acts={<Btn onClick={back}>닫기</Btn>}>
      {!stop && <Choice legend="재결서나 소장을 받으셨나요?" hint="재결서는 토지수용위원회가, 소장은 법원이 보내요." options={GOT} value={ruling} onChange={(v) => { setRuling(v); setDeposit(""); }} />}
      {!stop && ruling === "받았어요" && <Choice legend="보상금을 법원에 맡겼다는 알림을 받으셨나요?" hint="종이에 “공탁”이라고 적혀 있어요." options={GOT} value={deposit} onChange={setDeposit} />}
      <div role="status">{say && <p className="notice">{say}</p>}</div>
      {list && <>
        {list.similar.map((x) => <Card key={x.case_no} title="비슷한 판례" x={x} />)}
        {list.opposite ? <Card title="결과가 다른 판례" x={list.opposite} /> : <p>결과가 다른 판례는 아직 못 찾았어요.</p>}
        <p className="notice">내 가게의 결과를 알려 주는 것은 아니에요. 비우기 전에 법률구조공단 <Call />에 물어보세요.</p>
      </>}
      <p className="small">여기서 고른 답은 저장하지 않고 밖으로 보내지도 않아요.</p>
    </Screen>
  );
}

export const Card = ({ title, x }: { title: string; x: Case }) => (
  <section className="sheet">
    <h2>{title}{!x.reviewed && " · 사람 확인 전"}</h2>
    <dl>
      {[["결과", x.result], ["법원의 말", `“${x.quote}”`], ["같은 점", sameAs(x)], ["다른 점", unlike(x)], ["그 뒤", x.status]].map(([k, v]) => v && <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      <div><dt>판결문</dt><dd><a href={x.url} target="_blank" rel="noreferrer">{x.court} {x.case_no} (새 창)</a>, {x.decided_on}</dd></div>
    </dl>
  </section>
);
