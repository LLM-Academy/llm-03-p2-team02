import type { Metadata, Viewport } from "next";
import { Gothic_A1 } from "next/font/google";
import "./globals.css";

const font = Gothic_A1({ weight: ["400", "600", "800"], preload: false, display: "swap", variable: "--font" });

export const metadata: Metadata = {
  title: "분홍튤립: 재개발 상가 이전 준비",
  description: "재개발 구역에서 가게를 빌려 장사하는 사장님이 확인할 요건과 준비할 서류를 정리해 드립니다.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0b5d46" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className={font.variable}>
      <body>{children}</body>
    </html>
  );
}
