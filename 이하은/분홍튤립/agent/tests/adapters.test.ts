import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { caseRulings, gemini, supabaseMoves } from "../src/adapters.ts";

const facts = { 다툼: "비우기", 상대방: "사업시행자(조합 등)", "보상 단계": "협의 전", "사업 종류": "재개발", 권리: "빌려서 장사" };
const row = (row_no: string, case_no: string, reviewed_by: string | null) => ({ row_no, case_no, court: "대법원", decided_on: "2020-01-01", url: "u", grade: "핵심", reviewed_by, detail: { 쟁점: "가. 보상 전 비우기", "사업 종류": "재개발", 상대방: "사업시행자(조합 등)", 권리: "빌려서 장사", "반대 결론 사건번호": "" } });

test("확인한 판결이 없으면 임베딩도 검색도 하지 않는다", async () => {
  const sql: string[] = [];
  const db = { query: async (q: string) => { sql.push(q); return { rows: [row("01", "2011다1", null)] }; } };
  const r = await caseRulings(db, async () => { throw new Error("부르면 안 됨"); })(facts, { words: true });
  assert.deepEqual(r.similar, []);
  assert.equal(sql.length, 1);
});

test("같은 분쟁에서 검색에 안 확인한 2심이 잡혀도 확인한 3심이 나온다. 임베딩이 실패하면 글자 검색", async () => {
  const [second, third] = Object.entries(JSON.parse(fs.readFileSync(new URL("../../../../차현우/판례/벡터DB/같은분쟁.json", import.meta.url), "utf8")) as Record<string, string>)[0];
  const rows = [row("01", second, null), row("02", third, "차현우")];
  let mode = "";
  const db = { query: async (q: string, p?: unknown[]) => { if (!q.includes("search_rulings")) return { rows }; mode = String(p![2]); return { rows: [{ case_no: second, reviewed_by: null }] }; } };
  const r = await caseRulings(db, async () => { throw new Error("429"); })(facts, { words: true });
  assert.deepEqual(r.similar.map((x) => x.case_no), [third]);
  assert.equal(mode, "text");
});

test("Supabase 표에서 읽은 동네에 재개발 값과 거리를 붙인다", async () => {
  const table = new URL("../../../../이성한/길잡이/out/dong_table.json", import.meta.url);
  const json = JSON.parse(fs.readFileSync(table, "utf8"));
  const sample = json.dongs.find((d: any) => d.redev_overlap === false);
  const db = { query: async (q: string) => ({ rows:
    q.includes("from industries") ? [{ industry_code: "I1", sub_name: "카페" }]
    : q.includes("from dong_store_counts") ? [{ dong_code: sample.dong_code, store_count: 7 }]
    : [{ dong_code: sample.dong_code, dong_name: sample.dong_name, lat: sample.lat, lng: sample.lng, visit_pop: 5, store_data_asof: "2026-09-30", visit_pop_asof: "2026-09" }] }) };
  const r = await supabaseMoves(db, table)("카페");
  assert.equal(r.dongs[0].sub_counts["카페"], 7);
  assert.equal(r.dongs[0].redev_overlap, false);
  assert.ok(Math.abs(r.dongs[0].dist_km - sample.dist_km) < 0.05, `${r.dongs[0].dist_km} != ${sample.dist_km}`);
});

test("듣기 AI의 답을 칸별 값과 인용으로 돌려준다", async () => {
  let body = "";
  const fake = async (_u: unknown, init?: RequestInit) => { body = String(init!.body); return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"items":[{"cell":"보낸 사람","value":"조합","quote":"조합에서"}]}' }] } }] })); };
  const ai = gemini("k", fake as typeof fetch);
  assert.deepEqual(await ai.listen("조합에서 비우래요"), { "보낸 사람": { value: "조합", quote: "조합에서" } });
  assert.match(body, /조합에서 비우래요/);
});

test("동의가 없으면 판례 검색에서 임베딩을 부르지 않는다", async () => {
  let mode = "";
  const db = { query: async (q: string, p?: unknown[]) => { if (!q.includes("search_rulings")) return { rows: [row("02", "2011다2", "차현우")] }; mode = String(p![2]); return { rows: [{ case_no: "2011다2" }] }; } };
  const r = await caseRulings(db, async () => { throw new Error("부르면 안 됨"); })(facts, { words: false });
  assert.deepEqual([mode, r.similar.length], ["text", 1]);
});
