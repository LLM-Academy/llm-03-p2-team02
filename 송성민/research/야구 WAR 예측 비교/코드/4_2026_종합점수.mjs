import fs from 'fs'; import assert from 'assert'; import {asyncBufferFromFile,parquetReadObjects} from 'hyparquet'; import {compressors} from 'hyparquet-compressors';
const dir=process.argv[2], TN={LT:'롯데',HT:'KIA',SK:'SSG',OB:'두산',LG:'LG',KT:'KT',NC:'NC',SS:'삼성',HH:'한화',WO:'키움'};
const W={walk:.55,hit_by_pitch:.57,single:.70,double:1,triple:1.27,home_run:1.65},BIP=new Set(['single','double','triple','field_out','double_play','triple_play','sac_bunt','sac_fly','field_error','fielders_choice']);
const bat={},mu={},tb={},ip={};
for(const y of [2023,2024,2025,2026]){const rows=await parquetReadObjects({file:await asyncBufferFromFile(`../kbo_data/kbo_pbp_${y}.parquet`),compressors,columns:['game_pk','home_team','away_team','inning_topbot','at_bat_number','batter','batter_name','events']});const seen=new Set();let n=0,s=0;
 for(const r of rows){const k=r.game_pk+'|'+r.at_bat_number;if(!r.events||seen.has(k))continue;seen.add(k);const v=W[r.events]??0,top=r.inning_topbot=='top',q=(bat[r.batter]??={nm:r.batter_name,y:{}}).y[y]??={n:0,v:0};q.n++;q.v+=v;n++;s+=v;if(y==2026){bat[r.batter].t=TN[top?r.away_team:r.home_team];const f=TN[top?r.home_team:r.away_team];if(BIP.has(r.events))tb[f]=(tb[f]??0)+1}}mu[y]=s/n}
// 주루(run2 결과)
const RUN=JSON.parse(fs.readFileSync('run.json','utf8'));
// 도루: KBO 기록DB
const db=JSON.parse(fs.readFileSync(dir+'/KBO 선수 기록DB_v2_2026-12-13.json','utf8')).players,SB={};let ls=0,lp=0;
for(const p of (Array.isArray(db)?db:Object.values(db)))for(const r of p.kbo?.years??[]){if(r.SB===undefined||r.PA===undefined)continue;const q=(SB[p.id]??={})[r['연도']]??={sb:0,cs:0};q.sb+=+r.SB||0;q.cs+=+r.CS||0;}
const sv=q=>.2*q.sb-.43*q.cs; for(const id in bat){const a=bat[id].y[2026],q=SB[id]?.[2026];if(a&&q){ls+=sv(q);lp+=a.n}} const sbar=ls/lp;
// 수비
const F=JSON.parse(fs.readFileSync(dir+'/KBO 수비 기록_2026-12-14.json','utf8')).rows, inn=s=>{const[a,b]=String(s).split(' ');return a.includes('/')?+a[0]/3:+a+(b?+b[0]/3:0)};
const POS={포수:13,유격수:12,'2루수':6,'3루수':0,중견수:0,좌익수:-6,우익수:-6,'1루수':-8},R={'2루수':['A',.75],유격수:['A',.75],'3루수':['A',.8],좌익수:['PO',.85],중견수:['PO',.85],우익수:['PO',.85]};
const lg={};for(const r of F){if(r.pos=='투수')continue;const l=lg[r.pos]??={i:0,x:0,E:0,b:0,cs:0,at:0,pb:0},i=inn(r.IP);l.i+=i;l.b+=i*tb[r.team];l.E+=+r.E;l.cs+=+r.CS;l.at+=+r.CS+ +r.SB;l.pb+=+r.PB;if(R[r.pos])l.x+=+r[R[r.pos][0]]}
const D={},dt=[];for(const r of F){const l=lg[r.pos];if(!l)continue;const i=inn(r.IP);let d;if(R[r.pos])d=(+r[R[r.pos][0]]-l.x/l.b*i*tb[r.team])*R[r.pos][1]*.5;else d=-(+r.E-l.E/l.i*i)*.7;
 if(r.pos=='포수')d+=(+r.CS-l.cs/l.at*(+r.CS+ +r.SB))*.6-(+r.PB-l.pb/l.i*i)*.27; const q=D[r.team+r.name]??={d:0,p:0,i:0};q.d+=d;q.p+=(POS[r.pos]??0)*i/1296;q.i+=i;dt.push([r.team,r.name,r.pos,i,d])}
const dup={};for(const id in bat)if(bat[id].y[2026])(dup[bat[id].t+bat[id].nm]??=[]).push(id);
const out=[];for(const id in bat){const b=bat[id],a=b.y[2026];if(!a||a.n<100)continue;const key=b.t+b.nm,q=D[key]??{d:0,p:0,i:0};
 const hit=a.v-mu[2026]*a.n,run=RUN['2026|'+id]?.d??0,st=SB[id]?.[2026]?sv(SB[id][2026])-sbar*a.n:0,dh=-15*Math.max(0,a.n-q.i/1296*600)/600,rep=20*a.n/600;
 let x=0,w=1250;[5,4,3].forEach((c,i)=>{const z=b.y[2026-i];if(z){x+=c*(z.v-mu[2026-i]*z.n);w+=c*z.n}});let rx=0,rw=1250;[5,4,3].forEach((c,i)=>{const z=b.y[2026-i];if(z){const s=SB[id]?.[2026-i];rx+=c*((RUN[(2026-i)+'|'+id]?.d??0)+(s?sv(s)-sbar*z.n:0));rw+=c*z.n}});
 const f=(x/w+rx/rw+(q.d*.5+q.p+dh+rep)/a.n)*600/9.8;
 out.push({nm:b.nm,t:b.t,n:a.n,hit,st,run,d:q.d,p:q.p+dh,war:(hit+st+run+q.d+q.p+dh+rep)/9.8,f,flag:(dup[key].length>1?'동명이인 ':'')+(SB[id]?.[2026]?'':'도루없음 ')})}
out.sort((a,b)=>b.war-a.war);const p=o=>[out.indexOf(o)+1,o.nm,o.t,o.n,...['hit','st','run','d','p'].map(k=>o[k].toFixed(1)),o.war.toFixed(1),o.f.toFixed(1),o.flag].join(' | ');
fs.writeFileSync("mine26.json",JSON.stringify(out));
