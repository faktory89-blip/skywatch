// The sky from where you stand. Straight up is up, and -z is true north.
import * as T from 'three';
import * as A from 'astronomy-engine';
import geomag from 'geomagnetism';
import {ecfToLookAngles,eciToEcf,gstime} from 'satellite.js';
import {SKY,SOLAR,STARS,CONS,MESSIER} from './catalog.js';
import {at as satAt} from './sats.js';
import {labels} from './dom.js';import {backdrop} from './backdrop.js';
const D=Math.PI/180,unit=(ra,dec,r=100)=>new T.Vector3(Math.cos(dec*D)*Math.cos(ra*D)*r,Math.cos(dec*D)*Math.sin(ra*D)*r,Math.sin(dec*D)*r);
export const aim=(az,el,r=100)=>new T.Vector3(Math.sin(az*D)*Math.cos(el*D)*r,Math.sin(el*D)*r,-Math.cos(az*D)*Math.cos(el*D)*r);
export const angles=v=>{const r=v.length();return {az:(Math.atan2(v.x,-v.z)/D+360)%360,el:Math.asin(v.y/r)/D}};
export const SKYBODIES=SOLAR.filter(o=>!['Earth','Io','Europa','Ganymede','Callisto'].includes(o.id));
// where a sky object is right now: {az, el}
export function look(o,loc,date){const obs=new A.Observer(loc.lat,loc.lon,0);let ra=o.ra,dec=o.dec;
 if(ra==null){if(!SKYBODIES.includes(o))return null;const e=A.Equator(o.id,date,obs,true,true);const h=A.Horizon(date,obs,e.ra,e.dec,'normal');return {az:h.azimuth,el:h.altitude}}
 const v=A.RotateVector(A.Rotation_EQJ_HOR(A.MakeTime(date),obs),new A.Vector(...unit(ra,dec,1).toArray(),A.MakeTime(date)));return {az:(Math.atan2(-v.y,v.x)/D+360)%360,el:Math.asin(v.z)/D}}
