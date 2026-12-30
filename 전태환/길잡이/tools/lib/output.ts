/** 앱이 낸 결과 파일을 찾고, 그 안의 글을 하나씩 꺼낸다. */
import fs from "node:fs";
import path from "node:path";
import { InputError, isObject, readJson, readText } from "./io.ts";

export interface Leaf { where: string; keys: string[]; text: string; isNumber: boolean }

export function leaves(v: unknown, where = "", keys: string[] = []): Leaf[] {
  if (typeof v === "string" || typeof v === "number") return [{ where: where || "본문", keys, text: String(v).normalize("NFKC"), isNumber: typeof v === "number" }];
  if (Array.isArray(v)) return v.flatMap((x, i) => leaves(x, `${where}[${i}]`, keys));
  if (isObject(v)) return Object.entries(v).flatMap(([k, x]) => leaves(x, where ? `${where}.${k}` : k, [...keys, k]));
  return [];
}

/** E05.json, E05_2.json은 E05 */
export const caseIdOf = (file: string): string | null => /^([NEDR]\d{2})(?![0-9])/.exec(path.basename(file).normalize("NFC"))?.[1] ?? null;

export function filesIn(target: string): string[] {
  if (!fs.existsSync(target)) throw new InputError(`파일이나 폴더가 없습니다: ${target}`);
  if (fs.statSync(target).isFile()) return [target];
  return fs.readdirSync(target, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? filesIn(path.join(target, e.name)) : /\.(json|txt|md)$/i.test(e.name) ? [path.join(target, e.name)] : [])).sort();
}

export const readOutput = (file: string): unknown => (/\.json$/i.test(file) ? readJson(file) : readText(file));
