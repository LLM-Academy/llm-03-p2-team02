import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { one } from "../db/index.ts";
import type { Field } from "../fields.ts";
import { verify } from "./link.ts";

export const STORE_COOKIE = "store";
export type Store = { id: string; name_ko: string; name_en: string; form: Field[] };

export async function storeFromToken(token = ""): Promise<Store | undefined> {
  const id = token.split(".")[0];
  if (!/^[0-9a-f-]{36}$/i.test(id)) return undefined;
  const store = await one<Store & { link_version: number }>("select id, name_ko, name_en, form, link_version from stores where id = $1", [id]);
  return store && verify("store", token, store.link_version) ? store : undefined;
}

export async function currentStore(): Promise<Store | undefined> {
  return storeFromToken((await cookies()).get(STORE_COOKIE)?.value);
}

/** 상인 화면마다 맨 위에서 부른다. layout에서만 확인하면 화면 이동 때 건너뛸 수 있다. */
export async function requireStore(): Promise<Store> {
  return (await currentStore()) ?? redirect("/m");
}
