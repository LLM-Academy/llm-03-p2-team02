import { requireStore } from "@/lib/auth";
import { CATALOG, DEFAULT_FORM } from "@/lib/fields";
import { FormEditor } from "./FormEditor";

export default async function ShopForm() {
  const store = await requireStore();
  const mine = store.form.length ? store.form : DEFAULT_FORM;
  const rest = CATALOG.filter((c) => !mine.some((f) => f.key === c.key));
  return (
    <>
      <h1>우리 가게 양식</h1>
      <p>주문을 받을 때 꼭 필요한 치수를 고르고, 재는 법을 적어 주세요. 해외에 있는 가족에게 영어로 보여 드립니다.</p>
      <p className="notice">처음 들어 있는 재는 법은 예시입니다. 사장님 방식대로 고쳐 주세요.</p>
      <FormEditor key={JSON.stringify(mine)} mine={mine} rest={rest} />
      <p className="fine">이미 온 주문은 그대로이고, 새 문의부터 바뀐 양식을 씁니다.</p>
    </>
  );
}
