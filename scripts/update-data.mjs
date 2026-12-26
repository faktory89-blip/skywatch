// Runs on GitHub every 3 hours: one download shared by every visitor.
import fs from 'fs';fs.mkdirSync('dist/data',{recursive:true});
const site=process.env.SITE_URL?.replace(/\/?$/,'/');
const jobs=['stations','visual','gps-ops','weather','science','starlink'].map(g=>[`${g}.csv`,`https://celestrak.org/NORAD/elements/gp.php?GROUP=${g}&FORMAT=csv`,t=>t.startsWith('OBJECT_NAME')]);
jobs.push(['launches.json','https://ll.thespacedevs.com/2.3.0/launches/upcoming/?limit=30&mode=normal&hide_recent_previous=true&format=json',t=>Array.isArray(JSON.parse(t).results)]);
for(const [f,url,ok] of jobs){let done=false;
 for(const u of [url,site&&site+'data/'+f].filter(Boolean))try{const r=await fetch(u,{signal:AbortSignal.timeout(60000)}),t=await r.text();if(!r.ok||!ok(t))throw Error(r.status+' '+t.slice(0,80));fs.writeFileSync('dist/data/'+f,t);console.log('ok',f,u);done=true;break}catch(e){console.warn('failed',f,u,e.message)}
 if(!done)console.warn('no data for',f)}
