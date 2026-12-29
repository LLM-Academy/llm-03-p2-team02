// 1승이 평균 관중을 얼마나 움직이나: log(평균관중) = 구단(구장) + 연도 + b×승률 (+ c×전년 승률)
import fs from 'fs';import assert from 'assert';
const D=fs.readFileSync(new URL('./구단별_승패_평균관중_2016-2026.csv',import.meta.url),'utf8').trim().split('\n').slice(1).map(l=>{const[y,t,w,l2,d,a]=l.split(',');return{y:+y,t,wp:+w/(+w+ +l2),la:Math.log(+a),a:+a}});
assert(D.length==80);
// 새 구장으로 옮긴 구단은 다른 구단처럼 취급 (NC 2019~, 한화 2025~)
for(const r of D){r.g=r.t+((r.t=='NC'&&r.y>=2019)||(r.t=='한화'&&r.y>=2025)?'_새구장':'');const p=D.find(x=>x.t==r.t&&x.y==r.y-1);r.lag=p?p.wp:null}
const solve=(X,y)=>{const k=X[0].length,A=[...Array(k)].map((_,i)=>[...Array(k)].map((_,j)=>X.reduce((s,r)=>s+r[i]*r[j],0)+(i==j?1e-9:0)).concat(X.reduce((s,r,q)=>s+r[i]*y[q],0)));for(let i=0;i<k;i++){let p=i;for(let j=i;j<k;j++)if(Math.abs(A[j][i])>Math.abs(A[p][i]))p=j;[A[i],A[p]]=[A[p],A[i]];for(let j=0;j<k;j++)if(j!==i){const m=A[j][i]/A[i][i];for(let c=i;c<=k;c++)A[j][c]-=m*A[i][c]}}return A.map((r,i)=>r[k]/r[i])};
const fit=(rows,vars,fe=true)=>{const gs=[...new Set(rows.map(r=>r.g))],ys=[...new Set(rows.map(r=>r.y))].slice(1);const X=rows.map(r=>[...vars.map(v=>r[v]),...(fe?gs.map(g=>+(r.g==g)):[1]),...ys.map(y=>+(r.y==y))]);return solve(X,rows.map(r=>r.la)).slice(0,vars.length)};
const boot=(rows,vars,fe)=>{const ts=[...new Set(rows.map(r=>r.t))];let s=11;const rnd=()=>(s=(s*1664525+1013904223)>>>0)/2**32,out=vars.map(()=>[]);for(let k=0;k<2000;k++){const smp=[];ts.forEach((_,n)=>{const t=ts[Math.floor(rnd()*ts.length)];for(const r of rows)if(r.t==t)smp.push({...r,g:r.g+'#'+n})});const b=fit(smp,vars,fe);b.forEach((v,i)=>out[i].push(v))}return out.map(a=>{a.sort((x,y)=>x-y);return[a[100],a[1900]]})};
const show=(l,rows,vars,fe=true)=>{const b=fit(rows,vars,fe),ci=boot(rows,vars,fe);console.log(l,'n='+rows.length,vars.map((v,i)=>`${v} ${b[i].toFixed(2)} (90% ${ci[i][0].toFixed(2)}~${ci[i][1].toFixed(2)})`).join(' | '));return{b,ci}};
const m1=show('A 그해 승률만',D,['wp']);
const L=D.filter(r=>r.lag!==null);const m2=show('B 그해+전년 승률',L,['wp','lag']);
show('C 구단 구분 없이(참고, 부풀려짐)',D,['wp'],false);show('D 롯데 빼고',D.filter(r=>r.t!='롯데'),['wp']);show('E 2023~2026만',D.filter(r=>r.y>=2023),['wp']);show('F 2016~2019만',D.filter(r=>r.y<=2019),['wp']);
// 롯데: 2026년 기준 1승의 값
const base={att:1360401,gate:229.7,biz:249,games:71,seats:23200},one=1/141; // 64승77패 → 승률 분모 141
const pct=b=>Math.exp(b*one)-1;
for(const[l,b,lo,hi]of[['그해 효과(A)',m1.b[0],m1.ci[0][0],m1.ci[0][1]],['그해+다음 해 효과(B 합)',m2.b[0]+m2.b[1],null,null]]){console.log(l,'1승당 관중',(100*pct(b)).toFixed(2)+'%','=',Math.round(base.att*pct(b)).toLocaleString()+'명','입장수입',(base.gate*pct(b)).toFixed(2)+'억',lo!==null?`(90% ${(base.gate*pct(lo)).toFixed(2)}~${(base.gate*pct(hi)).toFixed(2)}억)`:'','사업수입까지 비례한다면 +',(base.biz*pct(b)).toFixed(2)+'억')}
for(const n of[1,2,3]){const p=Math.exp(m1.b[0]*n*one)-1,p2=Math.exp((m2.b[0]+m2.b[1])*n*one)-1;console.log('+'+n+'승: 그해 입장',(base.gate*p).toFixed(1)+'억','관중',Math.round(base.att*p).toLocaleString(),'| 다음 해 포함 입장',(base.gate*p2).toFixed(1)+'억','| 사업수입 비례 가정 추가(그해)',(base.biz*p).toFixed(1)+'억')}
console.log('2026 좌석 점유율(계산)',(19161/base.seats*100).toFixed(1)+'%','빈 좌석/경기',base.seats-19161,'+3승 때 경기당 추가 관중',Math.round(19161*(Math.exp(m1.b[0]*3*one)-1)));
// 롯데만 보면: 리그 평균 대비 관중 비율과 승률
const lg={};for(const r of D)(lg[r.y]??=[]).push(r.a);console.log('롯데 관중/리그평균, 승률:',D.filter(r=>r.t=='롯데').map(r=>`${r.y} ${(r.a/(lg[r.y].reduce((a,b)=>a+b)/10)).toFixed(2)} ${r.wp.toFixed(3)}`).join(' | '));
