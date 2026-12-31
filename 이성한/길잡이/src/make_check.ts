// 추천 결과가 상식에 맞는지 보는 점검표를 만듭니다 (지시서 과제 5). 결과는 고치지 않고 표시만 합니다.
// 재개발 표시는 앱의 표(차현우/길잡이/data/dong_table.json, 읽기만)를 쓰고, 방문인구는 out/dong_table.json 값을 넣습니다.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { OUT, ROOT } from "./inputs";
import { recommend, RecommendError, type DongTable, type Priority } from "./recommend";

const INDUSTRY = "백반/한정식";
const KMS = [2, 3, 5, 8]; // 앱의 거리 선택지
const PRIORITIES: [Priority, string][] = [
  ["few_competitors", "경쟁 점포가 적은 곳"],
  ["clustered", "같은 업종이 모여 있는 곳"],
  ["near", "단골이 따라올 수 있게 가까운 곳"],
  ["visitors", "오가는 사람이 많은 곳"],
];
const HEADER = ["우선순위", "거리한도_km", "순위", "행정동코드", "동이름", "구", "T점수", "동종점포수", "전체점포수", "동종비중", "거리_km", "방문인구", "중분류로넓힘", "재개발걸침", "구역이름", "이상표시", "이상이유", "자료기준시점"];

const app = JSON.parse(readFileSync(join(ROOT, "..", "..", "차현우/길잡이/data/dong_table.json"), "utf8")) as DongTable;
const mine = JSON.parse(readFileSync(OUT, "utf8")) as DongTable;
const pop = new Map(mine.dongs.map((d) => [d.dong_code, d.visit_pop]));
const table: DongTable = {
  meta: { ...app.meta, visit_pop_asof: mine.meta.visit_pop_asof },
  dongs: app.dongs.map((d) => ({ ...d, visit_pop: pop.get(d.dong_code) ?? null })),
};
const asof = `상가 ${table.meta.store_data_asof}, 방문인구 ${table.meta.visit_pop_asof}`;

const lines: string[][] = [];
let ok = 0;
let failed = 0;
for (const km of KMS) {
  const sizes = table.dongs
    .filter((d) => d.dist_km <= km && d.dong_code !== table.meta.origin.dong_code)
    .map((d) => d.total_stores)
    .sort((a, b) => a - b);
  const small = sizes[Math.max(0, Math.ceil(sizes.length * 0.1) - 1)] ?? 0; // 가장 적은 쪽 10%
  const runs = PRIORITIES.map(([p, label]) => {
    try {
      return { label, results: recommend(table, { industry: INDUSTRY, maxKm: km, priority: p }).results, error: "" };
    } catch (e) {
      if (!(e instanceof RecommendError)) throw e;
      return { label, results: [], error: e.code as string };
    }
  });
  const trio = (r: (typeof runs)[number]) => r.results.map((x) => x.dong_code).sort().join();
  for (const run of runs) {
    if (run.error) {
      failed++;
      lines.push([run.label, String(km), ...Array(13).fill(""), "확인", run.error, asof]);
      continue;
    }
    ok++;
    const same = runs.filter((o) => o !== run && !o.error && trio(o) === trio(run)).map((o) => o.label);
    const tied = run.results.every((r) => Math.abs(r.score - run.results[0]!.score) < 1e-9);
    for (const r of run.results) {
      const why = [
        r.metrics.same_count < 5 && "동종 점포 5곳 미만",
        r.metrics.total_stores <= small && "전체 점포가 후보 중 가장 적은 10%",
        same.length && `세 곳이 "${same.join('", "')}"과 같음`,
        tied && "1~3위 동점",
      ].filter(Boolean);
      const redev = r.redev_overlap === null ? "미확인" : r.redev_overlap ? "예" : "아니오";
      lines.push([
        run.label, String(km), String(r.rank), r.dong_code, r.dong_name, r.gu, r.t_score.toFixed(2),
        String(r.metrics.same_count), String(r.metrics.total_stores), r.metrics.same_share.toFixed(4), String(r.metrics.dist_km),
        r.metrics.visit_pop === null ? "" : String(Math.round(r.metrics.visit_pop)), r.widened_to_mid ? "예" : "아니오",
        redev, r.redev_names.join("; "), why.length ? "확인" : "", why.join("; "), asof,
      ]);
    }
  }
}

const cell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
writeFileSync(join(ROOT, "out", "추천_점검표.csv"), "\uFEFF" + [HEADER, ...lines].map((l) => l.map(cell).join(",")).join("\n") + "\n");

const checks: [string, boolean][] = [
  [`줄 수 ${lines.length} = 오류 없는 조합 ${ok} × 3 + 오류 조합 ${failed}`, lines.length === ok * 3 + failed],
  ["모든 줄에 자료기준시점이 있음", lines.every((l) => l[17])],
  ["확인 표시가 있는 줄에 이유가 있음", lines.every((l) => (l[15] === "확인") === !!l[16])],
  ["R06: 재개발에 걸친 동은 구역 이름이 따라 나옴", lines.every((l) => (l[13] === "예") === !!l[14])],
];
for (const [name, pass] of checks) console.log(pass ? "통과 " : "실패 ", name);
for (const l of lines) console.log(l.slice(0, 3).join(" | "), l[4], l[6], `동종 ${l[7]}/${l[8]}`, `${l[10]}km`, `방문 ${l[11]}`, `재개발 ${l[13]} ${l[14]}`, l[16] ? `<< ${l[16]}` : "");
if (checks.some(([, pass]) => !pass)) process.exit(1);
