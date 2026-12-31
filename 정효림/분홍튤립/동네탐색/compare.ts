import { readFile } from "node:fs/promises";
import type { Dong } from "../../../이하은/분홍튤립/랭그래프/src/steps.ts";

type Area = Dong & { schools: { students: number; count: number } };
type School = { elem_students: number; total_students: number; total_count: number };
const read = (path: string) => readFile(new URL(path, import.meta.url), "utf8");

export async function loadLocal() {
  const [base, school, census] = await Promise.all([
    read("../../../차현우/길잡이/data/dong_table.json"),
    read("../학교자료/dong_schools.json"),
    read("../인구총조사/부산_행정동별_인구_요약_2025.csv"),
  ]);
  const { meta, dongs } = JSON.parse(base);
  const schools: Record<string, School> = JSON.parse(school).dongs;
  // 현재 요약 파일은 따옴표와 필드 안 쉼표가 없는 단순 표다.
  const [header, ...lines] = census.trim().split(/\r?\n/);
  const fields = header.split(",");
  const seniors = new Map<string, number>();
  for (const line of lines) {
    const cells = line.split(",");
    if (cells[fields.indexOf("앱 62개 동")] === "아니오") continue;
    const code = cells[fields.indexOf("행정동코드")];
    const n = cells[fields.indexOf("65세이상")];
    if (line.includes('"') || cells.length !== fields.length || !code || seniors.has(code))
      throw Error("인구 요약표 형식이나 중복 코드를 확인해 주세요.");
    if (/^\d+$/.test(n)) seniors.set(code, Number(n));
  }
  const rows = (dongs as Area[]).map(d => {
    const s = schools[d.dong_code];
    if (!s || s.total_students !== d.schools.students || s.total_count !== d.schools.count)
      throw Error(d.dong_name + " 학교 집계 확인 필요");
    return { ...d, elementary: s.elem_students, seniors: seniors.get(d.dong_code) };
  });
  return {
    rows, origin: String(meta.origin.dong_code),
    industries: meta.categories.map((c: {sub_name: string}) => c.sub_name) as string[],
    source: { 출발지: meta.origin.name, 방문인구: meta.visit_pop_asof, 점포: meta.store_data_asof,
      학교: "한국교육학술정보원 학교알리미 2026년 공시 · 동 중심 1km", 인구: "KOSIS 인구총조사 2025년 11월" },
  };
}

export type Data = Awaited<ReturnType<typeof loadLocal>>;
const directions = { 초등학생: -1, 초중고학생: -1, 고령인구: -1, 방문인구: -1, 동종점포적음: 1, 동종점포많음: -1, 거리: 1 };
export type Key = keyof typeof directions;
export type Request = { industry: string; km: number; priority: Key[] };

/** 사용자가 확인한 순서대로 비교한다. 앞 기준이 같을 때만 다음 기준을 쓴다. */
export function eligibleRows(data: Data, { industry, km, priority }: Request) {
  if (!data.industries.includes(industry) || !Number.isFinite(km) || km <= 0 || km > 100)
    throw Error("업종과 반경을 확인해 주세요.");
  if (!priority.length || priority.some(k => !Object.hasOwn(directions, k)) ||
      new Set(priority).size !== priority.length ||
      (priority.includes("동종점포적음") && priority.includes("동종점포많음")))
    throw Error("우선순위를 다시 선택해 주세요.");
  return data.rows.filter(d => d.redev_overlap === false && d.dong_code !== data.origin &&
    Number.isFinite(d.dist_km) && d.dist_km >= 0 && d.dist_km <= km);
}

export function metric(d: Data["rows"][number], industry:string, key:Key) {
  switch (key) {
    case "초등학생": return d.elementary;
    case "초중고학생": return d.schools.students;
    case "고령인구": return d.seniors;
    case "방문인구": return d.visit_pop;
    case "거리": return d.dist_km;
    default: return d.sub_counts[industry];
  }
}

export function compare(data: Data, request: Request, readMetric = metric) {
  const {industry,priority} = request;
  const eligible = eligibleRows(data, request);
  const candidates = eligible.map(d => {
    return { code: d.dong_code, name: d.dong_name, km: d.dist_km,
      evidence: priority.map(key => ({ key, value: readMetric(d,industry,key) })) };
  }).filter(c => c.evidence.every(e => Number.isFinite(e.value)));
  candidates.sort((a,b) => {
    for (const [i,key] of priority.entries()) {
      const diff = directions[key] * (a.evidence[i].value! - b.evidence[i].value!);
      if (diff) return diff;
    }
    return a.km - b.km || a.code.localeCompare(b.code);
  });
  return { total: candidates.length, missing: eligible.length - candidates.length,
    top: candidates.slice(0,3), source: data.source,
    question: candidates.length < 3 ? "검색 반경을 넓혀 다시 찾아볼까요?" : null };
}

if (import.meta.main) {
  const data = await loadLocal();
  const [industry = "김밥/만두/분식", radius = "3", ...keys] = process.argv.slice(2);
  if (industry === "--list") {
    console.log(data.industries.join(", "));
    console.log(Object.keys(directions).join(", "));
  } else {
    const priority: Key[] = keys.length ? keys as Key[] : ["초등학생", "동종점포적음"];
    const result = compare(data, { industry, km: Number(radius), priority });
    console.log(`${result.source.출발지}에서 ${radius}km 이내 · ${industry} · ${priority.join(" → ")}`);
    console.log(`후보 ${result.total}곳 · 자료 누락으로 제외 ${result.missing}곳`);
    for (const d of result.top) {
      const facts = d.evidence.filter(e => e.key !== "거리").map(e => {
        const label = e.key.startsWith("동종점포") ? "동종 점포" : e.key === "고령인구" ? "65세 이상" : e.key;
        return `${label} ${e.value!.toLocaleString("ko-KR")}${label === "동종 점포" ? "곳" : "명"}`;
      });
      console.log([d.name, d.km + "km", ...facts].join(" · "));
    }
    if (result.question) console.log(result.question);
    console.log("직선거리 기준이며 재개발 겹침 또는 확인 필요 지역을 제외했어요.");
    console.log(`점포 ${result.source.점포} · 방문인구 ${result.source.방문인구} · ${result.source.학교} · ${result.source.인구}`);
  }
}
