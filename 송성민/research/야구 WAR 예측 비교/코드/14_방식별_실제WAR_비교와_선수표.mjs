// 같은 타자들로 방식별 오차를 스탯티즈 WAR과 비교하고, 수비·주루 넣은 방식(B)의 선수별 값을 표로 뽑음
// 인자: t.json·f.json·run.json이 있는 폴더 셋, 야구 단장 게임 폴더, 대시보드 선수자료.json, 저장할 표 파일
import fs from 'fs';import assert from 'assert';
const [TF,RF,GD,PJ,OUT]=process.argv.slice(2),J=p=>JSON.parse(fs.readFileSync(p,'utf8')),mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
const {T,mu}=J(TF+'/t.json'),F=J(TF+'/f.json'),RUN=J(RF),P=T.bat,Y4=[2023,2024,2025,2026],REP=20/600,M=10,SB={};
for(const p of Object.values(J(GD+'/KBO 선수 기록DB_v2_2026-12-13.json').players))for(const r of p.kbo?.years??[])if(r.SB!==undefined&&r.PA!==undefined){const q=(SB[p.id]??={})[r['연도']]??={sb:0,cs:0};q.sb+=+r.SB||0;q.cs+=+r.CS||0}
const sv=q=>.2*q.sb-.43*q.cs,sb={};for(const y of Y4){let a=0,b=0;for(const i in P){const z=P[i].y[y],q=SB[i]?.[y];if(z&&q){a+=sv(q);b+=z.n}}sb[y]=a/b}
const val=(i,y,run)=>{const z=P[i].y[y];if(!z)return null;let v=z.v-mu[y]*z.n;if(run){const q=SB[i]?.[y];v+=(q?sv(q)-sb[y]*z.n:0)+(RUN[y+'|'+i]?.d??0)}return{n:z.n,v}};
const rate=(i,Y,run)=>{let a=0,b=1250;[5,4,3].forEach((c,k)=>{const q=val(i,Y-1-k,run);if(q){a+=c*q.v;b+=c*q.n}});return a/b};
const M4={};for(const y of Y4){M4[y]={};for(const l of fs.readFileSync(`../WAR표/타자WAR_${y}.csv`,'utf8').trim().split(/\r?\n/).slice(1)){const[n,w,o,d,p]=l.split(',');const c=Object.keys(P).filter(i=>P[i].nm==n&&P[i].y[y]&&Math.abs(P[i].y[y].n-p)<=6);assert(c.length==1,y+n);M4[y][c[0]]={n,w:+w,o:+o,d:+d,p:+p}}}
// 출전 예측: 예측하는 해 이전 자료로만
const bin=n=>Math.min(5,Math.floor(n/100)),mk=Y=>Object.keys(P).filter(i=>(P[i].y[Y-1]?.n||0)>=100).map(i=>{const n1=P[i].y[Y-1].n,z=P[i].y[Y]?.n||0;return{n1,z,b:bin(n1),c:z>=400?0:z>0?1:2}});
const play=(n1,Y)=>{const tr=[2024,2025].filter(y=>y<Y).flatMap(mk),mx=mean(tr.map(r=>r.n1)),my=mean(tr.map(r=>r.z)),s=tr.reduce((a,r)=>a+(r.n1-mx)*(r.z-my),0)/tr.reduce((a,r)=>a+(r.n1-mx)**2,0);
 const q=tr.filter(r=>r.b==bin(n1)),pr=k=>(q.filter(r=>r.c==k).length+M*tr.filter(r=>r.c==k).length/tr.length)/(q.length+M),ra=k=>{const u=tr.filter(r=>r.c==k);return u.reduce((a,r)=>a+r.z,0)/u.reduce((a,r)=>a+r.n1,0)};
 return{one:(my-s*mx+s*n1)/n1,three:pr(0)*ra(0)+pr(1)*ra(1)}};
