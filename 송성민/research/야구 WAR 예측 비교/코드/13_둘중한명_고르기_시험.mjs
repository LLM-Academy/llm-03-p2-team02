// 둘 중 한 명을 고르는 결정에서, 작년 승수로 고를 때와 예측으로 고를 때의 차이 (bat.json, pit.json = 8번 코드 결과)
import fs from 'fs';const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
for(const t of['bat','pit']){const o=JSON.parse(fs.readFileSync(t+'.json'));
 for(const[lab,gapMax,minA]of[['모든 쌍',99,-9],['작년 승수 차이 1승 이내',1,-9],['작년 1승 이상끼리, 차이 1승 이내',1,1]]){const res=[];let all=0;
  for(const Y of[2025,2026]){const q=o.filter(r=>r.Y==Y);for(let i=0;i<q.length;i++)for(let j=i+1;j<q.length;j++){const a=q[i],b=q[j];if(Math.abs(a.A-b.A)>gapMax||Math.min(a.A,b.A)<minA||a.A==b.A)continue;all++;
    const pa=a.A>b.A?a:b,pn=a.N0>b.N0?a:b;if(pa!==pn)res.push({g:pn.y-pa.y,i:pa.i,j:pn.i})}}
  // 선수 단위로 다시 뽑아 구간 계산
  const ids=[...new Set(res.flatMap(r=>[r.i,r.j]))];let s=7;const rnd=()=>(s=(s*1664525+1013904223)>>>0)/2**32,bs=[];for(let k=0;k<400;k++){const w={};for(let n=0;n<ids.length;n++){const id=ids[Math.floor(rnd()*ids.length)];w[id]=(w[id]||0)+1}let S=0,W=0;for(const r of res){const ww=(w[r.i]||0)*(w[r.j]||0);S+=ww*r.g;W+=ww}bs.push(S/W)}bs.sort((x,y)=>x-y);
  console.log(t,lab,'| 쌍',all,'고른 선수가 달라진 쌍',res.length,'('+(100*res.length/all).toFixed(0)+'%)','예측으로 골라 더 얻은 승수 평균',mean(res.map(r=>r.g)).toFixed(2),'90%',bs[20].toFixed(2),bs[379].toFixed(2),'예측 쪽이 더 나았던 비율',(100*mean(res.map(r=>+(r.g>0)))).toFixed(0)+'%','같음',(100*mean(res.map(r=>+(r.g==0)))).toFixed(0)+'%')}
 // 명단 고르기: 작년 승수 상위 N명 vs 예측 상위 N명의 다음 해 실제 합
 for(const N of[10,30]){const d=[2025,2026].map(Y=>{const q=o.filter(r=>r.Y==Y),top=k=>[...q].sort((a,b)=>b[k]-a[k]).slice(0,N).reduce((s,r)=>s+r.y,0);return[top('A'),top('N0'),top('y')]});console.log(t,'상위',N,'명 고르기 실제 합: 작년 기준',d.map(x=>x[0].toFixed(1)).join('/'),'예측 기준',d.map(x=>x[1].toFixed(1)).join('/'),'정답을 알았다면',d.map(x=>x[2].toFixed(1)).join('/'))}}
