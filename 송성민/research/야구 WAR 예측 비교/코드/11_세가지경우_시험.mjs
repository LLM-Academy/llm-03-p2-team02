// 세 가지 경우(주전/일부/안 뜀) 확률 시험. 먼저 7_선수별_집계.mjs(t.json), 그리고 선발 여부용 f.json이 필요
import fs from 'fs';import assert from 'assert';const {T,mu}=JSON.parse(fs.readFileSync('t.json')),F=JSON.parse(fs.readFileSync('f.json')),mean=a=>a.reduce((x,y)=>x+y,0)/a.length,REP=20/600,M=10; // M: 건수가 적은 칸을 전체 비율 쪽으로 당기는 힘 (가정)
const pct=x=>(100*x).toFixed(0)+'%';
for(const[t,sg,K]of[['bat',1,250],['pit',-1,500]]){const P=T[t],g=(i,y)=>{const q=P[i].y[y];return q?{n:q.n,v:sg*(q.v-mu[y]*q.n)}:{n:0,v:0}};
 const mk=Y=>Object.keys(P).filter(i=>(P[i].y[Y-1]?.n||0)>=100).map(i=>{const a=g(i,Y-1),z=g(i,Y);let s=0,w=5*K;[5,4,3].forEach((c,k)=>{if(Y-1-k>=2023){const u=g(i,Y-1-k);s+=c*u.v;w+=c*u.n}});
  const f=F[t][i][Y-1],sp=t=='pit'&&f.gs/f.g>=.5,cut=t=='bat'?400:sp?400:150,b=t=='bat'?'타'+Math.min(5,Math.floor(a.n/100)):(sp?'선':'불')+(sp?Math.min(5,Math.floor(a.n/200)):Math.min(3,Math.floor(a.n/100)));
  return{nm:P[i].nm,Y,n1:a.n,rate:s/w,n:z.n,y:z.n?(z.v+REP*z.n)/9.8:0,b,c:z.n>=cut?0:z.n>0?1:2}});
 const D={2024:mk(2024),2025:mk(2025),2026:mk(2026)},out=[];
 for(const Y of[2025,2026]){const tr=[2024,2025].filter(y=>y<Y).flatMap(y=>D[y]),all=[0,1,2].map(k=>tr.filter(r=>r.c==k).length/tr.length);
  const ratio=[0,1].map(k=>{const q=tr.filter(r=>r.c==k);return q.reduce((s,r)=>s+r.n,0)/q.reduce((s,r)=>s+r.n1,0)}); // 경우별 출전량 = 작년 출전량 × 비율
  for(const r of D[Y]){const q=tr.filter(x=>x.b==r.b);r.p=[0,1,2].map(k=>(q.filter(x=>x.c==k).length+M*all[k])/(q.length+M));r.p0=all;assert(Math.abs(r.p[0]+r.p[1]+r.p[2]-1)<1e-9);
   r.w=[0,1].map(k=>r.n1*ratio[k]*(r.rate+REP)/9.8);r.e=r.p[0]*r.w[0]+r.p[1]*r.w[1];out.push(r)}
  console.log(t,Y,'전체 비율',all.map(pct).join('/'),'경우별 출전 비율',ratio.map(x=>x.toFixed(2)).join(' '))}
 const brier=(r,p)=>[0,1,2].reduce((s,k)=>s+(p[k]-(r.c==k))**2,0);let sd=5;const rnd=()=>(sd=(sd*1664525+1013904223)>>>0)/2**32;
 const d=out.map(r=>brier(r,r.p0)-brier(r,r.p)),q=[];for(let j=0;j<3000;j++){let s=0;for(let k=0;k<d.length;k++)s+=d[Math.floor(rnd()*d.length)];q.push(s/d.length)}q.sort((a,b)=>a-b);
 console.log(t,out.length,'건 | 확률 점수(작을수록 좋음): 모두 같은 비율',mean(out.map(r=>brier(r,r.p0))).toFixed(3),'선수별',mean(out.map(r=>brier(r,r.p))).toFixed(3),'차이 90%',q[150].toFixed(3),q[2850].toFixed(3));
 for(const[k,l]of[[0,'주전'],[2,'안 뜀']]){console.log(' ',l,'확률을 이렇게 말한 선수들 → 실제');const cuts=k==0?[0,.3,.5,.7,1.01]:[0,.1,.2,.3,1.01];for(let j=0;j<4;j++){const s=out.filter(r=>r.p[k]>=cuts[j]&&r.p[k]<cuts[j+1]);if(s.length)console.log('   ',pct(cuts[j])+'~'+pct(Math.min(1,cuts[j+1])),s.length+'건','말한 평균',pct(mean(s.map(r=>r.p[k]))),'실제',pct(mean(s.map(r=>+(r.c==k)))),[2025,2026].map(Y=>{const u=s.filter(r=>r.Y==Y);return Y+':'+(u.length?pct(mean(u.map(r=>+(r.c==k))))+'('+u.length+')':'-')}).join(' '))}}
 console.log('  승수 평균 오차: 세 경우의 평균',mean(out.map(r=>Math.abs(r.e-r.y))).toFixed(3),'| 주전 경우 승수만',mean(out.map(r=>Math.abs(r.w[0]-r.y))).toFixed(3));
 const s0=out.filter(r=>r.c==0),s1=out.filter(r=>r.c==1);console.log('  실제 주전이었던',s0.length,'건: 주전 경우 승수 오차',mean(s0.map(r=>Math.abs(r.w[0]-r.y))).toFixed(3),'세 경우 평균 오차',mean(s0.map(r=>Math.abs(r.e-r.y))).toFixed(3),'| 실제 일부였던',s1.length,'건: 일부 경우 승수 오차',mean(s1.map(r=>Math.abs(r.w[1]-r.y))).toFixed(3));
 console.log('  칸별(2026 예측):',[...new Set(out.map(r=>r.b))].sort().map(b=>{const r=out.find(x=>x.b==b&&x.Y==2026);return r?b+' '+r.p.map(pct).join('/'):''}).join(' | '));
 if(t=='bat'){const e=out.filter(r=>r.Y==2026&&['레이예스','김주원','안현민'].includes(r.nm));console.log('  예:',e.map(r=>`${r.nm} ${r.n1}타석 ${r.p.map(pct).join('/')} 주전 ${r.w[0].toFixed(1)}승 일부 ${r.w[1].toFixed(1)}승 평균 ${r.e.toFixed(1)} 실제 ${r.n}타석 ${r.y.toFixed(1)}승`).join(' ; '))}}
