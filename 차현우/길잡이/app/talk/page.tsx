import type { Metadata } from "next";
import Talk from "@/components/Talk";

// 팀이 합의하기 전의 새 화면이라 첫 화면에서 잇지 않고, 검색에도 나오지 않게 합니다.
export const metadata: Metadata = { title: "분홍튤립: 오늘의 한 장", robots: { index: false } };

export default function Page() {
  return <Talk />;
}
