import { createInterface } from "node:readline";
import { compare, type Data, type Key, type Request } from "./compare.ts";
import { explore, type Generate } from "./tools.ts";
import { review } from "./review.ts";
import { explain } from "./explain.ts";

type Ask = (question:string)=>Promise<string>;
type AI = {extract:(text:string)=>Promise<Parameters<typeof review>[1]>; generate:Generate; select?:Parameters<typeof explain>[1]};
const labels:Record<Key,string> = {
  초등학생:"초등학생 많은 순", 초중고학생:"초중고 학생 많은 순", 고령인구:"65세 이상 많은 순",
  방문인구:"방문인구 많은 순", 동종점포적음:"동종 점포 적은 순", 동종점포많음:"동종 점포 많은 순", 거리:"가까운 순"
};
const keys=Object.keys(labels) as Key[];
const validKm=(n:number)=>Number.isFinite(n) && n>0 && n<=100;
const validOrder=(list:Key[])=>list.length && list.every(k=>keys.includes(k)) &&
  new Set(list).size===list.length && !(list.includes("동종점포적음") && list.includes("동종점포많음"));
const yes=(s:string)=>/^(네|예|y|yes|응)$/i.test(s);
const stop=Symbol("종료");

export async function chat(data:Data, input:Ask, say:(s:string)=>void, ai?:AI) {
  const ask=async(q:string)=>{
    const s=(await input(q)).trim();
    if (["종료","끝","q"].includes(s)) throw stop;
    return s;
  };
  const radius=async()=>{
    while(true) {
      const s=await ask("중동5구역에서 몇 km까지 볼까요? (예: 3 또는 800m)");
      const m=s.match(/^(\d+(?:\.\d+)?)\s*(km|m|킬로미터|미터)?(?:까지|로)?$/i);
      const km=m?Number(m[1])/(/^(m|미터)$/i.test(m[2])?1000:1):0;
      if(validKm(km)) return km;
      say("0km보다 크고 100km 이하인 거리를 입력해 주세요.");
    }
  };
  say("중동5구역 기준 · 언제든 종료하려면 q를 입력하세요.");
  try {
    let industry="", km=0, priority:Key[]=[];
    const online=ai && yes(await ask("이전 희망 문장과 검색 조건, 후보 동네 이름과 비교 수치를 Gemini에 보내도 될까요? (네 / 아니요는 직접 선택)"));
    if(online && ai) {
      const text=await ask("원하는 동네 조건을 한 문장으로 적어 주세요. 빈칸은 직접 선택입니다.");
      if(text) {
        const {actual,questions}=review(text,await ai.extract(text));
        if(actual.unsupported.length && !yes(await ask(questions[0]+" (네/아니요)"))) {
          say("요청하신 조건을 유지하고 검색을 중단했어요.");
          return;
        }
        industry=actual.industry;
        km=actual.km;
        priority=actual.priority as Key[];
        const substitute=questions.find(q=>q.includes("가게별 손님 수"));
        if(substitute && yes(await ask(substitute))) priority=["방문인구"];
      }
    }
    while(true) {
      while(!data.industries.includes(industry)) {
        say(data.industries.map((v,i)=>(i+1)+" "+v).join(" · "));
        const s=await ask("운영하는 업종 번호나 이름을 입력하세요.");
        industry=data.industries[Number(s)-1]??s;
      }
      if(!validKm(km)) km=await radius();
      while(!validOrder(priority)) {
        say(keys.map((k,i)=>(i+1)+" "+labels[k]).join(" · "));
        const s=await ask("중요한 순서대로 번호를 입력하세요. (예: 1 5, 동점일 때 다음 기준 적용)");
        priority=s.split(/[,\s]+/).map(v=>keys[Number(v)-1]??v as Key);
        if(!validOrder(priority)) say("목록에 있는 기준을 중복이나 상충 없이 선택해 주세요.");
      }
      const request:Request={industry,km,priority};
      say([industry,km+"km",...priority.map(k=>labels[k])].join(" → "));
      const command=await ask("이대로 검색할까요? (네 / 업종 / 거리 / 기준 / 종료)");
      if(command==="업종"){ industry=""; continue; }
      if(command==="거리"){ km=0; continue; }
      if(command==="기준"){ priority=[]; continue; }
      if(!yes(command)){ say("검색하지 않고 종료했어요."); return; }
      const {result,trace}=online && ai ? await explore(data,request,ai.generate) :
        {result:compare(data,request),trace:[]};
      if(trace.length) say("조회한 자료 · "+trace.flatMap(t=>t.metrics).join(", "));
      say("후보 "+result.total+"곳 · 자료 누락 제외 "+result.missing+"곳 · 출발동과 재개발 겹침·미확인 동 제외");
      for(const [i,d] of result.top.entries()) {
        const facts=d.evidence.filter(e=>e.key!=="거리").map(e=>
          e.key.startsWith("동종점포")?"동종 점포 "+e.value+"곳":e.key+" "+e.value!.toLocaleString("ko-KR")+"명");
        say([(i+1)+". "+d.name,d.km+"km",...facts].join(" · "));
      }
      const s=result.source;
      say("중동5구역 직선거리 · 점포 "+s.점포+" · 방문인구 "+s.방문인구+" · "+s.학교+" · "+s.인구);
      for (const line of await explain(result,online ? ai?.select : undefined)) say(line);
      const change=await ask((result.question??"조건을 바꿔 다시 찾을까요?")+" (거리 / 기준 / 업종 / 종료)");
      if(change==="거리" || (result.question && yes(change))) km=0;
      else if(change==="기준") priority=[];
      else if(change==="업종") industry="";
      else return;
    }
  } catch(e) { if(e!==stop) throw e; }
}

export async function terminalChat(data:Data,ai?:AI) {
  const rl=createInterface({input:process.stdin,output:process.stdout});
  const lines=rl[Symbol.asyncIterator]();
  try {
    await chat(data,async q=>{
      process.stdout.write(q+" > ");
      const line=await lines.next();
      return line.done?"q":line.value;
    },console.log,ai);
  } finally { rl.close(); }
}
