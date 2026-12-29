import fs from 'fs';const m=JSON.parse(fs.readFileSync('mine26.json')),r=fs.readFileSync('../WAR표/타자WAR_2026.csv','utf8').trim().split("\n").slice(1).map(l=>{const[n,w,o,d,p]=l.split(',');return{n,w:+w,o:+o,d:+d,p:+p}});
const bad=r.filter(x=>Math.abs(x.o+x.d-x.w)>.021);console.log('옮겨 적기 점검(oWAR+dWAR=WAR) 이상:',bad.length,bad.map(b=>b.n));
const J=r.map(x=>{const c=m.filter(q=>q.nm==x.n&&Math.abs(q.n-x.p)<=5);return{...x,c:c.length,q:c[0]}});console.log(J.length,'명, 못 맞춘 선수',J.filter(x=>x.c!=1).map(x=>x.n));
const ok=J.filter(x=>x.c==1),mean=a=>a.reduce((s,v)=>s+v,0)/a.length,cor=(a,b)=>{const x=mean(a),y=mean(b);return mean(a.map((v,i)=>(v-x)*(b[i]-y)))/Math.sqrt(mean(a.map(v=>(v-x)**2))*mean(b.map(v=>(v-y)**2)))};
const st=(t,f,g)=>{const a=ok.map(f),b=ok.map(g);console.log(t,'상관',cor(a,b).toFixed(2),'평균차이',mean(a.map((v,i)=>Math.abs(v-b[i]))).toFixed(2),'치우침(내것-스탯티즈)',mean(a.map((v,i)=>v-b[i])).toFixed(2))};
st('전체 WAR',x=>x.q.war,x=>x.w);st('수비',x=>x.q.d/9.8,x=>x.d);st('수비 뺀 값',x=>x.q.war-x.q.d/9.8,x=>x.o);st('수비만 스탯티즈로',x=>x.q.war-x.q.d/9.8+x.d,x=>x.w);
console.log(ok.map(x=>[x.n,x.w,x.q.war.toFixed(1),(x.q.war-x.w).toFixed(1)]).sort((a,b)=>Math.abs(b[3])-Math.abs(a[3])).slice(0,6).map(x=>x.join(' ')).join(' ; '));
