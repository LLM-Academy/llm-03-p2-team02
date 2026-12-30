import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const TOOLS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
/** 정답표 자리. 약속한 곳은 시험/정답표.csv이고, 없으면 시험/문서/정답표.csv를 본다. */
export const truthPath = (exam: string) => ["정답표.csv", "문서/정답표.csv"].map((f) => path.join(exam, f)).find((f) => fs.existsSync(f)) ?? path.join(exam, "정답표.csv");
export const EXAM = path.resolve(TOOLS, "../시험");

/** 입력 파일이 없거나 형식이 틀림. 판정 실패(1)와 구분해 종료 코드 2로 끝낸다. */
export class InputError extends Error {}

export function readText(file: string): string {
  if (!fs.existsSync(file)) throw new InputError(`파일이 없습니다: ${file}`);
  return fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "");
}

export function readJson(file: string): unknown {
  const text = readText(file);
  try {
    return JSON.parse(text);
  } catch (e) {
    throw new InputError(`JSON을 읽을 수 없습니다: ${file} (${(e as Error).message})`);
  }
}

export const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** 이 파일을 직접 실행했을 때만 돌린다. 시험에서 불러올 때는 돌지 않는다. */
export function runIfMain(metaUrl: string, main: (args: string[]) => number): void {
  if (!process.argv[1] || pathToFileURL(process.argv[1]).href !== metaUrl) return;
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (e) {
    if (!(e instanceof InputError)) throw e;
    console.error(`실행 못 함: ${e.message}`);
    process.exitCode = 2;
  }
}
