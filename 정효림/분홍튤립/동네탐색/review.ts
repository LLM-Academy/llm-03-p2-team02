type Proposal = { industry:string; km:number; priority:string[]; unsupported:string[] };

/** 모델이 추출한 값과 사용자가 명시한 비교 조건을 구분한다. */
export function review(text:string, raw:Proposal) {
  let {industry, km} = raw;
  const ignoreStation = /역세권\s*(?:은|이)?\s*(?:상관\s*없|필요\s*없|아니어도\s*(?:돼|됩|괜찮))/.test(text);
  const unsupported = raw.unsupported.filter(k=>k!=="역세권" || !ignoreStation);
  const questions:string[] = [];
  const station = /역세권|(?:지하철역|전철역|[가-힣]+역)\s*(?:앞|근처|주변|인근)/;
  if (station.test(text) && !ignoreStation
      && !unsupported.includes("역세권")) unsupported.push("역세권");
  if (industry && text.trim().startsWith(industry) &&
      /^[이가]\s*(?:적|많|모여|없는)/.test(text.trim().slice(industry.length)) &&
      text.split(industry).length === 2) industry = "";
  let priority = raw.priority.filter(k =>
    (k !== "거리" || /가까|가깝|가까울|가급적\s*근처|거리\s*순|최단거리|멀지/.test(text)) &&
    (!k.startsWith("동종점포") || industry));
  if (priority.length > 1 && (/똑같이\s*중요|우선순위가?\s*없/.test(text) || !/우선|중요|먼저|첫째|다음|순위|제일|가장|차례로|순서대로/.test(text)))
    priority = [];
  if (unsupported.length) questions.push(unsupported.join(", ")+" 조건은 지원하지 않아요. 이 조건을 빼고 비교할까요?");
  if (!industry) questions.push("운영하시는 가게의 업종은 무엇인가요?");
  if (!km) questions.push("몇 km까지 괜찮으세요?");
  if (!priority.length && /(?:손님|고객)(?:이|들[이은]?)?\s*(?:많이|자주)\s*(?:방문|찾아오)/.test(text))
    questions.push("가게별 손님 수는 알 수 없어요. 대신 동네의 일평균 방문인구가 많은 순으로 볼까요?");
  else if (!priority.length) questions.push("가장 먼저 비교할 기준은 무엇인가요?");
  return {actual:{industry,km,priority,unsupported},questions};
}
