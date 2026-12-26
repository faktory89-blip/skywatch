// Orbit maths. SGP4 turns published orbit numbers into a position for any moment.
import {json2satrec,propagate,gstime,eciToGeodetic,sunPos,jday} from 'satellite.js';
export const RE=6378.137;
export function makeSat(row,group){
 try{const rec=json2satrec(row);if(rec.error)return null;
  return {id:row.NORAD_CAT_ID,name:row.OBJECT_NAME,intl:row.OBJECT_ID,epoch:row.EPOCH,inc:row.INCLINATION,period:1440/row.MEAN_MOTION,rec,group}}catch{return null}}
export function at(sat,date){try{const r=propagate(sat.rec,date);return r&&r.position&&isFinite(r.position.x)?r:null}catch{return null}}
// Earth-centred axes (z = north pole) to screen axes (y = up)
export const toScene=(p,o,i,s=1/RE)=>{o[i]=p.x*s;o[i+1]=p.z*s;o[i+2]=-p.y*s};
export function telemetry(sat,date){
 const r=at(sat,date);if(!r)return null;const g=eciToGeodetic(r.position,gstime(date)),v=r.velocity,d=180/Math.PI;
 return {lat:g.latitude*d,lon:((g.longitude*d+540)%360)-180,alt:g.height,speed:Math.hypot(v.x,v.y,v.z)}}
export function sunDir(date){const s=sunPos(jday(date)),p=s.rsun||s,v=Array.isArray(p)?{x:p[0],y:p[1],z:p[2]}:p,m=Math.hypot(v.x,v.y,v.z);return [v.x/m,v.z/m,-v.y/m]}
export {gstime};
const KNOWN=[[/^ISS \(ZARYA/,'The International Space Station. ZARYA was the first piece launched, in 1998, so the whole station is tracked under its name. Crews have lived aboard without a break since November 2000.'],
[/^CSS|TIANHE/,'Tiangong, China\u2019s space station. It was assembled in orbit between 2021 and 2022.'],[/^ISS|POISK/,'A module of the International Space Station.'],
[/CREW DRAGON/,'A SpaceX capsule that carries astronauts to and from the space station.'],[/^SOYUZ/,'A Russian capsule that carries crew to and from the space station.'],
[/^PROGRESS/,'A Russian cargo ship that supplies the space station.'],[/^CYGNUS/,'A Northrop Grumman cargo ship that supplies the space station.'],[/^SHENZHOU/,'A Chinese capsule that carries crew to Tiangong.'],[/^TIANZHOU/,'A Chinese cargo ship that supplies Tiangong.'],
[/^HST/,'The Hubble Space Telescope, in orbit since 1990.'],[/R\/B/,'A spent rocket stage left in orbit. R/B stands for rocket body.'],[/ DEB/,'A piece of debris.'],[/^STARLINK/,'One of SpaceX\u2019s internet satellites.'],[/^GPS|^NAVSTAR/,'A GPS satellite. Your phone needs signals from at least four of these to fix its position.'],[/^NOAA|^GOES|^METEOR|^METOP/,'A weather satellite.']];
const BY={visual:'One of the satellites bright enough to spot without a telescope, given a dark sky and the right angle of sunlight.',weather:'A weather satellite.',science:'A science satellite.','gps-ops':'A GPS satellite.',stations:'Launched to, released from or tracked with a space station.'};
export const about=s=>(KNOWN.find(k=>k[0].test(s.name))||[])[1]||BY[s.group]||'';
export const orbitType=alt=>alt<2000?'Low Earth orbit':alt<35000?'Medium Earth orbit':alt<36500?'Geostationary height':'High Earth orbit';
