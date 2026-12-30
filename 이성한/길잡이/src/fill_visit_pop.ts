// 생활인구 API에서 가장 최근 월의 방문인구를 받아 out/dong_table.json 을 채웁니다 (지시서 프롬프트 4).
// 공식 명세: https://www.data.go.kr/data/15164376/openapi.do
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { OUT, ROOT } from "./inputs";
import { sumVisitPop, type PopRow } from "./visit_pop";

const URL_BASE = "https://apis.data.go.kr/6260000/DongPopAgeService/getDongPopAge";
const PAGE_SIZE = 1000;

if (existsSync(join(ROOT, ".env"))) process.loadEnvFile(join(ROOT, ".env"));
const key = process.env["DATA_GO_KR_KEY"]?.trim();
if (!key) {
  console.error("이성한/길잡이/.env 의 DATA_GO_KR_KEY 가 비어 있습니다. 표는 바꾸지 않았습니다.");
  process.exit(1);
}
const encodedKey = key.includes("%") ? key : encodeURIComponent(key);
const hideKey = (s: string) => s.replaceAll(key, "<키>").replaceAll(encodedKey, "<키>");

async function request(stdYm: string, pageNo: number): Promise<{ rows: PopRow[]; total: number }> {
  await new Promise((r) => setTimeout(r, 1100)); // 초당 1회 이하
  const query = `serviceKey=${encodedKey}&pageNo=${pageNo}&numOfRows=${PAGE_SIZE}&resultType=json&stdYm=${stdYm}`;
  const res = await fetch(`${URL_BASE}?${query}`, { signal: AbortSignal.timeout(30_000) });
  const text = await res.text();
  // 자료가 없는 달은 resultType=json 이어도 XML로 옵니다.
  if (/<resultCode>\s*03\s*<\/resultCode>/.test(text)) return { rows: [], total: 0 };
  let data: any;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`JSON이 아닌 응답(HTTP ${res.status}): ${hideKey(text).slice(0, 300)}`);
  }
  const { header, body } = data.response ?? data;
  const code = String(header?.resultCode ?? "없음");
  if (code === "03") return { rows: [], total: 0 }; // NODATA_ERROR
  if (!/^0+$/.test(code)) throw new Error(`API 오류 ${code}: ${hideKey(String(header?.resultMsg ?? text)).slice(0, 300)}`);
  const item = body?.items?.item ?? [];
  return { rows: Array.isArray(item) ? item : [item], total: Number(body?.totalCount ?? 0) };
}

// 이번 달부터 거꾸로 최대 12개월을 찾아 자료가 있는 가장 최근 월을 씁니다.
const now = new Date();
let stdYm = "";
let rows: PopRow[] = [];
for (let back = 0; back < 12 && !rows.length; back++) {
  const month = new Date(now.getFullYear(), now.getMonth() - back, 1);
  stdYm = `${month.getFullYear()}${String(month.getMonth() + 1).padStart(2, "0")}`;
  const first = await request(stdYm, 1);
  rows = first.rows;
  for (let page = 2; rows.length && rows.length < first.total; page++) {
    const next = await request(stdYm, page);
    if (!next.rows.length) throw new Error(`전체 ${first.total}줄 중 ${rows.length}줄만 받았습니다`);
    rows.push(...next.rows);
  }
}
if (!rows.length) throw new Error("최근 12개월에 자료가 없습니다");
if (rows.some((r) => String(r.stdYm) !== stdYm)) throw new Error("요청한 월과 다른 월이 응답에 있습니다");

mkdirSync(join(ROOT, "data", "raw"), { recursive: true });
writeFileSync(join(ROOT, "data", "raw", `생활인구_행정동연령_${stdYm}.json`), JSON.stringify(rows, null, 1));

const table = JSON.parse(readFileSync(OUT, "utf8"));
const { values, ages, problems, duplicates } = sumVisitPop(rows, table.dongs);
for (const d of table.dongs) d.visit_pop = values.get(d.dong_code) ?? null;
const filled = table.dongs.filter((d: any) => d.visit_pop !== null).length;
table.meta.visit_pop_asof = filled ? `${stdYm.slice(0, 4)}-${stdYm.slice(4)}` : null;
writeFileSync(OUT, JSON.stringify(table, null, 2) + "\n");

console.log(`기준 월 ${stdYm}, 받은 줄 ${rows.length}(똑같은 줄 ${duplicates}개는 합침), 연령 구분 ${ages.length}개: ${ages.join(", ")}`);
console.log(`방문인구 숫자 ${filled}개 동, null ${table.dongs.length - filled}개 동`);
for (const p of problems) console.log(`null  ${p}`);