export function lookSat(s,loc,date){const r=satAt(s,date);if(!r)return null;const l=ecfToLookAngles({latitude:loc.lat*D,longitude:loc.lon*D,height:0},eciToEcf(r.position,gstime(date)));return {az:l.azimuth/D,el:l.elevation/D,range:l.rangeSat}}
export function skyView(R,host,hooks){
 const scene=new T.Scene,cam=new T.PerspectiveCamera(65,1,.1,400),dome=new T.Group;dome.matrixAutoUpdate=false;scene.add(dome);
 const px=R.getPixelRatio(),bg=backdrop(R,{horizon:1,gain:1.15});dome.add(bg);
 const round=(size)=>new T.ShaderMaterial({transparent:true,depthTest:false,vertexShader:`attribute float s;attribute vec3 c;varying vec3 k;varying float y;void main(){k=c;vec4 w=modelMatrix*vec4(position,1.);y=w.y;gl_Position=projectionMatrix*viewMatrix*w;gl_PointSize=s;}`,fragmentShader:`varying vec3 k;varying float y;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(k,smoothstep(1.,.55,r)*(y<0.?.22:1.));
 #include <colorspace_fragment>
 }`});
 const seg=[];for(const [,ls] of SKY.lines)for(const l of ls)for(let i=0;i+3<l.length;i+=2)seg.push(...unit(l[i],l[i+1],99).toArray(),...unit(l[i+2],l[i+3],99).toArray());
 const cl=new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(seg,3)),new T.LineBasicMaterial({color:0x6f87b5,transparent:true,opacity:.55,depthTest:false}));cl.frustumCulled=false;dome.add(cl);
 const ground=new T.Mesh(new T.SphereGeometry(90,48,16,0,7,Math.PI/2,Math.PI/2),new T.MeshBasicMaterial({color:0x131b17,transparent:true,opacity:.72,side:T.DoubleSide,depthTest:false,depthWrite:false}));ground.renderOrder=3;scene.add(ground);
 const hz=[];for(let a=0;a<360;a+=3)hz.push(...aim(a,0,89).toArray());const hl=new T.LineLoop(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(hz,3)),new T.LineBasicMaterial({color:0x8a9a78,depthTest:false}));hl.renderOrder=4;scene.add(hl);
 const mk=()=>{const g=new T.BufferGeometry,m=new T.Points(g,round());m.frustumCulled=false;m.renderOrder=5;scene.add(m);return m};const bod=mk(),sat=mk();
 const put=(m,a)=>{m.geometry.setAttribute('position',new T.Float32BufferAttribute(a.flatMap(x=>x.v.toArray()),3));m.geometry.setAttribute('s',new T.Float32BufferAttribute(a.map(x=>x.s*px),1));m.geometry.setAttribute('c',new T.Float32BufferAttribute(a.flatMap(x=>x.c),3))};
 const SZ={Sun:26,Moon:22,Venus:12,Jupiter:11,Mars:9,Saturn:9,Mercury:8,Uranus:5,Neptune:5,Pluto:3},CO={Sun:'#ffdf8f',Moon:'#f4f1e8',Venus:'#fff3cf',Jupiter:'#f3d7ae',Mars:'#ff9a66',Saturn:'#f1dca0',Mercury:'#d9cfc4',Uranus:'#9fe3e6',Neptune:'#7f9cff',Pluto:'#d8c0a8'};
 const C=h=>new T.Color(h).toArray();let yaw=0,pitch=25,W=1,H=1,last=0,items=[],lines=true,follow=false,q=null,rel=null,cal=0,decl=0,target=null,lock=false,sk=0;const cur=new T.Quaternion;
 const fixed=[...STARS.filter(x=>x.mag<2.6).map(o=>({o,v0:unit(o.ra,o.dec)})),...CONS.map(o=>({o,v0:unit(o.ra,o.dec),con:1})),...MESSIER.filter(o=>o.mag<6.5).map(o=>({o,v0:unit(o.ra,o.dec),dso:1}))];
 function update(loc,date){const m=A.Rotation_EQJ_HOR(A.MakeTime(date),new A.Observer(loc.lat,loc.lon,0)).rot; // rows: north, west, up
  dome.matrix.set(-m[0][1],-m[1][1],-m[2][1],0,m[0][2],m[1][2],m[2][2],0,-m[0][0],-m[1][0],-m[2][0],0,0,0,0,1);dome.matrixWorldNeedsUpdate=true;
  items=[];const b=[];for(const o of SKYBODIES){const l=look(o,loc,date);if(!l)continue;const v=aim(l.az,l.el,95);b.push({v,s:SZ[o.id],c:C(CO[o.id])});items.push({o,v,w:o.id==='Pluto'?0:6})}put(bod,b);
  for(const f of fixed)items.push({o:f.o,v:f.v0.clone().applyMatrix4(dome.matrix),w:f.con?1:f.dso?0:2.6-f.o.mag+1,con:f.con,dso:f.dso});
  sats(loc,date)}
 function sats(loc,date){const a=[];items=items.filter(i=>!i.sat);for(const s of hooks.sats()){const l=lookSat(s,loc,date);if(!l||l.el<-2)continue;const v=aim(l.az,l.el,92),iss=s.id===25544;a.push({v,s:iss?10:4,c:C(iss?'#ffb547':hooks.color(s))});items.push({o:s,v,sat:1,w:iss?9:.5})}put(sat,a)}
 const scr=v=>{const p=v.clone().project(cam);return p.z>1?null:[(p.x+1)/2*W,(1-p.y)/2*H]};
 const zee=new T.Vector3(0,0,1),q1=new T.Quaternion(-Math.SQRT1_2,0,0,Math.SQRT1_2);let iosOff=null;
 const turnTo=(a,e)=>{const or=(screen.orientation?.angle??window.orientation??0)*D;return new T.Quaternion().setFromEuler(new T.Euler(e.beta*D,a*D,-e.gamma*D,'YXZ')).multiply(q1).multiply(new T.Quaternion().setFromAxisAngle(zee,-or))};
 // Two kinds of signal: "absolute" knows where north is (needs a compass), plain only knows how the device turns (gyro).
 let nAbs=0,nRel=0,mode=null;
 function sensor(e){if(e.alpha==null||e.beta==null)return;let a=e.alpha;const abs=e.type==='deviceorientationabsolute'||e.absolute||e.webkitCompassHeading!=null;
  if(e.webkitCompassHeading!=null){const o=(360-e.webkitCompassHeading-e.alpha+720)%360;if(iosOff==null)iosOff=o;else if(Math.abs(e.beta)<50)iosOff+=(((o-iosOff+540)%360)-180)*.05;a+=iosOff}
  if(abs){nAbs++;if(mode!=='gyro')q=turnTo(a,e)}else{nRel++;rel=turnTo(a,e);if(mode==='gyro')q=rel}}
 const heading=k=>angles(new T.Vector3(0,0,-1).applyQuaternion(k)).az;
 async function start(loc){try{if(typeof DeviceOrientationEvent==='undefined')return 'none';if(DeviceOrientationEvent.requestPermission&&await DeviceOrientationEvent.requestPermission()!=='granted')return 'denied'}catch{return 'denied'}
  const from=heading(cam.quaternion);q=rel=null;iosOff=null;nAbs=nRel=0;mode=null;cal=0;addEventListener('deviceorientationabsolute',sensor);addEventListener('deviceorientation',sensor);
  for(let i=0;i<25&&nAbs<6;i++)await new Promise(r=>setTimeout(r,100));
  if(nAbs>=2&&!(nRel>12&&nAbs<4)){mode='compass';try{decl=geomag.model(new Date).point([loc.lat,loc.lon]).decl}catch{decl=0}} // compass north to true north
  else if(nRel){mode='gyro';q=rel;decl=0;cal=from-heading(rel)} // no compass: start from wherever the view was facing
  else{stop();return 'none'}
  cur.copy(q);follow=true;return mode==='gyro'?'gyro':'ok'}
 function stop(){if(follow){const a=angles(new T.Vector3(0,0,-1).applyQuaternion(cam.quaternion));yaw=a.az;pitch=a.el}follow=false;removeEventListener('deviceorientationabsolute',sensor);removeEventListener('deviceorientation',sensor)}
 function frame(loc,date,rate){if(!loc){labels(host,[]);R.render(scene,cam);return null}
  if(+date!==last){const step=Math.abs(+date-last);if(step>(rate>1?0:1000)||!items.length){update(loc,date);last=+date}}
  if(lock&&target&&!follow){const l=hooks.target(target.o);if(l){yaw=l.az;pitch=Math.max(-60,Math.min(89,l.el))}}
  if(follow&&q){cur.slerp(q,.18);cam.quaternion.copy(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-(decl+cal)*D)).multiply(cur)}else cam.lookAt(aim(yaw,pitch));
  cam.updateMatrixWorld();scene.updateMatrixWorld();cl.visible=lines;bg.U.zoom.value=Math.pow(65/cam.fov,1.2);
  const mid=new T.Vector3(((sk.cx??W/2)/W)*2-1,1-((sk.cy??H/2)/H)*2,.5).unproject(cam).normalize();let best=null,bs=-1;const tol=cam.fov*.09;
  for(const i of items){const a=i.v.angleTo(mid)/D,lim=i.con?tol*2:tol;if(a>lim)continue;const s=(1-a/lim)*(i.con?.45:1)+Math.min(i.w,6)*.05;if(s>bs){bs=s;best=i}}
  const out=[];for(const i of items){if(i.v.y<-1&&!(target&&i.o.id===target.id))continue;const big=i.w>=4||i.o===best?.o||(i.con?lines:i.o.mag<(cam.fov<40?2.6:1.7));if(!big)continue;const s=scr(i.v);if(s)out.push({t:i.sat&&i.o.id===25544?'ISS':i.o.name,p:s,k:i.sat?'hot':i.con?'con':'',c:i.con,w:i.con?-1:i.w+(i===best?20:0)})}
  for(let a=0;a<360;a+=45){const s=scr(aim(a,0));if(s)out.push({t:['N','NE','E','SE','S','SW','W','NW'][a/45],p:[s[0],s[1]+18],k:'card',c:1,w:30})}
  const tv=target&&(target.v=hooks.target(target.o));let guide=null;if(tv){const v=aim(tv.az,tv.el),s=scr(v),inside=s&&s[0]>20&&s[0]<W-20&&s[1]>20&&s[1]<H-20;if(inside)out.push({t:target.o.name,p:s,k:'hot',w:40});
   const loc2=v.clone().applyMatrix4(cam.matrixWorldInverse);guide={name:target.o.name,el:tv.el,on:v.angleTo(mid)/D<4,turn:inside?null:Math.atan2(loc2.y,loc2.x)}}
  labels(host,out.sort((a,b)=>b.w-a.w));R.render(scene,cam);return {best,guide,view:angles(mid)}}
 return {cam,start,stop,frame,look,get follow(){return follow},set lines(v){lines=v},point(az,el){if(!follow){yaw=az;pitch=el}},find(o){target=o&&{o};lock=!!o},refresh(){last=0},
  drag(dx,dy){lock=false;const k=cam.fov/H;if(follow)cal-=dx*k;else{yaw=(yaw-dx*k/Math.max(.3,Math.cos(pitch*D))+360)%360;pitch=Math.max(-60,Math.min(89,pitch+dy*k))}},zoom(f){cam.fov=Math.max(12,Math.min(90,cam.fov*f));cam.updateProjectionMatrix()},
  pick(x,y){let b=30,r=null;for(const i of items){const s=scr(i.v);if(!s||i.v.y<-1)continue;const d=Math.hypot(s[0]-x,s[1]-y)+(i.con?8:0)-Math.min(i.w,6);if(d<b){b=d;r=i}}return r},
  size(w,h,ox,oy,cx,cy){W=w;H=h;sk={cx,cy};cam.aspect=w/h;cam.setViewOffset(w,h,ox,oy,w,h);cam.updateProjectionMatrix()}}}
