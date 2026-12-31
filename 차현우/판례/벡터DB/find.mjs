// 상인의 말 → 사건표 → 비슷한 사건 최대 3건과 결론이 다른 사건 1건
import { connect, embedQueries } from "./lib.mjs";
import { compare, decide, extractFacts, loadHits, loadRows } from "./compare.mjs";
const text = process.argv.slice(2).join(" ").trim();
if (!text) { console.log('사용법: npm run find -- "조합에서 가게를 비우래요. 보상은 아직 못 받았어요"'); process.exit(1); }
const facts = await extractFacts(text);
console.log("사건표(맞는지 확인하세요):", Object.entries(facts).map(([k, v]) => `${k}=${v}`).join(", "));
const { issue, ask } = decide(facts, text);
if (ask.length) { console.log("\n먼저 여쭤볼게요:\n- " + ask.map((a) => a.question).join("\n- ")); process.exit(0); }
const [vector] = await embedQueries([text]);
const db = await connect();
const { similar, opposite } = compare(facts, issue, await loadHits(db, text, vector), await loadRows(db));
await db.close();
const show = (r) => console.log(`${r.court} ${r.case_no} (${r.decided_on})${r.reviewed ? "" : " · 사람 확인 전"}\n   결과: ${r.result}\n   그 뒤: ${r.status}\n   원문: "${r.quote}"\n   같은 점: ${r.same.join(" / ") || "없음"}\n   다른 점: ${[...r.different, r.caution].filter(Boolean).join(" / ")}\n   ${r.url}`);
if (!similar.length) console.log("\n비슷한 사건을 찾지 못했어요. 법률구조공단(132)에 물어보세요.");
else {
  console.log(`\n쟁점: ${issue}`);
  similar.forEach((r, i) => { console.log(`\n비슷한 사건 ${i + 1}`); show(r); });
  console.log("\n결론이 다른 사건"); opposite ? show(opposite) : console.log("아직 못 찾음");
}
