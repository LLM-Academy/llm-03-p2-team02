import Link from "next/link";

/** 손님 화면의 공통 틀. 위에는 이름, 아래에는 개인정보 안내가 있다. */
export function CustomerPage({ children, wide }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <div lang="en" className="customer">
      <header className="masthead"><Link href="/" translate="no">Jin Market Hanbok</Link></header>
      <main className={wide ? "wide" : undefined}>{children}</main>
      <footer className="foot">
        <p>A student pilot with hanbok shops in Busan Jin Market. We do not take payments.</p>
        <Link href="/privacy">Privacy notice</Link>
      </footer>
    </div>
  );
}
