// The solar system at true scale, in astronomical units. Everything is drawn relative to
// whatever you are focused on, which keeps small worlds steady when the camera is close.
import * as T from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import * as A from 'astronomy-engine';
import {SOLAR,PROBES,ROVERS,T0} from './catalog.js';
import {labels} from './dom.js';import {backdrop} from './backdrop.js';
import sun from '../assets/planets/sun.webp';import mercury from '../assets/planets/mercury.webp';import venus from '../assets/planets/venus.webp';import mars from '../assets/planets/mars.webp';import jupiter from '../assets/planets/jupiter.webp';import saturn from '../assets/planets/saturn.webp';import uranus from '../assets/planets/uranus.webp';import neptune from '../assets/planets/neptune.webp';import pluto from '../assets/planets/pluto.webp';import moon from '../assets/planets/moon.webp';import io from '../assets/planets/io.webp';import europa from '../assets/planets/europa.webp';import ganymede from '../assets/planets/ganymede.webp';import callisto from '../assets/planets/callisto.webp';import ring from '../assets/planets/ring.webp';import DAY from '../assets/day.jpg';
const TEX={Sun:sun,Mercury:mercury,Venus:venus,Earth:DAY,Moon:moon,Mars:mars,Jupiter:jupiter,Saturn:saturn,Uranus:uranus,Neptune:neptune,Pluto:pluto,Io:io,Europa:europa,Ganymede:ganymede,Callisto:callisto};
const COL={Sun:0xffd98a,Mercury:0xb5aca2,Venus:0xf0d9a4,Earth:0x7fb6ff,Moon:0xcfcfcf,Mars:0xe58a5b,Jupiter:0xe2c5a0,Saturn:0xecd7a0,Uranus:0x9fe3e6,Neptune:0x7f9cff,Pluto:0xd8c0a8,Io:0xe8d36a,Europa:0xd9cdb8,Ganymede:0xa9a196,Callisto:0x8d867c};
// a thin glow on worlds with real atmospheres
const RIM={Earth:0x3f7fd8,Venus:0x8a6a35,Mars:0x7a4a30,Jupiter:0x5a4632,Saturn:0x5c4c30,Uranus:0x3f9aa3,Neptune:0x3a5cc8};
// how big each one is drawn when enlarged, in pixels
const SHOW={Sun:30,Jupiter:27,Saturn:21,Uranus:17,Neptune:17,Earth:16,Venus:15,Mars:13,Mercury:11,Pluto:8};
export const AU=149597870.7;
const YEAR={Mercury:88,Venus:224.7,Earth:365.26,Mars:687,Jupiter:4332.6,Saturn:10759,Uranus:30687,Neptune:60190,Pluto:90560};
const ecl=A.Rotation_EQJ_ECL();
export const toScene=v=>new T.Vector3(v.x,v.z,-v.y);
const eq=(v)=>toScene(A.RotateVector(ecl,v));
const moons=t=>{const j=A.JupiterMoons(t);return {Io:j.io,Europa:j.europa,Ganymede:j.ganymede,Callisto:j.callisto}};
// Sun-centered position of anything in the catalog, in scene axes
export function where(id,date){const t=A.MakeTime(date);const p=PROBES.find(x=>x.id===id);
 if(p){const d=t.tt+2451545-T0,[x,y,z,vx,vy,vz]=p.s,r=Math.hypot(x,y,z),g=-2.9591e-4/r**3*d*d/2;return new T.Vector3(x+vx*d+x*g,z+vz*d+z*g,-(y+vy*d+y*g))}
 if(id==='Sun')return new T.Vector3;if(id==='Moon')return eq(A.HelioVector('Earth',t)).add(eq(A.GeoMoon(t)));
 const m=['Io','Europa','Ganymede','Callisto'].includes(id);if(m)return eq(A.HelioVector('Jupiter',t)).add(eq(moons(t)[id]));return eq(A.HelioVector(id,t))}
