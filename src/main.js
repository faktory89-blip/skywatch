import * as T from 'three';
import * as A from 'astronomy-engine';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {GROUPS,loadGroup,loadLaunches,loadPaths,loadNasa,photos} from './data.js';
import {RE,makeSat,at,toScene,telemetry,sunDir,gstime,about,orbitType} from './sats.js';
import {$,el,rows,store,dir,far,light,labels} from './dom.js';
import {solarView,where,AU} from './solar.js';import {skyView,look,lookSat,SKYBODIES} from './sky.js';import {passes} from './passes.js';
import {SOLAR,PROBES,ROVERS,ALL,FILTERS} from './catalog.js';
import {backdrop,showStars} from './backdrop.js';import * as hud from './hud.js';
import DAY from '../assets/day.jpg';import NIGHT from '../assets/night.jpg';
const wide=()=>!hud.small(),ISS=25544;
/* clock */
let speed=1,base=Date.now(),wall=performance.now(),shifted=false;const now=()=>base+(performance.now()-wall)*speed;
let view='earth',loc=store.get('loc'),sel=null,launch=null,obj=null,launches=[],nasa=null;
/* renderer */
let R;try{R=new T.WebGLRenderer({canvas:$('#gl'),antialias:true})}catch{ // no 3D graphics: keep the lists, details and countdowns working
 const f=()=>{};R={domElement:$('#gl'),setPixelRatio:f,getPixelRatio:()=>1,setClearColor:f,setSize:f,render:f};
 $('#tags').before(el('p',{id:'no3d',textContent:'This browser can\u2019t draw the 3D view. The lists still work.'}))}
