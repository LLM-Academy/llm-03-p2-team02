// 후속 단계인 '내 한복 카드'에서만 쓰는 치수 목록. 주문서의 치수는 lib/fields.ts에 있다.
export const PARTS = {
  height: { ko: "키", en: "Height" },
  chest: { ko: "가슴둘레", en: "Chest" },
  waist: { ko: "허리둘레", en: "Waist" },
  sleeve: { ko: "소매", en: "Sleeve" },
  length: { ko: "옷 길이", en: "Garment length" },
} as const;
export type Part = keyof typeof PARTS;
export const PART_KEYS = Object.keys(PARTS) as Part[];

export type Body = Partial<Record<Part, number>>;
