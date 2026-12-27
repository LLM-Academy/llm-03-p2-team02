import { hmac } from "@/lib/auth/link";
import { query } from "@/lib/db";
import { purge } from "@/lib/db/purge";

/** Vercel이 매일 부른다(vercel.json). 비밀값이 없거나 틀리면 아무것도 지우지 않는다. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || hmac(req.headers.get("authorization") ?? "") !== hmac(`Bearer ${secret}`)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const deleted = await purge(query);
  console.log("기한이 지난 기록 삭제:", deleted);
  return Response.json(deleted);
}
