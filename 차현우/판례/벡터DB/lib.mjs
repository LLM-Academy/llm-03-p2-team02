import fs from "node:fs";
import crypto from "node:crypto";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const here = (p) => fileURLToPath(new URL(p, import.meta.url));
for (const p of [".env.local", "../../길잡이/.env.local"]) if (fs.existsSync(here(p))) process.loadEnvFile(here(p));

const VECTORS = here("vectors.json");
const MODEL = "gemini-embedding-001";
const store = fs.existsSync(VECTORS) ? JSON.parse(fs.readFileSync(VECTORS, "utf8")) : {};
const keyOf = (text) => crypto.createHash("sha256").update(text).digest("hex").slice(0, 20);

async function gemini(texts, taskType) {
  for (let i = 0; ; i++) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:batchEmbedContents`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY ?? "" },
      body: JSON.stringify({ requests: texts.map((text) => ({ model: `models/${MODEL}`, content: { parts: [{ text }] }, taskType, outputDimensionality: 768 })) }),
    });
    if (res.ok) return (await res.json()).embeddings.map((e) => e.values);
    if (res.status !== 429 || i === 5) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 200)}`);
    console.log("무료 한도라 35초 쉽니다");
    await new Promise((r) => setTimeout(r, 35000));
  }
}

/** 판결문 조각의 벡터. 한 번 만든 것은 vectors.json에서 다시 씁니다. */
export async function embedDocs(texts) {
  const todo = [...new Set(texts)].filter((t) => !store[keyOf(t)]);
  if (todo.length) console.log("새로 만들 벡터", todo.length);
  for (let i = 0; i < todo.length; i += 50) {
    const part = todo.slice(i, i + 50);
    (await gemini(part, "RETRIEVAL_DOCUMENT")).forEach((v, j) => (store[keyOf(part[j])] = Buffer.from(Float32Array.from(v).buffer).toString("base64")));
    fs.writeFileSync(VECTORS, JSON.stringify(store, null, 0).replaceAll(",", ",\n"));
  }
  return texts.map((t) => { const b = Buffer.from(store[keyOf(t)], "base64"); return JSON.stringify([...new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length))]); });
}

/** 사장님의 말은 파일이나 DB에 남기지 않습니다. */
export const embedQueries = async (texts) => (await gemini(texts, "RETRIEVAL_QUERY")).map((v) => JSON.stringify(v));

// OneDrive 안에 두면 DB가 잠금 파일을 만들지 못해 열리지 않습니다.
const LOCAL = path.join(os.homedir(), ".bunhong-case-db");

/** DATABASE_URL이 있으면 Supabase, 없으면 이 PC의 LOCAL 폴더를 씁니다. */
export async function connect() {
  if (process.env.DATABASE_URL) {
    const { default: pg } = await import("pg");
    const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await c.connect();
    return { where: "Supabase", exec: (s) => c.query(s), query: (s, p) => c.query(s, p), close: () => c.end() };
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const { vector } = await import("@electric-sql/pglite-pgvector");
  const c = await PGlite.create(LOCAL, { extensions: { vector } });
  return { where: `이 PC(${LOCAL})`, exec: (s) => c.exec(s), query: (s, p) => c.query(s, p), close: () => c.close() };
}

/** 집 세입자의 판결인지. 사건표가 있으면 권리 칸으로, 없으면 판결문에 주거이전비가 나오는지로 봅니다. */
export const isHousing = (rights, body) => (rights.length ? rights.includes("빌려서 거주") : /주거\s*이전비/.test(body));

export function readCsv(path) {
  const rows = [[""]];
  const s = fs.readFileSync(path, "utf8").replace(/^\uFEFF/, "").replaceAll("\r\n", "\n");
  for (let i = 0, quoted = false; i < s.length; i++) {
    const row = rows.at(-1);
    if (s[i] === '"') { if (quoted && s[i + 1] === '"') { row[row.length - 1] += '"'; i++; } else quoted = !quoted; }
    else if (!quoted && s[i] === ",") row.push("");
    else if (!quoted && s[i] === "\n") rows.push([""]);
    else row[row.length - 1] += s[i];
  }
  const [head, ...body] = rows.filter((r) => r.length > 1);
  return body.map((r) => { if (r.length !== head.length) throw new Error(`칸 수가 다릅니다: ${r[0]} ${r[1]}`); return Object.fromEntries(head.map((h, i) => [h, r[i]])); });
}
