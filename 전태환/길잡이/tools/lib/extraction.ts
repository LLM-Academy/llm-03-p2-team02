/**
 * 추출 결과(실행결과/Dxx.json)를 읽는 유일한 곳.
 * 차현우의 docs/추출_형식.md가 아직 없어 지시서의 예시 꼴로 가정했다. 형식이 나오면 여기만 고친다.
 *   {"구역명": {"값": "...", "쪽수": 1, "원문 인용": "..."}, "기준일": {...}, "사업 단계": {...}}
 */
import { InputError, isObject } from "./io.ts";
import { squeeze } from "./text.ts";

export const FIELDS = ["구역명", "기준일", "사업 단계"] as const;
export type Field = (typeof FIELDS)[number];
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

export function readExtraction(json: unknown, from: string): Extraction {
  if (!isObject(json)) throw new InputError(`${from}: 추출 결과가 객체가 아닙니다`);
  const get = (o: Record<string, unknown>, key: string) => Object.entries(o).find(([k]) => squeeze(k) === squeeze(key))?.[1];
  const read = (f: Field): Extracted => {
    const cell = get(json, f);
    // 칸 자체가 없으면 형식이 다른 것이다. 빈칸으로 세면 형식 문제가 AI의 실수로 둔갑한다.
    if (cell === undefined) throw new InputError(`${from}: "${f}" 칸이 없습니다. 추출 형식이 바뀌었는지 확인하세요`);
    if (cell === null) return { value: null, page: null, quote: null };
    if (!isObject(cell) || get(cell, "값") === undefined) throw new InputError(`${from}: "${f}"에 "값"이 없습니다`);
    return { value: blankToNull(get(cell, "값")), page: toPage(get(cell, "쪽수")), quote: blankToNull(get(cell, "원문 인용")) };
  };
  return { "구역명": read("구역명"), "기준일": read("기준일"), "사업 단계": read("사업 단계") };
}
