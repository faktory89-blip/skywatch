// Runs on GitHub every 3 hours: one download shared by every visitor.
import fs from 'fs';fs.mkdirSync('dist/data',{recursive:true});
const site=process.env.SITE_URL?.replace(/\/?$/,'/');
const jobs=['stations','visual','gps-ops','weather','science','starlink'].map(g=>[`${g}.csv`,`https://celestrak.org/NORAD/elements/gp.php?GROUP=${g}&FORMAT=csv`,t=>t.startsWith('OBJECT_NAME')]);
jobs.push(['launches.json','https://ll.thespacedevs.com/2.3.0/launches/upcoming/?limit=30&mode=normal&hide_recent_previous=true&format=json',t=>Array.isArray(JSON.parse(t).results)]);
for(const [f,url,ok] of jobs){let done=false;
 for(const u of [url,site&&site+'data/'+f].filter(Boolean))try{const r=await fetch(u,{signal:AbortSignal.timeout(60000)}),t=await r.text();if(!r.ok||!ok(t))throw Error(r.status+' '+t.slice(0,80));fs.writeFileSync('dist/data/'+f,t);console.log('ok',f,u);done=true;break}catch(e){console.warn('failed',f,u,e.message)}
 if(!done)console.warn('no data for',f)}

// ---- NASA: spacecraft paths, rover locations and photos, picture of the day, live streams ----
const text=async(u,o={})=>{const r=await fetch(u,{signal:AbortSignal.timeout(60000),...o});if(!r.ok)throw Error(r.status+' '+u.split('?')[0]);return r.text()},json=async u=>JSON.parse(await text(u));
const tryIt=async(n,f,d)=>{try{const x=await f();console.log('ok',n,JSON.stringify(x).slice(0,160));return x}catch(e){console.warn('failed',n,e.message);return d}};
const old=async f=>{if(!site)return null;try{return await json(site+'data/'+f)}catch{return null}};
const save=(f,x)=>fs.writeFileSync('dist/data/'+f,JSON.stringify(x)),r3=x=>+(+x).toFixed(3);
{ // Paths barely change, so ask JPL once a week
 const o=await old('probes.json');let p=o;
 if(!o||Date.now()-o.at>6048e5||!o.v1){p={at:Date.now()};const stop=new Date().toISOString().slice(0,10);
  for(const [id,cmd,start] of [['v1','-31','1977-09-06'],['v2','-32','1977-08-21'],['nh','-98','2006-01-20'],['p10','-23','1972-03-04'],['p11','-24','1973-04-07']])
   p[id]=await tryIt('path '+id,async()=>{const q=new URLSearchParams({format:'text',COMMAND:`'${cmd}'`,OBJ_DATA:"'NO'",EPHEM_TYPE:"'VECTORS'",CENTER:"'500@10'",START_TIME:`'${start}'`,STOP_TIME:`'${stop}'`,STEP_SIZE:"'45d'",OUT_UNITS:"'AU-D'",REF_PLANE:"'ECLIPTIC'",VEC_TABLE:"'1'",CSV_FORMAT:"'YES'"});
    const t=await text('https://ssd.jpl.nasa.gov/api/horizons.api?'+q),b=t.split('$$SOE')[1]?.split('$$EOE')[0];if(!b)throw Error(t.slice(-300));return b.trim().split('\n').map(l=>l.split(',').slice(2,5).map(r3))},o?.[id])}
 save('probes.json',p)}
{const o=await old('nasa.json')||{},n={at:Date.now()},key=process.env.NASA_API_KEY||'DEMO_KEY';
 n.apod=await tryIt('apod',async()=>{let a;for(let i=0;!a;i++)try{a=await json('https://api.nasa.gov/planetary/apod?thumbs=true&api_key='+key)}catch(e){if(i>3)throw e;await new Promise(r=>setTimeout(r,8000))}return {title:a.title,date:a.date,url:a.url,type:a.media_type,thumb:a.thumbnail_url,text:a.explanation,by:a.copyright}},o.apod);
 const way=(m,l)=>async()=>{const f=(await json(`https://mars.nasa.gov/mmgis-maps/${m}/Layers/json/${l}_waypoints_current.json`)).features.at(-1).properties;if(!(f.lat&&f.lon))throw Error('no position');return {lat:f.lat,lon:f.lon,sol:f.sol,mi:+f.dist_mi}};
 n.rovers={perseverance:await tryIt('perseverance',way('M20','M20'),o.rovers?.perseverance),curiosity:await tryIt('curiosity',way('MSL','MSL'),o.rovers?.curiosity)};
 n.photos={perseverance:await tryIt('perseverance photos',async()=>{const x=(await json('https://mars.nasa.gov/rss/api/?feed=raw_images&category=mars2020&feedtype=json&num=60&page=0&order=sol+desc&extended=sample_type::full,')).images.filter(i=>/NAVCAM|MCZ|HAZ/i.test(i.camera?.instrument||'')).slice(0,9).map(i=>({s:i.image_files.small,l:i.image_files.large||i.image_files.full_res,sol:i.sol,cam:i.camera.instrument}));if(!x.length)throw Error('none');return x},o.photos?.perseverance),
  curiosity:await tryIt('curiosity photos',async()=>{const x=(await json('https://mars.nasa.gov/api/v1/raw_image_items/?order=sol+desc,instrument_sort+asc,sample_type_sort+asc,date_taken+desc&per_page=60&page=0&condition_1=msl:mission')).items.filter(i=>/NAV|MAST|HAZ/i.test(i.instrument)&&!/thumb/i.test(i.extended?.sample_type||'')).slice(0,9).map(i=>({s:i.https_url,l:i.https_url,sol:i.sol,cam:i.instrument}));if(!x.length)throw Error('none');return x},o.photos?.curiosity)};
 n.live=await tryIt('live streams',async()=>{const t=await text('https://www.youtube.com/@NASA/streams',{headers:{'accept-language':'en-US','user-agent':'Mozilla/5.0',cookie:'SOCS=CAI'}}),x=[],seen=new Set;
  for(const c of t.split(/"(?:videoRenderer|lockupViewModel)":/).slice(1)){const id=c.match(/"(?:videoId|contentId)":"([\w-]{11})"/)?.[1],ti=(c.match(/"title":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/)||c.match(/"title":\{"content":"((?:[^"\\]|\\.)*)"/))?.[1];
   if(id&&ti&&/"style":"LIVE"|BADGE_STYLE_LIVE|"text":"LIVE"/.test(c)&&!seen.has(id)){seen.add(id);x.push({id,title:JSON.parse('"'+ti+'"').replace(/ \(Official NASA.*\)/,'')})}}
  if(!x.length)throw Error('none found, page '+t.length+' lockups '+t.split('lockupViewModel').length+' live '+(t.match(/.{60}LIVE.{30}/g)||[]).slice(0,3).join(' ~ '));return x.slice(0,4)},o.live);
 save('nasa.json',n)}
