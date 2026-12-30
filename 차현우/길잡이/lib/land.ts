const DIGITS = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

// 네이버부동산 주소의 위치 값: (좌표 + 200) × 1천만을 62진법으로 적습니다.
// shortcut: 공개된 형식이 아니라 실제 주소에서 알아낸 것, 네이버가 주소 형식을 바꾸면 고칩니다.
function code(x: number): string {
  let n = Math.round((x + 200) * 1e7);
  let s = "";
  for (; n > 0; n = Math.floor(n / 62)) s = DIGITS[n % 62] + s;
  return s;
}

/** 그 위치의 상가(D02)·월세(B2) 매물 지도. */
export const landUrl = (lat: number, lng: number) => `https://fin.land.naver.com/map?center=${code(lng)}-${code(lat)}&zoom=15&tradeTypes=B2&realEstateTypes=D02`;
