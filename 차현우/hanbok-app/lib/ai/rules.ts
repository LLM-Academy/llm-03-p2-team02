import type { Field } from "../fields.ts";
import type { Reading } from "./schema.ts";

// 키가 없을 때 내 컴퓨터에서만 쓰는 간단한 규칙. 글에 있는 낱말만 찾으므로 없는 값을 지어내지 않는다.
const PEOPLE: [string, string][] = [["grandmother", "할머니"], ["grandfather", "할아버지"], ["mother", "어머니"], ["mom", "어머니"], ["father", "아버지"], ["dad", "아버지"], ["sister", "자매"], ["brother", "형제"], ["daughter", "딸"], ["son", "아들"], ["wife", "아내"], ["husband", "남편"], ["aunt", "이모/고모"], ["myself", "본인"]];
const COLORS: [string, string][] = [["pale pink", "연분홍"], ["light pink", "연분홍"], ["hot pink", "진분홍"], ["sky blue", "하늘색"], ["light blue", "연파랑"], ["navy blue", "남색"], ["dark green", "진초록"], ["deep purple", "진자주"], ["pink", "분홍"], ["ivory", "상아색"], ["navy", "남색"], ["blue", "파랑"], ["green", "초록"], ["purple", "보라"], ["yellow", "노랑"], ["red", "빨강"], ["white", "흰색"], ["gold", "금색"]];
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const NUMBER = "(\\d+(?:\\.\\d+)?)\\s*(cm|centimeters?|inches|inch|in\\b)?";

export function readByRules({ item, texts, fields, today }: { item: string; texts: string[]; fields: Field[]; today: string }): Reading {
  const all = [item, ...texts].join("\n");
  const find = (words: [string, string][]) => {
    const hit = words.find(([en]) => new RegExp(`\\b${en}\\b`, "i").test(all));
    return hit ? { en: hit[0], ko: hit[1] } : null;
  };
  const unit = (u?: string) => (u ? (u.toLowerCase().startsWith("c") ? ("cm" as const) : ("in" as const)) : null);
  const measurements: Reading["measurements"] = [];
  for (const f of fields) {
    const word = f.en.toLowerCase().split(" ")[0].replace(/[^a-z]/g, "");
    if (!word) continue;
    for (const m of all.matchAll(new RegExp(`\\b${word}\\b[^.,;\\n\\d]{0,30}${NUMBER}`, "gi"))) measurements.push({ key: f.key, value: Number(m[1]), unit: unit(m[2]), quote: m[0] });
    if (f.key !== "height") continue;
    for (const m of all.matchAll(new RegExp(`(?<![\\d.'’]|(?:ft|feet|foot)\\s?)${NUMBER}\\s*tall`, "gi"))) measurements.push({ key: f.key, value: Number(m[1]), unit: unit(m[2]), quote: m[0] });
    for (const m of all.matchAll(/(\d)\s*(?:'|’|ft|feet|foot)\s*(\d{1,2})/gi)) measurements.push({ key: f.key, value: Number(m[1]) * 12 + Number(m[2]), unit: "in", quote: m[0] });
  }
  const pickup_dates = [...all.matchAll(new RegExp(`\\b(${MONTHS.join("|")})\\s+(\\d{1,2})\\b`, "gi"))].map((m) => {
    const rest = `-${String(MONTHS.indexOf(m[1].toLowerCase()) + 1).padStart(2, "0")}-${m[2].padStart(2, "0")}`;
    const year = Number(today.slice(0, 4));
    return { date: `${`${year}${rest}` >= today ? year : year + 1}${rest}`, quote: m[0] };
  });
  return { summary_ko: "[예시] AI를 연결하면 문의 내용이 한국어로 요약됩니다.", item_ko: "한복", wearer: find(PEOPLE), color: find(COLORS), pickup_dates, measurements, question_en: "" };
}
