import { connection } from "next/server";
import { sign } from "@/lib/auth/link";
import { DEMO } from "@/lib/db/seed";
import { LATER } from "@/lib/later";

export default async function NeedLink() {
  await connection();
  const local = process.env.NODE_ENV !== "production" && !process.env.DATABASE_URL;
  return (
    <main className="plainpage">
      <h1>가게 전용 링크로 들어와 주세요</h1>
      <p>팀이 보내 드린 링크를 누르면 바로 열립니다. 링크가 없으면 팀에 말씀해 주세요.</p>
      {local && (
        <section className="notice">
          <h2>개발용 예시 링크</h2>
          <p className="fine">내 컴퓨터에서만 보입니다.</p>
          <ul>
            {/* 쿠키를 심는 주소라 미리 불러오지 않도록 Link 대신 a를 쓴다. */}
            <li><a href={`/m/${sign("store", DEMO.store, 1)}`}>상인: 예시 한복집</a></li>
            <li><a href={`/m/${sign("store", DEMO.otherStore, 1)}`}>상인: 예시 옆 가게</a></li>
            <li><a href={`/q/${sign("inquiry", DEMO.inquiry)}`}>구매자: H-01 주문서</a></li>
            <li><a href={`/w/${sign("wearer", DEMO.inquiry)}`}>착용자: H-01 치수 입력</a></li>
            <li><a href={`/q/${sign("inquiry", DEMO.quoted)}`}>구매자: H-03 견적 확인</a></li>
            {LATER && <li><a href={`/c/${sign("card", DEMO.card)}`}>손님: 내 한복 카드 (후속 단계)</a></li>}
          </ul>
        </section>
      )}
    </main>
  );
}
