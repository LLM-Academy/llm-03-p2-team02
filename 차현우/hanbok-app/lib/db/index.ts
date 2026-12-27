import { readFile } from "node:fs/promises";
import { dbConfig } from "./ssl.ts";
import { seed } from "./seed.ts";

type Row = Record<string, unknown>;
export type Db = { query<T extends Row>(sql: string, params?: unknown[]): Promise<{ rows: T[] }> };

// 개발 서버가 파일을 다시 읽어도 연결은 하나만 유지한다.
const globals = globalThis as unknown as { hanbokDb?: Promise<Db> };

async function connect(): Promise<Db> {
  if (process.env.DATABASE_URL) {
    const { Pool } = await import("pg");
    const pool = new Pool({
      ...dbConfig(),
      max: 5,
      connectionTimeoutMillis: 10_000,
      idleTimeoutMillis: 10_000,
      query_timeout: 15_000,
    });
    // 쉬던 연결이 끊겨도 서버 전체가 멈추지 않게 한다. 다음 요청은 새 연결을 쓴다.
    pool.on("error", (e) => console.error("DB 연결 끊김:", e.message));
    return pool as unknown as Db;
  }
  if (process.env.NODE_ENV === "production") throw new Error("DATABASE_URL이 없습니다.");
  const { PGlite } = await import("@electric-sql/pglite");
  const local = await PGlite.create(process.env.LOCAL_DB_DIR ?? ".data");
  await local.exec(await readFile("supabase/schema.sql", "utf8"));
  await seed(local as unknown as Db);
  return local as unknown as Db;
}

export async function query<T extends Row>(sql: string, params: unknown[] = []): Promise<T[]> {
  globals.hanbokDb ??= connect().catch((e) => {
    globals.hanbokDb = undefined;
    throw e;
  });
  return (await (await globals.hanbokDb).query<T>(sql, params)).rows;
}

export async function one<T extends Row>(sql: string, params: unknown[] = []): Promise<T | undefined> {
  return (await query<T>(sql, params))[0];
}
