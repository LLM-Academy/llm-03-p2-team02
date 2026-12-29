import fs from 'fs';import {asyncBufferFromFile as f,parquetReadObjects as r} from 'hyparquet';import {compressors} from 'hyparquet-compressors';
const [O,D]=process.argv.slice(2),W={walk:.55,hit_by_pitch:.57,single:.70,double:1,triple:1.27,home_run:1.65},T={bat:{},pit:{}},mu={};
for(const y of [2023,2024,2025,2026]){const rows=await r({file:await f(`${O}/kbo_data/kbo_pbp_${y}.parquet`),compressors,columns:['game_pk','at_bat_number','batter','pitcher','batter_name','pitcher_name','events']});const seen=new Set();let n=0,s=0;const ev={};
for(const x of rows){const k=x.game_pk+'|'+x.at_bat_number;if(!x.events||seen.has(k))continue;seen.add(k);ev[x.events]=(ev[x.events]||0)+1;const v=W[x.events]??0;n++;s+=v;for(const[t,i,nm]of[['bat',x.batter,x.batter_name],['pit',x.pitcher,x.pitcher_name]]){const q=(T[t][i]??={nm,y:{}}).y[y]??={n:0,v:0};q.n++;q.v+=v}}mu[y]=s/n;console.log(y,n,mu[y].toFixed(4),JSON.stringify(ev))}
const db=JSON.parse(fs.readFileSync(D,'utf8')).players,B={};for(const p of Object.values(db))B[p.id]=+p.birth.slice(0,4)+(+p.birth.slice(5,7)>6?1:0);
fs.writeFileSync('t.json',JSON.stringify({T,mu,B}));
