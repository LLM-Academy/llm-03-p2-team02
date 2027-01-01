// 랭그래프, 동네 자료, 판례 사건표를 브라우저용 파일 하나(graph.js)로 묶습니다.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { isHousing, readCsv } from "../../../../../차현우/판례/벡터DB/lib.mjs";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const team = (p) => here("../../../../../" + p);

const jsonl = (p) => fs.readFileSync(team(p), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));

/** 판례 DB(차현우/판례/벡터DB/build.mjs)와 앱의 조회문(lib/case-db.ts)이 만드는 줄과 같은 모양. 비밀번호 없이 공개된 파일에서 만듭니다. */
function loadCases() {
  const seqOf = (url) => /precSeq=(\d+)/.exec(url)?.[1] ?? /scourt\.go\.kr.*seqnum=(\d+)/.exec(url)?.[1].replace(/^/, "scourt-");
  const graded = Object.fromEntries(readCsv(team("차현우/판례/판례_1차선별.csv")).map((r) => [seqOf(r["원문주소"]), r]));
  const dispute = JSON.parse(fs.readFileSync(team("차현우/판례/벡터DB/같은분쟁.json"), "utf8"));
  const rulings = [...jsonl("차현우/판례/판례_1차선별_원문.jsonl"), ...jsonl("차현우/판례/벡터DB/추가_원문.jsonl")].map((t) => {
    const no = /^\d+[가-힣]+\d+/.exec(t["사건번호"])[0];
    return { id: t.prec_id, case_no: no, court: t["법원명"], decided_on: t["선고일자"].replace(/\D/g, "").replace(/(....)(..)(..)/, "$1-$2-$3"), url: t.prec_id.startsWith("scourt-") ? t["출처"] : `https://www.law.go.kr/LSW/precInfoP.do?precSeq=${t.prec_id}`, grade: (graded[t.prec_id] ?? t)["등급"], dispute: dispute[no] ?? no, body: t["판례내용"] };
  }).filter((r) => r.grade !== "뒤집힘");
  const byId = Object.fromEntries(rulings.map((r) => [r.id, r]));
  const facts = ["송성민/길잡이/판례_정리표_마지막판결기준_2026-12-31.csv", "차현우/판례/벡터DB/추가_사건표.csv"].flatMap((p) => readCsv(team(p)));
  // 집 세입자의 판결은 팀 DB와 같이 "참고"로 낮춥니다.
  for (const r of rulings) if (isHousing(facts.filter((f) => seqOf(f["원문 주소"]) === r.id).map((f) => f["권리"]), r.body)) r.grade = "참고";
  const has = new Set(facts.map((f) => seqOf(f["원문 주소"])));
  return facts.flatMap((f) => {
    const r = byId[seqOf(f["원문 주소"])];
    if (!r) return [];
    const earlier = rulings.filter((e) => e.dispute === r.dispute && e.decided_on < r.decided_on && !has.has(e.id)).sort((a, b) => a.decided_on.localeCompare(b.decided_on)).map((e) => ({ name: `${e.court} ${e.case_no}`, url: e.url }));
    return [{ row_no: f["번호"], case_no: r.case_no, court: r.court, decided_on: r.decided_on, url: r.url, grade: r.grade, issue: f["쟁점"], project: f["사업 종류"], right: f["권리"], opponent: f["상대방"], favors: f["결론이 유리한 쪽"], result: f["결과"], status: f["최종 상태"] ?? "", quote: f["원문 문장"], caution: f["우리와 다른 점"], opposite: f["반대 결론 사건번호"], point: f["다툰 점"], who: f["누가 누구에게 무엇을"], earlier }];
  }).sort((a, b) => (a.row_no < b.row_no ? -1 : 1));
}

const cases = loadCases();
const kinds = new Set(cases.map((c) => c.case_no)).size;
const out = await build({
  entryPoints: [here("entry.ts")], outfile: here("../graph.js"), bundle: true, minify: true, format: "iife", globalName: "PinkGraph", platform: "browser", target: "es2022", charset: "utf8", legalComments: "none",
  alias: { "@langchain/langgraph": "@langchain/langgraph/web" }, nodePaths: [here("node_modules")], define: { "process.env.NODE_ENV": '"production"' }, metafile: true,
  plugins: [{ name: "cases", setup(b) { b.onResolve({ filter: /^virtual:cases$/ }, () => ({ path: "cases", namespace: "cases" })); b.onLoad({ filter: /.*/, namespace: "cases" }, () => ({ contents: JSON.stringify(cases), loader: "json" })); } }],
});
console.log(`graph.js ${Math.round(Object.values(out.metafile.outputs)[0].bytes / 1024)}KB, 판례 ${kinds}건(${cases.length}줄)`);
