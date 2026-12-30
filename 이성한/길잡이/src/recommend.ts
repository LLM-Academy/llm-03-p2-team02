// 후보 동네 추천 점수 계산 (기획안 "추천 점수 계산식" 여섯 단계)
// 순수 함수입니다. 파일, 인터넷, 현재 시각, 난수를 쓰지 않고 입력 표를 바꾸지 않습니다.

export type Priority = "few_competitors" | "clustered" | "near" | "visitors";

export interface Dong {
  dong_code: string;
  dong_name: string;
  gu: string;
  lat: number;
  lng: number;
  dist_km: number;
  total_stores: number;
  sub_counts: Record<string, number>;
  mid_counts: Record<string, number>;
  visit_pop: number | null;
  redev_overlap: boolean | null;
  redev_names: string[];
}

export interface DongTable {
  meta: {
    store_data_asof: string;
    visit_pop_asof: string | null;
    origin: { dong_code: string };
    categories: { sub_name: string; mid_name: string }[];
  };
  dongs: Dong[];
}

export interface RecommendOptions {
  /** 소분류 이름 (meta.categories 의 sub_name) */
  industry: string;
  /** 거리 한도(km) */
  maxKm: number;
  priority: Priority;
}

export interface RecommendedDong {
  rank: number;
  dong_code: string;
  dong_name: string;
  gu: string;
  t_score: number;
  score: number;
  z_priority: number;
  z_distance: number;
  metrics: {
    same_count: number;
    total_stores: number;
    same_share: number;
    dist_km: number;
    visit_pop: number | null;
  };
  widened_to_mid: boolean;
  mid_name: string | null;
  mid_count: number | null;
  redev_overlap: boolean | null;
  redev_names: string[];
  reason: {
    priority_value: number;
    candidates_mean: number;
    dist_km: number;
    candidates_mean_dist_km: number;
  };
}

export interface RecommendResult {
  results: RecommendedDong[];
  candidates_count: number;
  industry: string;
  max_km: number;
  priority: Priority;
  asof: { stores: string; visit_pop: string | null };
}

export type RecommendErrorCode =
  | "TOO_FEW_CANDIDATES" // 후보 동 3곳 미만
  | "ZERO_STDDEV" // 후보 동의 지표 값이 모두 같음
  | "ZERO_TOTAL_STORES" // 전체 점포 수가 0인 후보 동이 있음
  | "UNKNOWN_INDUSTRY" // 목록에 없는 업종
  | "VISIT_POP_UNAVAILABLE" // 방문인구를 못 받은 후보 동이 있음
  | "UNKNOWN_PRIORITY" // 약속한 네 가지가 아닌 우선순위
  | "MISSING_COUNT"; // 표에 그 업종의 점포 수 칸이 없음 (0곳으로 짐작하지 않음)

export class RecommendError extends Error {
  readonly code: RecommendErrorCode;
  constructor(code: RecommendErrorCode, detail: string) {
    super(`${code}: ${detail}`);
    this.name = "RecommendError";
    this.code = code;
  }
}

const TOP_N = 3;
const Z_LIMIT = 3.0;
const FEW_STORES = 5;

function candidatesOf(table: DongTable, maxKm: number): Dong[] {
  return table.dongs.filter(
    (d) => d.dist_km <= maxKm && d.dong_code !== table.meta.origin.dong_code,
  );
}

/** "오가는 사람이 많은 곳"을 고를 수 있는지. 후보 동 모두에 방문인구가 있어야 합니다. */
export function canUseVisitors(table: DongTable, maxKm: number): boolean {
  const candidates = candidatesOf(table, maxKm);
  return candidates.length > 0 && candidates.every((d) => d.visit_pop !== null);
}

function countOf(counts: Record<string, number>, key: string, dong: Dong): number {
  const n = counts[key];
  if (n === undefined) {
    throw new RecommendError("MISSING_COUNT", `${dong.dong_name}에 "${key}" 점포 수가 없습니다`);
  }
  return n;
}

