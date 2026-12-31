import test from "node:test";
import assert from "node:assert/strict";
import { compare,loadLocal,type Request } from "./compare.ts";
import { explore } from "./tools.ts";

const data=await loadLocal();
const req:Request={industry:"김밥/만두/분식",km:3,priority:["초등학생","동종점포적음"]};
const reply=(...names:string[])=>({candidates:[{content:{role:"model",parts:names.map(name=>({functionCall:{name,args:{}},thoughtSignature:"sample"}))}}]});

test("두 회차의 조회 결과가 직접 계산과 일치하고 이전 호출을 보존한다",async()=>{
  let n=0;
  const output=await explore(data,req,async (body:any)=>{
    if (++n===1) return reply("stores");
    assert.equal(body.contents[1].parts[0].thoughtSignature,"sample");
    assert.equal(body.contents[2].parts[0].functionResponse.name,"stores");
    assert.ok(!JSON.stringify(body).includes("좌1동"));
    return reply("schools");
  });
  assert.deepEqual(output.result,compare(data,req));
  assert.deepEqual(output.trace.map(t=>t.tool),["stores","schools"]);
});
test("방문인구와 고령인구를 동시에 요청해도 순위는 사용자 기준을 따른다",async()=>{
  const r:Request={...req,priority:["고령인구","방문인구"]};
  const out=await explore(data,r,async()=>reply("visits","seniors"));
  assert.deepEqual(out.result,compare(data,r));
  assert.equal(out.trace[1].round,1);
});
test("거리만 필요하거나 후보가 없으면 모델 호출 없이 끝낸다",async()=>{
  for(const r of [{...req,km:0.001},{...req,priority:["거리"]} as Request]){
    const out=await explore(data,r,async()=>assert.fail());
    assert.deepEqual(out.result,compare(data,r));
  }
});
test("무관한 도구는 실행하지 않고 다음 회차에서 필요한 지표만 조회한다",async()=>{
  let n=0;
  const out=await explore(data,req,async()=>++n===1?reply("seniors"):reply("schools","stores","visits"));
  assert.deepEqual(out.skipped,["seniors","visits"]);
  assert.deepEqual(out.trace.map(t=>t.tool),["schools","stores"]);
  assert.deepEqual(out.result,compare(data,req));
});
test("임의 도구, 중복, 반경 변경, 불완전 응답을 거절한다",async()=>{
  for(const r of [reply("other"),reply("stores","stores"),reply("visits"),reply(),{candidates:[{content:{parts:[{functionCall:{name:"schools",args:{km:10}}}]}}]}])
    await assert.rejects(explore(data,req,async()=>r),/도구/);
});
