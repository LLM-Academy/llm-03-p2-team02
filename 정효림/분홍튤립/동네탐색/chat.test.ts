import test from "node:test";
import assert from "node:assert/strict";
import { chat } from "./chat.ts";
import { loadLocal } from "./compare.ts";

const data=await loadLocal();
const never=async()=>assert.fail("외부 호출 금지");
const simulate=async(answers:string[],ai:Parameters<typeof chat>[3])=>{
  const log:string[]=[];
  await chat(data,async q=>{
    log.push(q);
    assert.ok(answers.length,"예상하지 않은 질문: "+q);
    return answers.shift()!;
  },s=>log.push(s),ai);
  assert.equal(answers.length,0);
  return log.join("\n");
};
test("동의 없이 직접 검색하고 잘못된 반경과 모순된 순서를 다시 입력한다",async()=>{
  const log=await simulate(["아니요","카페","0","800m","5 6","7","네","종료"],{extract:never,generate:never});
  assert.match(log,/카페 → 0.8km → 가까운 순/);
  assert.match(log,/좌2동/);
});
test("지원하지 않는 조건 삭제를 거절하면 검색하지 않는다",async()=>{
  const log=await simulate(["네","역세권 카페","아니요"],{extract:async()=>({industry:"카페",km:2,priority:["거리"],unsupported:["역세권"]}),generate:never});
  assert.match(log,/중단/);
  assert.doesNotMatch(log,/후보 \d+곳/);
});
test("누락 거리 질문 후 1km에서 3km로 넓혀도 확인한 업종과 정렬을 유지한다",async()=>{
  let calls=0;
  const log=await simulate(["네","분식집인데 초등학생이 많은 동네","1","네","거리","3","네","종료"],{
    extract:async()=>({industry:"김밥/만두/분식",km:0,priority:["초등학생"],unsupported:[]}),
    generate:async()=>{calls++;return {candidates:[{content:{parts:[{functionCall:{name:"schools"}}]}}]};}
  });
  assert.equal(calls,2);
  assert.match(log,/후보 1곳[\s\S]*김밥\/만두\/분식 → 3km → 초등학생 많은 순[\s\S]*후보 5곳/);
});
test("확인 화면에서 거절하면 도구를 부르지 않는다",async()=>{
  await simulate(["네","꽃집","아니요"],{extract:async()=>({industry:"꽃집",km:1,priority:["방문인구"],unsupported:[]}),generate:never});
});
