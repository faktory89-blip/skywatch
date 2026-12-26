// When a satellite will be visible: it must be up, sunlit, and your sky must be dark.
import {lookSat} from './sky.js';import {at,sunDir,toScene} from './sats.js';
import * as A from 'astronomy-engine';
const lit=(s,d)=>{const r=at(s,d);if(!r)return false;const p=[0,0,0];toScene(r.position,p,0,1);const u=sunDir(d),k=p[0]*u[0]+p[1]*u[1]+p[2]*u[2];return k>0||Math.hypot(...p.map((x,i)=>x-k*u[i]))>6378};
const sunEl=(loc,d)=>{const o=new A.Observer(loc.lat,loc.lon,0),e=A.Equator('Sun',d,o,true,true);return A.Horizon(d,o,e.ra,e.dec,null).altitude};
export function passes(s,loc,from,days=7){const out=[],end=+from+days*864e5;let t=+from;
 while(t<end){const l=lookSat(s,loc,new Date(t));if(!l)break;if(l.el<5){t+=l.el<-30?18e4:3e4;continue}
  if(sunEl(loc,new Date(t))>-6){t+=6e5;continue}
  let a=t-24e4,vis=[];for(;a<t+15e5;a+=5e3){const d=new Date(a),q=lookSat(s,loc,d);if(!q)break;if(q.el<10){if(a>t+3e4&&(vis.length||q.el<4))break;continue}if(a>=+from&&lit(s,d)&&sunEl(loc,d)<-6)vis.push({t:a,...q})}
  if(vis.length>5){const m=vis.reduce((x,y)=>y.el>x.el?y:x);if(m.el>=15)out.push({start:vis[0],max:m,end:vis.at(-1)})}t=Math.max(a,t)+12e5}
 return out}
