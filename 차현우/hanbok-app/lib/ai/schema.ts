import { z } from "zod";

// AI가 돌려주는 모양. 화면과 API가 함께 쓰므로 바꿀 때는 팀에 알립니다.
export const Listing = z.object({
  maps_en: z.string().describe("Google Maps business description, at most 750 characters"),
  instagram_en: z.string().describe("Instagram caption with 3 to 8 hashtags"),
  etsy_title_en: z.string().describe("Etsy title, at most 140 characters"),
  etsy_description_en: z.string(),
  etsy_tags: z.array(z.string()).describe("Up to 13 Etsy tags, each at most 20 characters"),
  back_ko: z.string().describe("Faithful Korean translation of everything claimed in the English texts"),
  questions_ko: z.array(z.string()).describe("Korean questions for the merchant about missing facts"),
});
export type Listing = z.infer<typeof Listing>;

const quote = z.string().describe("The exact words copied from the customer's text that state this");
/** 문의에서 읽은 것. 코드(ground.ts)가 원문과 맞춰 본 뒤에만 주문서에 넣는다. */
export const Reading = z.object({
  summary_ko: z.string().describe("Korean summary of everything the customer wrote, at most three short sentences"),
  item_ko: z.string().describe("Korean name of the item they want"),
  wearer: z.object({ en: z.string().describe("The customer's own word, e.g. mother"), ko: z.string() }).nullable(),
  color: z.object({ en: z.string().describe("The customer's own words, e.g. pale pink"), ko: z.string() }).nullable(),
  pickup_dates: z.array(z.object({ date: z.string().describe("YYYY-MM-DD"), quote })),
  measurements: z.array(z.object({ key: z.string().describe("A key from the shop form"), value: z.number(), unit: z.enum(["cm", "in"]).nullable().describe("null when the customer did not write a unit"), quote })),
  question_en: z.string().describe("One short message to the customer asking for everything missing, unclear or contradictory. Empty when nothing is"),
});
export type Reading = z.infer<typeof Reading>;

export const Reply = z.object({ reply_en: z.string() });
export const Back = z.object({ ko: z.string() });

export const QuoteText = z.object({
  fabric_en: z.string(),
  note_en: z.string().describe("Empty string when there is no note"),
  back_ko: z.string().describe("Faithful Korean translation of fabric_en and note_en"),
});
export type QuoteText = z.infer<typeof QuoteText>;

export const GuideText = z.object({
  items: z.array(z.object({ en: z.string().describe("Short name of the body part"), how_en: z.string(), back_ko: z.string().describe("Faithful Korean translation of en and how_en") })),
});
export type GuideText = z.infer<typeof GuideText>;
