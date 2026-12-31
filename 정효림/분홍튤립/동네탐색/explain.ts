import type { compare, Key } from "./compare.ts";

type Result = ReturnType<typeof compare>;
type Fact = { id:string; rank:number; benefit:boolean; text:string };
type Select = (prompt:string, schema:object)=>Promise<unknown>;
const labels:Record<Key,string> = {
  초등학생:"주변 초등학교 재학생이", 초중고학생:"주변 초중고 재학생이", 고령인구:"65세 이상 주민이",
  방문인구:"일평균 방문인구가", 동종점포적음:"동종 점포가", 동종점포많음:"동종 점포가", 거리:""
};

// 각 문장은 실제로 표시하는 두 후보의 동일 지표만 비교한다.
function factsFor({top}:Result) {
  const facts:Fact[]=[];
  for (const [rank,d] of top.entries()) {
    for (const [i,{key,value}] of d.evidence.entries()) {
      if (value==null) continue;
      for (const other of top) {
        const b=other.evidence[i];
        if (b?.key!==key || b.value==null || b.value===value) continue;
        const more=value>b.value;
        const delta=Math.abs(value-b.value);
        const detail=key==="거리"
          ? "중동5구역에서 직선으로 "+Math.round(delta*1000)+"m 더 "+(more?"멀어요":"가까워요")
          : labels[key]+" "+delta.toLocaleString("ko-KR")+(key.startsWith("동종")?"곳":"명")+" 더 "+(more?"많아요":"적어요");
        facts.push({id:"F"+facts.length, rank, benefit:(key==="거리"||key==="동종점포적음")?!more:more,
          text:other.name+"보다 "+detail+"."});
      }
    }
  }
  return facts;
}

export async function explain(result:Result, select?:Select) {
  if (!result.top.length) return [];
  if (result.top.length===1) return ["비교할 다른 후보가 없어 장단점은 표시하지 않아요."];
  const facts=factsFor(result);
  const groups=result.top.flatMap((_,rank)=>[true,false].map(benefit=>
    facts.filter(f=>f.rank===rank && f.benefit===benefit))).filter(g=>g.length);
  if (!groups.length) return ["표시된 후보들의 선택 지표 값이 모두 같아요."];
  let selected=groups.map(g=>g[0]);
  let source="수치 비교";
  if (select) {
    const options=groups.map(g=>({동네:result.top[g[0].rank].name,구분:g[0].benefit?"장점":"아쉬운 점",
      보기:g.map(({id,text})=>({id,text}))}));
    const prompt="가게 이전 후보 비교입니다. 앞 기준부터 우선하고, 같은 기준에서는 차이가 큰 비교를 선호하세요. 동네별로 가능하면 한 상대와 장단점을 짝지으세요. 각 묶음에서 id 하나씩만 입력 순서대로 선택하세요. 기준: "+
      result.top[0].evidence.map(e=>e.key).join(", ")+"\n"+JSON.stringify(options);
    try {
      const ids=await select(prompt,{type:"array",items:{type:"string",enum:facts.map(f=>f.id)}});
      if (Array.isArray(ids) && ids.length===groups.length &&
          groups.every((g,i)=>g.some(f=>f.id===ids[i]))) {
        selected=groups.map((g,i)=>g.find(f=>f.id===ids[i])!);
        source="Gemini가 고른 수치 비교";
      }
    } catch { /* 선택 요청이 실패해도 확인된 비교 문장은 유지한다. */ }
  }
  return [source+" · 표시된 후보끼리만 비교했어요.", ...result.top.map((d,rank)=>{
    const lines=selected.filter(f=>f.rank===rank).map(f=>(f.benefit?"장점 · ":"아쉬운 점 · ")+f.text);
    return d.name+"\n  "+(lines.join("\n  ")||"선택 지표가 같아요.");
  })];
}
