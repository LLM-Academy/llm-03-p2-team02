import test from "node:test";
import assert from "node:assert/strict";
import { review } from "./review.ts";

const base = {industry:"피자",km:2,priority:["방문인구","거리"],unsupported:[]};
test("역세권 무관과 필수를 구분하고 손님 수를 방문인구로 바꾸기 전에 묻는다",()=>{
  const raw = {...base, priority:[], unsupported:["역세권"]};
  const r=review("고객이 자주 찾아오는 동네, 역세권은 상관 없어요",raw);
  assert.deepEqual(r.actual.unsupported,[]);
  assert.deepEqual(r.actual.priority,[]);
  assert.match(r.questions[0],/일평균 방문인구/);
  assert.deepEqual(review("역세권은 꼭 필요해요",raw).actual.unsupported,["역세권"]);
});
test("중요도가 같으면 나열한 순서로 정렬하지 않는다",()=>{
  assert.deepEqual(review("가까운 곳과 방문인구가 똑같이 중요해요",base).actual.priority,[]);
});
test("반경만 지정한 경우와 거리까지 정렬하라는 경우를 구분한다",()=>{
  assert.deepEqual(review("피자 가게예요. 2km 내 방문객 많은 곳",base).actual.priority,["방문인구"]);
  assert.deepEqual(review("방문객 수 우선, 다음은 가까운 순",base).actual.priority,base.priority);
});
test("주변 업종만 말한 경우 업종을 묻고 원본은 보존한다",()=>{
  const raw={...base,industry:"꽃집",priority:["동종점포적음"]};
  const r=review("꽃집이 적었으면 해요",raw);
  assert.equal(r.actual.industry,"");
  assert.deepEqual(r.actual.priority,[]);
  assert.ok(r.questions.some(q=>q.includes("업종")));
  assert.equal(raw.industry,"꽃집");
  assert.equal(review("꽃집이에요. 꽃집이 적었으면 해요",raw).actual.industry,"꽃집");
});
test("필수 조건이 빠지거나 순서가 모호하면 질문한다",()=>{
  const r=review("피자집, 역세권에서 사람 많고 피자집도 적은 곳", {...base,priority:["방문인구","동종점포적음"]});
  assert.deepEqual(r.actual.unsupported,["역세권"]);
  assert.deepEqual(r.actual.priority,[]);
  assert.equal(r.questions.length,2);
});
