// 가상 문의로 AI 답장을 시험합니다. AI 사용료가 듭니다.
// npm run eval:reply           채점용 30건
// npm run eval:reply practice  지시문을 고칠 때 쓰는 연습용 10건
import { readFile, writeFile } from "node:fs/promises";
import { priceProblems } from "../lib/ai/guard.ts";
import { draftReply, sampleMode } from "../lib/ai/index.ts";

type Case = { id: number; set: string; question: string; answer_ko: string };

if (sampleMode()) {
  console.error("ANTHROPIC_API_KEY가 없습니다. 예시 답은 채점할 수 없습니다.");
  process.exit(1);
}
const set = process.argv[2] === "practice" ? "practice" : "score";
const cases = (JSON.parse(await readFile("eval/replies.json", "utf8")) as Case[]).filter((c) => c.set === set);
const rows: string[][] = [["번호", "손님 질문", "상인 답", "영어 답장", "한국어 뜻", "가격 잠금", "사람 채점 (O/X)", "틀린 점"]];

for (let i = 0; i < cases.length; i += 5) {
  rows.push(...await Promise.all(cases.slice(i, i + 5).map(async (c) => {
    try {
      const r = await draftReply(c.question, c.answer_ko);
      return [String(c.id), c.question, c.answer_ko, r.reply_en, r.back_ko, priceProblems(r.reply_en, c.answer_ko).join(" / ") || "통과", "", ""];
    } catch (e) {
      return [String(c.id), c.question, c.answer_ko, "", "", `실패: ${(e as Error).message}`, "X", ""];
    }
  })));
}
// 맨 앞 글자는 엑셀이 한글을 바르게 읽게 하는 표시다.
await writeFile("eval/reply-result.csv", "\uFEFF" + rows.map((r) => r.map((v) => `"${v.replaceAll('"', '""')}"`).join(",")).join("\r\n"));
const passed = rows.filter((r) => r[5] === "통과").length;
console.log(`가격 잠금 통과 ${passed}/${cases.length}. eval/reply-result.csv를 열어 뜻이 맞는지 사람이 채점하세요.`);
