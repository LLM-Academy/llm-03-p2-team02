import type { Metadata, Viewport } from "next";
import { Noto_Sans_KR, Noto_Serif_KR } from "next/font/google";
import "./globals.css";

const sans = Noto_Sans_KR({ weight: ["400", "600"], preload: false, display: "swap", variable: "--sans" });
const serif = Noto_Serif_KR({ weight: ["400", "600"], preload: false, display: "swap", variable: "--serif" });

export const metadata: Metadata = {
  title: "분홍튤립: 재개발 상가 이전 준비",
  description: "재개발 구역에서 가게를 빌려 장사하는 사장님이 확인할 요건과 준비할 서류를 정리해 드립니다.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#f4f1e7" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className={`${sans.variable} ${serif.variable}`}>
      <body>{children}</body>
    </html>
  );
}
