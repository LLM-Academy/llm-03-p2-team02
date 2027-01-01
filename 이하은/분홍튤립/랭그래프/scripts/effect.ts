// 날짜별 "안심 문구" 비교를 다시 만드는 코드: node scripts/effect.ts
// 이전 코드를 git에서 임시 폴더로 꺼내 같은 사건표를 넣습니다.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dir = mkdtempSync(join(tmpdir(), "effect-"));
writeFileSync(join(dir, "package.json"), '{"type":"module"}');
const load = async (name: string, commit: string, files: string[]) => {
  mkdirSync(join(dir, name));
  for (const path of files) writeFileSync(join(dir, name, path.split("/").at(-1)!), execFileSync("git", ["show", `${commit}:${path}`]));
  return import(join(dir, name, files[0].split("/").at(-1)!));
};
const src = (folder: string) => ["core.ts", "content.ts"].map((f) => `이하은/분홍튤립/${folder}/src/${f}`);

const values: Record<string, (string | undefined)[]> = {
  "재결서·소장": ["받았어요", "아니에요", "모르겠어요", undefined], "사업 종류": ["재개발", "모르겠어요", undefined],
  "권리": ["빌렸어요", "내 건물이에요", "모르겠어요", undefined], "보낸 사람": ["조합", "건물주", "모르겠어요", undefined], "공탁": ["맡겼대요", "아니에요", "모르겠어요", undefined],
};
let combos: Record<string, string>[] = [{}];
for (const [cell, options] of Object.entries(values)) combos = combos.flatMap((c) => options.map((v) => (v ? { ...c, [cell]: v } : c)));
const want: Record<string, string> = { "재결서·소장": "아니에요", "사업 종류": "재개발", "권리": "빌렸어요", "보낸 사람": "조합", "공탁": "아니에요" };
const report = (name: string, calm: (c: Record<string, string>) => boolean) => {
  const out = combos.filter(calm);
  const bad = out.filter((c) => Object.entries(want).some(([k, v]) => c[k] !== v));
  console.log(name, "조합", combos.length, "안심", out.length, "덜 확인된 안심", bad.length);
};

const talk = await load("talk", "9691d36~1", ["차현우/길잡이/lib/talk.ts"]);
const key: Record<string, string> = { "재결서·소장": "ruling", "사업 종류": "project", "권리": "right", "보낸 사람": "sender" };
// /talk은 질문을 다 답해야 "오늘" 화면이 열렸고 공탁은 묻지 않았습니다. 그래서 네 답이 모두 있는 조합만 셉니다.
const answered = [...new Map(combos.filter((c) => Object.keys(key).every((k) => c[k])).map((c) => { const a = Object.fromEntries(Object.entries(key).map(([k, to]) => [to, c[k]])); return [JSON.stringify(a), a]; })).values()];
const calmTalk = answered.filter((a) => talk.today(a).stop.startsWith("보상 이야기"));
console.log("설계 전(talk) 조합", answered.length, "안심", calmTalk.length, "보낸 사람이 조합이 아닌 안심", calmTalk.filter((a) => a.sender !== "조합").length);
const sheet = (c: Record<string, string>) => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, { v, s: v === "모르겠어요" ? "알아볼 것" : "확인" }]));
for (const [name, commit, folder] of [["12-31 처음", "9691d36", "agent"], ["12-31 다시 설계 전", "2fa1260", "랭그래프"], ["12-31 마지막", "88025f3", "랭그래프"]]) {
  const m = await load(commit, commit, src(folder));
  report(name, (c) => m.card(sheet(c), [], "2027-01-01").id === "기본");
}
const now = await import("../src/core.ts");
report("01-01 지금", (c) => now.card(sheet(c) as any, [], "2027-01-01").id === "기본");
