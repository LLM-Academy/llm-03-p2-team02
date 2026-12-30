import { spawnSync } from "node:child_process";
import path from "node:path";
import { TOOLS } from "../lib/io.ts";

export const FIX = path.join(TOOLS, "tests/fixtures");

/** 도구를 실제 명령처럼 돌려 종료 코드와 화면 출력을 본다. */
export function run(script: string, ...args: string[]) {
  const r = spawnSync(process.execPath, [...process.execArgv.filter((a) => a !== "--test"), path.join(TOOLS, script), ...args], { encoding: "utf8", env: { ...process.env, NODE_TEST_CONTEXT: undefined } });
  return { code: r.status, out: r.stdout + r.stderr };
}
