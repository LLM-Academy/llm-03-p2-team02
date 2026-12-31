import { connect, embedQueries } from "./lib.mjs";
const q = process.argv.slice(2).join(" ").trim();
if (!q) { console.log('사용법: npm run search -- "조합에서 가게를 비우래요"'); process.exit(1); }
const [v] = await embedQueries([q]);
const db = await connect();
const { rows } = await db.query("select * from search_rulings($1, $2::vector, 5)", [q, v]);
rows.forEach((r, i) => {
  const f = r.facts?.[0];
  console.log(`\n${i + 1}. ${r.court} ${r.case_no} [${r.grade}] 비슷한 정도 ${r.similarity.toFixed(2)}${r.reviewed_by ? "" : " · 사람 확인 전"}\n   ${r.url}`);
  console.log(f ? `   쟁점 ${f["쟁점"]} / 상대방 ${f["상대방"]} / 보상 ${f["보상 단계"] || "모름"} / 결론 ${f["결론이 유리한 쪽"]}\n   "${f["원문 문장"]}"` : `   사건표 없음: ${r.note ?? ""}`);
});
await db.close();
