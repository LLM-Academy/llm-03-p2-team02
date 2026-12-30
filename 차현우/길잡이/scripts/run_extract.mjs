// 폴더의 문서를 켜져 있는 앱(/api/extract)에 하나씩 보내고 결과를 Dxx.json으로 저장합니다.
// 사용: node scripts/run_extract.mjs <문서 폴더> <결과 폴더> [앱 주소]   (앱에 GEMINI_API_KEY가 있어야 하고, 문서마다 비용이 듭니다)
import fs from "node:fs";
import path from "node:path";
import { firstPages, MAX } from "../lib/firstPages.ts";

const [dir, out, base = "http://localhost:3000"] = process.argv.slice(2);
if (!dir || !out) throw new Error("문서 폴더와 결과 폴더를 적어 주세요.");
fs.mkdirSync(out, { recursive: true });
for (const name of fs.readdirSync(dir).filter((f) => /\.(pdf|jpe?g|png|webp)$/i.test(f)).sort()) {
  let file = new File([fs.readFileSync(path.join(dir, name))], name, { type: /pdf$/i.test(name) ? "application/pdf" : "" });
  if (file.type && file.size > MAX) file = await firstPages(file);
  const form = new FormData();
  form.set("file", file);
  form.set("consent", "yes");
  const body = await (await fetch(base + "/api/extract", { method: "POST", body: form })).json();
  const id = /^D\d+/.exec(name)?.[0] ?? path.parse(name).name;
  fs.writeFileSync(path.join(out, id + ".json"), JSON.stringify({ file: name, ...body }, null, 2));
  console.log(id, body.state, body.code ?? Object.entries(body.extraction).map(([k, f]) => `${k}=${f.value}`).join(" | "));
}
