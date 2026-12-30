import data from "../data/zone_addresses.json" with { type: "json" };

export type Where = { side: "in" | "edge" | "out" | "unknown"; nearby: string[] };
export const ZONE_STAGE = data.stage;

/** 주소가 중동5구역 안인지 봅니다. 자료에 없는 주소는 짐작하지 않고 unknown입니다. */
export function findZone(address: string): Where {
  const text = address.trim().replace(/^부산(광역시|시)?\s*/, "");
  // 숫자끼리는 붙이지 않습니다("71-12 1층").
  const s = text.replace(/(?<!\d)\s+|\s+(?!\d)/g, "").replace(/^해운대구/, "");
  // 맨 앞부터 맞춰 "부천시 중동" 같은 다른 곳을 걸러 냅니다.
  const lot = s.match(/^중[12]?동(산?\d+(?:-\d+)?)/);
  const road = s.match(/^[가-힣]+?(?:대로|로|길)(?:\d+번[가-힣]?길)?\d+(?:-\d+)?(?![\d-]|번[가-힣]?길)/);
  const key = lot ? "중동" + lot[1] : road?.[0];
  const side = (["in", "edge", "out"] as const).find((k) => key && data[k].includes(key));
  const words = text.split(/[\s,()]+/).map((w) => w.replace(/\d[\d-]*(번지.*)?$/, "").replace(/\d+(?=동$)/, ""));
  const elsewhere = /^(서울|경기|인천|대구|대전|광주|울산|세종|강원|충[청북남]|전[라북남]|경[상북남]|제주)|[시도]$/.test(words[0]);
  const nearby = elsewhere ? [] : Object.entries(data.nearby).flatMap(([dong, names]) => (words.includes(dong) || (dong === "중동" && side) ? names : []));
  return { side: side ?? "unknown", nearby };
}
