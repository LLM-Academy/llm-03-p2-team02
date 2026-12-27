// Supabase에 연결해 표를 만들고, 가게를 추가하고, 기한이 지난 개인정보를 지웁니다.
import { readFile } from "node:fs/promises";
import pg from "pg";
import { sign } from "../lib/auth/link.ts";
import { purge } from "../lib/db/purge.ts";
import { dbConfig } from "../lib/db/ssl.ts";

const [command, ko, en] = process.argv.slice(2);
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL이 없습니다. .env.local을 먼저 채워 주세요. (내 컴퓨터 예시 데이터에는 필요 없습니다)");
  process.exit(1);
}
const db = new pg.Client(dbConfig());
const showLink = (s) => console.log(`상인에게만 보낼 링크: ${process.env.APP_URL ?? "http://localhost:3000"}/m/${sign("store", s.id, s.link_version)}`);
await db.connect();
try {
  if (command === "setup") {
    await db.query(await readFile("supabase/schema.sql", "utf8"));
    console.log("표를 준비했습니다.");
  } else if (command === "store" && ko && en) {
    const { rows } = await db.query("insert into stores (name_ko, name_en) values ($1, $2) returning id, link_version", [ko, en]);
    showLink(rows[0]);
  } else if (command === "relink" && ko) {
    const { rows } = await db.query("update stores set link_version = link_version + 1 where name_ko = $1 returning id, link_version", [ko]);
    if (!rows.length) console.error("그 이름의 가게가 없습니다.");
    rows.forEach(showLink);
  } else if (command === "purge") {
    console.log("삭제한 수:", await purge(async (sql) => (await db.query(sql)).rows));
  } else {
    console.error('사용법: npm run db:setup / npm run store:add -- "가게 이름" "English Name" / npm run store:relink -- "가게 이름" / npm run db:purge');
    process.exitCode = 1;
  }
} finally {
  await db.end();
}
