// Where the numbers come from, and how often we are allowed to ask for them.
import {STATIONS_CSV,LAUNCHES,SAVED_AT} from './snapshot.js';
export const GROUPS=[
 {id:'stations',name:'Space stations',color:'#ffb547',on:true},
 {id:'visual',name:'Brightest',color:'#f3efe4',on:true},
 {id:'gps-ops',name:'GPS',color:'#6fd3a8'},
 {id:'weather',name:'Weather',color:'#79b8ff'},
 {id:'science',name:'Science',color:'#ef8fa9'},
 {id:'starlink',name:'Starlink',color:'#a9a3d9'}];
const HOUR=36e5, hosted=location.protocol.startsWith('http');
// small key/value cache; if the browser refuses storage we just go without
const db=new Promise(r=>{try{const q=indexedDB.open('skywatch',1);q.onupgradeneeded=()=>q.result.createObjectStore('kv');q.onsuccess=()=>r(q.result);q.onerror=()=>r(null)}catch{r(null)}});
const kv=async(mode,f)=>{const d=await db;if(!d)return;return new Promise(r=>{try{const q=f(d.transaction('kv',mode).objectStore('kv'));q.onsuccess=()=>r(q.result);q.onerror=()=>r()}catch{r()}})};
const get=k=>kv('readonly',s=>s.get(k)), put=(k,v)=>kv('readwrite',s=>s.put(v,k));
async function grab(url,ok){const c=new AbortController,t=setTimeout(()=>c.abort(),20000);
 try{const r=await fetch(url,{signal:c.signal});if(!r.ok)throw Error(r.status);const x=await r.text();if(!ok(x))throw Error('bad data');
  return {text:x,at:Date.now()}}finally{clearTimeout(t)}}
async function load(key,maxAge,urls,ok){
 const c=await get(key);
 if(c&&Date.now()-c.at<maxAge)return {...c,from:'live'};
 for(const u of urls)try{const d=await grab(u,ok);put(key,d);return {...d,from:'live'}}catch(e){console.warn(u,e.message)}
 return c?{...c,from:'cached'}:null}
export function parseCSV(t){
 const [h,...rows]=t.trim().split(/\r?\n/),k=h.split(',');
 return rows.map(r=>{const v=r.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map(x=>x.replace(/,$/,'').replace(/^"|"$/g,'')),o={};
  k.forEach((n,i)=>o[n]=/^(OBJECT_NAME|OBJECT_ID|EPOCH|CLASSIFICATION_TYPE)$/.test(n)?v[i]:+v[i]);return o})}
export async function loadGroup(id){
 // CelesTrak refreshes every 2 hours and asks for one download per refresh
 const d=await load('gp:'+id,2*HOUR,[...(hosted?[`data/${id}.csv`]:[]),`https://celestrak.org/NORAD/elements/gp.php?GROUP=${id}&FORMAT=csv`],x=>x.startsWith('OBJECT_NAME'));
 if(d)return {rows:parseCSV(d.text),at:d.at,from:d.from};
 if(id==='stations')return {rows:parseCSV(STATIONS_CSV),at:+new Date(SAVED_AT),from:'saved'};
 return null}
const slim=l=>({id:l.id,name:l.name,net:l.net,prec:l.net_precision?.id??5,who:l.launch_service_provider?.name||'Unknown',rocket:l.rocket?.configuration?.full_name||'',
 mission:l.mission?.name||'',type:l.mission?.type||'',desc:l.mission?.description||'',orbit:l.mission?.orbit?.name||'',pad:l.pad?.name||'',loc:l.pad?.location?.name||'',
 lat:l.pad?.latitude==null?null:+l.pad.latitude,lon:l.pad?.longitude==null?null:+l.pad.longitude,status:l.status?.name||''});
export async function loadLaunches(){
 // free tier: 15 calls an hour, so a 20 minute cache keeps well inside it
 const d=await load('launches',HOUR/3,['https://ll.thespacedevs.com/2.3.0/launches/upcoming/?limit=30&mode=normal&hide_recent_previous=true&format=json',...(hosted?['data/launches.json']:[])],x=>{try{return Array.isArray(JSON.parse(x).results)}catch{return false}});
 return d?{list:JSON.parse(d.text).results.map(slim),at:d.at,from:d.from}:{list:LAUNCHES,at:+new Date(SAVED_AT),from:'saved'}}

const site=async f=>{if(!hosted)return null;try{const r=await fetch('data/'+f);return r.ok?await r.json():null}catch{return null}};
export const loadPaths=()=>site('probes.json');
let nasa;export const loadNasa=()=>nasa??=site('nasa.json').then(async n=>{n=n||{};
 // the picture of the day loads on its own, so an outage there can't hold up anything else
 n.today=n.apod?Promise.resolve(n.apod):fetch('https://api.nasa.gov/planetary/apod?thumbs=true&api_key=DEMO_KEY',{signal:AbortSignal.timeout(15000)}).then(r=>r.json()).then(a=>a.url?{title:a.title,date:a.date,url:a.url,type:a.media_type,thumb:a.thumbnail_url,text:a.explanation,by:a.copyright}:null).catch(()=>null);
 n.live??=[{id:'1NnJYU17ulc',title:'Live High-Definition Views from the International Space Station'},{id:'-7rurBIgjgw',title:'Live Video from the International Space Station'}];return n});
const pics={};export const photos=q=>pics[q]??=fetch('https://images-api.nasa.gov/search?media_type=image&page_size=6&q='+encodeURIComponent(q)).then(r=>r.json()).then(j=>j.collection.items.map(i=>({t:i.data[0].title,s:(i.links?.find(l=>/~(thumb|small)/.test(l.href))||i.links?.[0])?.href?.replace('http:','https:'),l:'https://images.nasa.gov/details/'+encodeURIComponent(i.data[0].nasa_id)})).filter(x=>x.s)).catch(()=>{delete pics[q];return []});
