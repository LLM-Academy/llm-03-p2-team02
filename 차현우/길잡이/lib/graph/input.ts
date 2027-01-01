// 이하은 님의 `이하은/분홍튤립/랭그래프/src`(2027-01-01 판)를 사이트용으로 복사해 고친 것입니다. 원본은 그대로 둡니다.
// 브라우저가 보낸 것을 그대로 믿지 않고 모양과 크기를 봅니다. (차현우 님 앱의 lib/graph/input.ts를 바탕으로 함)
import * as z from "zod";
import { FREE, OPTIONS } from "./content.ts";
import { MAX_KM, MAX_VALUE, SORTS } from "./core.ts";

const cell = z.enum([...FREE, ...Object.keys(OPTIONS)]);
const value = z.string().min(1).max(MAX_VALUE);
const km = z.number().min(0.1).max(MAX_KM);
const want = { km, by: z.enum(SORTS), then: z.enum(SORTS).optional() };
const event = z.union([
  z.object({ type: z.enum(["시작", "종이 확인", "나중에"]) }),
  z.object({ type: z.literal("말"), text: z.string().trim().min(1).max(500) }),
  z.object({ type: z.literal("말 확인"), keep: z.array(cell).max(30), drop: z.array(cell).max(30) }),
  z.object({ type: z.literal("종이 적음"), values: z.partialRecord(z.enum(["보낸 사람", "기한", "보낸 날"]), value) }),
  z.object({ type: z.literal("종이"), data: z.base64().min(1).max(4_000_000), mime: z.enum(["image/jpeg", "image/png", "image/webp"]) }),
  z.object({ type: z.literal("종이값"), values: z.partialRecord(z.enum(["보낸 사람", "기한", "보낸 날", "문서 사업"]), value) }),
  z.object({ type: z.literal("답"), cell, value, tab: z.enum(["내 정리", "판례", "동네", "점검"]).optional(), km: km.optional(), by: want.by.optional(), then: want.then }),
  z.object({ type: z.literal("열기"), tab: z.enum(["오늘", "내 정리", "서류", "전화", "점검"]) }),
  z.object({ type: z.literal("열기"), tab: z.literal("판례"), confirmed: z.boolean().optional() }),
  z.object({ type: z.literal("열기"), tab: z.literal("동네"), ...want }),
  z.object({ type: z.literal("동네 말"), text: z.string().trim().min(1).max(200), ...want }),
]);

export const TurnInput = z.object({
  event,
  consent: z.object({ words: z.boolean(), photo: z.boolean() }),
  // "사업 종류"는 이제 묻지 않습니다. 예전에 저장된 사건표에 남아 있으면 오류를 내지 않고 뺍니다.
  sheet: z.partialRecord(z.enum([...cell.options, "사업 종류"]), z.object({ v: value, s: z.enum(["들음", "확인", "알아볼 것"]), other: value.optional(), alt: value.optional() })).transform(({ "사업 종류": _, ...sheet }) => sheet),
  asked: z.array(z.string().max(20)).max(20),
  blurry: z.array(cell).max(5),
});
