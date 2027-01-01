// AI 연결 서버: 팀 코드로 이어지는지, 키와 다른 사이트를 막는지 봅니다. 진짜 Gemini는 부르지 않습니다.
import assert from "node:assert/strict";
import http from "node:http";
import test from "node:test";
import * as ai from "../../../../../차현우/길잡이/lib/graph/ai.ts";
import { createServer } from "./serve.mjs";

const real = globalThis.fetch;
let sent;
process.env.GEMINI_API_KEY = "test-key";
globalThis.fetch = async (url, o) => {
  if (!String(url).includes("generativelanguage.googleapis.com")) return real(url, o);
  sent = o;
  return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ items: [{ cell: "업종", value: "카페", quote: "커피 팔아요" }] }) }] } }] });
};
const server = createServer(ai);
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const port = server.address().port, at = `http://localhost:${port}`;
const post = (body, headers = {}) => real(`${at}/ai`, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
test.after(() => server.close());

test("글이 팀의 듣기 코드를 거쳐 Gemini로 가고 답이 돌아온다", async () => {
  const r = await post({ kind: "listen", text: "커피 팔아요" });
  assert.deepEqual(await r.json(), { 업종: { value: "카페", quote: "커피 팔아요" } });
  assert.equal(sent.headers["x-goog-api-key"], "test-key");
});
test("화면과 상태에 키가 없다", async () => {
  for (const p of ["/", "/graph.js", "/ai"]) assert.ok(!(await (await real(at + p)).text()).includes("test-key"));
  for (const p of ["/graph/.env.local", "/graph/serve.mjs", "/..%2fgraph/.env.local"]) assert.equal((await real(at + p)).status, 404);
});
test("다른 웹사이트와 다른 주소에서는 쓸 수 없다", async () => {
  assert.equal((await post({ kind: "listen", text: "가" }, { Origin: "https://example.com" })).status, 403);
  const code = await new Promise((ok) => http.get({ port, host: "127.0.0.1", path: "/ai", headers: { Host: "example.com" } }, (r) => { r.resume(); ok(r.statusCode); }));
  assert.equal(code, 403);
});
test("이상한 요청은 돌려보낸다", async () => assert.equal((await post({ kind: "read", data: "A", mime: "text/html" })).status, 400));
