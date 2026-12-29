import {asyncBufferFromFile,parquetReadObjects} from 'hyparquet'; import {compressors} from 'hyparquet-compressors'; import assert from 'assert';
const W={walk:.55,hit_by_pitch:.57,single:.70,double:1,triple:1.27,home_run:1.65}, YRS=[2023,2024,2025,2026], RPW=9.8, REPL=-20/600; // 가정: 대체 선수 = 600타석당 평균보다 20점 낮음
const S={}, cols=['game_pk','game_date','home_team','away_team','inning_topbot','at_bat_number','pitch_number','batter','pitcher','batter_name','pitcher_name','events','post_home_score','post_away_score'];
for(const y of YRS){
  const rows=await parquetReadObjects({file:await asyncBufferFromFile(`../kbo_data/kbo_pbp_${y}.parquet`),compressors,columns:cols});
  const last=new Map(); for(const r of rows){const k=r.game_pk+'|'+r.at_bat_number,o=last.get(k); if(!o||r.pitch_number>=o.pitch_number)last.set(k,r);}
  const s={bat:{},pit:{},games:{},n:0,sum:0,hr:0,h:0,pas:[]};
  for(const r of last.values()){
    const g=s.games[r.game_pk]??={d:String(r.game_date),h:r.home_team,a:r.away_team,hs:0,as:0};
    g.hs=Math.max(g.hs,Number(r.post_home_score)); g.as=Math.max(g.as,Number(r.post_away_score));
    if(!r.events)continue; const v=W[r.events]??0; s.n++; s.sum+=v;
    if(r.events=='home_run')s.hr++; if(['single','double','triple','home_run'].includes(r.events))s.h++;
    const top=r.inning_topbot=='top';
    for(const [role,id,nm,t] of [['bat',r.batter,r.batter_name,top?r.away_team:r.home_team],['pit',r.pitcher,r.pitcher_name,top?r.home_team:r.away_team]]){
      const p=s[role][id]??={n:0,v:0,nm}; p.n++; p.v+=v; s.pas.push([role,id,t,r.game_pk]);}
  }
  s.mu=s.sum/s.n; s.team={}; const gl=Object.entries(s.games).sort((x,z)=>x[0]<z[0]?-1:1); s.first={};
  for(const [k,g] of gl) for(const [t,f,a] of [[g.h,g.hs,g.as],[g.a,g.as,g.hs]]){
    const q=s.team[t]??={w:0,l:0,t:0,rs:0,ra:0}; f>a?q.w++:f<a?q.l++:q.t++; q.rs+=f;q.ra+=a; const F=s.first[t]??=new Set(); if(F.size<10)F.add(k);}
  s.runs=Object.values(s.team).reduce((a,q)=>a+q.rs,0); S[y]=s;
}
const L=S[2026]; console.log('점검 2026: 득점',L.runs,'홈런',L.hr,'안타',L.h,'롯데',L.team.LT); assert(L.runs==7301&&L.hr==1366&&L.h==13277&&L.team.LT.w==64&&L.team.LT.l==77);
const rate=(role,id,y)=>{const p=S[y]?.[role][id]; return p?{n:p.n,x:p.v/p.n-S[y].mu}:null};
const A=(role,id,Y)=>rate(role,id,Y-1)?.x??0;
const B=(role,id,Y)=>{const K=role=='bat'?250:500;let a=0,b=5*K;[5,4,3].forEach((c,i)=>{const r=rate(role,id,Y-1-i);if(r){a+=c*r.n*r.x;b+=c*r.n}});return a/b};
const C=(role,id,Y)=>A(role,id,Y)/2, Z=()=>0, M={'A 작년 그대로':A,'B 계획서 방식':B,'C 작년의 절반만':C,'Z 모두 평균':Z};
{const o=S[2026].bat; const id=Object.keys(o)[0],b=B('bat',id,2026),sv=o[id].v; o[id].v=999; assert(B('bat',id,2026)===b); o[id].v=sv;} // 미래 정보 누출 점검
let seed=7; const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/2**32}, mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
function boot(items,key){const g={};for(const i of items)(g[key(i)]??=[]).push(i.d);const G=Object.values(g),r=[];for(let k=0;k<5000;k++){let s=0,n=0;for(let i=0;i<G.length;i++)for(const d of G[Math.floor(rnd()*G.length)]){s+=d;n++}r.push(s/n)}r.sort((a,b)=>a-b);return `차이 A-B ${mean(items.map(i=>i.d)).toFixed(2)} (90% ${r[250].toFixed(2)}~${r[4750].toFixed(2)}), B가 나을 비율 ${(r.filter(x=>x>0).length/50).toFixed(1)}%`}
for(const min of [200,100]) for(const role of ['bat','pit']){
  const it=[]; for(const Y of [2024,2025,2026]) for(const id in S[Y][role]){const now=rate(role,id,Y),pr=rate(role,id,Y-1); if(!pr||now.n<min||pr.n<min)continue; it.push({id,Y,now:now.x,e:Object.fromEntries(Object.entries(M).map(([k,f])=>[k,Math.abs(f(role,id,Y)-now.x)*600/RPW]))})}
  it.forEach(i=>i.d=i.e['A 작년 그대로']-i.e['B 계획서 방식']);
  console.log(`\n[선수 ${role} ${min}타석+] ${it.length}쌍, 600타석당 승 오차:`,Object.keys(M).map(k=>k+' '+mean(it.map(i=>i.e[k])).toFixed(2)).join(' | ')); for(const Y of [2024,2025,2026]){const q=it.filter(i=>i.Y==Y);console.log(' ',Y,q.length,Object.keys(M).map(k=>mean(q.map(i=>i.e[k])).toFixed(2)).join(' | '))} console.log(' ',boot(it,i=>i.id),'B가 더 가까운 선수',(100*mean(it.map(i=>+(i.d>0)))).toFixed(0)+'%');
}
const T=[]; for(const Y of [2024,2025,2026]){const s=S[Y],teams=Object.keys(s.team),pred={};
  const ros={}; for(const [role,id,t,g] of s.pas) if(s.first[t].has(g)){const m=(ros[t]??={bat:{},pit:{}})[role]; m[id]=(m[id]??0)+1}
  const avg=(t,role,f)=>{let a=0,n=0;for(const id in ros[t][role]){const w=ros[t][role][id];a+=w*f(role,id,Y);n+=w}return a/n};
  const put=(k,f)=>{const v=teams.map(f),m=mean(v);teams.forEach((t,i)=>(pred[t]??={})[k]=.5+v[i]-m)};
  put('A WAR 합계',t=>{let w=0;for(const role of ['bat','pit'])for(const id in ros[t][role]){const r=rate(role,id,Y-1);if(r)w+=((role=='bat'?r.x:-r.x)-REPL)*r.n/RPW}return w/144});
  for(const [k,f] of [['A 작년 비율',A],['B 계획서 방식',B]]) put(k,t=>(avg(t,'bat',f)-avg(t,'pit',f))*5570/RPW/144);
  const pct=(t,y)=>S[y].team[t].w/(S[y].team[t].w+S[y].team[t].l);
  const py=t=>{const q=S[Y-1].team[t];return q.rs**1.83/(q.rs**1.83+q.ra**1.83)};
  for(const t of teams){Object.assign(pred[t],{'작년 승률':pct(t,Y-1),'모두 5할':.5,'득실점 절반':.5+(py(t)-.5)/2});const act=pct(t,Y);T.push({t,Y,act,p:pred[t],e:Object.fromEntries(Object.entries(pred[t]).map(([k,v])=>[k,Math.abs(v-act)*141]))})}}
console.log('\n[팀 30개] 승 오차'); for(const k in T[0].e)console.log(' ',k,mean(T.map(i=>i.e[k])).toFixed(2),[2024,2025,2026].map(Y=>mean(T.filter(i=>i.Y==Y).map(i=>i.e[k])).toFixed(1)).join(' / '));
for(const k of ['A WAR 합계','A 작년 비율']){T.forEach(i=>i.d=i.e[k]-i.e['B 계획서 방식']);console.log(' ',k,'대비',boot(T,i=>i.t+i.Y))}
console.log('롯데',T.filter(i=>i.t=='LT').map(i=>[i.Y,'A',(i.p['A WAR 합계']*141).toFixed(0),'B',(i.p['B 계획서 방식']*141).toFixed(0),'실제',(i.act*141).toFixed(0)].join(' ')).join(' ; '));
