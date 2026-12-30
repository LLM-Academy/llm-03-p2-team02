import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { readCsv } from "./csv";

export const ROOT = join(import.meta.dirname, "..");
export const OUT = join(ROOT, "out", "dong_table.json");

function need(path: string): string {
  if (!existsSync(path)) throw new Error(`파일이 없습니다: ${path}`);
  return path;
}

export function readStores() {
  const dir = need(join(ROOT, "data", "raw"));
  const files = readdirSync(dir).filter((f) => f.normalize("NFC").includes("상가(상권)정보_부산_"));
  if (files.length !== 1) throw new Error(`상가정보 부산 파일이 1개여야 하는데 ${files.length}개입니다`);
  const asof = files[0]!.match(/_(\d{4})(\d{2})\.csv$/);
  if (!asof) throw new Error("상가정보 파일 이름에서 기준 연월을 찾지 못했습니다");
  const lastDay = new Date(Date.UTC(+asof[1]!, +asof[2]!, 0)).getUTCDate();
  return {
    asof: `${asof[1]}-${asof[2]}-${lastDay}`,
    rows: readCsv(join(dir, files[0]!), [
      "상권업종대분류명", "상권업종중분류명", "상권업종소분류명",
      "시군구명", "행정동코드", "행정동명", "법정동명", "지번주소", "경도", "위도",
    ]),
  };
}

export const readGus = () => readCsv(need(join(ROOT, "data", "대상_구.csv")), ["구"]).map((r) => r["구"]!);

export const readCategories = () =>
  readCsv(need(join(ROOT, "data", "업종_25개.csv")), ["대분류명", "중분류명", "소분류명"]).map((r) => ({
    sub_name: r["소분류명"]!,
    mid_name: r["중분류명"]!,
    major_name: r["대분류명"]!,
  }));

export const readZones = () =>
  readCsv(need(join(ROOT, "data", "구역_행정동.csv")), ["구역", "구", "행정동", "근거"]);

/** 정효림 폴더의 구역 안 점포 목록. 다른 곳에 있으면 --zone-stores=경로 로 알려 줍니다. */
export const ZONE_STORES_NAME = "정효림/중동5구역_자료/중동5_구역안_점포목록_2026-09.csv";
export function readZoneStores() {
  const arg = process.argv.find((a) => a.startsWith("--zone-stores="))?.slice("--zone-stores=".length);
  return readCsv(need(arg ?? join(ROOT, "..", "..", ZONE_STORES_NAME)), ["지번주소", "위도", "경도"]);
}
