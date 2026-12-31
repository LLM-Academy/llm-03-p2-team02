// 가게 사장님의 질문에 집 세입자 판결이 섞이지 않는지 봅니다. Gemini를 쓰지 않습니다.
import assert from "node:assert/strict";
import { connect, isHousing } from "./lib.mjs";
import { compare, loadRows } from "./compare.mjs";

assert.ok(isHousing(["빌려서 거주"], "") && isHousing([], "주거이전비를 지급하라"));
assert.ok(!isHousing(["빌려서 장사"], "주거이전비") && !isHousing(["여러 권리가 겹침"], "주거이전비") && !isHousing([], "영업손실 보상"));

const db = await connect();
const { rows: all } = await db.query("select r.case_no, r.grade, r.body, coalesce((select jsonb_agg(f.right_type) from case_facts f where f.prec_id = r.prec_id), '[]') rights from case_rulings r");
const housing = all.filter((r) => isHousing(r.rights, r.body));
assert.ok(housing.length, "집 세입자 판결이 하나도 없어 시험이 되지 않음");
assert.deepEqual(housing.filter((r) => !["참고", "뒤집힘"].includes(r.grade)).map((r) => r.case_no), [], "집 세입자 판결이 검색됨");

// 집 세입자 판결문의 벡터와 말로 찾습니다. 섞이기 가장 쉬운 질문입니다.
const names = housing.filter((r) => r.grade === "참고").map((r) => r.case_no);
const { rows: near } = await db.query("select distinct on (r.case_no) r.case_no, c.content, c.embedding::text v from case_chunks c join case_rulings r using (prec_id) where r.case_no = any($1) order by r.case_no, c.seq desc", [names]);
const table = await loadRows(db);
const issues = [...new Set(table.map((r) => r.detail["쟁점"]))];
const facts = { 다툼: "비우기", 상대방: "사업시행자(조합 등)", "보상 단계": "공탁됨", "사업 종류": "재개발", 권리: "빌려서 장사" };
let hidden = 0;
for (const n of near) {
  const find = async (ref) => (await db.query("select case_no from search_rulings($1, $2::vector, 100, 'both', $3)", [n.content, n.v, ref])).rows;
  const shop = await find(false), withRef = await find(true);
  assert.deepEqual(shop.filter((r) => names.includes(r.case_no)), [], `검색에 섞임: ${n.case_no}`);
  hidden += names.includes(withRef[0].case_no);
  for (const issue of issues) {
    const { similar, opposite } = compare(facts, issue, withRef, table);
    assert.deepEqual([...similar, opposite].filter((r) => r && names.includes(r.case_no)), [], `비슷한 사건에 섞임: ${n.case_no}`);
  }
}
await db.close();
console.log(`집 세입자 판결 ${housing.length}건이 모두 걸러짐. 거르지 않으면 1위로 나왔을 질문 ${hidden}/${near.length}. 검사 통과`);
