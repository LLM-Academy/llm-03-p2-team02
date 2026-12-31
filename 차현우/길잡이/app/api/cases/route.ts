import { Pool } from "pg";
import { SUPABASE_CA } from "@/lib/supabase-ca";

// 비밀번호는 주소에 적지 않고 PGPASSWORD로 따로 받습니다.
const url = process.env.CASE_DB_URL;
const pool = url ? new Pool({ connectionString: url, ssl: { ca: SUPABASE_CA }, max: 1, connectionTimeoutMillis: 8000, query_timeout: 8000 }) : null;
// 쉬던 연결이 끊겨도 서버가 멈추지 않게 합니다.
pool?.on("error", (e) => console.error("판례 DB 연결 끊김:", e.message));

const SQL = `select r.case_no, r.court, r.decided_on::text, r.url, r.reviewed_by is not null reviewed, f.issue, coalesce(f.project_type, '') project, coalesce(f.right_type, '') "right", coalesce(f.favors, '') favors,
  f.detail->>'결과' result, f.detail->>'최종 상태' status, f.quote, f.detail->>'우리와 다른 점' caution, f.detail->>'반대 결론 사건번호' opposite
from case_facts f join case_rulings r using (prec_id)
where f.issue ~ '^[가나]' and r.grade not in ('뒤집힘', '참고') and ($1 or r.reviewed_by is not null) order by f.row_no`;

/** 비우기 판결 목록. 사장님의 답은 받지 않습니다. 사람이 확인하지 않은 판결은 CASES_UNREVIEWED=1(시험용)일 때만 나갑니다. */
export async function GET() {
  if (!pool) return Response.json({ message: "판례 DB가 연결되지 않았습니다." }, { status: 503 });
  try {
    const { rows } = await pool.query(SQL, [process.env.CASES_UNREVIEWED === "1"]);
    return Response.json(rows, { headers: { "Cache-Control": "public, s-maxage=300" } });
  } catch (e) {
    console.error("판례 DB 오류:", (e as Error).message);
    return Response.json({ message: "판례를 불러오지 못했습니다." }, { status: 502 });
  }
}
export const dynamic = "force-dynamic";
