import { underLimit } from "../limit.ts";
import { AiError } from "./index.ts";

export const STORE_DAILY_LIMIT = 100;

/** 상인이 AI를 부르기 직전에 센다. 가게 링크가 새도 하루 비용이 정해진 만큼을 넘지 않는다. */
export async function countAiUse(storeId: string): Promise<void> {
  if (!(await underLimit(`ai:${storeId}`, STORE_DAILY_LIMIT))) {
    throw new AiError("오늘 쓸 수 있는 AI 횟수를 모두 썼습니다. 내일 다시 하거나 영어로 직접 써 주세요.");
  }
}
