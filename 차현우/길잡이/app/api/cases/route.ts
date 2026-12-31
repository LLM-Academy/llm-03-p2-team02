import { hasCaseDb, loadCases } from "@/lib/case-db";

/** 비우기 판결 목록. 사장님의 답은 받지 않습니다. */
export async function GET() {
  if (!hasCaseDb) return Response.json({ message: "판례 DB가 연결되지 않았습니다." }, { status: 503 });
  try {
    return Response.json(await loadCases(), { headers: { "Cache-Control": "public, s-maxage=300" } });
  } catch (e) {
    console.error("판례 DB 오류:", (e as Error).message);
    return Response.json({ message: "판례를 불러오지 못했습니다." }, { status: 502 });
  }
}
export const dynamic = "force-dynamic";
