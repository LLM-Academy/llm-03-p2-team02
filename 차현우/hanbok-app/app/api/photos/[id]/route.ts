import { currentStore } from "@/lib/auth";
import { one } from "@/lib/db";

/** 승인된 글의 사진은 누구나, 승인 전 사진은 그 가게만 본다. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const missing = new Response("Not found", { status: 404 });
  if (!/^[0-9a-f-]{36}$/i.test(id)) return missing;
  const p = await one<{ data: string; approved: boolean; store_id: string }>(
    "select p.data, l.approved_at is not null as approved, l.store_id from photos p join listings l on l.id = p.listing_id where p.id = $1",
    [id],
  );
  if (!p || (!p.approved && (await currentStore())?.id !== p.store_id)) return missing;
  return new Response(Buffer.from(p.data, "base64"), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=300" } });
}
