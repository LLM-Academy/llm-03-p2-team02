import fs from 'fs'; import assert from 'assert'; import {asyncBufferFromFile,parquetReadObjects} from 'hyparquet'; import {compressors} from 'hyparquet-compressors';
const W={walk:.55,hit_by_pitch:.57,single:.70,double:1,triple:1.27,home_run:1.65},Y4=[2023,2024,2025,2026],P={},mu={};
for(const y of Y4){const rows=await parquetReadObjects({file:await asyncBufferFromFile(`../kbo_data/kbo_pbp_${y}.parquet`),compressors,columns:['game_pk','at_bat_number','batter','batter_name','events']});const seen=new Set();let n=0,s=0;
 for(const r of rows){const k=r.game_pk+'|'+r.at_bat_number;if(!r.events||seen.has(k))continue;seen.add(k);const v=W[r.events]??0,q=(P[r.batter]??={nm:r.batter_name})[y]??={n:0,v:0};q.n++;q.v+=v;n++;s+=v}mu[y]=s/n}
const RUN=JSON.parse(fs.readFileSync('run.json','utf8')),db=JSON.parse(fs.readFileSync(process.argv[2]+'/KBO 선수 기록DB_v2_2026-12-13.json','utf8')).players,SB={};
for(const p of (Array.isArray(db)?db:Object.values(db)))for(const r of p.kbo?.years??[])if(r.SB!==undefined&&r.PA!==undefined){const q=(SB[p.id]??={})[r['연도']]??={sb:0,cs:0};q.sb+=+r.SB||0;q.cs+=+r.CS||0}
const sv=q=>.2*q.sb-.43*q.cs,sb={};for(const y of Y4){let a=0,b=0;for(const id in P){const z=P[id][y],q=SB[id]?.[y];if(z&&q){a+=sv(q);b+=z.n}}sb[y]=a/b}
const val=(id,y,full)=>{const z=P[id][y];if(!z)return null;let v=z.v-mu[y]*z.n;if(full){const q=SB[id]?.[y];v+=(q?sv(q)-sb[y]*z.n:0)+(RUN[y+'|'+id]?.d??0)}return {n:z.n,v}};
const A=(id,Y,f)=>{const q=val(id,Y-1,f);return q.v/q.n},C=(id,Y,f)=>A(id,Y,f)/2,B=(id,Y,f)=>{let a=0,b=1250;[5,4,3].forEach((c,i)=>{const q=val(id,Y-1-i,f);if(q){a+=c*q.v;b+=c*q.n}});return a/b};
let seed=11;const rnd=()=>(seed=(seed*1664525+1013904223)>>>0)/2**32,mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
const boot=(it,k)=>{const g={};it.forEach(i=>(g[i.id]??=[]).push(i.e[k]-i.e.B));const G=Object.values(g),r=[];for(let j=0;j<5000;j++){let s=0,n=0;for(let i=0;i<G.length;i++)for(const d of G[Math.floor(rnd()*G.length)]){s+=d;n++}r.push(s/n)}r.sort((a,b)=>a-b);return `${mean(it.map(i=>i.e[k]-i.e.B)).toFixed(3)} (90% ${r[250].toFixed(3)}~${r[4750].toFixed(3)})`};
const show=(t,it)=>{console.log('\n'+t,it.length+'쌍 | A',mean(it.map(i=>i.e.A)).toFixed(2),'B',mean(it.map(i=>i.e.B)).toFixed(2),'C',mean(it.map(i=>i.e.C)).toFixed(2));for(const Y of [2024,2025,2026]){const q=it.filter(i=>i.Y==Y);console.log('  ',Y,q.length,'A',mean(q.map(i=>i.e.A)).toFixed(2),'B',mean(q.map(i=>i.e.B)).toFixed(2),'C',mean(q.map(i=>i.e.C)).toFixed(2))}console.log('   A-B',boot(it,'A'),'| C-B',boot(it,'C'),'| B가 더 가까움',(100*mean(it.map(i=>+(i.e.B<i.e.A)))).toFixed(0)+'%')};
for(const full of [false,true]){const it=[],tot=[];for(const Y of [2024,2025,2026])for(const id in P){const p=val(id,Y-1,full),c=val(id,Y,full);if(!p||!c||p.n<200)continue;if(!SB[id]?.[Y]||!SB[id]?.[Y-1])continue;
  const e={},g={};for(const[k,f]of[['A',A],['B',B],['C',C]]){const r=f(id,Y,full);e[k]=Math.abs(r-c.v/c.n)*600/9.8;g[k]=Math.abs((r+20/600)*p.n-(c.v+c.n*20/600))/9.8}
  if(c.n>=200)it.push({id,Y,e});tot.push({id,Y,e:g})}
 show(full?'[타격+도루+주루] 600타석당':'[타격만, 같은 선수] 600타석당',it);if(full)show('[시즌 총 WAR식, 출전량 변화 포함]',tot)}
{const id='54529',b=B(id,2026,true),k=P[id][2026].v;P[id][2026].v=999;assert(B(id,2026,true)===b);P[id][2026].v=k}
