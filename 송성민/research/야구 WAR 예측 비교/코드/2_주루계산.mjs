import fs2 from "fs";
import {asyncBufferFromFile,parquetReadObjects} from 'hyparquet'; import {compressors} from 'hyparquet-compressors'; import assert from 'assert';
// RE: 개발기획서 3.1 표. 0아웃/1아웃/2아웃, 3아웃=0
const RE={'0':[.564,.292,.110,0],'1':[.995,.581,.247,0],'2':[1.232,.788,.363,0],'12':[1.626,1.089,.495,0],'3':[1.521,1.074,.407,0],'13':[1.892,1.302,.549,0],'23':[2.187,1.561,.668,0]};
const val={ // [상황][결과] 다른 주자는 없다고 보고 계산하는 근사
 '1루→안타':{hold:o=>RE['12'][o],extra:o=>RE['13'][o],score:o=>1+RE['1'][o],out:o=>RE['1'][o+1]},
 '2루→안타':{hold:o=>RE['13'][o],score:o=>1+RE['1'][o],out:o=>RE['1'][o+1]},
 '1루→2루타':{hold:o=>RE['23'][o],score:o=>1+RE['2'][o],out:o=>RE['2'][o+1]}};
const P={},nm={},tm={},cell={},ev=[],K={};
for(const y of [2023,2024,2025,2026]){const rows=await parquetReadObjects({file:await asyncBufferFromFile(`../kbo_data/kbo_pbp_${y}.parquet`),compressors,columns:['game_pk','home_team','away_team','inning_topbot','at_bat_number','pitch_number','batter','batter_name','events','outs_when_up','post_outs','runs_scored','on_1b','on_2b','on_3b','post_on_1b','post_on_2b','post_on_3b']});
 const last=new Map();for(const r of rows){const k=r.game_pk+'|'+r.at_bat_number,o=last.get(k);if(!o||r.pitch_number>=o.pitch_number)last.set(k,r)}
 for(const r of last.values()){nm[r.batter]=r.batter_name;const t=r.inning_topbot=='top'?r.away_team:r.home_team,o=Number(r.outs_when_up),n=Number(r.runs_scored),post=[r.post_on_1b,r.post_on_2b,r.post_on_3b];
  const gone=[r.on_3b,r.on_2b,r.on_1b].filter(x=>x&&!post.includes(x)), st=x=>{const i=gone.indexOf(x);return i<0?null:i<n?'score':'out'};
  const real=Number(r.post_outs)>o; const add=(sit,id,res)=>{globalThis.D??={};if(res=="out"){const k=sit+(real?" 아웃 늘어남":" 아웃 그대로");D[k]=(D[k]??0)+1;if(!real&&(globalThis.X??=[]).length<4)X.push([r.game_pk,r.at_bat_number,sit,id,"on",r.on_1b,r.on_2b,r.on_3b,"post",...post,"runs",n,"batter",r.batter].join(" "))} if(res=="out"&&!real)return; ev.push({y,t,sit,id,o,res,v:val[sit][res](o)})};
  if(r.events=='single'){ if(r.on_2b){const s=st(r.on_2b);if(s)add('2루→안타',r.on_2b,s);else if(post[2]==r.on_2b)add('2루→안타',r.on_2b,'hold')}
   if(r.on_1b){const s=st(r.on_1b);if(s)add('1루→안타',r.on_1b,s);else if(post[2]==r.on_1b)add('1루→안타',r.on_1b,'extra');else if(post[1]==r.on_1b&&!post[2])add('1루→안타',r.on_1b,'hold')}}
  if(r.events=='double'&&r.on_1b){const s=st(r.on_1b);if(s)add('1루→2루타',r.on_1b,s);else if(post[2]==r.on_1b)add('1루→2루타',r.on_1b,'hold')}
  if(r.on_1b&&!r.on_2b&&r.events=='strikeout'&&o<2){const q=(K[y+'|'+r.on_1b]??={n:0,sb:0,cs:0});q.n++;if(post[1]==r.on_1b||post[2]==r.on_1b)q.sb++;else if(!post.includes(r.on_1b)&&Number(r.post_outs)-o==2)q.cs++}
 }}
for(const e of ev){const c=cell[[e.y,e.sit,e.o]]??=[0,0];c[0]+=e.v;c[1]++}
for(const e of ev){const c=cell[[e.y,e.sit,e.o]];e.d=e.v-c[0]/c[1];const q=P[e.y+'|'+e.id]??={n:0,d:0,more:0,out:0,t:e.t};q.n++;q.d+=e.d;q.more+=+(e.res=='extra'||e.res=='score');q.out+=+(e.res=='out');q.t=e.t}
assert(Math.abs(ev.reduce((a,e)=>a+e.d,0))<1e-6);
for(const s in val){const q=ev.filter(e=>e.sit==s);console.log(s,q.length,Object.fromEntries(Object.keys(val[s]).map(r=>[r,(q.filter(e=>e.res==r).length/q.length).toFixed(3)])))}
let xs=[],ys=[];for(const k in P){const[y,id]=k.split('|'),n=P[(+y+1)+'|'+id];if(n&&P[k].n>=20&&n.n>=20){xs.push(P[k].d/P[k].n);ys.push(n.d/n.n)}}
const m=a=>a.reduce((x,y)=>x+y,0)/a.length,mx=m(xs),my=m(ys);console.log('다음 해와 상관',(m(xs.map((x,i)=>(x-mx)*(ys[i]-my)))/Math.sqrt(m(xs.map(x=>(x-mx)**2))*m(ys.map(y=>(y-my)**2)))).toFixed(2),xs.length,'쌍');
const all26=Object.entries(P).filter(([k,q])=>k.startsWith('2026')&&q.n>=20).map(x=>x[1].d).sort((a,b)=>a-b);console.log('2026 리그 20회+ 범위',all26[0].toFixed(1),all26.at(-1).toFixed(1));
const ids=['54529','68205','50500','69517','68525','51551','51528','52591','68507','78513','62931','52568','50150','62802','61102','52516','52514'];
console.log('이름 | 2024 2025 2026 (기회 점수) | 3년합 | 26 더감/횟수 아웃 | 삼진때 1루주자 기회 도루형 실패형(3년)');
for(const id of ids){const q=y=>P[y+'|'+id]??{n:0,d:0,more:0,out:0},k=[2024,2025,2026].map(y=>K[y+'|'+id]??{n:0,sb:0,cs:0}),z=q(2026);console.log(nm[id],[2024,2025,2026].map(y=>q(y).n+' '+q(y).d.toFixed(1)).join(' , '),'|',[2024,2025,2026].reduce((a,y)=>a+q(y).d,0).toFixed(1),'|',z.more+'/'+z.n,z.out,'|',k.reduce((a,x)=>a+x.n,0),k.reduce((a,x)=>a+x.sb,0),k.reduce((a,x)=>a+x.cs,0))}
console.log(D);console.log(X.join("\n"));
fs2.writeFileSync("run.json",JSON.stringify(P));
