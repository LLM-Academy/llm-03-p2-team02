// 가상 영어 문의 30건(충분 10, 치수 빠짐 10, 값이 어긋남 10)으로 주문서 채우기를 채점합니다. npm run eval
// 기준: 필수 정보와 빠진 상태를 모두 맞힌 문의 27건 이상, 없는 값을 마음대로 확정한 문의 0건.
import { readFile, writeFile } from "node:fs/promises";
import { ground, question } from "../lib/ai/ground.ts";
import { readInquiry, sampleMode } from "../lib/ai/index.ts";
import { formOf } from "../lib/fields.ts";
import { fieldStates, type Intake } from "../lib/sheet.ts";

type Said = [key: string, value: number, unit: "cm" | "in" | null];
type Case = { id: number; kind: string; form: "a" | "b"; text: string; expect: { wearer: string | null; color: string | null; pickup: string[]; said: Said[] } };
const FORMS = { a: formOf(["height", "chest", "arm"]), b: formOf(["height", "waist", "skirt", "shoulder"]) };

const TODAY = "2026-12-27";
const cases = JSON.parse(await readFile("eval/inquiries.json", "utf8")) as Case[];
const rules = sampleMode();
if (rules) console.log("AI 키가 없어 연습용 규칙으로 채점합니다. AI의 성적이 아닙니다.");

async function score(c: Case) {
  const fields = FORMS[c.form];
  const states = (intake: Intake | null) => fieldStates({ fields, intake, measured: {}, waived: [] });
  const key: Intake = { summary_ko: "", item_ko: "", wearer: null, color: null, pickup_dates: c.expect.pickup, said: c.expect.said.map(([key, value, unit]) => ({ key, value, unit })) };
  const reading = await readInquiry({ item: "Custom hanbok", texts: [c.text], fields, today: TODAY });
  const { intake, dropped } = ground(reading, { item: "Custom hanbok", texts: [c.text], fields, needed_by: null, today: TODAY });

  const wrong: string[] = [];
  const bold: string[] = []; // 마음대로 확정: 글에 없거나 확실하지 않은 것을 확실하다고 한 경우
  const has = (got: { en: string } | null, want: string | null, name: string) => {
    if (!want ? got : !got?.en.toLowerCase().includes(want)) wrong.push(`${name}: ${got?.en ?? "없음"} (정답 ${want ?? "없음"})`);
    if (!want && got) bold.push(name);
  };
  has(intake.wearer, c.expect.wearer, "착용자");
  has(intake.color, c.expect.color, "색상");
  if (intake.pickup_dates.join() !== c.expect.pickup.join()) wrong.push(`수령일: ${intake.pickup_dates.join(", ") || "없음"} (정답 ${c.expect.pickup.join(", ") || "없음"})`);
  if (intake.pickup_dates.length === 1 && c.expect.pickup[0] !== intake.pickup_dates[0] || intake.pickup_dates.length === 1 && c.expect.pickup.length > 1) bold.push("수령일");
  const want = states(key);
  states(intake).forEach((f, n) => {
    const text = (s: typeof f) => `${s.status} ${s.values.map((v) => `${v.value}${v.unit ?? "?"}`).sort().join("/")}`;
    if (text(f) !== text(want[n])) wrong.push(`${f.field.ko}: ${text(f)} (정답 ${text(want[n])})`);
    if (f.status === "provided" && text(f) !== text(want[n])) bold.push(f.field.ko);
  });
  return { wrong, bold, dropped, ask: question({ fields, intake, measured: {}, waived: [] }, { ...reading, question_ko: "-" }, c.text)?.reply_en ?? "" };
}

const rows: string[][] = [["번호", "종류", "양식", "문의", "틀린 점", "마음대로 확정", "원문에 없어 버린 값", "AI 질문"]];
let right = 0, bold = 0;
for (let i = 0; i < cases.length; i += 5) {
  const batch = cases.slice(i, i + 5);
  const results = await Promise.all(batch.map((c) => score(c).catch((e: Error) => ({ wrong: [`실패: ${e.message}`], bold: [], dropped: [], ask: "" }))));
  results.forEach((r, n) => {
    if (!r.wrong.length) right++;
    if (r.bold.length) bold++;
    rows.push([String(batch[n].id), batch[n].kind, batch[n].form, batch[n].text, r.wrong.join(" / "), r.bold.join(" / "), r.dropped.join(" / "), r.ask]);
    if (r.wrong.length) console.log(`${batch[n].id}번(${batch[n].kind}) ${r.wrong.join(" / ")}`);
  });
}
// 맨 앞 글자는 엑셀이 한글을 바르게 읽게 하는 표시다.
await writeFile("eval/result.csv", "\uFEFF" + rows.map((r) => r.map((v) => `"${v.replaceAll('"', '""')}"`).join(",")).join("\r\n"));
console.log(`모두 맞힌 문의 ${right}/${cases.length} (기준 27), 마음대로 확정 ${bold}/${cases.length} (기준 0). 자세한 내용: eval/result.csv`);
if (!rules && (right < 27 || bold > 0)) process.exitCode = 1;
