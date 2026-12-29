import fs from 'fs';import {asyncBufferFromFile as f,parquetReadObjects as r} from 'hyparquet';import {compressors} from 'hyparquet-compressors';
const W={walk:.55,hit_by_pitch:.57,single:.70,double:1,triple:1.27,home_run:1.65},F={bat:{},pit:{}};
for(const y of [2023,2024,2025,2026]){const rows=await r({file:await f(`${process.argv[2]}/kbo_data/kbo_pbp_${y}.parquet`),compressors,columns:['game_pk','game_date','inning','inning_topbot','at_bat_number','batter','pitcher','events','release_speed_kmh','pitch_type']});const seen=new Set(),first={};
const G=(t,i)=>(F[t][i]??={})[y]??={n:0,late:0,k:0,bb:0,hr:0,vs:0,vn:0,g:new Set(),gs:0,s2:0,m:0};
for(const x of rows){const p=G('pit',x.pitcher);if(['FF','SI','FT'].includes(x.pitch_type)&&x.release_speed_kmh>100){p.vs+=x.release_speed_kmh;p.vn++}
 const h=x.game_pk+x.inning_topbot;if(!first[h]){first[h]=1;p.gs++}
 const k=x.game_pk+'|'+x.at_bat_number;if(!x.events||seen.has(k))continue;seen.add(k);const v=W[x.events]??0;
 for(const q of[G('bat',x.batter),p]){q.n++;q.g.add(x.game_pk);q.m+=v;q.s2+=v*v;if(String(x.game_date).slice(5,7)>='08')q.late++;if(x.events=='strikeout')q.k++;if(x.events=='walk')q.bb++;if(x.events=='home_run')q.hr++}}}
for(const t in F)for(const i in F[t])for(const y in F[t][i])F[t][i][y].g=F[t][i][y].g.size;fs.writeFileSync('f.json',JSON.stringify(F))
