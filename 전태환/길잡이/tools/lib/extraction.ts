/**
 * 추출 결과(실행결과/Dxx.json)를 읽는 유일한 곳. 형식은 차현우/길잡이/docs/추출_형식.md를 따른다.
 *   {"extraction": {"zoneName": {"value": "...", "page": 1, "quote": "..."}, "noticeDate": {...}, "stage": {...}}}
 * 결과 화면에서 받은 파일은 같은 것이 docs[0].extraction에 들어 있다.
 */
import { InputError, isObject } from "./io.ts";
import { squeeze } from "./text.ts";

export const FIELDS = ["구역명", "기준일", "사업 단계"] as const;
export type Field = (typeof FIELDS)[number];
/** 앱이 쓰는 칸 이름 */
const KEY: Record<Field, string> = { "구역명": "zoneName", "기준일": "noticeDate", "사업 단계": "stage" };
export interface Extracted { value: string | null; page: number | null; quote: string | null }
export type Extraction = Record<Field, Extracted>;

/** "값이 없음"으로 보는 표시. null, 빈칸, 아래 낱말을 모두 같은 뜻으로 읽는다. */
const EMPTY = new Set(["", "없음", "확인불가", "null"]);
export const blankToNull = (v: unknown): string | null => {
  if (v === null || v === undefined) return null;
  if (typeof v !== "string" && typeof v !== "number") throw new InputError(`값이 글자가 아닙니다: ${JSON.stringify(v)}`);
  const s = String(v).trim();
  return EMPTY.has(squeeze(s).toLowerCase()) ? null : s;
};

export function toPage(v: unknown): number | null {
  const s = blankToNull(v);
  if (s === null) return null;
  const m = /^(\d+)\s*(쪽|페이지)?$/.exec(s);
  if (!m) throw new InputError(`쪽수를 읽을 수 없습니다: ${s}`);
  return Number(m[1]);
}

export const toField = (name: string): Field | undefined => FIELDS.find((f) => squeeze(f) === squeeze(name));

function findExtraction(json: Record<string, unknown>, from: string): Record<string, unknown> {
  if (json.state === "ERROR") throw new InputError(`${from}: 앱이 추출에 실패한 결과입니다 (${String(json.code)})`);
  if (isObject(json.extraction)) return json.extraction;
  if (Array.isArray(json.docs)) {
    const [doc, ...more] = json.docs as unknown[];
    if (more.length) throw new InputError(`${from}: 문서가 여러 건 들어 있습니다. 문서 하나만 올린 결과를 넣으세요`);
    if (isObject(doc) && doc.source !== "AI") throw new InputError(`${from}: AI가 읽은 결과가 아닙니다 (출처: ${String(doc.source)})`);
    if (isObject(doc) && isObject(doc.extraction)) return doc.extraction;
  }
  throw new InputError(`${from}: "extraction"이 없습니다. 추출 형식이 바뀌었는지 확인하세요`);
}

export function readExtraction(json: unknown, from: string): Extraction {
  if (!isObject(json)) throw new InputError(`${from}: 추출 결과가 객체가 아닙니다`);
  const extraction = findExtraction(json, from);
  const read = (f: Field): Extracted => {
    const cell = extraction[KEY[f]];
    // 칸 자체가 없으면 형식이 다른 것이다. 빈칸으로 세면 형식 문제가 AI의 실수로 둔갑한다.
    if (!isObject(cell)) throw new InputError(`${from}: "${KEY[f]}"(${f}) 칸이 없습니다. 추출 형식이 바뀌었는지 확인하세요`);
    for (const k of ["value", "page", "quote"]) if (cell[k] === undefined) throw new InputError(`${from}: "${KEY[f]}"에 "${k}"가 없습니다`);
    return { value: blankToNull(cell.value), page: toPage(cell.page), quote: blankToNull(cell.quote) };
  };
  return { "구역명": read("구역명"), "기준일": read("기준일"), "사업 단계": read("사업 단계") };
}
