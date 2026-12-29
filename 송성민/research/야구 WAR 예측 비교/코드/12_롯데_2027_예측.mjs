// 2027년 예측(공개 투구 데이터만 사용). t.json, f.json 필요
import fs from 'fs';import {asyncBufferFromFile as f,parquetReadObjects as r} from 'hyparquet';import {compressors} from 'hyparquet-compressors';
const {T,mu}=JSON.parse(fs.readFileSync('t.json')),F=JSON.parse(fs.readFileSync('f.json')),REP=20/600,M=10,mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
const rows=await r({file:await f(process.argv[2]+'/kbo_data/kbo_pbp_2026.parquet'),compressors,columns:['game_pk','at_bat_number','game_date','home_team','away_team','inning_topbot','batter','pitcher','events']}),team={bat:{},pit:{}},seen=new Set(),tm={};
for(const x of rows){const k=x.game_pk+'|'+x.at_bat_number;if(!x.events||seen.has(k))continue;seen.add(k);const top=x.inning_topbot=='top';team.bat[x.batter]=[x.game_date,top?x.away_team:x.home_team];team.pit[x.pitcher]=[x.game_date,top?x.home_team:x.away_team];tm[x.home_team]=1}
console.log('팀 코드',Object.keys(tm).join(' '));
const ols=(X,y)=>{const n=X.length,mx=mean(X),my=mean(y),b=X.reduce((s,x,i)=>s+(x-mx)*(y[i]-my),0)/X.reduce((s,x)=>s+(x-mx)**2,0);return[my-b*mx,b]};
const out={};
for(const[t,sg,K]of[['bat',1,250],['pit',-1,500]]){const P=T[t],g=(i,y)=>{const q=P[i].y[y];return q?{n:q.n,v:sg*(q.v-mu[y]*q.n)}:{n:0,v:0}};
 const mk=Y=>Object.keys(P).filter(i=>(P[i].y[Y-1]?.n||0)>=100).map(i=>{const a=g(i,Y-1),z=g(i,Y);let s=0,w=5*K;const yrs=[];[5,4,3].forEach((c,k)=>{if(Y-1-k>=2023){const u=g(i,Y-1-k);s+=c*u.v;w+=c*u.n;yrs.push([Y-1-k,u.n,u.n?+((u.v+REP*u.n)/9.8).toFixed(1):0])}});
  const fq=F[t][i][Y-1],sp=t=='pit'&&fq.gs/fq.g>=.5,cut=t=='bat'?400:sp?400:150,b=t=='bat'?'타'+Math.min(5,Math.floor(a.n/100)):(sp?'선':'불')+(sp?Math.min(5,Math.floor(a.n/200)):Math.min(3,Math.floor(a.n/100)));
  return{i,nm:P[i].nm,n1:a.n,rate:s/w,A:(a.v+REP*a.n)/9.8,n:z.n,y:z.n?(z.v+REP*z.n)/9.8:0,b,sp,cut,yrs,c:z.n>=cut?0:z.n>0?1:2}});
 const tr=[2024,2025,2026].flatMap(mk),all=[0,1,2].map(k=>tr.filter(r=>r.c==k).length/tr.length),ratio=[0,1].map(k=>{const q=tr.filter(r=>r.c==k);return q.reduce((s,r)=>s+r.n,0)/q.reduce((s,r)=>s+r.n1,0)});
 console.log(t,'학습',tr.length,'건, 전체 비율',all.map(x=>x.toFixed(2)),'출전 비율',ratio.map(x=>x.toFixed(2)));
 out[t]=mk(2027).filter(r=>team[t][r.i]?.[1]=='LT').map(r=>{const q=tr.filter(x=>x.b==r.b),p=[0,1,2].map(k=>(q.filter(x=>x.c==k).length+M*all[k])/(q.length+M)),w=[0,1].map(k=>r.n1*ratio[k]*(r.rate+REP)/9.8);
  return{nm:r.nm,role:t=='bat'?'타자':r.sp?'선발':'불펜',n1:r.n1,cut:r.cut,last:+r.A.toFixed(1),keep:+(r.n1*(r.rate+REP)/9.8).toFixed(1),p:p.map(x=>Math.round(x*100)),w:w.map(x=>+x.toFixed(1)),nn:[0,1].map(k=>Math.round(r.n1*ratio[k]/10)*10),e:+(p[0]*w[0]+p[1]*w[1]).toFixed(1),yrs:r.yrs,k:q.length}}).sort((a,b)=>b.e-a.e);
 // 공개 데이터만으로: 두 해 모두 주전(타자 446타석+)인 선수에서 뛰면 승수 vs 위험 반영
 const o=JSON.parse(fs.readFileSync(t+'.json')),reg=o.filter(r=>r.n1>=(t=='bat'?446:400)&&r.n>=(t=='bat'?446:400));console.log(t,'두 해 모두 주전',reg.length,'건 A',mean(reg.map(r=>Math.abs(r.A-r.y))).toFixed(2),'B',mean(reg.map(r=>Math.abs(r.B-r.y))).toFixed(2),'N0',mean(reg.map(r=>Math.abs(r.N0-r.y))).toFixed(2));
 console.log(out[t].map(r=>`${r.nm}(${r.role}) ${r.n1} 작년${r.last} 뛰면${r.keep} ${r.p.join('/')} ${r.w.join('|')} 평균${r.e}`).join('\n'));console.log('합: 작년',out[t].reduce((s,r)=>s+r.last,0).toFixed(1),'뛰면',out[t].reduce((s,r)=>s+r.keep,0).toFixed(1),'평균',out[t].reduce((s,r)=>s+r.e,0).toFixed(1))}
fs.writeFileSync('lotte.json',JSON.stringify(out))