function mean(values: number[]): number {
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

/** 표준점수. 표준편차는 n으로 나눕니다. 낮을수록 좋은 지표는 부호를 뒤집고 ±3.0에서 자릅니다. */
function zScores(values: number[], lowerIsBetter: boolean, label: string): number[] {
  // 값이 모두 같을 때 소수 계산 오차로 표준편차가 0이 아니게 나올 수 있어 값끼리 직접 비교합니다.
  if (values.every((v) => v === values[0])) {
    throw new RecommendError("ZERO_STDDEV", `후보 동의 ${label} 값이 모두 같습니다`);
  }
  const m = mean(values);
  const sd = Math.sqrt(mean(values.map((v) => (v - m) ** 2)));
  return values.map((v) => {
    const z = lowerIsBetter ? (m - v) / sd : (v - m) / sd;
    return Math.min(Z_LIMIT, Math.max(-Z_LIMIT, z));
  });
}

/** 동점 판정용. 소수 계산 오차(약 1e-15)만큼의 차이는 같은 점수로 봅니다. */
const tieKey = (score: number): number => Math.round(score * 1e9);

export function recommend(table: DongTable, options: RecommendOptions): RecommendResult {
  const { industry, maxKm, priority } = options;

  const category = table.meta.categories.find((c) => c.sub_name === industry);
  if (!category) {
    throw new RecommendError("UNKNOWN_INDUSTRY", `"${industry}"는 업종 목록에 없습니다`);
  }

  // 1. 후보: 거리 한도 안의 동. 출발 동은 뺍니다.
  const candidates = candidatesOf(table, maxKm);
  if (candidates.length < TOP_N) {
    throw new RecommendError("TOO_FEW_CANDIDATES", `${maxKm}km 안의 후보 동이 ${candidates.length}곳입니다`);
  }
  const noStores = candidates.find((d) => d.total_stores === 0);
  if (noStores) {
    throw new RecommendError("ZERO_TOTAL_STORES", `${noStores.dong_name}의 전체 점포 수가 0입니다`);
  }

  const sameCounts = candidates.map((d) => countOf(d.sub_counts, industry, d));
  const shares = candidates.map((d, i) => sameCounts[i]! / d.total_stores);
  const distances = candidates.map((d) => d.dist_km);

  // 2~3. 지표를 후보 동 전체에서 표준점수로 바꾸고 ±3.0에서 자릅니다.
  let values: number[];
  let zPriority: number[];
  const zDistance = zScores(distances, true, "거리");
  switch (priority) {
    case "few_competitors":
      values = shares;
      zPriority = zScores(values, true, "동종 점포 비중");
      break;
    case "clustered":
      values = shares;
      zPriority = zScores(values, false, "동종 점포 비중");
      break;
    case "visitors":
      values = candidates.map((d) => {
        if (d.visit_pop === null) {
          throw new RecommendError("VISIT_POP_UNAVAILABLE", `${d.dong_name}의 방문인구 자료가 없습니다`);
        }
        return d.visit_pop;
      });
      zPriority = zScores(values, false, "방문인구");
      break;
    case "near":
      values = distances;
      zPriority = zDistance;
      break;
    default:
      throw new RecommendError("UNKNOWN_PRIORITY", String(priority));
  }

  const valuesMean = mean(values);
  const distancesMean = mean(distances);

  // 4. 추천 점수. "가까운 곳"이면 거리의 표준점수만 씁니다.
  const scored = candidates.map((dong, i) => ({
    dong,
    i,
    score: priority === "near" ? zDistance[i]! : (zPriority[i]! + zDistance[i]!) / 2,
  }));

  // 5. 높은 순 3곳. 동점이면 가까운 동이 먼저입니다.
  scored.sort((a, b) => tieKey(b.score) - tieKey(a.score) || a.dong.dist_km - b.dong.dist_km);

  const results = scored.slice(0, TOP_N).map(({ dong, i, score }, index): RecommendedDong => {
    const widened = sameCounts[i]! < FEW_STORES;
    return {
      rank: index + 1,
      dong_code: dong.dong_code,
      dong_name: dong.dong_name,
      gu: dong.gu,
      t_score: score * 10 + 50,
      score,
      z_priority: zPriority[i]!,
      z_distance: zDistance[i]!,
      metrics: {
        same_count: sameCounts[i]!,
        total_stores: dong.total_stores,
        same_share: shares[i]!,
        dist_km: dong.dist_km,
        visit_pop: dong.visit_pop,
      },
      // 동종 점포가 5곳 미만이면 중분류 값을 함께 보여 줍니다. 점수는 소분류 비중 그대로입니다.
      widened_to_mid: widened,
      mid_name: widened ? category.mid_name : null,
      mid_count: widened ? countOf(dong.mid_counts, category.mid_name, dong) : null,
      redev_overlap: dong.redev_overlap,
      redev_names: [...dong.redev_names],
      reason: {
        priority_value: values[i]!,
        candidates_mean: valuesMean,
        dist_km: dong.dist_km,
        candidates_mean_dist_km: distancesMean,
      },
    };
  });

  return {
    results,
    candidates_count: candidates.length,
    industry,
    max_km: maxKm,
    priority,
    asof: { stores: table.meta.store_data_asof, visit_pop: table.meta.visit_pop_asof },
  };
}
