// 화면 초안에 진짜 AI(Gemini)를 붙이는 작은 연결 서버입니다. 이 컴퓨터 안에서만 열립니다.
// 키는 graph/.env.local에만 두고 화면으로 보내지 않습니다. 받은 글과 사진은 저장하거나 기록하지 않습니다.
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import { fileURLToPath } from "node:url";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
if (fs.existsSync(here(".env.local"))) process.loadEnvFile(here(".env.local"));
const FILES = { "/": ["../index.html", "text/html"], "/index.html": ["../index.html", "text/html"], "/graph.js": ["../graph.js", "text/javascript"] };
const MAX = 4_200_000;

/** ai: 차현우 님 앱의 lib/graph/ai.ts. 시험에서는 가짜를 넣습니다. */
export function createServer(ai, on = () => !!process.env.GEMINI_API_KEY) {
  const JOB = { listen: (b) => ai.listen(b.text), wish: (b) => ai.wish(b.text), read: (b) => ai.readPaper(b.data, b.mime) };
  const valid = (b) => (b?.kind === "read" ? typeof b.data === "string" && /^image\/(jpeg|png|webp)$/.test(b.mime) : ["listen", "wish"].includes(b?.kind) && typeof b.text === "string" && b.text.length <= 1000);
  return http.createServer(async (req, res) => {
    const json = (code, body) => res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }).end(JSON.stringify(body));
    // 다른 웹사이트가 이 서버로 키를 쓰지 못하게 막습니다.
    const host = req.headers.host ?? "";
    if (!/^(localhost|127\.0\.0\.1):\d+$/.test(host) || (req.headers.origin && req.headers.origin !== `http://${host}`)) return json(403, {});
    const path = new URL(req.url, "http://localhost").pathname;
    if (path === "/ai" && req.method === "GET") return json(200, { on: on() });
    if (path === "/ai" && req.method === "POST") {
      if (!/^application\/json/.test(req.headers["content-type"] ?? "")) return json(415, {});
      if (!on()) return json(503, {});
      try {
        const parts = [];
        let size = 0;
        for await (const c of req) { if ((size += c.length) > MAX) return json(413, {}); parts.push(c); }
        const body = JSON.parse(Buffer.concat(parts).toString("utf8"));
        if (!valid(body)) return json(400, {});
        return json(200, await JOB[body.kind](body));
      } catch (e) { console.error("AI 답을 받지 못했어요:", e.message); return json(502, {}); }
    }
    const f = FILES[path];
    if (!f || req.method !== "GET") return json(404, {});
    res.writeHead(200, { "Content-Type": `${f[1]}; charset=utf-8`, "Cache-Control": "no-store" }).end(fs.readFileSync(here(f[0])));
  });
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  const server = createServer(await import("../../../../../차현우/길잡이/lib/graph/ai.ts"));
  const port = Number(process.env.PORT) || 4173, url = `http://localhost:${port}`;
  server.on("error", (e) => { console.error(e.code === "EADDRINUSE" ? `이미 열려 있어요: ${url}` : e.message); process.exitCode = 1; });
  server.listen(port, "127.0.0.1", () => {
    console.log(`${url}\n${process.env.GEMINI_API_KEY ? "진짜 AI로 돌아요." : "키가 없어 AI는 흉내로 돌아요. graph/.env.local에 GEMINI_API_KEY=키 를 적고 다시 켜 주세요."}\n끄려면 이 창을 닫으세요.`);
    if (process.platform === "win32" && !process.env.NO_OPEN) spawn("cmd", ["/c", "start", "", url], { stdio: "ignore", windowsHide: true });
  });
}
