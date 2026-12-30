export type DocKind = "notice" | "biz" | "lease";
export type Fields = Record<string, string>;
export interface Read { fields: Fields; quotes: Fields; unclear: string[]; source: "ai" | "rule" }

export const DOCS: Record<DocKind, { name: string; hint: string; fields: [string, string, "text" | "date"][] }> = {
  notice: { name: "보상 안내문", hint: "조합이나 구청에서 받은 종이", fields: [
    ["project", "사업 종류", "text"], ["zone", "구역 이름", "text"],
    ["baseDate", "공람공고일 (기준일)", "date"], ["dueDate", "서류 제출 마감일", "date"] ] },
  biz: { name: "사업자등록증", hint: "가게 사업자등록증", fields: [
    ["shop", "가게 이름", "text"], ["owner", "대표자", "text"],
    ["openDate", "개업일", "date"], ["address", "가게 주소", "text"] ] },
  lease: { name: "임대차계약서", hint: "지금 가게 계약서", fields: [
    ["tenant", "빌린 사람 (임차인)", "text"], ["address", "빌린 곳 주소", "text"],
    ["startDate", "계약 시작일", "date"] ] },
};
export const KINDS: DocKind[] = ["notice", "biz", "lease"];

export function toDate(s: string): string {
  const m = s.match(/(\d{4})\s*[년.\-/]\s*(\d{1,2})\s*[월.\-/]\s*(\d{1,2})/) ?? s.trim().match(/^(\d{4})(\d\d)(\d\d)$/);
  if (!m) return "";
  const [y, mo, d] = [+m[1], +m[2], +m[3]];
  const t = new Date(Date.UTC(y, mo - 1, d));
  if (t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) return "";
  return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

// 글자 사이 띄어쓰기가 섞여도 항목 이름을 찾는다.
const loose = (w: string) => [...w].join("\\s*");
const LABELS: Record<DocKind, Record<string, string[]>> = {
  notice: { project: ["사업종류", "사업의종류"], zone: ["구역명", "사업명"], baseDate: ["공람공고일"], dueDate: ["제출기한", "제출마감일"] },
  biz: { shop: ["상호", "법인명"], owner: ["성명", "대표자"], openDate: ["개업연월일", "개업일"], address: ["사업장소재지", "소재지"] },
  lease: { tenant: ["임차인"], address: ["소재지"], startDate: ["계약기간", "계약시작일"] },
};

/** AI 연결이 없을 때 쓰는 읽기: 항목 이름 뒤의 값을 가져온다. */
export function readByRule(kind: DocKind, raw: string): Read {
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const out: Read = { fields: {}, quotes: {}, unclear: [], source: "rule" };
  for (const [key, , type] of DOCS[kind].fields) {
    out.fields[key] = ""; out.quotes[key] = "";
    for (const label of LABELS[kind][key]) {
      const re = new RegExp(`${loose(label)}\\s*[:：;]?\\s*(.+)$`);
      const line = lines.find((l) => re.test(l));
      if (!line) continue;
      const v = line.match(re)![1].trim();
      out.fields[key] = type === "date" ? toDate(v) : v;
      out.quotes[key] = line;
      if (out.fields[key]) break;
    }
    if (!out.fields[key]) out.unclear.push(key);
  }
  return out;
}

/** 두 번 읽은 값이 다르면 그 칸을 '확인 필요'로 돌린다. */
export function readTwice(kind: DocKind, first: string, second = ""): Read {
  const a = readByRule(kind, first);
  if (!second.trim()) return a;
  const b = readByRule(kind, second);
  const sq = (s: string) => s.replace(/[\s,.]/g, "");
  for (const [k] of DOCS[kind].fields) {
    if (sq(a.fields[k]) !== sq(b.fields[k]) && !a.unclear.includes(k)) a.unclear.push(k);
    if (!a.fields[k] && b.fields[k]) { a.fields[k] = b.fields[k]; a.quotes[k] = b.quotes[k]; }
  }
  return a;
}


/** 어떤 서류인지 낱말로 고른다. 안내문에도 '사업자등록증'이 적혀 있을 수 있어 여러 낱말을 함께 센다. */
export function guessKind(raw: string): DocKind | null {
  const t = raw.replace(/\s/g, "");
  const n = (ws: string[]) => ws.filter((w) => t.includes(w)).length;
  const score: [DocKind, number][] = [
    ["biz", n(["개업연월일", "개업일", "사업장소재지", "등록번호", "사업의종류"])],
    ["lease", n(["임차인", "임대인", "계약기간", "보증금", "임대차계약서"])],
    ["notice", n(["공람", "보상", "조합", "구역", "제출기한", "재개발"])],
  ];
  score.sort((a, b) => b[1] - a[1]);
  return score[0][1] > 0 && score[0][1] > score[1][1] ? score[0][0] : null;
}
export const showDate = (d: string) => (/^\d{4}-\d\d-\d\d$/.test(d) ? d.replaceAll("-", ". ") : d);
