export type Field = { value: string | null; page: number | null; quote: string | null };
export const FIELDS = ["zoneName", "noticeDate", "designationDate", "stage", "projectType"] as const;
export type FieldKey = (typeof FIELDS)[number];
export type Extraction = Record<FieldKey, Field>;

export type Paper = { name: string; page: number | null; quote: string };

const empty: Field = { value: null, page: null, quote: null };
const squeeze = (s: string) => s.replace(/\s/g, "");

/** 글에 연·월·일이 붙어 적힌 날짜만 뽑습니다. 달력에 없는 날짜는 버립니다. */
export function datesIn(text: string): string[] {
  return [...text.matchAll(/(?<!\d)(\d{4}|\d{2})\s*[년.\-/]\s*(\d{1,2})\s*[월.\-/]\s*(\d{1,2})(?!\d)/g)].flatMap(([, y, m, d]) => {
    const iso = `${y.length === 2 ? "20" + y : y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
    const t = new Date(iso + "T00:00:00Z");
    return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === iso ? [iso] : [];
  });
}

/** 정비구역을 처음 지정하려고 낸 주민공람의 공고일로 볼 수 있는 인용인지 봅니다. */
function isNoticeQuote(value: string, quote: string, stageQuote: string): boolean {
  const other = /사업시행|관리처분|촉진계획|변경/;
  const dates = datesIn(quote);
  if (other.test(quote)) return false;
  if (/공람/.test(quote)) {
    if (dates.length === 1) return !/공람\s*기간/.test(quote);
    return datesIn(quote.split(/공람\s*공고일?/)[1] ?? "")[0] === value;
  }
  // 실제 공람 공고문은 맨 아래에 "2025년 11월 12일"처럼 날짜만 적혀 있습니다(전태환 정답표 D04, D05, D10).
  return dates.length === 1 && /공람/.test(stageQuote) && !other.test(stageQuote) && !/지정|고시|인가|기간|~/.test(quote);
}

/** AI가 낸 값을 그대로 믿지 않습니다. 인용으로 뒷받침되지 않는 값은 버립니다. */
export function cleanExtraction(raw: unknown): Extraction {
  const src = (raw && typeof raw === "object" ? raw : {}) as Record<string, Partial<Field> | undefined>;
  const out = {} as Extraction;
  for (const k of FIELDS) {
    const f = src[k];
    const value = typeof f?.value === "string" ? f.value.trim().slice(0, 100) : "";
    const quote = typeof f?.quote === "string" ? f.quote.trim().slice(0, 300) : "";
    const backed = k === "noticeDate" || k === "designationDate" ? datesIn(quote).includes(value) : k !== "zoneName" || squeeze(quote).includes(squeeze(value));
    out[k] = value && quote && backed ? { value, quote, page: Number.isInteger(f?.page) ? (f!.page as number) : null } : empty;
    // AI가 "소규모재개발사업"을 "재개발사업"으로 줄여 내면 점검이 멈추지 않으므로, 인용에 적힌 이름을 씁니다.
    if (k === "projectType" && out[k].value && !SMALL.test(out[k].value!) && SMALL.test(quote)) out[k] = { ...out[k], value: quote.match(SMALL)![0] };
  }
  const n = out.noticeDate;
  if (n.value && (n.value === out.designationDate.value || !isNoticeQuote(n.value, n.quote!, out.stage.quote ?? ""))) out.noticeDate = empty;
  return out;
}

/** 문서에 적힌 제출 서류. 인용에 이름이 없는 서류는 버립니다. */
export function cleanPapers(raw: unknown): Paper[] {
  const list = (raw as { papers?: unknown } | null)?.papers;
  const seen = new Set<string>();
  return (Array.isArray(list) ? list : []).flatMap((p) => {
    const name = typeof p?.name === "string" ? p.name.trim().slice(0, 60) : "";
    const quote = typeof p?.quote === "string" ? p.quote.trim().slice(0, 300) : "";
    if (!name || !squeeze(quote).includes(squeeze(name)) || seen.has(squeeze(name))) return [];
    seen.add(squeeze(name));
    return [{ name, quote, page: Number.isInteger(p.page) ? (p.page as number) : null }];
  }).slice(0, 30);
}

const PAPERS = ["임대차계약서", "사업자등록증명", "사업자등록증", "영업신고증", "허가증", "보상금 청구서", "신분증", "통장 사본", "인감증명서", "주민등록 초본", "주민등록초본", "납세증명서", "건축물대장", "소유물건 확인서", "부가가치세 신고"];
const SMALL = /소규모\s*(?:주택\s*)?재(?:개발|건축)(?:\s*정비)?(?:\s*사업)?|가로\s*주택\s*정비(?:\s*사업)?/;
const KIND = /재정비촉진(?:지구|사업)|소규모\s*(?:주택\s*)?재(?:개발|건축)(?:\s*정비)?(?:\s*사업)?|가로\s*주택\s*정비(?:\s*사업)?|(?:주택)?재(?:개발|건축)(?:정비)?사업|재개발|재건축/;

/** 기기에서 읽은 글(한 줄에 한 문장)에서 규칙으로 값을 찾습니다. AI의 답과 같은 검사(cleanExtraction, cleanPapers)를 거칩니다. */
export function fromText(text: string): { extraction: Extraction; papers: Paper[] } {
  const lines = text.split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);
  const f = (value?: string, quote?: string) => ({ value: value ?? null, quote: quote ?? null, page: null });
  const label = (re: RegExp) => { const quote = lines.find((l) => re.test(l)); return quote === undefined ? undefined : { quote, value: quote.match(re)![1].trim() }; };

  const title = lines.find((l) => !datesIn(l).length && /공람\s*[·ㆍ및]?\s*공고|(?:지정|인가)\s*(?:\(안\)\s*)?(?:고시|공고)/.test(l));
  const stage = label(/사업\s*단계\s*[:：]?\s*(\S.*)/) ?? (title ? { quote: title, value: title } : undefined);
  const zone = label(/^(?:[가-하\d]+[.)]\s*)?(?:구역의\s*명칭|정비사업의\s*명칭|구역\s*명칭?|사업\s*명칭?|명\s*칭)[:：\s]\s*(\S.*)/) ?? label(/([가-힣]+\s?제?\d+(?:-\d+)?\s?(?:주택)?(?:재개발|재건축)?\s?(?:정비)?구역)/);
  // 본문의 설명에 나온 "재건축"을 이 문서의 사업으로 읽지 않도록 이름과 제목에서만 찾습니다.
  const kind = [label(/사업\s*(?:의\s*)?(?:종류|유형|구분)\s*[:：]?\s*(\S.*)/)?.quote, zone?.quote, title].find((l) => l && KIND.test(l));

  // 글자를 잘못 읽을 수 있어 "공람 공고"라고 적힌 날짜나 공람 공고문의 공고 날짜만 받고, 서로 다른 날짜가 나오면 비웁니다.
  const notices = lines.flatMap((l, k) => {
    const wrapped = /공람\s*공고일?/.test(l) && !datesIn(l).length ? `${l} ${lines[k + 1] ?? ""}` : l;
    // "지정고시일 2025. 11. 20. (주민공람 공고일과 다름)" 같은 줄에 속지 않도록 바로 뒤에 적힌 날짜만 봅니다.
    const after = datesIn(wrapped.split(/공람\s*공고일?/)[1] ?? "").slice(0, 1), alone = /^\D{0,3}\d{4}\s*[년.]\s*\d{1,2}\s*[월.]\s*\d{1,2}\s*[일.]?$/.test(l);
    return (alone ? datesIn(l) : after).filter((d) => isNoticeQuote(d, wrapped, stage?.quote ?? "")).map((d) => ({ value: d, quote: wrapped }));
  });
  const notice = new Set(notices.map((n) => n.value)).size === 1 ? notices[0] : undefined;
  const named = lines.find((l) => /지정\s*고시일?/.test(l) && datesIn(l).length);
  const from = lines.findIndex((l) => /(?:제출|구비|필요|준비)\s*(?:할\s*)?서류/.test(l));
  const listed = from < 0 ? [] : lines.slice(from, from + 20);

  return {
    extraction: cleanExtraction({
      zoneName: f(zone?.value, zone?.quote), stage: f(stage?.value, stage?.quote), projectType: f(kind?.match(KIND)?.[0], kind),
      noticeDate: f(notice?.value, notice?.quote), designationDate: f(named && datesIn(named.split(/지정\s*고시일?/)[1])[0], named),
    }),
    papers: cleanPapers({ papers: PAPERS.flatMap((name) => { const quote = listed.find((l) => squeeze(l).includes(squeeze(name))); return quote ? [{ name, quote, page: null }] : []; }) }),
  };
}

/** 가게를 비우라는 종이에서 누가, 언제 보냈고, 언제까지인지 찾습니다. 헷갈리는 것은 넣지 않습니다. 날짜는 사장님이 꼭 확인합니다. */
export function fromLetter(text: string): Record<string, string> {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean), out: Record<string, string> = {};
  const only = (list: string[]) => { const x = [...new Set(list)]; return x.length === 1 ? x[0] : ""; };
  const union = /조\s*합/.test(text), owner = /임\s*대\s*인|건\s*물\s*주/.test(text);
  const due = only(lines.flatMap((l) => l.split(/까\s*지/).slice(0, -1).flatMap((x) => datesIn(x).slice(-1))));
  const sent = only(lines.filter((l) => !/까\s*지/.test(l) && squeeze(l).replace(/[\d년월일.\-/]|발송일?|작성일?|시행일?|날짜|[:：()]/g, "") === "").flatMap(datesIn));
  // "재건축 조합"처럼 사업이라는 말이 없어도, 재개발이 아닌 종이를 놓치지 않습니다.
  const kind = fromText(text).extraction.projectType.value ?? (/재\s*개발/.test(text) ? null : text.match(/재건축|재정비\s*촉진|가로\s*주택/)?.[0]);
  if (union !== owner) out["보낸 사람"] = union ? "조합" : "건물주";
  if (due) out["기한"] = due;
  if (sent) out["보낸 날"] = sent;
  if (kind) out["문서 사업"] = kind.slice(0, 60);
  return out;
}
