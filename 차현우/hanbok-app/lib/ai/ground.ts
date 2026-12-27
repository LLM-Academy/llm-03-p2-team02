import type { Field } from "../fields.ts";
import { formatDate } from "../format.ts";
import { fieldStates, isOpen, type Intake, type Sheet } from "../sheet.ts";
import { factProblems, monthsIn, priceProblems } from "./guard.ts";
import type { Reading } from "./schema.ts";

const flat = (s: string) => s.toLowerCase().replace(/[’`]/g, "'").replace(/[”“]/g, '"').replace(/\s+/g, " ").trim();
const UNIT = { cm: /cm\b|centimet/, in: /inch|\d\s*(?:"|'|ft\b|feet|foot|in\b(?!\s+(?:busan|korea|the|my|a)\b))/ };
/** 낱말이 통째로 있는지. "measured" 안의 "red"는 색이 아니다. */
const hasWord = (source: string, word: string) => new RegExp(`(?<![a-z])${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![a-z])`).test(source);

/** 원문에 그대로 있는 값만 남긴다. AI가 추정하거나 지어낸 값은 여기서 버려진다. */
export function ground(r: Reading, q: { item: string; texts: string[]; fields: Field[]; needed_by: string | null; today: string }): { intake: Intake; dropped: string[] } {
  const source = flat([q.item, ...q.texts].join("\n"));
  const dropped: string[] = [];
  const keep = (ok: boolean, what: string) => (ok || dropped.push(what), ok);
  const inText = (words: { en: string; ko: string } | null) => (words && keep(!!words.en.trim() && hasWord(source, flat(words.en)), words.en) ? words : null);

  const said = r.measurements.flatMap((m) => {
    const quote = flat(m.quote);
    const numbers = [...quote.matchAll(/\d+(?:\.\d+)?/g)].map((n) => Number(n[0]));
    const feet = quote.match(/(\d)\s*(?:'|ft|feet|foot)\s*(\d{1,2}(?:\.\d+)?)?/);
    const real = numbers.includes(m.value) || (m.unit === "in" && !!feet && Number(feet[1]) * 12 + Number(feet[2] ?? 0) === m.value);
    if (!keep(source.includes(quote) && real && m.value > 0 && m.value <= 300 && q.fields.some((f) => f.key === m.key), `${m.key} ${m.value}`)) return [];
    return [{ key: m.key, value: m.value, unit: m.unit && UNIT[m.unit].test(quote) ? m.unit : null }];
  });
  const dates = r.pickup_dates.filter((d) => {
    const time = Date.parse(d.date);
    const real = !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === d.date; // 2월 30일 같은 날을 거른다
    const [year, month, day] = d.date.split("-").map(Number);
    const says = (n: number) => new RegExp(`(?<!\\d)0?${n}(?!\\d)`).test(d.quote);
    const ahead = (time - Date.parse(q.today)) / 86400_000;
    return keep(real && source.includes(flat(d.quote)) && says(day) && (monthsIn(d.quote).has(month) || says(month)) && (says(year) || (ahead >= 0 && ahead <= 366)), d.date);
  }).map((d) => d.date);
  // 손님이 나중에 날짜를 다시 말했으면 처음 고른 날짜보다 그 말을 따른다.
  const first = q.needed_by && !(q.texts.length > 1 && dates.length) ? [q.needed_by] : [];
  return {
    intake: { summary_ko: r.summary_ko, item_ko: r.item_ko, wearer: inText(r.wearer), color: inText(r.color), pickup_dates: [...new Set([...first, ...dates])].sort(), said },
    dropped,
  };
}

const list = (words: string[], and: string) => (words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")}${and}${words.at(-1)}`);
const show = (v: { value: number; unit: string | null }) => `${v.value}${v.unit ? ` ${v.unit === "in" ? "inches" : v.unit}` : ""}`;

/** 빠지거나 어긋난 것을 물을 문장. 무엇을 물을지는 코드가 정하고, AI 문장은 빠뜨린 것이 없을 때만 쓴다. */
export function question(s: Pick<Sheet, "fields" | "intake" | "measured" | "waived">, r?: { question_en: string; question_ko: string }, source = ""): { reply_en: string; back_ko: string } | null {
  const open = fieldStates(s).filter(isOpen);
  const { wearer = null, color = null, pickup_dates = [] } = s.intake ?? {};
  const en: string[] = [];
  const ko: string[] = [];
  if (!wearer) { en.push("Who will wear the hanbok?"); ko.push("한복을 입으실 분은 누구인가요?"); }
  if (!color) { en.push("Which color would you like?"); ko.push("어떤 색을 원하세요?"); }
  const missing = open.filter((f) => f.status === "missing" || f.status === "held");
  if (missing.length) {
    const who = wearer && !/^(me|my ?self|i)$/i.test(wearer.en) ? `your ${wearer.en.toLowerCase().replace(/^my /, "")}’s` : "the wearer’s";
    en.push(`Could you share ${who} ${list(missing.map((f) => f.field.en.toLowerCase()), " and ")} in cm or inches?`);
    ko.push(`다음 치수를 cm나 인치로 알려 주시겠어요? ${list(missing.map((f) => f.field.ko), ", ")}.`);
  }
  for (const f of open) {
    if (f.status === "unit") { en.push(`Is the ${f.field.en.toLowerCase()} of ${f.values[0].value} in cm or inches? Please reply with the number and its unit.`); ko.push(`${f.field.ko} ${f.values[0].value}의 단위가 cm인가요, 인치인가요? 숫자와 단위를 함께 적어 주세요.`); }
    if (f.status === "conflict") {
      en.push(`We read ${list(f.values.map(show), " and ")} for the ${f.field.en.toLowerCase()}. Which one is right?`);
      ko.push(`${f.field.ko}: ${list(f.values.map((v) => `${v.value}${v.unit ?? ""}`), ", ")}로 다르게 적혀 있습니다. 어느 것이 맞나요?`);
    }
  }
  if (!pickup_dates.length) { en.push("By when would you like to pick it up in Busan?"); ko.push("부산에서 언제까지 찾으시겠어요?"); }
  if (pickup_dates.length > 1) {
    en.push(`We read ${list(pickup_dates.map((d) => formatDate(d, "en")), " and ")} for the pickup. Which date is right?`);
    ko.push(`찾는 날이 ${list(pickup_dates.map((d) => formatDate(d, "ko")), ", ")}로 다르게 적혀 있습니다. 어느 날이 맞나요?`);
  }
  if (!en.length) return null;

  const mine = r?.question_en.trim() ?? "";
  const names = open.map((f) => f.field.en.toLowerCase().split(" ")[0]);
  const complete = mine.includes("?") && r!.question_ko.trim() && names.every((n) => mine.toLowerCase().includes(n))
    && (wearer || /\bwho\b|wear/i.test(mine)) && (color || /colou?r/i.test(mine)) && (pickup_dates.length === 1 || /pick|date|when/i.test(mine));
  if (complete && !priceProblems(mine, "").length && !factProblems(mine, source).length) return { reply_en: mine, back_ko: r!.question_ko.trim() };
  return { reply_en: en.join(" "), back_ko: ko.join(" ") };
}
