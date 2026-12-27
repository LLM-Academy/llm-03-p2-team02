"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [["/merchant", "처음"], ["/merchant/inquiries", "주문서"], ["/merchant/form", "우리 양식"]];
const LATER_TABS = [["/merchant/listings", "글"], ["/merchant/cards", "카드"]];

export function Tabs({ later }: { later: boolean }) {
  const path = usePathname();
  return (
    <nav className="tabs" aria-label="상인 메뉴">
      {[...TABS, ...(later ? LATER_TABS : [])].map(([href, name]) => <Link key={href} href={href} aria-current={(href === "/merchant" ? path === href : path.startsWith(href)) ? "page" : undefined}>{name}</Link>)}
    </nav>
  );
}
