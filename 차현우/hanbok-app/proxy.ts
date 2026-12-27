import { LATER } from "@/lib/later";

/** 후속 단계 기능의 화면과 API를 한곳에서 막는다. */
export function proxy() {
  if (!LATER) return Response.json({ error: "아직 열지 않은 기능입니다. / Not available yet." }, { status: 404 });
}

export const config = { matcher: ["/merchant/listings", "/merchant/cards", "/c/:path*", "/api/listings/:path*", "/api/cards/:path*", "/api/photos/:path*"] };
