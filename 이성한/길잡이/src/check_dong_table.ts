// out/dong_table.json 점검. 하나라도 실패하면 종료 코드 1로 끝납니다.
import { readFileSync } from "node:fs";
import { OUT, readCategories, readGus, readStores } from "./inputs";

const table = JSON.parse(readFileSync(OUT, "utf8"));
const { meta, dongs } = table;
const { rows } = readStores();
const gus = readGus();
const categories = readCategories();

let failed = 0;
function check(name: string, problems: string[]) {
  if (problems.length) failed++;
  console.log(`${problems.length ? "실패" : "통과"}  ${name}${problems.length ? `: ${problems.join(" / ")}` : ""}`);
}
const each = (test: (d: any) => string | false) =>
  dongs.map((d: any) => { const p = test(d); return p && `${d.dong_name} ${p}`; }).filter(Boolean);
const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);

const META = ["store_data_asof", "visit_pop_asof", "target_gus", "origin", "center_method", "redev_overlap_method", "categories", "generated_at"];
const ORIGIN = ["name", "address", "dong_code", "dong_name", "lat", "lng", "coord_source"];
const DONG = ["dong_code", "dong_name", "gu", "lat", "lng", "dist_km", "total_stores", "sub_counts", "mid_counts", "visit_pop", "redev_overlap", "redev_names"];
const sameKeys = (o: object, keys: string[]) => Object.keys(o).sort().join() === [...keys].sort().join();

check("항목 이름이 약속과 같음(빠짐·더함 없음)", [
  !sameKeys(meta, META) && "meta", !sameKeys(meta.origin, ORIGIN) && "origin", ...each((d) => !sameKeys(d, DONG) && "항목"),
].filter(Boolean) as string[]);

for (const gu of gus) {
  const raw = new Set(rows.filter((r) => r["시군구명"] === gu).map((r) => r["행정동코드"]));
  const mine = new Set(dongs.filter((d: any) => d.gu === gu).map((d: any) => d.dong_code));
  check(`${gu} 행정동 ${mine.size}개가 원자료와 같음`, [...raw].filter((c) => !mine.has(c)).concat([...mine].filter((c: any) => !raw.has(c)) as string[]) as string[]);
}
check("동 코드 겹침 없음, 대상 구의 동만 있음", [
  new Set(dongs.map((d: any) => d.dong_code)).size !== dongs.length && "겹침", ...each((d) => !gus.includes(d.gu) && d.gu),
].filter(Boolean) as string[]);
check("전체 점포 수의 합이 원자료와 같음", (() => {
  const raw = rows.filter((r) => gus.includes(r["시군구명"]!)).length;
  const mine = dongs.reduce((s: number, d: any) => s + d.total_stores, 0);
  return raw === mine ? [] : [`원자료 ${raw}, 표 ${mine}`];
})());
check(`모든 동에 업종 ${categories.length}개 칸이 있음`, each((d) => !sameKeys(d.sub_counts, categories.map((c) => c.sub_name)) && "업종 칸"));
check("sub_counts 합 ≤ total_stores", each((d) => sum(d.sub_counts) > d.total_stores && "초과"));
check("mid_counts ≥ 속한 소분류 합", each((d) =>
  Object.entries(d.mid_counts).some(([mid, n]) =>
    (n as number) < categories.filter((c) => c.mid_name === mid).reduce((s, c) => s + d.sub_counts[c.sub_name], 0)) && "모자람"));
check("dist_km ≥ 0", each((d) => !(d.dist_km >= 0) && String(d.dist_km)));
check("출발 동의 dist_km 가 가장 작음", (() => {
  const nearest = [...dongs].sort((a: any, b: any) => a.dist_km - b.dist_km)[0];
  return nearest.dong_code === meta.origin.dong_code ? [] : [`가장 가까운 동은 ${nearest.dong_name}`];
})());
check("visit_pop 은 숫자이거나 null, 0 없음", each((d) => d.visit_pop !== null && !(d.visit_pop > 0) && String(d.visit_pop)));
check("redev_overlap 과 redev_names 가 서로 맞음", each((d) => (d.redev_overlap === true) !== d.redev_names.length > 0 && "불일치"));

const baekban = dongs.filter((d: any) => d.gu === "해운대구").reduce((s: number, d: any) => s + d.sub_counts["백반/한정식"], 0);
console.log(`참고  해운대구 백반/한정식 ${baekban}곳 (기획안 1,049곳, 차이 ${baekban - 1049})`);
console.log(`참고  visit_pop 숫자 ${dongs.filter((d: any) => d.visit_pop !== null).length}개 동, null ${dongs.filter((d: any) => d.visit_pop === null).length}개 동`);
console.log(`참고  redev_overlap 모름(null) ${dongs.filter((d: any) => d.redev_overlap === null).length}개 동`);
console.log(failed ? `점검 실패 ${failed}건` : "점검 모두 통과");
process.exit(failed ? 1 : 0);