export function solarView(R,host,hooks){
 const scene=new T.Scene,cam=new T.PerspectiveCamera(40,1,1e-6,3000),ctl=new OrbitControls(cam,R.domElement);
 Object.assign(ctl,{enablePan:false,enableDamping:true,enabled:false,rotateSpeed:.6,zoomSpeed:2.2,maxDistance:1600});
 const load=new T.TextureLoader,world=new T.Group,bodies={},sunU={value:new T.Vector3};let big=true,lines=true,started=false,focus='Earth',fly=null,pts=[],glow=null;const at={};
 const dotTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');x.fillStyle='#fff';x.arc(32,32,30,0,7);x.fill();return new T.CanvasTexture(c)})();
 const mat=(id)=>{const m=load.load(TEX[id]);m.colorSpace=T.SRGBColorSpace;m.anisotropy=8;m.wrapS=T.RepeatWrapping;if(id==='Sun')return new T.MeshBasicMaterial({map:m});
  return new T.ShaderMaterial({uniforms:{map:{value:m},sun:{value:new T.Vector3},amb:{value:.06},rim:{value:new T.Color(RIM[id]||0)}},vertexShader:`varying vec2 u;varying vec3 n,e;void main(){u=uv;n=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);e=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform sampler2D map;uniform vec3 sun,rim;uniform float amb;varying vec2 u;varying vec3 n,e;void main(){vec3 N=normalize(n);float d=dot(N,sun),k=smoothstep(-.06,.9,d);gl_FragColor=vec4(texture2D(map,u).rgb*(amb+1.15*k)+rim*pow(1.-max(dot(N,normalize(e)),0.),3.)*(.1+k),1.);
  #include <colorspace_fragment>
  }`})};
 function start(date){started=true;scene.add(world);const bg=backdrop(R),e=k=>eq({x:+(k===0),y:+(k===1),z:+(k===2),t:A.MakeTime(date)});bg.matrixAutoUpdate=false;bg.matrix.makeBasis(e(0),e(1),e(2));scene.add(bg);
  {const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d'),g=x.createRadialGradient(128,128,0,128,128,128);g.addColorStop(0,'rgba(255,236,190,1)');g.addColorStop(.16,'rgba(255,205,120,.6)');g.addColorStop(.4,'rgba(255,150,60,.14)');g.addColorStop(1,'rgba(255,120,40,0)');x.fillStyle=g;x.fillRect(0,0,256,256);glow=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c),blending:T.AdditiveBlending,depthWrite:false,transparent:true}));scene.add(glow)}const sphere=new T.SphereGeometry(1,64,48);
  for(const o of SOLAR){const m=new T.Mesh(sphere,mat(o.id)),dot=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([0,0,0],3)),new T.PointsMaterial({color:COL[o.id],size:(o.id==='Sun'?13:o.of?4:/Jup|Sat/.test(o.id)?9:7)*R.getPixelRatio(),sizeAttenuation:false,map:dotTex,transparent:true,alphaTest:.4}));
   m.scale.setScalar(o.r/AU);dot.frustumCulled=false;world.add(m,dot);bodies[o.id]={o,m,dot,r:o.r/AU};
   if(o.id==='Saturn'){const t=load.load(ring);t.colorSpace=T.SRGBColorSpace;const a=74500/58232,b=140220/58232,g=new T.RingGeometry(a,b,128,1),p=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<p.count;i++)uv.setXY(i,(Math.hypot(p.getX(i),p.getY(i))-a)/(b-a),.5);
    const k=new T.Mesh(g,new T.MeshBasicMaterial({map:t,transparent:true,side:T.DoubleSide,depthWrite:false}));k.rotation.x=-Math.PI/2;m.add(k)}
   if(o.id==='Mars'){const v=ROVERS.flatMap(q=>spot(q).multiplyScalar(1.004).toArray());m.add(new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(v,3)),new T.PointsMaterial({color:0xffb547,size:9*R.getPixelRatio(),sizeAttenuation:false,map:dotTex,transparent:true,alphaTest:.4})));m.children[0].name='rovers'}
   const Y=YEAR[o.id];if(Y){const n=240,v=[];for(let i=0;i<n;i++)v.push(...eq(A.HelioVector(o.id,new Date(+date+Y*864e5*i/n))).toArray());
    const l=new T.LineLoop(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(v,3)),new T.LineBasicMaterial({color:COL[o.id],transparent:true,opacity:.38}));l.frustumCulled=false;bodies[o.id].line=l;scene.add(l)}}
  for(const p of PROBES){const dot=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([0,0,0],3)),new T.PointsMaterial({color:0xffb547,size:8*R.getPixelRatio(),sizeAttenuation:false,map:dotTex,transparent:true,alphaTest:.4}));dot.frustumCulled=false;world.add(dot);bodies[p.id]={o:p,dot,r:2e-9}}
  hooks.paths().then(paths=>{for(const p of PROBES){const v=paths?.[p.id];if(!v)continue;const pts=v.flatMap(([x,y,z])=>[x,z,-y]);pts.push(...where(p.id,new Date).toArray());const l=new T.Line(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pts,3)),new T.LineBasicMaterial({color:0xffb547,transparent:true,opacity:.45}));l.frustumCulled=false;bodies[p.id].line=l;scene.add(l)}})}
 const spot=q=>{const a=q.lat*Math.PI/180,o=q.lon*Math.PI/180;return new T.Vector3(Math.cos(a)*Math.cos(o),Math.sin(a),-Math.cos(a)*Math.sin(o))};
 function turn(id,t){if(['Io','Europa','Ganymede','Callisto'].includes(id)){const x=at.Jupiter.clone().sub(at[id]).normalize(),z=x.clone().cross(new T.Vector3(0,1,0)).normalize();return new T.Matrix4().makeBasis(x,z.clone().cross(x),z)} // these keep one face toward Jupiter
  const x=A.RotationAxis(id,t),N=x.north,ra=x.ra*15*Math.PI/180,Q={x:-Math.sin(ra),y:Math.cos(ra),z:0,t};const w=x.spin*Math.PI/180,c=Math.cos(w),s=Math.sin(w),C={x:N.y*Q.z-N.z*Q.y,y:N.z*Q.x-N.x*Q.z,z:N.x*Q.y-N.y*Q.x};
  const X=new A.Vector(Q.x*c+C.x*s,Q.y*c+C.y*s,Q.z*c+C.z*s,t);const vx=eq(X).normalize(),vy=eq(N).normalize(),vz=vx.clone().cross(vy);return new T.Matrix4().makeBasis(vx,vy,vz)}
 const size=id=>bodies[id]?.r||2e-9;
 // how close to park next to something
 const fit=()=>H>W?1:.7,park=id=>PROBES.some(p=>p.id===id)?6:id==='Sun'?.04:size(id)*(id==='Saturn'?14:8)*fit();
 function go(id,dist){if(!started)start(hooks.now());fly={from:focus,to:id,t:0,d0:cam.position.length()||1,d1:dist||park(id),dir:null};
  if(dist&&id==='Sun')fly.dir=new T.Vector3(.25,.62,.74).normalize(); // overviews look in at an angle
  if(!dist&&id!=='Sun'&&bodies[id]?.m){const s=where(id,hooks.now()).negate().normalize(),side=new T.Vector3(0,1,0).cross(s);fly.dir=s.multiplyScalar(.8).add(side.multiplyScalar(.55)).add(new T.Vector3(0,.25,0)).normalize()}
  if(ROVERS.some(r=>r.id===id)){const r=ROVERS.find(x=>x.id===id);fly.to='Mars';fly.d1=size('Mars')*7*fit();fly.dir=spot(r).applyMatrix4(turn('Mars',A.MakeTime(hooks.now()))).normalize()}}
 function set(id,dist,dir){if(!started)start(hooks.now());focus=id;fly=null;cam.position.copy(dir).setLength(dist)}
 const v=new T.Vector3;let W=1,H=1;
 const scr=p=>{v.copy(p).project(cam);return v.z>1||v.z<-1?null:[(v.x+1)/2*W,(1-v.y)/2*H]};
 function hidden(p){for(const id of [focus,'Sun','Earth','Mars','Jupiter','Saturn','Moon']){const b=bodies[id];if(!b?.m)continue;if(!b.m.visible)continue;const c=b.m.position,d=p.clone().sub(cam.position),L=d.length();d.normalize();const s=c.clone().sub(cam.position).dot(d);if(s<=0||s>=L-b.dr*.2)continue;if(c.distanceTo(cam.position.clone().addScaledVector(d,s))<b.dr*.985)return true}return false}
 function frame(date,sel){if(!started)start(date);const t=A.MakeTime(date);for(const id in bodies)at[id]=where(id,date);
  let f=at[focus].clone();
  if(fly){fly.t=Math.min(1,fly.t+.014);const e=fly.t<.5?4*fly.t**3:1-(-2*fly.t+2)**3/2;const a=at[fly.from],b=at[fly.to],gap=a.distanceTo(b),peak=Math.max(fly.d0,fly.d1,gap*1.1);
   f=a.clone().lerp(b,T.MathUtils.smoothstep(e,.25,.75));const L=e<.5?T.MathUtils.lerp(Math.log(fly.d0),Math.log(peak),e*2):T.MathUtils.lerp(Math.log(peak),Math.log(fly.d1),e*2-1);
   const dir=cam.position.clone().normalize();if(fly.dir)dir.lerp(fly.dir,.05).normalize();cam.position.copy(dir.multiplyScalar(Math.exp(L)));if(fly.t>=1){focus=fly.to;fly=null}}
  ctl.minDistance=fly?1e-9:focus==='Earth'?1e-9:Math.max(size(focus)*1.35,1e-7);ctl.update();
  const L=cam.position.length();cam.near=Math.max(L*.004,1e-8);cam.far=L*50+900;cam.updateProjectionMatrix();cam.updateMatrixWorld();
  const tan=Math.tan(cam.fov*Math.PI/360);
  const px=(r,d)=>r/(d*tan)*H/2,fitS=Math.min(1.25,Math.min(W,H)/900+.45),K=Math.max(.75,Math.min(1.9,(40/L)**.24))*fitS,zf=Math.max(0,Math.min(1,(Math.log10(L)+2)/1.3)),mer=px(at.Mercury.length(),L);
  for(const id in bodies){const b=bodies[id],p=at[id].clone().sub(f),d=Math.max(1e-12,p.distanceTo(cam.position));if(b.m){const real=px(b.r,d);let want=0;b.show=true;
    if(b.o.of){const near=focus===b.o.of||focus===id||bodies[focus].o.of===b.o.of,g=px(at[b.o.of].distanceTo(at[id]),L);b.show=near&&g>14;want=Math.min(6,g*.12)}
    else if(big){want=(SHOW[id]||8)*K;if(id==='Sun')want=Math.min(want,Math.max(8,mer*.5));else{const g=px(at[id].length(),L);want=Math.min(want,g*.3);if(id!==focus&&zf>0&&g<16)b.show=false}if(id!==focus)want=2+(want-2)*zf;const mo={Earth:'Moon',Jupiter:'Io'}[id];if(mo){const g=px(at[id].distanceTo(at[mo]),L);if(g>14)want=Math.min(want,g*.4)}}
    b.px=Math.max(real,want);b.dr=b.r*b.px/real;b.m.scale.setScalar(b.dr);b.m.position.copy(p);b.m.visible=b.show&&b.px>1.5;b.dot.visible=b.show&&b.px<(id==='Sun'?6:3.4);
    if(b.m.visible){b.m.quaternion.setFromRotationMatrix(turn(id,t));const U=b.m.material.uniforms;if(U){U.sun.value.copy(at[id]).negate().normalize();U.amb.value=b.px>real*1.5?.2:.06}}
    if(id==='Sun'){glow.position.copy(p);glow.scale.setScalar(Math.max(b.dr,b.r)*9)}}else b.show=true;
   b.dot.position.copy(p);if(b.line){b.line.visible=lines&&!(b.px>60&&id===focus);b.line.position.copy(f).negate()}}
  const rv=bodies.Mars.m.children[0];rv.visible=bodies.Mars.px>40;scene.updateMatrixWorld();
  pts=[];const out=[];const order=Object.keys(bodies).sort((a,b)=>(b===sel)-(a===sel)||(b===focus)-(a===focus)||(!!bodies[a].o.of)-(!!bodies[b].o.of));
  if(rv.visible)for(const r of ROVERS){const p=spot(r).applyMatrix4(bodies.Mars.m.matrixWorld);if(hidden(p.clone()))continue;const s=scr(p);if(s){pts.push([r.id,s,0]);out.push({t:r.name,p:s,k:'hot'})}}
  for(const id of order){const b=bodies[id];if(!b.show)continue;const p=at[id].clone().sub(f);if(id!==focus&&hidden(p))continue;const s=scr(p);if(!s)continue;pts.push([id,s,b.px||0]);if((b.px||0)>H*.09)continue;const off=Math.max(0,(b.px||0)*.72);out.push({t:b.o.name,p:[s[0]+off,s[1]-off],k:b.m?'':'hot'})}
  labels(host,out);R.render(scene,cam);if(!fly)hooks.zoom(focus,L)}
 return {cam,ctl,go,set,frame,get focus(){return focus},get big(){return big},set big(v){big=v},set lines(v){lines=v},get flying(){return !!fly},stop(){fly=null},
  // small marks (rovers, dots) win over the big disc they sit on
  pick(x,y){for(const big of [false,true]){let best=big?30:24,id=null;for(const [i,s,px] of pts){if((px>8)!==big)continue;const d=Math.max(0,Math.hypot(s[0]-x,s[1]-y)-px*.9);if(d<best){best=d;id=i}}if(id)return id}return null},
  size(w,h,ox,oy){W=w;H=h;cam.aspect=w/h;cam.setViewOffset(w,h,ox,oy,w,h);cam.updateProjectionMatrix()},_at:at}}
