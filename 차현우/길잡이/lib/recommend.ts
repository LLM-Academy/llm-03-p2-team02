// 이성한/길잡이/src/recommend.ts 와 입력·출력·오류 이름이 같습니다. 그 파일이 완성되면 이 파일과 바꿉니다.
export type Dong = { dong_code: string; dong_name: string; gu: string; lat: number; lng: number; dist_km: number; total_stores: number; sub_counts: Record<string, number>; mid_counts: Record<string, number>; visit_pop: number | null; schools: { count: number; students: number }; redev_overlap: boolean | null; redev_names: string[] };
export type Table = { meta: { store_data_asof: string; visit_pop_asof: string | null; origin: { dong_code: string }; categories: { sub_name: string; mid_name: string }[] }; dongs: Dong[] };
export type Priority = "few_competitors" | "clustered" | "near" | "visitors" | "students";

const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;

function zscores(v: number[]): number[] {
  const m = mean(v);
  const sd = Math.sqrt(mean(v.map((x) => (x - m) ** 2)));
  if (sd < 1e-9) throw new Error("ZERO_STDDEV");
  return v.map((x) => Math.max(-3, Math.min(3, (x - m) / sd)));
}

const candidates = (t: Table, maxKm: number) => t.dongs.filter((d) => d.dong_code !== t.meta.origin.dong_code && d.dist_km <= maxKm);

export const canUseVisitors = (t: Table, maxKm: number) => candidates(t, maxKm).every((d) => d.visit_pop !== null);

/** 기획안 "추천 점수 계산식" 1~6단계. */
export function recommend(t: Table, o: { industry: string; maxKm: number; priority: Priority }) {
  const cat = t.meta.categories.find((c) => c.sub_name === o.industry);
  if (!cat) throw new Error("UNKNOWN_INDUSTRY");
  const c = candidates(t, o.maxKm);
  if (c.length < 3) throw new Error("TOO_FEW_CANDIDATES");
  if (c.some((d) => d.total_stores === 0)) throw new Error("ZERO_TOTAL_STORES");
  if (o.priority === "visitors" && !canUseVisitors(t, o.maxKm)) throw new Error("VISIT_POP_UNAVAILABLE");

  const same = c.map((d) => d.sub_counts[o.industry] ?? 0);
  const share = c.map((d, k) => same[k] / d.total_stores);
  const dist = c.map((d) => d.dist_km);
  const metric = o.priority === "near" ? dist : o.priority === "visitors" ? c.map((d) => d.visit_pop as number) : o.priority === "students" ? c.map((d) => d.schools.students) : share;
  const lowerIsBetter = o.priority === "near" || o.priority === "few_competitors";
  const zDist = zscores(dist).map((z) => -z);
  const zPri = o.priority === "near" ? zDist : zscores(metric).map((z) => (lowerIsBetter ? -z : z));

  const results = c
    .map((d, k) => {
      const score = o.priority === "near" ? zDist[k] : (zPri[k] + zDist[k]) / 2;
      return {
        rank: 0, dong_code: d.dong_code, dong_name: d.dong_name, gu: d.gu,
        t_score: score * 10 + 50, score, z_priority: zPri[k], z_distance: zDist[k],
        metrics: { same_count: same[k], total_stores: d.total_stores, same_share: share[k], dist_km: d.dist_km, visit_pop: d.visit_pop, schools: d.schools },
        widened_to_mid: same[k] < 5, mid_name: cat.mid_name, mid_count: d.mid_counts[cat.mid_name] ?? 0,
        redev_overlap: d.redev_overlap, redev_names: d.redev_names,
        reason: { priority_value: metric[k], candidates_mean: mean(metric), dist_km: d.dist_km, candidates_mean_dist_km: mean(dist) },
      };
    })
    // 소수점 오차 때문에 같은 점수가 갈리지 않도록 아주 작은 차이는 동점으로 봅니다.
    .sort((a, b) => (Math.abs(a.score - b.score) < 1e-9 ? a.metrics.dist_km - b.metrics.dist_km : b.score - a.score))
    .slice(0, 3)
    .map((r, k) => ({ ...r, rank: k + 1 }));
  return { results, candidates_count: c.length, industry: o.industry, max_km: o.maxKm, priority: o.priority, asof: { stores: t.meta.store_data_asof, visit_pop: t.meta.visit_pop_asof } };
}
