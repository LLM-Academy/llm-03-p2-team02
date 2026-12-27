import type { Listing } from "./schema.ts";

// API 키가 없을 때 내 컴퓨터에서만 쓰는 정해진 답입니다.
export const sampleListing: Listing = {
  maps_en: "[Sample] A hanbok shop in Busan Jin Market. The real text appears here once the AI is connected.",
  instagram_en: "[Sample] Handmade hanbok from Busan Jin Market. #hanbok #busan #handmade",
  etsy_title_en: "[Sample] Handmade Korean Hanbok from Busan Jin Market",
  etsy_description_en: "[Sample] The real product description appears here once the AI is connected.",
  etsy_tags: ["hanbok", "korean dress", "busan"],
  back_ko: "[예시] AI를 연결하면 실제 글의 한국어 뜻이 여기에 나옵니다.",
  questions_ko: ["[예시] 원단은 무엇인가요?", "[예시] 만드는 데 며칠 걸리나요?"],
};
export const sampleReply = {
  reply_en: "[Sample] Thank you for your message. The real reply appears here once the AI is connected.",
  back_ko: "[예시] 문의해 주셔서 감사합니다. AI를 연결하면 실제 답장이 여기에 나옵니다.",
};