const B=(i,Y)=>{const x=M4[Y-1][i],q=val(i,Y-1,true);return x.w+(rate(i,Y,true)-q.v/q.n)*x.p/9.8-.5*x.d};
const it=[];for(const y of [2024,2025,2026])for(const i in M4[y-1]){const x=M4[y-1][i],t=M4[y][i];if(!t)continue;const r={i,y,n:x.n,A:x.w,B:B(i,y),t:t.w};
 if(y>2024){const m=play(P[i].y[y-1].n,y);r.H=P[i].y[y-1].n*(rate(i,y,false)+REP)/9.8;r.H1=r.H*m.one;r.H3=r.H*m.three;r.B1=r.B*m.one;r.B3=r.B*m.three}it.push(r)}
const N={A:'작년 WAR 그대로',B:'수비·주루 넣음, 뛰면 승수',B1:'수비·주루 넣음 x 예상 출전',B3:'수비·주루 넣음 x 세 경우',H:'타격만, 뛰면 승수',H1:'타격만, 위험 반영',H3:'타격만, 세 경우'};
const err=(q,k)=>mean(q.map(r=>Math.abs(r[k]-r.t)));const c=it.filter(r=>r.y>2024);
for(const k in N)console.log(N[k],'| 합',err(c,k).toFixed(2),'| 2025',err(c.filter(r=>r.y==2025),k).toFixed(2),'| 2026',err(c.filter(r=>r.y==2026),k).toFixed(2),'| 치우침',mean(c.map(r=>r[k]-r.t)).toFixed(2));
console.log('건수',c.length,it.length,'86건 A',err(it,'A').toFixed(2),'B',err(it,'B').toFixed(2),'B가 가까움',it.filter(r=>Math.abs(r.B-r.t)<Math.abs(r.A-r.t)).length);
let s=5;const rnd=()=>(s=(s*1664525+1013904223)>>>0)/2**32;for(const k of['A','B3','H','H1','H3']){const g={};c.forEach(r=>(g[r.i]??=[]).push(Math.abs(r[k]-r.t)-Math.abs(r.B-r.t)));const G=Object.values(g),q=[];for(let j=0;j<10000;j++){let S=0,n=0;for(let z=0;z<G.length;z++)for(const d of G[Math.floor(rnd()*G.length)]){S+=d;n++}q.push(S/n)}q.sort((a,b)=>a-b);console.log(N[k],'- B',(err(c,k)-err(c,'B')).toFixed(3),'90%',q[500].toFixed(2),q[9500].toFixed(2))}
assert(err(it,'A').toFixed(2)=='1.38'&&err(it,'B').toFixed(2)=='1.25'&&err(c,'B').toFixed(2)=='1.44','앞 노트와 값이 다름');
const R=J(PJ),f=(x,d=2)=>x.toFixed(d),next=Object.keys(M4[2026]).map(i=>{const x=M4[2026][i],u=R.filter(r=>r.n==x.n&&r.n1==P[i].y[2026].n),k=Y4.slice(1).filter(y=>P[i].y[y]).length;return{...x,b:B(i,2027),t:u.length==1?u[0].t:'확인 필요',k}}).sort((a,b)=>b.b-a.b);
let o='| 순위 | 선수 | 구단(12-29) | 2026 타석 | 2026 실제 WAR | 2027 예측 WAR | 차이 | 쓴 기록 |\n|---|---|---|---|---|---|---|---|\n'+next.map((r,j)=>`| ${j+1} | ${r.n} | ${r.t} | ${r.p} | ${f(r.w)} | ${f(r.b)} | ${f(r.b-r.w)} | ${r.k}년 |`).join('\n')+'\n';
for(const y of [2026,2025,2024])o+=`\n### ${y}년 예측과 실제\n\n| 선수 | ${y-1} 실제 WAR | ${y} 예측 WAR | ${y} 실제 WAR | 예측 오차 |\n|---|---|---|---|---|\n`+it.filter(r=>r.y==y).sort((a,b)=>b.B-a.B).map(r=>`| ${r.n} | ${f(r.A)} | ${f(r.B)} | ${f(r.t)} | ${f(Math.abs(r.B-r.t))} |`).join('\n')+'\n';
fs.writeFileSync(OUT,o);
