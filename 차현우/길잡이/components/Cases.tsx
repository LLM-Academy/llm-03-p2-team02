"use client";
import { useEffect, useState } from "react";
import { type Case, type Found, type Got, type Issue, noFit, pickCases, unsure } from "@/lib/cases";
import type { Input } from "@/lib/rules";
import { Btn, Choice, Earlier, Screen } from "./ui";

const GOT = (["받았어요", "아니에요", "모르겠어요"] as const).map((v) => ({ value: v, label: v }));
type About = "조합" | "건물주" | Extract<Issue, "다" | "라" | "마" | "그">;
const ABOUT: { value: About; label: string }[] = [
  { value: "조합", label: "조합이 가게를 비우라고 해요" }, { value: "건물주", label: "건물주가 가게를 비우라고 해요" }, { value: "다", label: "재계약이나 권리금" },
  { value: "라", label: "보상을 받을 수 있는지" }, { value: "마", label: "보상 금액, 휴업과 폐업" }, { value: "그", label: "보증금이나 그 밖의 일" },
];
const Call = () => <a href="tel:132">132</a>;

export default function Cases({ input, back }: { input: Input; back: () => void }) {
  const [rows, setRows] = useState<Case[] | "wait" | "fail">("wait");
  const [about, setAbout] = useState<About | "">("");
  const [ruling, setRuling] = useState<Got>("");
  const [deposit, setDeposit] = useState<Got>("");
  useEffect(() => { fetch("/api/cases").then((r) => (r.ok ? r.json() : Promise.reject())).then(setRows, () => setRows("fail")); }, []);

  const stop = noFit(input), owner = input.tenure ? input.tenure === "소유" : undefined;
  const ready = !stop && about && (about !== "조합" || (ruling && (ruling !== "받았어요" || deposit)));
  const hold = !ready ? "" : about === "조합" ? unsure(ruling, deposit) : owner && (about === "건물주" || about === "다") ? "내 건물이라고 하셨는데, 건물주와의 다툼은 빌린 가게의 판례예요." : "";
  const issue: Issue | "" = !ready || hold ? "" : about === "조합" ? (deposit === "받았어요" ? "나" : "가") : about === "건물주" ? "다" : about;
  const found = issue ? pickCases({ issue, owner, vacate: about === "건물주", foe: about === "조합" || about === "건물주" ? about : undefined }, Array.isArray(rows) ? rows : []) : null;
  const list = found?.similar.length ? found : null;
  const say = stop || hold || (!found ? "" : rows === "wait" ? "판례를 가져오고 있어요." : !list ? <>아직 보여 드릴 판례가 없어요. 법률구조공단 <Call />에 물어보세요.</> : "");

  return (
    <Screen title="비슷한 판례 보기" lead="어떤 일로 다투는지 고르면 비슷한 판결을 보여 드려요." acts={<Btn onClick={back}>닫기</Btn>}>
      {!stop && <Choice legend="어떤 일로 다투고 계세요?" options={ABOUT} value={about} onChange={(v) => { setAbout(v); setRuling(""); setDeposit(""); }} />}
      {!stop && about === "조합" && <Choice legend="재결서나 소장을 받으셨나요?" hint="재결서는 토지수용위원회가, 소장은 법원이 보내요." options={GOT} value={ruling} onChange={(v) => { setRuling(v); setDeposit(""); }} />}
      {!stop && ruling === "받았어요" && <Choice legend="보상금을 법원에 맡겼다는 알림을 받으셨나요?" hint="종이에 “공탁”이라고 적혀 있어요." options={GOT} value={deposit} onChange={setDeposit} />}
      <div role="status">{say && <p className="notice">{say}</p>}</div>
      {list && <>
        {list.similar.map((x) => <Card key={x.row_no} title="비슷한 판례" x={x} />)}
        {list.opposite ? <Card title="결과가 다른 판례" x={list.opposite} /> : <p>첫 번째 판례와 같은 점을 다투고 결과가 다른 판례는 아직 못 찾았어요.</p>}
        {list.more.length > 0 && <details><summary>같은 다툼의 판례 {list.more.length}건 더 보기</summary>{list.more.map((x) => <Card key={x.row_no} title="같은 다툼의 판례" x={x} />)}</details>}
        <p className="notice">내 가게의 결과를 알려 주는 것은 아니에요. 결정하기 전에 법률구조공단 <Call />에 물어보세요.</p>
      </>}
      <p className="small">여기서 고른 답은 저장하지 않고 밖으로 보내지도 않아요.</p>
    </Screen>
  );
}

export const Card = ({ title, x }: { title: string; x: Found }) => (
  <section className="sheet">
    <h2>{title}</h2>
    <dl>
      {[["다툰 점", x.point], ["결과", x.result], ["법원의 말", `“${x.quote}”`], ["같은 점", x.same], ["다른 점", x.diff], ["그 뒤", x.status]].map(([k, v]) => v && <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      <div><dt>판결문</dt><dd><a href={x.url} target="_blank" rel="noreferrer">{x.court} {x.case_no} (새 창)</a>, {x.decided_on}</dd></div>
    </dl>
    <Earlier list={x.earlier} />
  </section>
);
