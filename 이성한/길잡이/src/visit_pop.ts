// 생활인구 API 응답(연령별 줄)을 행정동별 방문인구로 바꾸는 순수 함수

export interface PopRow {
  stdYm: string;
  hcode: string;
  hname: string | null; // 비어 있는 줄도 있음. 예: "사상구 모라1동"
  ages: string;
  vpopAvg: string | number;
}

const norm = (s: string) => s.replace(/^부산광역시\s*/, "").replace(/\s+/g, "");

/** 동마다 모든 연령의 방문인구를 더합니다. 못 맞춘 동은 null 로 두고 짐작하지 않습니다. */
export function sumVisitPop(received: PopRow[], dongs: { dong_code: string; dong_name: string; gu: string }[]) {
  // 2026년 8·9월 자료는 API가 똑같은 줄을 두 번씩 줍니다. 모든 값이 같은 줄만 하나로 합칩니다.
  const rows = [...new Map(received.map((r) => [JSON.stringify([r.stdYm, r.hcode, r.hname, r.ages, r.vpopAvg]), r])).values()];
  const duplicates = received.length - rows.length;
  const ages = [...new Set(rows.map((r) => r.ages))].sort();
  const total = ages.filter((a) => /계|전체|total|all/i.test(a));
  if (total.length) throw new Error(`연령에 합계로 보이는 값(${total.join(", ")})이 있어 더하면 두 번 세게 됩니다. 확인이 필요합니다`);
  if (new Set(rows.map((r) => r.stdYm)).size > 1) throw new Error("기준년월이 섞여 있습니다");

  const groups = new Map<string, PopRow[]>();
  for (const r of rows) {
    const key = norm(r.hname ?? "");
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  const values = new Map<string, number | null>();
  const problems: string[] = [];
  for (const d of dongs) {
    const name = `${d.gu} ${d.dong_name}`;
    const list = groups.get(norm(name)) ?? [];
    const numbers = list.map((r) => (String(r.vpopAvg).trim() === "" ? NaN : Number(String(r.vpopAvg).replace(/,/g, ""))));
    const sum = numbers.reduce((a, b) => a + b, 0);
    let why = "";
    if (!list.length) why = "응답에 이 동이 없음";
    else if (new Set(list.map((r) => r.ages)).size !== list.length) why = "같은 연령이 두 줄 이상 있음";
    else if (list.length !== ages.length) why = `연령 ${ages.length}개 중 ${list.length}개만 있음`;
    else if (!(sum > 0)) why = "방문인구가 숫자가 아니거나 0";
    else if (!list.every((r) => String(r.hcode).startsWith(d.dong_code))) why = `행정동코드가 다름(${list[0]!.hcode})`;
    if (why) problems.push(`${name}: ${why}`);
    values.set(d.dong_code, why ? null : Number(sum.toFixed(2)));
  }
  return { values, ages, problems, duplicates };
}
