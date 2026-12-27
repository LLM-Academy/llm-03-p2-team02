import type { Metadata, Viewport } from "next";
import { Hahmlet, IBM_Plex_Sans_KR } from "next/font/google";
import { Toast } from "@/components/Toast";
import "./globals.css";

const display = Hahmlet({ subsets: ["latin"], weight: "600", variable: "--display" });
// 미리 받기를 켜면 굵은 한글 조각 90여 개를 모두 받는다. 끄면 화면에 쓰인 글자의 조각만 받는다.
const body = IBM_Plex_Sans_KR({ preload: false, weight: ["400", "600"], variable: "--body" });

export const metadata: Metadata = {
  title: { default: "Jin Market Hanbok", template: "%s | Jin Market Hanbok" },
  description: "Ask a hanbok maker in Busan Jin Market in English. The shop answers in Korean, and you read the reply in English.",
};
export const viewport: Viewport = { themeColor: "#44233d" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`${display.variable} ${body.variable}`}>
      <body>
        {children}
        <Toast />
      </body>
    </html>
  );
}
