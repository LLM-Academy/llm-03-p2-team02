// 문장과 기대값은 정효림 님의 동네탐색 review.test.ts와 평가 기록에서 가져왔습니다.
import test from "node:test";
import assert from "node:assert/strict";
import type { Event, Turn } from "../lib/graph/core.ts";
import { createRunTurn } from "../lib/graph/graph.ts";
import { TurnInput } from "../lib/graph/input.ts";
import { type Deps, type Dong, neighborhoods } from "../lib/graph/steps.ts";
import { review, type Wish } from "../lib/graph/wish.ts";

const raw = (x: Partial<Wish> = {}): Wish => ({ industry: "피자", km: 2, priority: ["방문인구", "거리"], unsupported: [], ...x });
const dong = (dong_code: string, over: Partial<Dong> = {}): Dong => ({ dong_code, dong_name: dong_code, dist_km: 1, visit_pop: 100, sub_counts: { 카페: 1 }, redev_overlap: false, kids: 10, old: 10, ...over });
const never = async () => { throw new Error("부르면 안 됨"); };
const deps = (d: Partial<Deps> = {}): Deps => ({ listen: never, wish: never, readPaper: never, rulings: never, log: () => {}, moves: async () => ({ dongs: [dong("a")], industries: ["카페"], origin: "0", asof: { store: "2026-09-30", visit: "2026-09" } }), ...d });
const say = (text: string, x: Partial<Turn> = {}): Turn => ({ event: { type: "동네 말", text, km: 3, by: "가까움" } as Event, consent: { words: true, photo: false }, sheet: { 업종: { v: "카페", s: "확인" } }, asked: [], blurry: [], ...x });

test("한 줄 동네: 순서를 말한 경우에만 두 기준을 쓴다", () => {
  const r = review("피자 가게예요. 2km 안에서 방문객 수 우선, 다음은 가까운 순", raw());
  assert.deepEqual([r.industry, r.km, r.by, r.then, r.cannot], ["피자", 2, "사람 많음", "가까움", []]);
  assert.equal(review("가까운 곳과 방문인구가 똑같이 중요해요", raw()).by, undefined);
  assert.deepEqual([review("피자 가게예요. 2km 내 방문객 많은 곳", raw())].map((x) => [x.by, x.then]), [["사람 많음", undefined]]);
  assert.equal(review("같은 업종 적은 게 우선, 다음은 모인 곳", raw({ priority: ["동종점포적음", "동종점포많음"] })).then, undefined);
});
test("한 줄 동네: 남의 업종을 본인 업종이나 같은 가게로 바꾸지 않는다", () => {
  const few = raw({ industry: "꽃집", km: 0, priority: ["동종점포적음"] });
  assert.deepEqual([review("꽃집이 적었으면 해요", few)].map((x) => [x.industry, x.by]), [["", undefined]]);
  assert.equal(review("꽃집이에요. 꽃집이 적었으면 해요", few).by, "같은 가게 적음");
  assert.deepEqual([review("꽃집이 적었으면 해요", few, "카페")].map((x) => [x.industry, x.by]), [["카페", undefined]]);
  assert.equal(review("비슷한 가게가 적은 곳", { ...few, industry: "" }, "카페").by, "같은 가게 적음");
});
test("한 줄 동네: 글에 없는 거리와 모르는 값은 버리고, 못 하는 조건은 알린다", () => {
  assert.equal(review("방문객 많은 곳", raw({ km: 3 })).km, 0);
  assert.equal(review("800m 안에서 방문객 많은 곳", raw({ km: 0.8 })).km, 0.8);
  assert.equal(review("500km 안", raw({ km: 500 })).km, 0);
  const odd = review("아무 데나", raw({ industry: "없는 업종", priority: ["constructor"], unsupported: ["기타", "이상한 값"] }));
  assert.deepEqual([odd.industry, odd.by, odd.cannot], ["", undefined, ["그 밖의 조건"]]);
  assert.deepEqual(review("지하철역 근처만요", raw({ priority: [] })).cannot, ["역 근처"]);
  assert.deepEqual(review("역세권은 상관 없어요", raw({ priority: [], unsupported: ["역세권"] })).cannot, []);
  assert.deepEqual([review("초중고 학생 많은 곳", raw({ priority: ["초중고학생"] }))].map((x) => [x.by, x.cannot]), [[undefined, ["중고생 수"]]]);
  // 2027-01-01 실제 Gemini 평가에서 안내가 빠졌던 두 가지 답
  for (const priority of [[], ["초중고학생", "동종점포적음"]]) assert.deepEqual([review("분식집이에요. 1km 안에 초중고 학생이 많은 동네요.", raw({ industry: "김밥/만두/분식", priority }))].map((x) => [x.by, x.cannot]), [[undefined, ["중고생 수"]]]);
  assert.deepEqual(review("초등학생 많은 곳. 고등학생은 상관없어요", raw({ priority: ["초등학생"] })).cannot, []);
  assert.match(review("손님이 많이 찾아오는 곳", raw({ priority: [] })).tip!, /사람 많은 곳/);
});
test("한 줄 동네: 읽은 조건은 확인 화면에만 나오고 사건표는 그대로다", async () => {
  const run = createRunTurn(deps({ wish: async () => raw({ km: 3, priority: ["방문인구"] }) }));
  const t = say("피자 가게예요. 3km 안에 방문객 많은 곳"), r = await run(t);
  assert.ok(r.screen.kind === "동네 확인" && r.screen.industry === "피자" && r.screen.km === 3);
  assert.deepEqual(r.sheet, t.sheet);
});
test("한 줄 동네: 동의가 없으면 AI를 부르지 않고, 실패해도 고른 조건을 지킨다", async () => {
  for (const x of [{ consent: { words: false, photo: false } }, {}]) {
    let called = 0;
    const r = await createRunTurn(deps({ wish: async () => { called++; throw new Error("503"); } }))(say("가까운 곳", x));
    assert.equal(called, x.consent ? 0 : 1);
    assert.ok(r.notice && r.screen.kind === "동네" && r.screen.km === 3 && r.screen.by === "가까움");
  }
});
test("두 번째 기준은 첫 기준이 같을 때만 쓰고, 자료가 없는 동은 뺀다", () => {
  const list = [dong("a", { kids: 5 }), dong("b", { kids: 50 }), dong("c", { kids: 1, sub_counts: {} }), dong("d", { kids: null })];
  const see = (then?: "초등학생 많음") => neighborhoods(list, { km: 2, by: "같은 가게 적음", then, industry: "카페", origin: "0" }).map((d) => d.dong_code);
  assert.deepEqual(see("초등학생 많음"), ["c", "b", "a"]);
  assert.deepEqual(see(), ["c", "a", "b"]);
});
test("동네 입력: 이상한 거리와 순서는 받지 않고, 반대인 두 기준은 하나만 쓴다", async () => {
  const ok = (e: object) => TurnInput.safeParse({ ...say("x"), event: { type: "동네 말", text: "x", km: 2, by: "가까움", ...e } }).success;
  assert.deepEqual([ok({}), ok({ then: "사람 많음" }), ok({ km: 0 }), ok({ km: 99 }), ok({ then: "아무거나" }), ok({ text: "가".repeat(201) })], [true, true, false, false, false, false]);
  const r = await createRunTurn(deps())(say("", { event: { type: "열기", tab: "동네", km: 2, by: "같은 가게 적음", then: "같은 가게 모임" } }));
  assert.ok(r.screen.kind === "동네" && r.screen.then === undefined);
});
