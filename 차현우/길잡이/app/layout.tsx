import type { Metadata, Viewport } from "next";
import { Do_Hyeon, Noto_Sans_KR } from "next/font/google";
import "./tulip.css";
import "./globals.css";

const sans = Noto_Sans_KR({ weight: ["400", "600"], preload: false, display: "swap", variable: "--sans" });
const display = Do_Hyeon({ weight: "400", preload: false, display: "swap", variable: "--dohyeon" });

export const metadata: Metadata = {
  title: "분홍튤립: 재개발 상가 이전 준비",
  description: "재개발 구역에서 가게를 빌려 장사하는 사장님이 확인할 요건과 준비할 서류를 정리해 드립니다.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#faf6f1" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className={`${sans.variable} ${display.variable}`}>
      <body>{children}</body>
    </html>
  );
}
