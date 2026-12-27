/** 연결한 곳이 진짜 우리 데이터베이스인지 확인한다. 인증서 없이는 손님 정보를 보내지 않는다. */
export function dbConfig() {
  const ca = process.env.DATABASE_CA;
  if (!ca) throw new Error("DATABASE_CA가 없습니다. Supabase의 Database Settings에서 SSL 인증서를 받아 내용을 넣어 주세요.");
  if (/[?&]ssl/.test(process.env.DATABASE_URL ?? "")) throw new Error("DATABASE_URL 끝의 sslmode 부분을 지워 주세요. 인증서 확인이 꺼집니다.");
  return { connectionString: process.env.DATABASE_URL, ssl: { ca } };
}
