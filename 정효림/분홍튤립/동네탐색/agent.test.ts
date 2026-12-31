import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { propose, search } from "./agent.ts";
import type { Moves } from "../../../이하은/분홍튤립/랭그래프/src/steps.ts";

const path = new URL("../../../이성한/길잡이/out/dong_table.json", import.meta.url);
const load = async (): Promise<Moves> => {
  const { meta, dongs } = JSON.parse(await readFile(path, "utf8"));
  return { dongs, industries: meta.categories.map((c: { sub_name: string }) => c.sub_name), origin: meta.origin.dong_code, asof: { store: meta.store_data_asof, visit: meta.visit_pop_asof } };
};

test("동의가 없으면 자연어 해석기를 호출하지 않는다", async () => {
  const result = await propose("가까운 곳", false, [], async () => { throw new Error("호출하면 안 됨"); });
  assert.equal(result.kind, "동의 필요");
});

test("없는 업종과 잘못된 거리, 지원하지 않는 조건을 확인받는다", async () => {
  const result = await propose("학교 근처", true, ["카페"], async () => ({ industry: "식당", km: -1, by: "가까움", unsupported: ["학교 근처"] }));
  assert.equal(result.kind, "확인 필요");
  if (result.kind === "확인 필요") {
    assert.equal(result.questions.length, 2);
    assert.deepEqual(result.unsupported, ["학교 근처"]);
    assert.deepEqual(result.conditions, { by: "가까움" });
  }
});

test("확인 전에는 데이터를 읽지 않는다", async () => {
  const result = await search({ industry: "카페", km: 2, by: "가까움" }, false, async () => { throw new Error("호출하면 안 됨"); });
  assert.equal(result.kind, "확인 필요");
});

test("실제 동네 자료로 반경에 따라 검색하고 출처 기준일을 보여 준다", async () => {
  const a = await search({ industry: "백반/한정식", km: 2, by: "사람 많음" }, true, load);
  const b = await search({ industry: "백반/한정식", km: 5, by: "사람 많음" }, true, load);
  assert.equal(a.kind, "검색 결과"); assert.equal(b.kind, "검색 결과");
  if (a.kind !== "검색 결과" || b.kind !== "검색 결과") return;
  assert.deepEqual(a.candidates.map((c) => c.dong.dong_name), ["좌4동", "좌1동", "좌2동"]);
  assert.equal(b.candidates[0].dong.dong_name, "송정동");
  assert.equal(a.asof.store, "2026-09-30");
  assert.ok(a.candidates.every((c) => c.dong.redev_overlap === false && c.dong.dist_km <= 2));
});

test("후보가 없어도 조건을 자동으로 완화하지 않는다", async () => {
  const result = await search({ industry: "백반/한정식", km: 0.001, by: "가까움" }, true, load);
  assert.equal(result.kind, "검색 결과");
  if (result.kind === "검색 결과") { assert.equal(result.candidates.length, 0); assert.match(result.message, /0곳/); assert.equal(result.conditions.km, 0.001); }
});