R.setPixelRatio(Math.min(devicePixelRatio,2));R.setClearColor(0x0a0f1a);
const scene=new T.Scene,cam=new T.PerspectiveCamera(40,1,.05,400),ctl=new OrbitControls(cam,R.domElement);
Object.assign(ctl,{enablePan:false,enableDamping:true,minDistance:1.35,maxDistance:23,rotateSpeed:.6});
const tex=u=>{const t=new T.TextureLoader().load(u);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t};
const earthU={day:{value:tex(DAY)},night:{value:tex(NIGHT)},sun:{value:new T.Vector3(1,0,0)}};
const earth=new T.Mesh(new T.SphereGeometry(1,96,64),new T.ShaderMaterial({uniforms:earthU,
 vertexShader:`varying vec2 u;varying vec3 n,p;void main(){u=uv;n=mat3(modelMatrix)*normal;p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
 fragmentShader:`uniform sampler2D day,night;uniform vec3 sun;varying vec2 u;varying vec3 n,p;void main(){vec3 N=normalize(n);float d=dot(N,sun),k=smoothstep(-.12,.16,d);
 vec3 a=texture2D(day,u).rgb,c=a*(.35+1.25*max(d,0.))*k+(texture2D(night,u).rgb*1.5+a*.05)*(1.-k);float rim=pow(1.-max(dot(N,normalize(cameraPosition-p)),0.),3.5);
 gl_FragColor=vec4(c+vec3(.16,.34,.62)*rim*(.15+.85*k),1.);
 #include <colorspace_fragment>
 }`}));scene.add(earth);
const stars=backdrop(R);stars.rotation.x=-Math.PI/2;scene.add(stars); // the actual sky behind the Earth
/* satellites: position + velocity go to the GPU, which glides them between updates */
const groups=GROUPS.map(g=>({...g,sats:null,busy:false}));let shown=[],stamp=0,pos=new Float32Array(0),vel=pos,ok=[];
const satU={dt:{value:0},px:{value:R.getPixelRatio()}},satGeo=new T.BufferGeometry;
const satPts=new T.Points(satGeo,new T.ShaderMaterial({uniforms:satU,transparent:true,depthWrite:false,
 vertexShader:`attribute vec3 vel;attribute vec3 col;attribute float size;uniform float dt,px;varying vec3 c;void main(){c=col;gl_Position=projectionMatrix*viewMatrix*vec4(position+vel*dt,1.);gl_PointSize=size*px;}`,
 fragmentShader:`varying vec3 c;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c,smoothstep(1.,.7,r));
 #include <colorspace_fragment>
 }`}));satPts.frustumCulled=false;satPts.renderOrder=2;scene.add(satPts);
const lineMat=new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.3}),orbits=new T.LineSegments(new T.BufferGeometry,lineMat);orbits.frustumCulled=false;scene.add(orbits);
const selLine=new T.LineLoop(new T.BufferGeometry,new T.LineBasicMaterial({color:0xffb547}));selLine.frustumCulled=false;selLine.visible=false;scene.add(selLine);
let orbitAt=0;const hex=s=>groups.find(g=>g.id===s.group).color,color=s=>new T.Color(hex(s));
function rebuild(){const seen=new Set;shown=[];for(const g of groups)if(g.on&&g.sats)for(const s of g.sats)if(!seen.has(s.id)){seen.add(s.id);shown.push(s)}
 shown.sort((a,b)=>(a.id===ISS)-(b.id===ISS)); // ISS drawn last, on top
 const n=shown.length;pos=new Float32Array(n*3);vel=new Float32Array(n*3);const col=new Float32Array(n*3),size=new Float32Array(n);
 shown.forEach((s,i)=>{color(s).toArray(col,i*3);size[i]=s.id===ISS?12:n>2000?3.5:6});
 satGeo.setAttribute('position',new T.BufferAttribute(pos,3));satGeo.setAttribute('vel',new T.BufferAttribute(vel,3));satGeo.setAttribute('col',new T.BufferAttribute(col,3));satGeo.setAttribute('size',new T.BufferAttribute(size,1));satGeo.setDrawRange(0,n);
 stamp=0;orbitAt=0;sky.refresh();renderList();if(hud.isOpen('pass'))renderPasses()}
function step(t){const d=new Date(t);ok=shown.map((s,i)=>{const r=at(s,d);if(!r){pos.fill(0,i*3,i*3+3);vel.fill(0,i*3,i*3+3);return false}toScene(r.position,pos,i*3);toScene(r.velocity,vel,i*3);return true});
 if(shown.length){satGeo.attributes.position.needsUpdate=satGeo.attributes.vel.needsUpdate=true}stamp=t}
function loop(s,t,n=160){const o=new Float32Array(n*3);for(let i=0;i<n;i++){const r=at(s,new Date(t+s.period*6e4*i/n));if(!r)return null;toScene(r.position,o,i*3)}return o}
function drawOrbits(t){orbitAt=t;const pts=[],cols=[],seen=new Set;
 for(const s of shown){const big=(groups.find(g=>g.id===s.group).sats||[]).length>400;if(big)continue;const k=`${s.inc.toFixed(1)}|${(s.rec.nodeo*57).toFixed(0)}|${s.period.toFixed(0)}`;if(seen.has(k))continue;seen.add(k); // docked craft share one line
  const l=loop(s,t,96);if(!l)continue;const c=color(s);for(let i=0;i<96;i++){const j=(i+1)%96;pts.push(l[i*3],l[i*3+1],l[i*3+2],l[j*3],l[j*3+1],l[j*3+2]);cols.push(c.r,c.g,c.b,c.r,c.g,c.b)}}
 orbits.geometry.dispose();orbits.geometry=new T.BufferGeometry;orbits.geometry.setAttribute('position',new T.Float32BufferAttribute(pts,3));orbits.geometry.setAttribute('color',new T.Float32BufferAttribute(cols,3));lineMat.opacity=shown.length>60?.13:.4;
 if(sel){const l=loop(sel,t,240);selLine.visible=!!l;if(l){selLine.geometry.dispose();selLine.geometry=new T.BufferGeometry;selLine.geometry.setAttribute('position',new T.BufferAttribute(l,3))}}else selLine.visible=false}
/* launch pads turn with the Earth */
const padGeo=new T.BufferGeometry,pads=new T.Points(padGeo,new T.PointsMaterial({color:0xff6b4a,size:9*R.getPixelRatio(),sizeAttenuation:false,map:(()=>{const c=el('canvas',{width:32,height:32}),x=c.getContext('2d');x.lineWidth=6;x.strokeStyle='#fff';x.strokeRect(6,6,20,20);return new T.CanvasTexture(c)})(),transparent:true,alphaTest:.3}));pads.frustumCulled=false;pads.visible=false;earth.add(pads);
const ground=(lat,lon,r=1.004)=>{const a=lat*Math.PI/180,o=lon*Math.PI/180;return new T.Vector3(Math.cos(a)*Math.cos(o)*r,Math.sin(a)*r,-Math.cos(a)*Math.sin(o)*r)};
/* you: a blue dot that turns with the Earth */
const meGeo=new T.BufferGeometry,me=new T.Points(meGeo,new T.PointsMaterial({size:20*R.getPixelRatio(),sizeAttenuation:false,map:(()=>{const c=el('canvas',{width:64,height:64}),x=c.getContext('2d'),o=(r,f)=>{x.beginPath();x.arc(32,32,r,0,7);x.fillStyle=f;x.fill()};o(31,'rgba(66,150,255,.35)');o(19,'#fff');o(14,'#2f86ff');const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t})(),transparent:true,depthWrite:false}));
me.frustumCulled=false;me.renderOrder=3;me.visible=false;earth.add(me);let showMe=true;
function placeMe(){me.visible=!!loc&&showMe;if(loc)meGeo.setAttribute('position',new T.Float32BufferAttribute(ground(loc.lat,loc.lon,1.006).toArray(),3))}
function flyMe(){if(!loc)return;if(view!=='earth'){clear();setView('earth',false)}earth.rotation.y=gstime(new Date(now()));earth.updateMatrixWorld();aimAt(earth.localToWorld(ground(loc.lat,loc.lon)));fly.d=2.3}
function renderMe(){const s=$('#me');if(!loc)return s.replaceChildren(locBox('Share your location to see yourself on the globe.'));
 const d=new Date(now()),iss=shown.find(x=>x.id===ISS),l=iss&&lookSat(iss,loc,d),up=shown.filter(x=>lookSat(x,loc,d)?.el>10).length;
 s.replaceChildren(rows({'You are at':`${Math.abs(loc.lat).toFixed(2)}° ${loc.lat<0?'S':'N'}, ${Math.abs(loc.lon).toFixed(2)}° ${loc.lon<0?'W':'E'}`,'Above you now':`${up.toLocaleString()} of ${shown.length.toLocaleString()} shown`,'Space station':l?inSky(l):''}),el('div',{className:'btns'},btn('Show me on the globe',flyMe,true),btn('Update location',()=>setLoc(null)),btn('When does the ISS pass?',()=>{passSat=ISS;hud.open('pass')})),el('p',{className:'note',textContent:'Your location stays on this device.'}))}
/* camera */
let fly=null;const aimAt=v=>{fly={to:v.clone().normalize(),d:Math.max(3.6,cam.position.length()>8?6:cam.position.length()),t:0}};
const at3=i=>new T.Vector3(pos[i*3]+vel[i*3]*satU.dt.value,pos[i*3+1]+vel[i*3+1]*satU.dt.value,pos[i*3+2]+vel[i*3+2]*satU.dt.value);
const ray=new T.Ray,ball=new T.Sphere(new T.Vector3,.995),hit=new T.Vector3;
function screen(v){ray.origin.copy(cam.position);ray.direction.copy(v).sub(cam.position).normalize();const h=ray.intersectSphere(ball,hit);if(h&&h.distanceTo(cam.position)<v.distanceTo(cam.position))return null;
 const p=v.clone().project(cam);return p.z>1?null:[(p.x+1)/2*innerWidth,(1-p.y)/2*innerHeight]}
/* the other two views */
const solar=solarView(R,$('#tags'),{now:()=>new Date(now()),paths:loadPaths,zoom(f,L){if(view==='space'&&f==='Earth'&&L<17*RE/AU){const p=solar.cam.position.clone().normalize(),q=A.RotateVector(A.Rotation_ECL_EQJ(),{x:p.x,y:-p.z,z:p.y,t:A.MakeTime(new Date)});setView('earth',false);cam.position.set(q.x,q.z,-q.y).setLength(Math.max(1.6,L*AU/RE))}}});
const sky=skyView(R,$('#tags'),{sats:()=>shown.length>2500?shown.filter(s=>s.group!=='starlink'):shown,color:hex,target:o=>where2(o)});
const where2=o=>loc&&(o.rec?lookSat(o,loc,new Date(now())):look(o,loc,new Date(now())));
function toSpace(){const p=cam.position,q=A.RotateVector(A.Rotation_EQJ_ECL(),{x:p.x,y:-p.z,z:p.y,t:A.MakeTime(new Date)}),L=p.length()*RE/AU;setView('space',false);solar.set('Earth',L,new T.Vector3(q.x,q.z,-q.y))}
const SPEEDS={earth:[[1,'Live'],[60,'60×'],[600,'600×']],space:[[1,'Live'],[86400,'Day/s'],[2629800,'Month/s']]};SPEEDS.sky=SPEEDS.earth;
function setSpeed(s,t){base=t??(s===1?Date.now():now());wall=performance.now();speed=s;shifted=t!=null;stamp=orbitAt=0;sky.refresh();timeUI()}
function timeUI(){$('#time').replaceChildren(...SPEEDS[view].map(([s,t])=>{const b=el('button',{textContent:t,onclick:()=>setSpeed(s)});b.setAttribute('aria-pressed',speed===s&&!shifted);return b}))}
function setView(v,move=true){if(view==='sky'&&v!=='sky')sky.stop();view=v;ctl.enabled=v==='earth';solar.ctl.enabled=v==='space';labels($('#tags'),[]);
 document.querySelectorAll('#views button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===v));$('#t-ctx').hidden=v==='earth';hud.setView(v,!!(sel||obj||launch));hud.title('ctx',v==='sky'?'My sky':'Solar system');$('#ring').hidden=v!=='sky'||!loc;$('#feed').hidden=v!=='earth';$('#facing').hidden=v!=='sky'||!loc;$('#aim').hidden=true;
 if(speed!==1&&!SPEEDS[v].some(x=>x[0]===speed))setSpeed(1);else if(v!=='sky'&&shifted)setSpeed(1);timeUI();resize();renderCtx();
 if(v==='sky')motion();if(move&&v==='space'&&!obj)solar.go('Sun',6.5);if(move&&v==='sky'&&!obj&&!sel){const m=loc&&SKYBODIES.map(o=>look(o,loc,new Date(now()))).filter(l=>l?.el>12)[0];if(m)sky.point(m.az,m.el);else sky.point(180,30)}}
document.querySelectorAll('#views button').forEach(b=>b.onclick=()=>{if(b.dataset.v!==view){clear();setView(b.dataset.v)}else if(view==='space')solar.go('Sun',6.5)});
function resize(){const w=innerWidth,h=innerHeight,clean=document.body.classList.contains('clean');R.setSize(w,h,false);cam.aspect=w/h;
 const ph=clean?0:hud.covered(),oy=ph/2;cam.setViewOffset(w,h,0,oy,w,h);cam.updateProjectionMatrix();solar.size(w,h,0,oy);sky.size(w,h,0,oy,w/2,h/2-oy);
 const s=document.documentElement.style;s.setProperty('--cx',w/2+'px');s.setProperty('--cy',h/2-oy+'px')}
addEventListener('resize',resize);
const clean=on=>{document.body.classList.toggle('clean',on);$('#show').hidden=!on;resize();(on?$('#show'):$('#hide')).focus({preventScroll:true})};
$('#hide').onclick=()=>clean(true);$('#show').onclick=()=>clean(false);addEventListener('keydown',e=>{if(e.key==='Escape')clean(!document.body.classList.contains('clean'))});
/* touch: taps pick things; in the sky view drags look around */
const ptr=new Map;let down,pinch=0;const C=R.domElement;
C.addEventListener('pointerdown',e=>{fly=null;if(view==='space')solar.stop();ptr.set(e.pointerId,[e.clientX,e.clientY]);down=ptr.size===1?[e.clientX,e.clientY]:null;pinch=0;if(view==='sky')C.setPointerCapture?.(e.pointerId)});
C.addEventListener('pointermove',e=>{const p=ptr.get(e.pointerId);if(!p||view!=='sky')return;const dx=e.clientX-p[0],dy=e.clientY-p[1];ptr.set(e.pointerId,[e.clientX,e.clientY]);
 if(ptr.size===2){const [a,b]=[...ptr.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch)sky.zoom(pinch/d);pinch=d}else if(ptr.size===1)sky.drag(dx,dy)});
C.addEventListener('pointercancel',e=>ptr.delete(e.pointerId));C.addEventListener('wheel',e=>{if(view==='sky'){e.preventDefault();sky.zoom(e.deltaY>0?1.08:.93)}else if(view==='space')solar.stop();else fly=null},{passive:false});
C.addEventListener('pointerup',e=>{ptr.delete(e.pointerId);if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>8)return;const x=e.clientX,y=e.clientY;
 if(view==='space'){const id=solar.pick(x,y);if(id)pickObj(ALL.find(o=>o.id===id));return}
 if(view==='sky'){const i=sky.pick(x,y);if(i)i.sat?pickSat(i.o,false):pickObj(i.o,false);return}
 let best=26,pick=null;const test=(v,f,bias=0)=>{const p=screen(v);if(!p)return;const d=Math.hypot(p[0]-x,p[1]-y)-bias;if(d<best){best=d;pick=f}};
 if(pads.visible)launches.forEach(l=>l.lat!=null&&test(earth.localToWorld(ground(l.lat,l.lon)),()=>pickLaunch(l),3));
 shown.forEach((s,i)=>ok[i]&&test(at3(i),()=>pickSat(s,false),s.id===ISS?6:0));pick&&pick()});
/* details */
const btn=(t,f,main)=>el('button',{className:'btn'+(main?' main':''),textContent:t,onclick:f});
function show(title,sub,...k){$('#detail').replaceChildren(el('p',{className:'sub',textContent:sub}),...k.filter(Boolean));hud.title('detail',title);if(!document.body.classList.contains('clean'))hud.open('detail')}
function clear(){sel=launch=obj=null;sky.find(null);hud.open('detail',false);orbitAt=0}
const km=n=>Math.round(n).toLocaleString()+' km',mi=n=>Math.round(n*.621371).toLocaleString()+' mi';
const live=t=>({Altitude:mi(t.alt)+' ('+km(t.alt)+')',Speed:Math.round(t.speed*2236.936).toLocaleString()+' mph','Over':`${Math.abs(t.lat).toFixed(1)}° ${t.lat<0?'S':'N'}, ${Math.abs(t.lon).toFixed(1)}° ${t.lon<0?'W':'E'}`});
const inSky=l=>!l?'':l.el<0?'Below the horizon':`${l.el>75?'Nearly overhead':Math.round(l.el)+'° up'}, ${dir(l.az)}`;
function gallery(q){const g=el('div',{className:'pics'}),w=el('div',{hidden:true},el('p',{className:'sub',textContent:'NASA photos'}),g);photos(q).then(p=>{if(p.length){w.hidden=false;g.append(...p.map(pic))}});return w}
const pic=x=>{const a=el('a',{href:x.l,target:'_blank',rel:'noopener'},el('img',{src:x.s,alt:x.t||'',loading:'lazy',referrerPolicy:'no-referrer'}));a.firstChild.onerror=()=>a.remove();return a};
function findSky(o){if(!loc){obj=o.rec?null:o;setView('sky',false);hud.open('ctx');return}setView('sky',false);const l=where2(o);if(l)sky.point(l.az,Math.max(-20,l.el));sky.find(o)}
function pickSat(s,move=true){launch=obj=null;sel=s;orbitAt=0;const t=telemetry(s,new Date(now()));if(!t)return show(s.name,'No current position. It may have re-entered.');
 const p=s.period,per=p<200?Math.round(p)+' minutes':(p/60).toFixed(1)+' hours';
 show(s.name,`${orbitType(t.alt)}, catalog number ${s.id}`,el('p',{textContent:about(s)}),el('div',{className:'btns'},view!=='sky'?btn('Find in my sky',()=>{findSky(s)}):btn('See on the globe',()=>{setView('earth',false);pickSat(s)}),p<200?btn('When can I see it?',()=>{passSat=s.id;hud.open('pass')}):null),
  rows({...live(t),'In your sky':loc?inSky(where2(s)):'','One lap':per,'Orbit tilt':s.inc.toFixed(1)+'°','Launched in':s.intl?.slice(0,4)||'Unknown'}));
 if(view==='sky')sky.find(s);if(move){if(view==='space')setView('earth',false);if(view==='earth'){const r=at(s,new Date(now())),o=[0,0,0];toScene(r.position,o,0);aimAt(new T.Vector3(...o))}else findSky(s)}}
const inSolar=o=>SOLAR.includes(o)||PROBES.includes(o)||ROVERS.includes(o),hasSky=o=>SKYBODIES.includes(o)||o.ra!=null;
function objLive(o){const d=new Date(now()),r={};if(PROBES.includes(o)||SOLAR.includes(o)){const e=where('Earth',d),p=where(o.id,d),k=p.distanceTo(e)*AU;if(o.id!=='Earth'){r['From Earth']=far(k);r['Light takes']=light(k)}if(o.id!=='Sun')r['From the Sun']=far(p.length()*AU);
  if(PROBES.includes(o))r.Speed=Math.round(Math.hypot(...o.s.slice(3))*AU/86400*2236.936).toLocaleString()+' mph'}
 if(o.id==='Moon'){const f=A.MoonPhase(d);r.Phase=['New moon','Waxing crescent','First quarter','Waxing gibbous','Full moon','Waning gibbous','Last quarter','Waning crescent'][Math.round(f/45)%8]+`, ${Math.round(A.Illumination('Moon',d).phase_fraction*100)}% lit`}
 if(loc&&hasSky(o))r['In your sky']=inSky(where2(o));return r}
function pickObj(o,move=true){sel=launch=null;obj=o;orbitAt=0;const f={...objLive(o),...o.f};if(o.mi)f['Total driven']=o.mi+' miles';if(o.sol)f['Days on Mars']=o.sol.toLocaleString()+' sols';
 const ph=nasa?.photos?.[o.id];
 show(o.name,o.kind,o.d&&el('p',{textContent:o.d}),el('div',{className:'btns'},inSolar(o)&&view!=='space'?btn('Fly there',()=>{setView('space',false);solar.go(o.id)}):null,hasSky(o)?btn(view==='sky'?'Guide me to it':'Find in my sky',()=>findSky(o)):null),rows(f),
  ph?.length?el('div',{},el('p',{className:'sub',textContent:`Newest photos from ${o.name}, sol ${ph[0].sol}`}),el('div',{className:'pics'},...ph.map(x=>pic({...x,t:x.cam})))):gallery(o.q||(o.kind==='Mars rover'?o.name+' rover':/planet|Star/i.test(o.kind)&&inSolar(o)?o.name+' planet':o.name+(o.kind==='Spacecraft'?' spacecraft':' moon'))));
 if(view==='sky')sky.find(o);if(move&&inSolar(o)&&view!=='sky'){if(view!=='space')setView('space',false);solar.go(o.id)}else if(move&&view==='sky'&&hasSky(o))findSky(o);else if(move&&view!=='sky'&&hasSky(o)&&loc)findSky(o)}
const when=l=>{const d=new Date(l.net);if(l.prec<=2)return (l.prec===2?'About ':'')+d.toLocaleString([],{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
 if(l.prec<=5)return d.toLocaleDateString([],{weekday:'short',month:'short',day:'numeric',timeZone:'UTC'})+', time not set';if(l.prec===6)return 'Week of '+d.toLocaleDateString([],{month:'short',day:'numeric',timeZone:'UTC'});return 'No earlier than '+d.toLocaleDateString([],{month:'short',year:'numeric',timeZone:'UTC'})};
const count=l=>{if(l.prec>2)return '';let s=Math.floor((new Date(l.net)-Date.now())/1e3);if(s<0)return s>-7200?'Launch time reached':'Past';const d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60);return l.prec===2||d?(d?d+'d ':'')+h+'h '+m+'m':`${h}h ${m}m ${s%60}s`};
function pickLaunch(l){sel=obj=null;launch=l;orbitAt=0;if(view!=='earth')setView('earth',false);pads.visible=true;show(l.mission||l.name,`${l.who}, ${l.rocket}`,el('p',{className:'cd',id:'cd',textContent:count(l)}),el('p',{textContent:l.desc}),rows({'Your time':when(l),Status:l.status,'Going to':l.orbit||'Not published','Launch pad':[l.pad,l.loc].filter(x=>x&&x!=='Unknown Pad').join(', ')}));
 if(l.lat!=null)aimAt(earth.localToWorld(ground(l.lat,l.lon)))}
/* where you are */
function setLoc(l){loc=l;store.set('loc',l);placeMe();if(hud.isOpen('me')){renderMe();if(l&&view==='earth')flyMe()}sky.refresh();$('#ring').hidden=view!=='sky'||!l;renderCtx();if(hud.isOpen('pass'))renderPasses();if(view==='sky')motion();if(obj&&view==='sky')findSky(obj)}
function locBox(why){const m=el('p',{className:'note'}),a=el('input',{placeholder:'Latitude',inputMode:'text'}),b=el('input',{placeholder:'Longitude',inputMode:'text'});a.setAttribute('aria-label','Latitude');b.setAttribute('aria-label','Longitude');
 return el('div',{},el('p',{textContent:why}),el('div',{className:'btns'},btn('Use my location',()=>{m.textContent='Finding you';if(!navigator.geolocation)return m.textContent='This browser can\u2019t share a location. Enter it below.';navigator.geolocation.getCurrentPosition(p=>setLoc({lat:+p.coords.latitude.toFixed(3),lon:+p.coords.longitude.toFixed(3)}),()=>m.textContent='Location is blocked. Allow it in your browser\u2019s site settings, or enter it below.',{timeout:15000})},true)),
  el('div',{className:'loc'},a,b,btn('Set',()=>{const x=parseFloat(a.value),y=parseFloat(b.value);if(Math.abs(x)<=90&&Math.abs(y)<=180)setLoc({lat:x,lon:y});else m.textContent='Enter numbers like 40.71 and -74.01.'})),m,el('p',{className:'note',textContent:'It stays on this device.'}))}
const locLine=()=>el('p',{className:'note'},`For ${Math.abs(loc.lat).toFixed(2)}° ${loc.lat<0?'S':'N'}, ${Math.abs(loc.lon).toFixed(2)}° ${loc.lon<0?'W':'E'}. `,el('button',{textContent:'Change',style:'color:var(--iss);text-decoration:underline',onclick:()=>setLoc(null)}));
/* panel section that belongs to the current view */
const MOTION={ok:'Following your device. If things look shifted, drag sideways to line them up.',gyro:'Following your device. It has no working compass, so drag sideways once to line the sky up with something you know, like the Moon.',
 none:'No motion signal is reaching this page, so drag the sky to look around. In Chrome, tap the icon left of the web address, open Permissions, allow Motion sensors, then tap the button again.',denied:'Motion access is blocked. Allow it in your browser\u2019s site settings, then tap the button again.',wait:'Checking for motion sensors',off:'Drag the sky to look around.'};let mo='off';
async function motion(tap){if(!loc||sky.follow)return;if(!tap&&(!matchMedia('(any-pointer:coarse)').matches||typeof DeviceOrientationEvent!=='undefined'&&DeviceOrientationEvent.requestPermission))return; // iPads only allow this after a tap
 mo='wait';renderCtx();mo=await sky.start(loc);if(view!=='sky')sky.stop();renderCtx()}
const check=(t,on,f)=>{const i=el('input',{type:'checkbox',checked:on,onchange:()=>f(i.checked)});return el('label',{className:'chk'},i,t)};
function renderCtx(){const c=$('#ctx');if(view==='earth')return;
 if(view==='space'){const g=(t,f)=>btn(t,()=>{clear();f()});return c.replaceChildren(el('div',{className:'btns',style:'margin:0'},g('Inner planets',()=>solar.go('Sun',6.5)),g('Outer planets',()=>solar.go('Sun',130)),g('Voyagers',()=>solar.go('Sun',1050)),g('Mars rovers',()=>{solar.go('perseverance')})),check('Enlarge planets',solar.big,v=>{solar.big=v;hud.setOff('big',!v)}),el('p',{className:'note',textContent:'Distances are real. Planets are drawn larger than life so you can see them; untick the box for true size. Tap one to fly to it.'}))}
 if(!loc)return c.replaceChildren(locBox('To show your sky, Skywatch needs to know where you are.'));
 const d=new Date(now()),up=SKYBODIES.filter(o=>o.id!=='Pluto').map(o=>[o,look(o,loc,d)]).filter(x=>x[1].el>3).sort((a,b)=>b[1].el-a[1].el);
 c.replaceChildren(el('div',{className:'btns',style:'margin:0'},btn(sky.follow?'Stop following':'Move with my device',()=>{if(sky.follow){sky.stop();mo='off';renderCtx()}else motion(true)},!sky.follow)),el('p',{textContent:MOTION[mo]}),
  el('h3',{textContent:'Up now'}),up.length?el('ul',{},...up.map(([o,l])=>el('li',{},el('button',{onclick:()=>pickObj(o)},el('span',{textContent:o.name}),el('small',{textContent:inSky(l)}))))):el('p',{textContent:'No planets are up right now.'}),locLine())}
/* passes */
let passSat=ISS,passJob=0;
function renderPasses(){const s=$('#pass');if(!loc)return s.replaceChildren(locBox('To work out when the space station passes over you, Skywatch needs to know where you are.'));
 const list=[...new Map([[ISS,'Space Station (ISS)'],[48274,'Tiangong station'],[20580,'Hubble telescope'],[passSat,'']].map(([id,n])=>[id,n||shown.find(x=>x.id===id)?.name||''])).entries()].filter(([id])=>shown.some(x=>x.id===id));
 const pick=el('select',{onchange:e=>{passSat=+e.target.value;renderPasses()}},...list.map(([id,n])=>el('option',{value:id,textContent:n,selected:id===passSat})));pick.setAttribute('aria-label','Satellite');const ul=el('ul'),note=el('p',{className:'note',textContent:'Working it out'});s.replaceChildren(pick,note,ul,locLine());
 const sat=shown.find(x=>x.id===passSat),job=++passJob;if(!sat)return note.textContent='Turn on its group in Satellites first.';
 setTimeout(()=>{if(job!==passJob)return;const p=passes(sat,loc,new Date);note.textContent=p.length?'Next 7 days. You can see it with just your eyes, as a bright steady dot.':'No visible passes in the next 7 days. That is normal, they come in runs. Check again in a few days.';
  if(passSat!==ISS&&p.length)note.textContent='Next 7 days, when it is sunlit and your sky is dark. Fainter ones may need binoculars.';
  const tm=t=>new Date(t).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
  ul.replaceChildren(...p.map(x=>el('li',{},el('button',{style:'display:block',onclick:()=>{setView('sky',false);sky.stop();mo='off';setSpeed(1,x.start.t);pickSat(sat,false);sky.find(sat);renderCtx()}},el('span',{className:'n',style:'display:flex;justify-content:space-between;font-weight:500'},el('span',{textContent:new Date(x.start.t).toLocaleDateString([],{weekday:'short',month:'short',day:'numeric'})+', '+tm(x.start.t)}),el('span',{className:'cd',textContent:x.max.el>=60?'High':x.max.el>=35?'Good':'Low'})),el('span',{className:'sub',textContent:`From ${dir(x.start.az)} to ${dir(x.end.az)}, up to ${Math.round(x.max.el)}°, ${Math.max(1,Math.round((x.end.t-x.start.t)/6e4))} min`})))))},30)}
/* lists */
function renderList(){const q=$('#q').value.trim().toLowerCase(),m=shown.filter(s=>!q||s.name.toLowerCase().includes(q)||String(s.id)===q).sort((a,b)=>(b.id===ISS)-(a.id===ISS)||a.name.localeCompare(b.name));
 $('#count').textContent=q?`${m.length.toLocaleString()} found`:`${shown.length.toLocaleString()} on the globe`+(m.length>80?', first 80 listed':'');if(q&&!m.length)$('#count').textContent='Nothing by that name in the groups you have on.';
 $('#list').replaceChildren(...m.slice(0,80).map(s=>el('li',{},el('button',{onclick:()=>pickSat(s)},el('span',{textContent:s.name}),el('small',{textContent:groups.find(g=>g.id===s.group).name})))))}
$('#q').oninput=renderList;
function renderExplore(){const q=$('#eq').value.trim().toLowerCase(),f=FILTERS[$('#ef').value],hit=o=>!q||o.name.toLowerCase().includes(q)||o.kind.toLowerCase().includes(q)||(o.d||'').toLowerCase().includes(q);
 const m=ALL.filter(o=>f(o)&&hit(o)).sort((a,b)=>q?b.name.toLowerCase().startsWith(q)-a.name.toLowerCase().startsWith(q):0),s=q&&$('#ef').value==='Everything'?shown.filter(x=>x.name.toLowerCase().includes(q)).slice(0,20):[];
 $('#ecount').textContent=`${(m.length+s.length).toLocaleString()} object${m.length+s.length===1?'':'s'}`+(m.length>80?', first 80 listed':'');
 const li=(n,k,g)=>el('li',{},el('button',{onclick:g},el('span',{textContent:n}),el('small',{textContent:k})));$('#elist').replaceChildren(...m.slice(0,80).map(o=>li(o.name,o.kind,()=>pickObj(o))),...s.map(x=>li(x.name,'Satellite',()=>pickSat(x))))}
$('#ef').append(...Object.keys(FILTERS).map(k=>el('option',{textContent:k})));$('#eq').oninput=$('#ef').onchange=renderExplore;
function renderLaunches(){const w=$('#who').value,l=launches.filter(x=>!w||x.who===w);$('#llist').replaceChildren(...l.map(x=>{const t=el('time',{textContent:count(x)});x.t=t;return el('li',{},el('button',{onclick:()=>pickLaunch(x)},el('span',{className:'n'},el('span',{textContent:x.mission||x.name}),t),el('span',{className:'sub',textContent:`${x.who}, ${x.loc}`}),el('br'),el('span',{className:'sub',textContent:when(x)})))}))}
$('#who').onchange=renderLaunches;
async function renderNasa(){const s=$('#nasa');if(s.childElementCount)return;s.append(el('p',{className:'note',textContent:'Loading from NASA'}));const n=nasa=await loadNasa(),k=[];
 k.push(el('h3',{textContent:'Live now'}),el('ul',{},...n.live.map(v=>{const li=el('li',{},el('button',{onclick:()=>{const f=li.querySelector('iframe');if(f)return f.remove();li.append(el('iframe',{src:`https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&playsinline=1`,allow:'autoplay; encrypted-media; picture-in-picture; fullscreen',title:v.title}))}},el('span',{textContent:v.title}),el('small',{textContent:'Play'})));return li})),el('p',{className:'note'},'Black or blue picture? The station is on the night side or out of contact. ',el('a',{href:'https://www.nasa.gov/live',target:'_blank',rel:'noopener',textContent:'NASA\u2019s schedule'})));
 const day=el('div',{},el('h3',{textContent:'Picture of the day'}),el('p',{className:'note',textContent:'Loading'}));k.push(day);n.today.then(a=>{if(!a)return day.lastChild.replaceWith(el('p',{className:'note'},'NASA\u2019s picture service isn\u2019t answering right now. ',el('a',{href:'https://apod.nasa.gov/',target:'_blank',rel:'noopener',textContent:'Open the page'})));const yt=a.type==='video';day.replaceChildren(el('h3',{textContent:'Picture of the day'}),a.type==='image'||a.thumb?el('a',{href:yt?a.url:'https://apod.nasa.gov/apod/ap'+a.date.slice(2).replaceAll('-','')+'.html',target:'_blank',rel:'noopener'},el('img',{className:'hero',src:yt?a.thumb:a.url,alt:a.title,loading:'lazy'})):el('p',{},el('a',{href:'https://apod.nasa.gov/',target:'_blank',rel:'noopener',textContent:'Watch today\u2019s video'})),el('p',{style:'font-weight:500',textContent:a.title}),el('p',{className:'sub',textContent:a.by?'Credit: '+a.by.trim():'NASA'}),el('p',{textContent:a.text}))});
 for(const r of ROVERS.filter(r=>r.live)){const p=n.photos?.[r.id];if(p?.length)k.push(el('h3',{textContent:`Newest from ${r.name}`}),el('p',{className:'sub',textContent:`Raw camera photos, Mars day ${p[0].sol.toLocaleString()}`}),el('div',{className:'pics'},...p.map(x=>pic({...x,t:x.cam}))))}
 const q=el('input',{type:'search',placeholder:'Search NASA\u2019s photo library'}),g=el('div',{className:'pics'}),m=el('p',{className:'note'});q.setAttribute('aria-label','Search NASA photos');q.onchange=async()=>{if(!q.value.trim())return;m.textContent='Searching';const p=await photos(q.value.trim());m.textContent=p.length?'':'Nothing found.';g.replaceChildren(...p.map(pic))};k.push(el('h3',{textContent:'Photo library'}),q,m,g);s.replaceChildren(...k)}
/* windows: choose what is on screen */
const WIN={ctx:'Controls',sat:'Satellites',pass:'Passes',launch:'Launches',explore:'Explore',nasa:'NASA',me:'My location',screen:'Screen'};
hud.add('detail','Details',$('#detail'),{closed:()=>clear()});for(const k in WIN)hud.add(k,WIN[k],$('#'+k));
$('#tools').append(...Object.entries(WIN).map(([k,t])=>el('button',{id:'t-'+k,textContent:t,onclick:()=>{hud.toggle(k);if(k==='me'&&hud.isOpen('me')&&view==='earth')flyMe()}})));$('#t-ctx').hidden=true;
const LAYERS={me:['My location',v=>{showMe=v;placeMe()}],clock:['Clock',v=>$('header').hidden=!v],time:['Time speed',v=>$('#time').hidden=!v],names:['Names',v=>$('#tags').style.display=v?'':'none'],orbits:['Orbit lines',v=>{orbits.visible=v;solar.lines=v}],stars:['Stars and Milky Way',v=>showStars(v)],lines:['Constellation lines',v=>sky.lines=v]};
$('#screen').append(el('p',{className:'note',textContent:'Choose what shows. Drag any window by its title, resize it from the corner.'}),...Object.entries(LAYERS).map(([k,[t,f]])=>{const on=!hud.off(k);f(on);return check(t,on,v=>{hud.setOff(k,!v);f(v)})}),el('div',{className:'btns'},btn('Reset layout',()=>hud.reset())));
solar.big=!hud.off('big');hud.floater($('header'),'clock');hud.floater($('#time'),'time');
function changed(k,on){for(const x in WIN)$('#t-'+x).setAttribute('aria-pressed',hud.isOpen(x));pads.visible=hud.isOpen('launch')||!!launch;if(on){if(k==='pass')renderPasses();if(k==='explore')renderExplore();if(k==='nasa')renderNasa();if(k==='me')renderMe();if(k==='ctx')renderCtx()}}
/* feeds */
const ago=t=>{const m=Math.round((Date.now()-t)/6e4);return m<2?'just now':m<90?m+' min ago':m<2880?Math.round(m/60)+' hours ago':Math.round(m/1440)+' days ago'};
function feed(){const g=groups.filter(g=>g.on&&g.sats),bad=groups.find(g=>g.fail),f=$('#feed'),saved=g.some(x=>x.from==='saved');if(bad&&!saved)return f.textContent=`Couldn’t load ${bad.name}. Tap it to try again.`;if(!g.length)return f.textContent=groups.some(x=>x.busy)?'Loading orbits':'Pick a group to show';
 const old=Math.min(...g.map(x=>x.at));f.textContent=saved?`Offline copy: stations only, orbits from ${ago(old)}`:'Orbits updated '+ago(old)}
async function turn(g,on){g.on=on;g.fail=false;if(on&&!g.sats){g.busy=true;chips();const d=await loadGroup(g.id);g.busy=false;if(d){g.sats=d.rows.map(r=>makeSat(r,g.id)).filter(Boolean);g.at=d.at;g.from=d.from}else{g.on=false;g.fail=true}}chips();rebuild();feed()}
function chips(){$('#groups').replaceChildren(...groups.map(g=>{const b=el('button',{onclick:()=>g.busy||turn(g,!g.on)},el('b'),g.name);b.style.setProperty('--c',g.color);b.setAttribute('aria-pressed',!!g.on);b.setAttribute('aria-busy',g.busy);return b}))}
async function getLaunches(){const d=await loadLaunches();launches=d.list.filter(l=>new Date(l.net)>Date.now()-72e5).sort((a,b)=>a.net<b.net?-1:1);
 const w=$('#who'),keep=w.value;w.replaceChildren(el('option',{value:'',textContent:'All agencies'}),...[...new Set(launches.map(l=>l.who))].sort().map(x=>el('option',{value:x,textContent:x})));w.value=keep;if(w.selectedIndex<0)w.value='';
 $('#lnote').textContent=launches.length?(d.from==='saved'?'Offline copy from ':'Updated ')+ago(d.at)+'. Launch times change often.':'No launches to show. Reconnect to load the schedule.';
 padGeo.setAttribute('position',new T.Float32BufferAttribute(launches.filter(l=>l.lat!=null).flatMap(l=>ground(l.lat,l.lon).toArray()),3));renderLaunches()}
/* draw */
function drawEarth(t,d){if(Math.abs(t-stamp)>(speed>1?3e4:2e3))step(t);satU.dt.value=(t-stamp)/1e3;if(Math.abs(t-orbitAt)>18e5)drawOrbits(t);
 earth.rotation.y=gstime(d);earthU.sun.value.set(...sunDir(d));
 if(fly){fly.t=Math.min(1,fly.t+.02);const L=cam.position.length(),q=new T.Quaternion().setFromUnitVectors(cam.position.clone().normalize(),fly.to),r=new T.Quaternion().slerp(q,.09);cam.position.applyQuaternion(r).setLength(L+(fly.d-L)*.09);if(cam.position.clone().normalize().distanceTo(fly.to)<.004||fly.t>=1)fly=null}
 ctl.update();scene.updateMatrixWorld();cam.updateMatrixWorld();if(cam.position.length()>20&&!fly)return toSpace();
 const o=[],i=shown.findIndex(s=>s.id===ISS),j=sel?shown.indexOf(sel):-1;if(j>=0&&sel.id!==ISS)o.push({t:sel.name,p:screen(at3(j))});if(i>=0&&ok[i])o.push({t:'ISS',p:screen(at3(i)),k:'hot'});
 if(launch&&launch.lat!=null)o.unshift({t:launch.pad==='Unknown Pad'?launch.loc.split(',')[0]:launch.pad||launch.loc,p:screen(earth.localToWorld(ground(launch.lat,launch.lon)))});
 if(me.visible)o.unshift({t:'You',p:screen(earth.localToWorld(ground(loc.lat,loc.lon,1.006))),k:'me'});
 labels($('#tags'),o);R.render(scene,cam)}
function drawSky(d){const s=sky.frame(loc,d,speed),a=$('#aim');if(!s)return a.hidden=true;const g=s.guide,b=s.best;a.hidden=!g&&!b;$('#facing').textContent=`${dir(s.view.az)}, ${Math.round(s.view.el)}° ${s.view.el<0?'below':'up'}`.replace('-','');
 if(g&&!g.on){a.replaceChildren(g.turn==null?'':el('i',{style:`transform:rotate(${-g.turn}rad)`}),g.name,el('small',{textContent:g.el<0?'Below the horizon right now':g.turn==null?'On screen':'Follow the arrow'}))}
 else if(b){const n=b.o.id===ISS?'International Space Station':b.o.name;if(a.dataset.n!==n||g){a.dataset.n=n;a.replaceChildren(n,el('small',{textContent:b.sat?'Satellite':b.o.kind}))}return}a.dataset.n=''}
let sec=0,meAt=0;function frame(pt){requestAnimationFrame(frame);if($('#no3d')&&pt-sec<1000)return;const t=now(),d=new Date(t);
 if(!$('#no3d')){if(view==='earth')drawEarth(t,d);else if(view==='space')solar.frame(d,obj?.id);else drawSky(d)}
 if(pt-sec>(speed>1?200:1000)){sec=pt;$('#clock').textContent=view==='space'&&speed>1?d.toLocaleDateString([],{month:'short',day:'numeric',year:'numeric'}):d.toLocaleString([],{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit'})+(shifted?' (preview)':'');
  const set=o=>{for(const[k,v]of Object.entries(o)){const e=$('#d-'+k.toLowerCase().replace(/\W/g,''));if(e&&e.textContent!==v)e.textContent=v}};
  if(loc&&hud.isOpen('me')&&pt-meAt>1e4){meAt=pt;renderMe()}if(sel){const x=telemetry(sel,d);if(x)set({...live(x),'In your sky':loc?inSky(where2(sel)):''})}if(obj)set(objLive(obj));
  launches.forEach(l=>{if(l.t){const c=count(l);if(l.t.textContent!==c)l.t.textContent=c}});if(launch&&$('#cd'))$('#cd').textContent=count(launch)}}
/* start: open on you if we know where you are, otherwise on the ISS */
cam.position.set(0,2,wide()?4.6:7.4);chips();hud.start({layout(){resize();for(const x in WIN)$('#t-'+x).setAttribute('aria-pressed',hud.isOpen(x))},changed});timeUI();resize();requestAnimationFrame(frame);
let touched=false;addEventListener('pointerdown',()=>touched=true,{once:true,capture:true});
function openOnMe(){if(!loc||view!=='earth')return;earth.rotation.y=gstime(new Date(now()));earth.updateMatrixWorld();fly=null;cam.position.copy(earth.localToWorld(ground(loc.lat,loc.lon))).setLength(2.6)}
placeMe();openOnMe();
// if you have already allowed location, refresh it quietly; never ask on opening
navigator.permissions?.query({name:'geolocation'}).then(p=>{if(p.state==='granted')navigator.geolocation.getCurrentPosition(g=>{const l={lat:+g.coords.latitude.toFixed(3),lon:+g.coords.longitude.toFixed(3)};if(loc&&Math.hypot(l.lat-loc.lat,l.lon-loc.lon)<.05)return;setLoc(l);if(!touched)openOnMe()},()=>{},{timeout:15000,maximumAge:6e5})}).catch(()=>{});
Promise.all(groups.filter(g=>g.on).map(g=>turn(g,true))).then(()=>{const s=shown.find(x=>x.id===ISS),r=s&&at(s,new Date(now()));if(r&&view==='earth'&&!loc&&!touched){const o=[0,0,0];toScene(r.position,o,0);aimAt(new T.Vector3(...o));fly.d=wide()?4.6:7.4}});
getLaunches();setInterval(()=>{getLaunches();feed()},12e5);
loadNasa().then(n=>{nasa=n;for(const r of ROVERS){const x=n.rovers?.[r.id];if(x)Object.assign(r,x)}});
setInterval(()=>groups.forEach(async g=>{if(!g.sats||!g.on)return;const d=await loadGroup(g.id);if(d&&d.at!==g.at){const id=sel?.id;g.sats=d.rows.map(r=>makeSat(r,g.id)).filter(Boolean);g.at=d.at;g.from=d.from;rebuild();if(id)sel=shown.find(s=>s.id===id)||null;feed()}}),36e5);
if(location.hash==='#test')window.T_={get shown(){return shown},get ok(){return ok},at3,screen,telemetry,now,solar,sky,cam,look,lookSat,ALL,passes,setLoc,where,get view(){return view},get loc(){return loc}};
