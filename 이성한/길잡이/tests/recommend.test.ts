// 시험용으로 지어낸 값입니다. 실제 동네 자료가 아닙니다.
import { describe, expect, it } from "vitest";
import {
  canUseVisitors,
  recommend,
  RecommendError,
  type Dong,
  type DongTable,
  type Priority,
  type RecommendErrorCode,
} from "../src/recommend";

const SUB = "가상소분류";
const MID = "가상중분류";

function dong(name: string, dist_km: number, same: number, extra: Partial<Dong> = {}): Dong {
  return {
    dong_code: `code-${name}`,
    dong_name: name,
    gu: "가상구",
    lat: 0,
    lng: 0,
    dist_km,
    total_stores: 100,
    sub_counts: { [SUB]: same },
    mid_counts: { [MID]: same + 20 },
    visit_pop: null,
    redev_overlap: false,
    redev_names: [],
    ...extra,
  };
}

function table(dongs: Dong[]): DongTable {
  return {
    meta: {
      store_data_asof: "2026-09-30",
      visit_pop_asof: null,
      origin: { dong_code: "code-출발" },
      categories: [{ sub_name: SUB, mid_name: MID }],
    },
    dongs: [dong("출발", 0, 50), ...dongs],
  };
}

const run = (t: DongTable, priority: Priority, maxKm = 100) =>
  recommend(t, { industry: SUB, maxKm, priority });
const names = (t: DongTable, priority: Priority, maxKm?: number) =>
  run(t, priority, maxKm).results.map((r) => r.dong_name);
const errorCode = (fn: () => unknown): RecommendErrorCode | "오류 없음" => {
  try {
    fn();
  } catch (e) {
    if (e instanceof RecommendError) return e.code;
    throw e;
  }
  return "오류 없음";
};

/** 지시서의 손 계산 예 */
const abcd = () => [dong("A", 1, 10), dong("B", 2, 20), dong("C", 3, 30), dong("D", 4, 40)];

