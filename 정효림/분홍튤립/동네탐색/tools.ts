import { compare, eligibleRows, metric, type Data, type Key, type Request } from "./compare.ts";

const definitions = {
  schools: { description:"동 중심 1km 안 초등 또는 초중고 재학생 수", keys:["초등학생","초중고학생"] },
  seniors: { description:"동별 65세 이상 거주 인구", keys:["고령인구"] },
  visits: { description:"동별 일평균 방문인구", keys:["방문인구"] },
  stores: { description:"선택한 업종의 동별 점포 수", keys:["동종점포적음","동종점포많음"] },
} satisfies Record<string,{description:string; keys:Key[]}>;
type Name = keyof typeof definitions;
type Call = { name:string; args?:unknown; id?:string };
export class ToolError extends Error {}
export type Generate = (body:unknown)=>Promise<any>;

/** 사용자가 확인한 조건만 받는다. 도구 인수와 출발지, 반경은 모델이 바꿀 수 없다. */
export async function explore(data:Data, request:Request, generate:Generate) {
  const rows = eligibleRows(data,request);
  const columns = new Map<Key,Map<string,ReturnType<typeof metric>>>();
  const trace:{round:number; tool:Name; metrics:Key[]; rows:number}[] = [];
  const skipped:Name[] = [];
  const pending = () => request.priority.filter(k=>k!=="거리" && !columns.has(k));
  const contents:any[] = [{role:"user",parts:[{text:
    "priority에 명시된 지표만 가져오세요. 거리 데이터는 이미 있습니다. 업종 이름은 참고 정보이며 동종점포가 우선순위에 있을 때만 stores가 필요합니다. 각 함수는 인수 없이 한 번만 호출하세요. 조건: "+JSON.stringify(request)
  }]}];
  for (let round=1; rows.length && pending().length && round<=4; round++) {
    const available = Object.entries(definitions).filter(([name])=>!trace.some(t=>t.tool===name) && !skipped.includes(name as Name));
    const body = await generate({
      contents, tools:[{functionDeclarations:available.map(([name,d])=>({name,description:d.description+" · 해당 priority: "+d.keys.join(", ")}))}],
      toolConfig:{functionCallingConfig:{mode:"ANY"}},generationConfig:{temperature:0}
    });
    const content = body?.candidates?.[0]?.content;
    const calls:Call[] = content?.parts?.flatMap((p:any)=>p?.functionCall?[p.functionCall]:[]) ?? [];
    if (!calls.length || calls.length>available.length) throw new ToolError("도구 선택 응답을 확인해 주세요.");
    const parts = [];
    for (const call of calls) {
      if (!Object.hasOwn(definitions,call.name) || typeof call.name!=="string" ||
          (call.args!==undefined && (!call.args || typeof call.args!=="object" || Array.isArray(call.args) || Object.keys(call.args).length)))
        throw new ToolError("허용되지 않은 도구 또는 인수입니다.");
      const tool = call.name as Name;
      const metrics = pending().filter(k=>(definitions[tool].keys as Key[]).includes(k));
      if (trace.some(t=>t.tool===tool) || skipped.includes(tool)) throw new ToolError("중복 도구 호출입니다. "+tool);
      const ref = {name:tool,...(typeof call.id==="string"?{id:call.id}:{})};
      if (!metrics.length) {
        skipped.push(tool);
        parts.push({functionResponse:{...ref,response:{error:"사용자 우선순위에 없어 조회하지 않았습니다."}}});
        continue;
      }
      for (const k of metrics) columns.set(k,new Map(rows.map(d=>[d.dong_code,metric(d,request.industry,k)])));
      trace.push({round,tool,metrics,rows:rows.length});
      parts.push({functionResponse:{...ref,
        response:{output:{metrics,rows:rows.length}}}});
    }
    // 다음 회차가 필요할 때만 모델에 조회 완료 정보와 원래 호출을 돌려준다.
    contents.push(content,{role:"user",parts});
  }
  if (rows.length && pending().length) throw new ToolError("필요한 자료가 모두 조회되지 않았어요.");
  const result = compare(data,request,(d,_,k)=>k==="거리"?d.dist_km:columns.get(k)?.get(d.dong_code));
  return {trace,skipped,result};
}
