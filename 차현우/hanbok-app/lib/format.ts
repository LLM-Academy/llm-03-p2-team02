const DATE = {
  ko: new Intl.DateTimeFormat("ko-KR", { dateStyle: "long", timeZone: "UTC" }),
  en: new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" }),
};
const WON = { ko: new Intl.NumberFormat("ko-KR"), en: new Intl.NumberFormat("en-US") };

/** "2027-02-25" 같은 날짜를 그 언어로 쓴다. 시간대 때문에 하루가 밀리지 않는다. */
export const formatDate = (iso: string, lang: "ko" | "en") => DATE[lang].format(new Date(iso));
export const formatWon = (won: number, lang: "ko" | "en") => (lang === "ko" ? `${WON.ko.format(won)}원` : `${WON.en.format(won)}\u00a0KRW`);
