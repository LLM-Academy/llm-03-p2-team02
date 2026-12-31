import test from "node:test";
import assert from "node:assert/strict";
import { compare, loadLocal } from "./compare.ts";
import { explain } from "./explain.ts";

const data=await loadLocal();
const result=compare(data,{industry:"김밥/만두/분식",km:3,priority:["초등학생","동종점포적음"]});

test("선택한 후보의 실제 학생 수와 점포 수 차이만 설명한다",async()=>{
  const lines=await explain(result,async prompt=>{
    const options=JSON.parse(prompt.split("\n")[1]);
    return options.map((g:any)=>g.보기.at(-1).id);
  });
  assert.match(lines[0],/Gemini/);
  assert.match(lines[1],/우3동보다 주변 초등학교 재학생이 1,344명 더 많아요/);
  assert.match(lines[1],/우3동보다 동종 점포가 13곳 더 많아요/);
  assert.match(lines[3],/장점 · 좌2동보다 동종 점포가 5곳 더 적어요/);
});
test("잘못된 선택과 통신 오류가 나면 원래 순위와 로컬 설명을 유지한다",async()=>{
  const manual=await explain(result);
  const copy=structuredClone(result);
  for(const select of [async()=>["가짜 동네"],async()=>Array(5).fill("F0"),async()=>{throw Error("503");}])
    assert.deepEqual(await explain(result,select),manual);
  assert.deepEqual(result,copy);
});
test("후보가 없거나 한 곳이면 모델 호출 없이 종료한다",async()=>{
  const never=async()=>assert.fail();
  assert.deepEqual(await explain({...result,top:[]},never),[]);
  assert.match((await explain({...result,top:result.top.slice(0,1)},never))[0],/다른 후보가 없/);
});
test("거리만 비교할 때 가까운 곳이 유리하고 거리는 미터로 표시한다",async()=>{
  const r=compare(data,{industry:"카페",km:3,priority:["거리"]});
  const lines=await explain(r);
  assert.match(lines[1],/장점 · 좌1동보다 중동5구역에서 직선으로 320m 더 가까워요/);
  assert.doesNotMatch(lines[1],/아쉬운 점/);
});
