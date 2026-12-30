// 행정동 표 out/dong_table.json 을 만듭니다 (지시서 과제 2, 프롬프트 2).
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { OUT, readCategories, readGus, readStores, readZones, readZoneStores, ZONE_STORES_NAME } from "./inputs";

type Row = Record<string, string>;
const ORIGIN_ZONE = "중동5";

const { asof, rows } = readStores();
const gus = readGus();
const categories = readCategories();
const zones = readZones();
const zoneStores = readZoneStores();

/** 비었거나 부산을 벗어난 좌표는 null */
function coord(r: Row): { lat: number; lng: number } | null {
  const lat = Number(r["위도"]);
  const lng = Number(r["경도"]);
  return lat > 34.8 && lat < 35.5 && lng > 128.7 && lng < 129.4 ? { lat, lng } : null;
}
function center(list: Row[]) {
  const points = list.map(coord).filter((p) => p !== null);
  if (!points.length) throw new Error("좌표가 있는 점포가 없습니다");
  return {
    lat: points.reduce((s, p) => s + p.lat, 0) / points.length,
    lng: points.reduce((s, p) => s + p.lng, 0) / points.length,
    without: list.length - points.length,
  };
}
/** 구면 거리 공식(km) */
function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}
const round = (n: number, digits: number) => Number(n.toFixed(digits));
const count = (list: Row[], column: string, value: string) => list.filter((r) => r[column] === value).length;

// 업종 이름이 원자료와 글자까지 같은지, 한 소분류가 여러 중분류에 있지 않은지
const midsOf = new Map<string, Set<string>>();
for (const r of rows) {
  const sub = r["상권업종소분류명"]!;
  if (!midsOf.has(sub)) midsOf.set(sub, new Set());
  midsOf.get(sub)!.add(`${r["상권업종대분류명"]} > ${r["상권업종중분류명"]}`);
}
const mismatched = categories.filter((c) => {
  const found = midsOf.get(c.sub_name);
  return found?.size !== 1 || !found.has(`${c.major_name} > ${c.mid_name}`);
});
if (mismatched.length) throw new Error(`원자료와 안 맞는 업종: ${mismatched.map((c) => c.sub_name).join(", ")}`);
const mids = [...new Set(categories.map((c) => c.mid_name))];

// 출발지
const originCenter = center(zoneStores);
const zoneAddresses = new Set(zoneStores.map((r) => r["지번주소"]));
const originDongs = new Map(
  rows.filter((r) => zoneAddresses.has(r["지번주소"]!)).map((r) => [r["행정동코드"]!, r["행정동명"]!]),
);
if (originDongs.size !== 1) throw new Error(`구역 점포의 행정동이 1개가 아닙니다: ${[...originDongs.values()].join(", ")}`);
const [originCode, originName] = [...originDongs][0]!;

// 행정동별 집계
const byDong = new Map<string, Row[]>();
for (const r of rows) {
  if (!gus.includes(r["시군구명"]!)) continue;
  const code = r["행정동코드"]!;
  if (!byDong.has(code)) byDong.set(code, []);
  byDong.get(code)!.push(r);
}
const otherZones = zones.filter((z) => z["구역"] !== ORIGIN_ZONE && gus.includes(z["구"]!));
const unknownZones = otherZones.filter((z) => z["행정동"] === "미확인");

/** 근거 칸에 "법정동 ○○동"이 적힌 미확인 구역은 그 법정동에 걸친 행정동에만 있을 수 있습니다. 없으면 구 전체가 후보입니다. */
function mayBeIn(zone: Row, gu: string, list: Row[]): boolean {
  if (zone["구"] !== gu) return false;
  const legalDong = zone["근거"]!.match(/^법정동 ([가-힣]+동)/)?.[1];
  return !legalDong || list.some((r) => r["법정동명"] === legalDong);
}

let withoutCoord = 0;
const dongs = [...byDong].sort(([a], [b]) => a.localeCompare(b)).map(([dong_code, list]) => {
  const { lat, lng, without } = center(list);
  withoutCoord += without;
  const dong_name = list[0]!["행정동명"]!;
  const gu = list[0]!["시군구명"]!;
  const redev_names = otherZones.filter((z) => z["구"] === gu && z["행정동"] === dong_name).map((z) => z["구역"]!);
  // 이 동에 있을 수도 있는 미확인 구역이 남아 있으면 "걸치지 않음(false)"이라고 말할 수 없어 null 로 둡니다.
  const unsure = unknownZones.some((z) => mayBeIn(z, gu, list));
  return {
    dong_code,
    dong_name,
    gu,
    lat: round(lat, 6),
    lng: round(lng, 6),
    dist_km: round(distanceKm(originCenter, { lat, lng }), 2),
    total_stores: list.length,
    sub_counts: Object.fromEntries(categories.map((c) => [c.sub_name, count(list, "상권업종소분류명", c.sub_name)])),
    mid_counts: Object.fromEntries(mids.map((m) => [m, count(list, "상권업종중분류명", m)])),
    visit_pop: null,
    redev_overlap: redev_names.length ? true : unsure ? null : false,
    redev_names,
  };
});

const table = {
  meta: {
    store_data_asof: asof,
    visit_pop_asof: null,
    target_gus: gus,
    origin: {
      name: "중동5구역",
      address: "부산 해운대구 중동 785-8 일원",
      dong_code: originCode,
      dong_name: originName,
      lat: round(originCenter.lat, 6),
      lng: round(originCenter.lng, 6),
      coord_source: `${ZONE_STORES_NAME}의 점포 ${zoneStores.length}곳 좌표 평균`,
    },
    center_method: "그 동에 있는 모든 업종 점포 좌표의 평균(행정동 경계의 중심이 아님)",
    redev_overlap_method:
      `구역이 속한 행정동 수준의 어림이며 구역 경계로 판단한 것이 아님. ` +
      `대상 구의 재개발 구역 ${otherZones.length}곳(중동5 제외) 중 행정동 미확인 ${unknownZones.length}곳. ` +
      `미확인 구역이 있을 수 있는 동은 null(모름). ` +
      `대표 지번이 속한 동만 true 이며, 넓은 구역이 옆 동에 걸친 경우는 잡지 못함`,
    categories,
    generated_at: new Date().toLocaleDateString("sv-SE"),
  },
  dongs,
};
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(table, null, 2) + "\n");

console.log(`저장: out/dong_table.json (${dongs.length}개 동, 업종 ${categories.length}개, 중분류 ${mids.length}개)`);
console.log(`출발지: ${originName}(${originCode}) ${table.meta.origin.lat}, ${table.meta.origin.lng}`);
console.log(`좌표 없는 점포: ${withoutCoord}곳 / 이름이 안 맞는 소분류: 없음`);
console.log(`재개발 걸침: ${table.meta.redev_overlap_method}`);
