import { Pool } from "pg";
import type { Case } from "./cases";
import { SUPABASE_CA } from "./supabase-ca";

// 비밀번호는 주소에 적지 않고 PGPASSWORD로 따로 받습니다.
const url = process.env.CASE_DB_URL;
const pool = url ? new Pool({ connectionString: url, ssl: { ca: SUPABASE_CA }, max: 1, connectionTimeoutMillis: 8000, query_timeout: 8000 }) : null;
// 쉬던 연결이 끊겨도 서버가 멈추지 않게 합니다.
pool?.on("error", (e) => console.error("판례 DB 연결 끊김:", e.message));

const SQL = `select f.row_no, r.case_no, r.court, r.decided_on::text, r.url, r.grade, coalesce(f.issue, '') issue, coalesce(f.project_type, '') project, coalesce(f.right_type, '') "right", coalesce(f.opponent, '') opponent, coalesce(f.favors, '') favors,
  coalesce(f.detail->>'결과', '') result, coalesce(f.detail->>'최종 상태', '') status, f.quote, coalesce(f.detail->>'우리와 다른 점', '') caution, coalesce(f.detail->>'반대 결론 사건번호', '') opposite,
  coalesce(f.detail->>'다툰 점', '') point, coalesce(f.detail->>'누가 누구에게 무엇을', '') who,
  (select coalesce(json_agg(json_build_object('name', e.court || ' ' || e.case_no, 'url', e.url) order by e.decided_on), '[]') from case_rulings e
    where e.dispute = r.dispute and e.decided_on < r.decided_on and e.grade <> '뒤집힘' and not exists (select 1 from case_facts x where x.prec_id = e.prec_id)) earlier
from case_facts f join case_rulings r using (prec_id)
where r.grade <> '뒤집힘' order by f.row_no`;

export const hasCaseDb = !!pool;
/** 사건표가 있는 판결 전부. 뒤집힌 판결만 뺍니다. */
export async function loadCases(): Promise<Case[]> {
  if (!pool) throw new Error("CASE_DB_URL이 없음");
  return (await pool.query(SQL)).rows;
}
