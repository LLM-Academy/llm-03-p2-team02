// 깃허브의 판례 파일이 원본이고 DB는 사본입니다. 실행할 때마다 세 표를 비우고 다시 넣습니다.
import fs from "node:fs";
import { connect, embedDocs, here, isHousing, readCsv } from "./lib.mjs";

const jsonl = (p) => fs.readFileSync(here(p), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
// 법원 누리집에만 있는 판결은 게시글 번호로 구분합니다.
const seqOf = (url) => /precSeq=(\d+)/.exec(url)?.[1] ?? /scourt\.go\.kr.*seqnum=(\d+)/.exec(url)?.[1].replace(/^/, "scourt-");
const orNull = (s) => s || null;

const graded = Object.fromEntries(readCsv(here("../판례_1차선별.csv")).map((r) => [seqOf(r["원문주소"]), r]));
// 뒤집힌 판결은 걸러 낸 기록으로 파일에만 두고 DB에는 넣지 않습니다.
const texts = [...jsonl("../판례_1차선별_원문.jsonl"), ...jsonl("추가_원문.jsonl")].filter((t) => (graded[t.prec_id] ?? t)["등급"] !== "뒤집힘");
const dispute = JSON.parse(fs.readFileSync(here("같은분쟁.json"), "utf8"));

const rulings = texts.map((t) => {
  const g = graded[t.prec_id] ?? t;
  if (!g["등급"]) throw new Error(`등급 없음: ${t["사건번호"]}`);
  const no = /^\d+[가-힣]+\d+/.exec(t["사건번호"])[0];
  return {
    prec_id: t.prec_id, case_no: no, court: t["법원명"], decided_on: t["선고일자"].replace(/\D/g, "").replace(/(....)(..)(..)/, "$1-$2-$3"),
    case_name: t["사건명"], url: t.prec_id.startsWith("scourt-") ? t["출처"] : `https://www.law.go.kr/LSW/precInfoP.do?precSeq=${t.prec_id}`, grade: g["등급"], issue: orNull(g["쟁점"]), project_type: orNull(g["사업종류"]),
    note: orNull(g["메모"]), dispute: dispute[no] ?? no, reviewed_by: orNull(g["확인한사람"]), body: t["판례내용"],
  };
});

const facts = ["../../../송성민/길잡이/판례_정리표_마지막판결기준_2026-12-31.csv", "추가_사건표.csv"].flatMap((p) => readCsv(here(p))).map((r) => ({
  row_no: r["번호"], prec_id: seqOf(r["원문 주소"]), project_type: orNull(r["사업 종류"]), right_type: orNull(r["권리"]), opponent: orNull(r["상대방"]), project_stage: orNull(r["사업 단계"]),
  comp_stage: orNull(r["보상 단계"]), issue: orNull(r["쟁점"]), favors: orNull(r["결론이 유리한 쪽"]), quote: r["원문 문장"], detail: r,
}));
const known = new Set(rulings.map((r) => r.prec_id));
for (const f of facts) if (!known.has(f.prec_id)) throw new Error(`사건표에 있는 판결의 원문이 없음: ${f.row_no} ${f.detail["사건번호"]}`);

// 집 세입자의 판결은 가게 판결과 글이 비슷해 섞이기 쉬워, 등급을 잘못 적어도 "참고"로 넣습니다.
for (const r of rulings) {
  if (r.grade === "참고" || !isHousing(facts.filter((f) => f.prec_id === r.prec_id).map((f) => f.right_type), r.body)) continue;
  console.log(`집 세입자 판결이라 참고로 바꿈: ${r.case_no} (적힌 등급 ${r.grade})`);
  r.grade = "참고";
}

// 700자씩, 100자를 겹쳐 자릅니다.
const flat = (s) => (s ?? "").replace(/\s+/g, " ");
const chunks = rulings.flatMap((r, i) => {
  const body = flat(r.body), out = [];
  for (let p = 0; p < Math.max(1, body.length - 100); p += 600) out.push(body.slice(p, p + 700));
  const head = flat(texts[i]["판시사항"]).slice(0, 700);
  if (head) out.push(head);
  return out.map((content, seq) => ({ prec_id: r.prec_id, seq, content }));
});
const vectors = await embedDocs(chunks.map((c) => c.content));
chunks.forEach((c, i) => (c.embedding = vectors[i]));

const db = await connect();
await db.exec(fs.readFileSync(here("schema.sql"), "utf8"));
await db.exec("begin");
await db.exec("truncate case_rulings, case_facts, case_chunks");
for (const [table, rows] of Object.entries({ case_rulings: rulings, case_facts: facts, case_chunks: chunks })) {
  const cols = Object.keys(rows[0]).join(", ");
  await db.query(`insert into ${table} (${cols}) select ${cols} from jsonb_populate_recordset(null::${table}, $1::jsonb)`, [JSON.stringify(rows)]);
}
await db.exec("commit");
const { rows: [n] } = await db.query("select (select count(*) from case_rulings)::int rulings, (select count(*) from case_facts)::int facts, (select count(*) from case_chunks)::int chunks");
console.log(`${db.where}에 넣었습니다: 판결 ${n.rulings}건, 사건표 ${n.facts}줄, 조각 ${n.chunks}개`);
await db.close();
