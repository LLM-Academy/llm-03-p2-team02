import { createHmac, timingSafeEqual } from "node:crypto";

export type LinkKind = "store" | "inquiry" | "wearer" | "card";

function secret(): string {
  const s = process.env.LINK_SECRET;
  if (s && s.length >= 32) return s;
  if (process.env.NODE_ENV === "production" || process.env.DATABASE_URL) throw new Error("LINK_SECRET을 32자 이상으로 넣어 주세요.");
  return "local-only-secret-not-for-production";
}

export function hmac(text: string): string {
  return createHmac("sha256", secret()).update(text).digest("base64url");
}

/** 추측할 수 없는 전용 링크 값. 데이터베이스에 따로 저장하지 않는다. */
// 가게 링크에는 stores.link_version을 넣는다. 숫자를 올리면 그 가게의 옛 링크만 막힌다.
export function sign(kind: LinkKind, id: string, version = 0): string {
  return `${id}.${hmac(`${kind}:${id}:${version}`)}`;
}

export function verify(kind: LinkKind, token: string | undefined, version = 0): string | null {
  const id = token?.split(".")[0];
  if (!token || !id) return null;
  const given = Buffer.from(token);
  const expected = Buffer.from(sign(kind, id, version));
  return given.length === expected.length && timingSafeEqual(given, expected) ? id : null;
}
