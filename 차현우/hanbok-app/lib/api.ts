import type { z } from "zod";
import { currentStore, type Store } from "./auth/index.ts";
import { AiError } from "./ai/index.ts";

export class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

type Ctx = { params: Promise<{ id?: string }> }; // 번호가 없는 주소에서는 값이 undefined로 온다

/** 모든 API의 공통 틀. 오류를 { error } 모양으로 돌려준다. */
export function api(fn: (req: Request, id: string) => Promise<object>) {
  return async (req: Request, ctx: Ctx) => {
    try {
      return Response.json(await fn(req, (await ctx.params)?.id ?? ""));
    } catch (e) {
      if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status });
      if (e instanceof AiError) return Response.json({ error: e.message }, { status: 502 });
      // 주소의 번호 모양이 잘못된 경우 (Postgres: invalid uuid)
      if ((e as { code?: string }).code === "22P02") return Response.json({ error: "찾을 수 없습니다. / Not found." }, { status: 404 });
      console.error(e);
      return Response.json({ error: "문제가 생겼습니다. 다시 시도해 주세요. / Something went wrong. Please try again." }, { status: 500 });
    }
  };
}

/** 상인만 부를 수 있는 API */
export function storeApi(fn: (req: Request, id: string, store: Store) => Promise<object>) {
  return api(async (req, id) => {
    const store = await currentStore();
    if (!store) throw new HttpError(401, "가게 전용 링크로 다시 들어와 주세요.");
    return fn(req, id, store);
  });
}

export async function readJson<S extends z.ZodType>(req: Request, schema: S): Promise<z.infer<S>> {
  const body = schema.safeParse(await req.json().catch(() => null));
  if (!body.success) throw new HttpError(400, body.error.issues[0]?.message ?? "입력을 확인해 주세요.");
  return body.data;
}
