import Link from "next/link";
import { requireStore } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { listSheets } from "@/lib/inquiry";
import { sheetNo, stage, type Sheet } from "@/lib/sheet";

/** 문의를 연 때부터 처음 승인할 때까지 걸린 분의 가운데값 */
function median(sheets: Sheet[]) {
  const minutes = sheets.filter((s) => s.opened_at && s.first_approved_at).map((s) => (s.first_approved_at!.getTime() - s.opened_at!.getTime()) / 60000).sort((a, b) => a - b);
  const mid = minutes.length >> 1;
  return { count: minutes.length, value: !minutes.length ? 0 : minutes.length % 2 ? minutes[mid] : (minutes[mid - 1] + minutes[mid]) / 2 };
}

export default async function Inquiries() {
  const store = await requireStore();
  const sheets = (await listSheets(store.id)).map((s) => ({ ...s, now: stage(s) }));
  const groups = [
    { title: "사장님 차례", items: sheets.filter((s) => s.now.mine), empty: "지금 하실 일이 없습니다. 새 문의가 오면 여기에 나옵니다." },
    { title: "손님을 기다려요", items: sheets.filter((s) => !s.now.mine && !s.now.done) },
    { title: "끝났어요", items: sheets.filter((s) => s.now.done).reverse() },
  ];
  const time = median(sheets);
  return (
    <>
      <h1>문의와 주문서</h1>
      {groups.map((g) => (g.items.length > 0 || g.empty) && (
        <section key={g.title}>
          <h2>{g.title} <span className="count">{g.items.length}</span></h2>
          {g.items.length === 0 && <p>{g.empty}</p>}
          <ul className="orders">{g.items.map((s) => (
            <li key={s.id}>
              {/* 열면 상담 시간이 시작되므로 미리 불러오지 않는다. */}
              <Link href={`/merchant/inquiries/${s.id}`} prefetch={false}>
                <b translate="no">{sheetNo(s.no)}</b>
                <span>{[s.intake?.wearer?.ko, s.intake?.color?.ko, s.intake?.item_ko].filter(Boolean).join(" · ") || "새 문의"}
                  <small>{s.now.ko}{s.intake?.pickup_dates[0] && ` · ${formatDate(s.intake.pickup_dates[0], "ko")}까지`}</small></span>
              </Link>
            </li>
          ))}</ul>
        </section>
      ))}
      {time.count > 0 && <p className="fine">시험 기록: 문의를 열고 처음 승인하기까지 가운데값 {time.value.toFixed(1)}분 ({time.count}건)</p>}
    </>
  );
}
