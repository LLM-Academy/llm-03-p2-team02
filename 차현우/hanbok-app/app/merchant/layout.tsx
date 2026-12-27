import { LATER } from "@/lib/later";
import { Tabs } from "./Tabs";

export const metadata = { title: "상인 화면" };

export default function MerchantLayout({ children }: LayoutProps<"/merchant">) {
  return (
    <div className="merchant">
      <Tabs later={LATER} />
      <main>{children}</main>
    </div>
  );
}
