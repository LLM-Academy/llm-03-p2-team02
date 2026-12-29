import fs from 'fs';const {T,mu,B}=JSON.parse(fs.readFileSync('t.json')),mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
const REP=20/600,RPW=9.8; // 대체 선수 = 600타석당 평균보다 20점 아래 (가정)
const ols=(X,y)=>{const k=X[0].length,A=[...Array(k)].map((_,i)=>[...Array(k)].map((_,j)=>X.reduce((s,r)=>s+r[i]*r[j],0)).concat(X.reduce((s,r,q)=>s+r[i]*y[q],0)));for(let i=0;i<k;i++){let p=i;for(let j=i;j<k;j++)if(Math.abs(A[j][i])>Math.abs(A[p][i]))p=j;[A[i],A[p]]=[A[p],A[i]];for(let j=0;j<k;j++)if(j!==i){const m=A[j][i]/A[i][i];for(let c=i;c<=k;c++)A[j][c]-=m*A[i][c]}}return A.map((r,i)=>r[k]/r[i])};
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const spear=(a,b)=>{const rk=z=>{const o=z.map((v,i)=>[v,i]).sort((p,q)=>p[0]-q[0]),r=[];o.forEach((e,i)=>r[e[1]]=i);return r},x=rk(a),y=rk(b),m=mean(x);return dot(x.map(v=>v-m),y.map(v=>v-m))/dot(x.map(v=>v-m),x.map(v=>v-m))};
for(const[t,sg,K]of[['bat',1,250],['pit',-1,500]]){
 const P=T[t],g=(i,y)=>{const q=P[i].y[y];return q?{n:q.n,v:sg*(q.v-mu[y]*q.n)}:{n:0,v:0}},tot=(n,rate)=>n*(rate+REP)/RPW;
 const row=(i,Y)=>{const a=g(i,Y-1),b=g(i,Y-2),z=g(i,Y);let s=0,w=5*K;[5,4,3].forEach((c,k)=>{if(Y-1-k>=2023){const q=g(i,Y-1-k);s+=c*q.v;w+=c*q.n}});const rate=s/w,A=tot(a.n,a.v/a.n);
  return{i,Y,nm:P[i].nm,n1:a.n,n2:b.n,rate,A,B:tot(a.n,rate),y:tot(z.n,z.n?z.v/z.n:0),n:z.n,age:B[i]?Y-B[i]:null}};
 const pop=Y=>Object.keys(P).filter(i=>(P[i].y[Y-1]?.n||0)>=100).map(i=>row(i,Y));const all={};for(const Y of[2024,2025,2026])all[Y]=pop(Y);
 const F=(r,k)=>k==1?[1,r.n1,r.rate*600]:[1,r.n1,r.n2,r.rate*600],out=[];
 for(const Y of[2025,2026]){const tr=[2024,2025].filter(y=>y<Y).flatMap(y=>all[y]);
  // 2024 행에는 n2(2022)가 없어 직전 해만 쓰는 식을 기본으로
  const c=ols(tr.map(r=>F(r,1)),tr.map(r=>r.n)),c0=ols(tr.map(r=>[1,r.n1]),tr.map(r=>r.n)),h=ols(tr.map(r=>[1,r.A]),tr.map(r=>r.y));
  const pn=(r,q)=>Math.max(0,q);const N=r=>tot(pn(r,dot(c,F(r,1))),r.rate);
  const N00=r=>tot(pn(r,dot(c0,[1,r.n1])),r.rate);const res=tr.map(r=>[N00(r),r.y-N00(r)]).sort((a,b)=>a[0]-b[0]);
  for(const r of all[Y]){r.N0=tot(pn(r,dot(c0,[1,r.n1])),r.rate);r.N=N(r);r.S=h[0]+h[1]*r.A;r.pn=pn(r,dot(c,F(r,1)));
   const k=res.map(e=>[Math.abs(e[0]-r.N0),e[1]]).sort((a,b)=>a[0]-b[0]).slice(0,60).map(e=>e[1]).sort((a,b)=>a-b);r.lo=r.N0+k[6];r.hi=r.N0+k[53];out.push(r)}
  console.log(t,Y,'단순 출전식',c0.map(x=>x.toFixed(2)).join(' '));console.log(t,Y,'출전 식',c.map(x=>x.toFixed(2)).join(' '),'단순 줄이기',h.map(x=>x.toFixed(2)).join(' '))}
 const M=['A','B','N0','N','S'],rep=(l,q)=>console.log(t,l,q.length,'사라짐',q.filter(r=>!r.n).length,M.map(m=>`${m} ${mean(q.map(r=>Math.abs(r[m]-r.y))).toFixed(3)}/${mean(q.map(r=>r[m]-r.y)).toFixed(2)}/${spear(q.map(r=>r[m]),q.map(r=>r.y)).toFixed(2)}`).join(' | '),'80%구간 적중',(100*mean(q.map(r=>+(r.y>=r.lo&&r.y<=r.hi)))).toFixed(0)+'%','폭',mean(q.map(r=>r.hi-r.lo)).toFixed(2));
 rep('2025',out.filter(r=>r.Y==2025));rep('2026',out.filter(r=>r.Y==2026));rep('합',out);rep('작년2승+',out.filter(r=>r.A>=2));rep('작년400+',out.filter(r=>r.n1>=400));rep('나이 앎',out.filter(r=>r.age));
 console.log(' 나이 앎 비율',Object.entries(all).map(([y,q])=>y+':'+q.filter(r=>r.age).length+'/'+q.length).join(' '),' 사라진 선수 중 나이 앎',out.filter(r=>!r.n&&r.age).length);
 for(const[a,b]of[[18,25],[26,29],[30,32],[33,35],[36,45]]){const q=[2024,2025,2026].flatMap(y=>all[y]).filter(r=>r.age>=a&&r.age<=b);if(q.length)console.log(' 나이',a,b,q.length,'출전 변화',mean(q.map(r=>r.n-r.n1)).toFixed(0),'승 변화',mean(q.map(r=>r.y-r.A)).toFixed(2),'B 대비',mean(q.map(r=>r.y-r.B)).toFixed(2))}
 let s=5;const rnd=()=>(s=(s*1664525+1013904223)>>>0)/2**32;for(const[a,b]of[['A','N0'],['B','N0'],['S','N0'],['A','B']]){const G={};out.forEach(r=>(G[r.i]??=[]).push(Math.abs(r[a]-r.y)-Math.abs(r[b]-r.y)));const L=Object.values(G),q=[];for(let j=0;j<5000;j++){let S=0,n=0;for(let k=0;k<L.length;k++)for(const d of L[Math.floor(rnd()*L.length)]){S+=d;n++}q.push(S/n)}q.sort((x,y)=>x-y);console.log(' ',a+'-'+b,mean(out.map(r=>Math.abs(r[a]-r.y)-Math.abs(r[b]-r.y))).toFixed(3),'90%',q[250].toFixed(3),q[4750].toFixed(3))}
 fs.writeFileSync(t+'.json',JSON.stringify(out))}
