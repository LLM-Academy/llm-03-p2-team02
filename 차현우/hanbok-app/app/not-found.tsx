import Link from "next/link";
import { CustomerPage } from "@/components/CustomerPage";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <CustomerPage>
      <h1>We can’t find this page</h1>
      <p>Check that you copied the whole link. Reply, order and card links also stop working after we delete the information, 14 days after it was saved.</p>
      <Link className="button" href="/inquiry">Ask a new question</Link>
      <p lang="ko" className="fine">가게 사장님은 팀이 보내 드린 전용 링크를 다시 눌러 주세요.</p>
    </CustomerPage>
  );
}
