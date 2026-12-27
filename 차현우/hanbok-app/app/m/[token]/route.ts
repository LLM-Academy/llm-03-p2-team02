import { STORE_COOKIE, storeFromToken } from "@/lib/auth";

/** 가게 전용 링크. 쿠키를 심고 주소에서 비밀값을 지운다. */
export async function GET(req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  if (!(await storeFromToken(token))) return Response.redirect(new URL("/m", req.url), 303);
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return new Response(null, {
    status: 303,
    headers: { Location: "/merchant", "Set-Cookie": `${STORE_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000${secure}` },
  });
}
