import { formatDate, formatWon } from "@/lib/format";
import { fieldStates, sheetNo, type FieldState, type Sheet, type Two } from "@/lib/sheet";

const both = (ko: string, en: string): Two => ({ ko, en });
const STATUS: Record<FieldState["status"], Two> = {
  provided: both("고객 입력", "Provided"), missing: both("값 없음", "Missing"), unit: both("단위 확인", "Check unit"),
  conflict: both("재확인 필요", "Check again"), held: both("보류", "On hold"), waived: both("없이 진행", "Not needed"),
};
const OK = ["Provided", "Set by shop", "Not needed"];

type Row = { name: Two; details: Two; status: Two };
type Shown = Pick<Sheet, "no" | "fields" | "intake" | "measured" | "waived" | "can_make" | "fabric_ko" | "note_ko" | "translation" | "price_krw" | "due_date" | "merchant_confirmed_at" | "customer_confirmed_at">;

/** 상인과 고객이 함께 보는 주문서. 두 언어가 같은 값을 읽으므로 서로 달라질 수 없다. first는 먼저 보일 언어다. */
export function OrderSheet({ sheet: s, first, draft }: { sheet: Shown; first: "ko" | "en"; draft?: boolean }) {
  const second = first === "ko" ? "en" : "ko";
  // 상인이 확인하기 전의 견적은 손님에게 보내지 않는다. draft는 상인 화면에서만 켠다.
  const quoted = !!s.price_krw && !!s.due_date && !!s.fabric_ko && (draft || !!s.merchant_confirmed_at);
  const { wearer = null, color = null, pickup_dates: dates = [] } = s.intake ?? {};
  const ask = both("구매자에게 확인", "Ask buyer");
  const cm = (f: FieldState) => f.values.map((v) => `${v.value}${v.unit ? ` ${v.unit}` : " (?)"}`).join(" / ");
  const word = (t: Two): Two => ({ ko: t.ko, en: t.en.charAt(0).toUpperCase() + t.en.slice(1) });
  const rows: Row[] = [
    { name: both("착용자", "Wearer"), details: wearer ? word(wearer) : ask, status: wearer ? STATUS.provided : STATUS.missing },
    { name: both("희망 색상", "Color"), details: color ? word(color) : ask, status: !color ? STATUS.missing : quoted ? STATUS.provided : both("원단 미정", "Fabric pending") },
    ...fieldStates(s).map((f) => ({
      name: f.field,
      details: f.values.length ? both(cm(f), "") : f.status === "held" ? both("재기 어려움", "Hard to measure") : f.status === "waived" ? both("–", "") : both("가족에게 입력 요청", "Ask wearer"),
      status: STATUS[f.status],
    })),
    {
      name: both("수령", "Pickup"),
      details: dates.length ? both(`${dates.map((d) => formatDate(d, "ko")).join(" / ")}까지 부산에서`, `By ${dates.map((d) => formatDate(d, "en")).join(" / ")}, Busan`) : ask,
      status: !dates.length ? STATUS.missing : dates.length > 1 ? STATUS.conflict : both("희망일", "Requested"),
    },
    ...(quoted ? [{ name: both("원단", "Fabric"), details: both(s.fabric_ko!, s.translation?.fabric_en ?? "–"), status: both("상인 확인", "Set by shop") }] : []),
    {
      name: both("가격과 납기", "Price and date"),
      details: quoted ? both(`${formatWon(s.price_krw!, "ko")}, ${formatDate(s.due_date!, "ko")}`, `${formatWon(s.price_krw!, "en")}, ${formatDate(s.due_date!, "en")}`) : both("상인이 검토 후 입력", "Shop review"),
      status: quoted ? both("상인 확인", "Set by shop") : both("미확정", "Pending"),
    },
  ];
  const cell = (t: Two) => <><span lang={first}>{t[first] || t[second]}</span>{t.ko && t.en && t.ko !== t.en && <small lang={second}>{t[second]}</small>}</>;
  const done = !!s.customer_confirmed_at;
  const signed = (at: Date | null) => (at ? both("확인함", "confirmed") : both("확인 전", "not yet"))[first];
  return (
    <section className="sheet" aria-label={first === "ko" ? "주문서" : "Order sheet"}>
      <header>
        <h2>{first === "ko" ? "주문서" : "Order sheet"} <span translate="no">{sheetNo(s.no)}</span></h2>
        <p className={done ? "tag ok" : "tag"}>{(done ? both("주문 확정", "Confirmed") : s.can_make === false ? both("제작 어려움", "Cannot be made") : both("상담 중", "In consultation"))[first]}</p>
      </header>
      <table>
        <thead><tr>{[both("항목", "Field"), both("입력 내용", "Details"), both("확인 상태", "Status")].map((t) => <th scope="col" key={t.en}>{t[first]}</th>)}</tr></thead>
        <tbody>{rows.map((r, n) => (
          <tr key={n}><th scope="row">{cell(r.name)}</th><td>{cell(r.details)}</td><td className={OK.includes(r.status.en) ? "yes" : ["Check again", "Check unit", "On hold"].includes(r.status.en) ? "short" : "no"}>{cell(r.status)}</td></tr>
        ))}</tbody>
      </table>
      {quoted && s.note_ko && <p className="text">{first === "ko" ? s.note_ko : s.translation?.note_en}</p>}
      {(s.merchant_confirmed_at || done) && (
        <p className="signs">
          <span className={s.merchant_confirmed_at ? "tag ok" : "tag"}>{first === "ko" ? "상인" : "Shop"} {signed(s.merchant_confirmed_at)}</span>
          <span className={done ? "tag ok" : "tag"}>{first === "ko" ? "고객" : "Buyer"} {signed(s.customer_confirmed_at)}</span>
        </p>
      )}
    </section>
  );
}