describe("recommend", () => {
  it("① 손 계산 예: few_competitors와 near의 T점수와 순서", () => {
    for (const priority of ["few_competitors", "near"] as const) {
      const { results } = run(table(abcd()), priority);
      expect(results.map((r) => r.dong_name)).toEqual(["A", "B", "C"]);
      expect(results.map((r) => r.t_score.toFixed(2))).toEqual(["63.42", "54.47", "45.53"]);
      expect(results.map((r) => r.rank)).toEqual([1, 2, 3]);
    }
  });

  it("② clustered: 모두 50점이면 가까운 순", () => {
    // 입력 순서를 뒤집어도 가까운 순이어야 합니다.
    for (const dongs of [abcd(), abcd().reverse()]) {
      const { results } = run(table(dongs), "clustered");
      expect(results.map((r) => r.dong_name)).toEqual(["A", "B", "C"]);
      expect(results.map((r) => r.t_score.toFixed(2))).toEqual(["50.00", "50.00", "50.00"]);
    }
  });

  it("③ 출발 동은 후보에서 빠짐", () => {
    const result = run(table(abcd()), "near");
    expect(result.candidates_count).toBe(4);
    expect(result.results.map((r) => r.dong_name)).not.toContain("출발");
  });

  it("④ 거리 한도 밖의 동은 빠지고, 한도와 같은 거리는 들어감", () => {
    const t = table([...abcd(), dong("먼동", 4.01, 0)]);
    const result = run(t, "few_competitors", 4);
    expect(result.candidates_count).toBe(4);
    expect(result.results.map((r) => r.dong_name)).not.toContain("먼동");
  });

  it("⑤ 낮을수록 좋은 지표는 부호를 뒤집음", () => {
    const few = run(table(abcd()), "few_competitors").results[0]!;
    expect(few.z_priority).toBeCloseTo(1.3416, 4);
    expect(few.z_distance).toBeCloseTo(1.3416, 4);
    const clustered = run(table(abcd()), "clustered").results[0]!;
    expect(clustered.z_priority).toBeCloseTo(-1.3416, 4);
  });

  it("⑥ 표준점수를 +3.0과 -3.0에서 자름", () => {
    // 12곳 중 한 곳만 비중이 크게 다르면 자르기 전 z는 √11 ≒ 3.317입니다.
    const near11 = Array.from({ length: 11 }, (_, i) => dong(`보통${i}`, 1 + i * 0.1, 10));
    const outlier = dong("튀는동", 0.9, 90);
    const t = table([...near11, outlier]);
    const top = run(t, "clustered").results[0]!;
    expect(top.dong_name).toBe("튀는동");
    expect(top.z_priority).toBe(3);

    // 경쟁이 적은 곳에서는 비중이 -3.0입니다. 혼자만 가까워 거리는 +3.0이라 모두 동점이 되고, 가까운 이 동이 1위입니다.
    const same11 = Array.from({ length: 11 }, (_, i) => dong(`같은${i}`, 50, 10));
    const both = run(table([...same11, dong("튀는동", 1, 90)]), "few_competitors").results[0]!;
    expect(both).toMatchObject({ dong_name: "튀는동", z_priority: -3, z_distance: 3, t_score: 50 });
  });

  it("⑦ near는 거리의 표준점수만 씀", () => {
    // 비중은 가까울수록 불리하게 두어도 순서와 점수가 거리로만 정해집니다.
    const t = table([dong("A", 1, 90), dong("B", 2, 50), dong("C", 3, 10), dong("D", 4, 0)]);
    const { results } = run(t, "near");
    expect(results.map((r) => r.dong_name)).toEqual(["A", "B", "C"]);
    for (const r of results) expect(r.score).toBe(r.z_distance);
  });

  it("⑧ visitors는 방문인구가 많은 동이 위", () => {
    // 거리가 같은 두 동끼리는 방문인구만으로 순서가 갈립니다: 많음 > 중간(2km), 보통 > 적음(3km).
    const t = table([
      dong("적음", 3, 10, { visit_pop: 100 }),
      dong("중간", 2, 10, { visit_pop: 5000 }),
      dong("보통", 3, 10, { visit_pop: 3000 }),
      dong("많음", 2, 10, { visit_pop: 9000 }),
    ]);
    expect(names(t, "visitors")).toEqual(["많음", "중간", "보통"]);
    expect(run(t, "visitors").results[0]!.reason.priority_value).toBe(9000);
  });

  it("⑨ 방문인구가 하나라도 없으면 visitors를 쓸 수 없음", () => {
    const full = abcd().map((d) => ({ ...d, visit_pop: d.dist_km * 100 }));
    expect(canUseVisitors(table(full), 100)).toBe(true);
    const missing = table([...full.slice(0, 3), { ...full[3]!, visit_pop: null }]);
    expect(canUseVisitors(missing, 100)).toBe(false);
    expect(errorCode(() => run(missing, "visitors"))).toBe("VISIT_POP_UNAVAILABLE");
    // 거리 한도 밖의 동에만 없으면 쓸 수 있습니다.
    expect(canUseVisitors(missing, 3)).toBe(true);
    // 다른 우선순위에는 영향이 없습니다.
    expect(errorCode(() => run(missing, "near"))).toBe("오류 없음");
  });

  it("⑩ 동종 점포가 5곳 미만이면 중분류 값을 함께 표시", () => {
    const t = table([dong("넷", 1, 4), dong("다섯", 2, 5), dong("많음", 3, 40)]);
    const byName = Object.fromEntries(run(t, "near").results.map((r) => [r.dong_name, r]));
    expect(byName["넷"]).toMatchObject({ widened_to_mid: true, mid_name: MID, mid_count: 24 });
    expect(byName["다섯"]).toMatchObject({ widened_to_mid: false, mid_name: null, mid_count: null });
    // 점수 계산은 소분류 비중 그대로입니다.
    expect(byName["넷"]!.metrics.same_share).toBe(0.04);
  });

  it("⑪ 정해지지 않은 경우는 이름 붙은 오류를 냄", () => {
    expect(errorCode(() => run(table(abcd()), "near", 2))).toBe("TOO_FEW_CANDIDATES");
    // 0.1은 평균을 낼 때 소수 오차가 생기는 값입니다.
    const sameShare = table([dong("A", 1, 10), dong("B", 2, 10), dong("C", 3, 10)]);
    expect(errorCode(() => run(sameShare, "few_competitors"))).toBe("ZERO_STDDEV");
    const sameDist = table([dong("A", 1.1, 10), dong("B", 1.1, 20), dong("C", 1.1, 30)]);
    expect(errorCode(() => run(sameDist, "few_competitors"))).toBe("ZERO_STDDEV");
    const empty = table([...abcd(), dong("빈동", 2, 0, { total_stores: 0 })]);
    expect(errorCode(() => run(empty, "few_competitors"))).toBe("ZERO_TOTAL_STORES");
    expect(
      errorCode(() => recommend(table(abcd()), { industry: "없는업종", maxKm: 100, priority: "near" })),
    ).toBe("UNKNOWN_INDUSTRY");
  });

  it("⑫ 같은 입력이면 결과가 같고 입력 표가 바뀌지 않음", () => {
    const t = table(abcd());
    const before = structuredClone(t);
    const first = run(t, "clustered");
    expect(run(t, "clustered")).toEqual(first);
    expect(t).toEqual(before);
  });

  it("더함: 표에 업종 칸이 없으면 0곳으로 짐작하지 않고 오류를 냄", () => {
    const t = table([...abcd(), dong("칸없음", 2, 0, { sub_counts: {} })]);
    expect(errorCode(() => run(t, "few_competitors"))).toBe("MISSING_COUNT");
  });

  it("더함: 재개발 구역 정보와 자료 기준 시점이 결과에 따라 나옴 (R05, R06)", () => {
    const t = table([dong("A", 1, 10, { redev_overlap: true, redev_names: ["가상1구역"] }), ...abcd().slice(1)]);
    const result = run(t, "few_competitors");
    expect(result.results[0]).toMatchObject({ redev_overlap: true, redev_names: ["가상1구역"] });
    expect(result.asof).toEqual({ stores: "2026-09-30", visit_pop: null });
    expect(result.results[0]!.reason).toMatchObject({ priority_value: 0.1, dist_km: 1, candidates_mean_dist_km: 2.5 });
    expect(result.results[0]!.reason.candidates_mean).toBeCloseTo(0.25, 10);
  });
});
