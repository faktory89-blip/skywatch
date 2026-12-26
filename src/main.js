import * as T from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {GROUPS,loadGroup,loadLaunches} from './data.js';
import {RE,makeSat,at,toScene,telemetry,sunDir,gstime,about,orbitType} from './sats.js';
import STARS from './stars.json';import DAY from '../assets/day.jpg';import NIGHT from '../assets/night.jpg';
const $=s=>document.querySelector(s),el=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k);return e};
const wide=()=>innerWidth>=800,ISS=25544;
/* clock: simulated time runs at 1x, 60x or 600x */
let speed=1,base=Date.now(),wall=performance.now();const now=()=>base+(performance.now()-wall)*speed;
/* scene */
let R;try{R=new T.WebGLRenderer({canvas:$('#gl'),antialias:true})}catch{ // no 3D graphics: keep the lists, details and countdowns working
 const f=()=>{};R={domElement:$('#gl'),setPixelRatio:f,getPixelRatio:()=>1,setClearColor:f,setSize:f,render:f};
 $('#tags').before(el('p',{id:'no3d',textContent:'This browser can\u2019t draw the 3D globe. The satellite and launch lists still work.'}))}
R.setPixelRatio(Math.min(devicePixelRatio,2));R.setClearColor(0x0a0f1a);
const scene=new T.Scene,cam=new T.PerspectiveCamera(40,1,.05,400),ctl=new OrbitControls(cam,R.domElement);
Object.assign(ctl,{enablePan:false,enableDamping:true,minDistance:1.35,maxDistance:18,rotateSpeed:.6});
const tex=u=>{const t=new T.TextureLoader().load(u);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t};
const earthU={day:{value:tex(DAY)},night:{value:tex(NIGHT)},sun:{value:new T.Vector3(1,0,0)}};
const earth=new T.Mesh(new T.SphereGeometry(1,96,64),new T.ShaderMaterial({uniforms:earthU,
 vertexShader:`varying vec2 u;varying vec3 n,p;void main(){u=uv;n=mat3(modelMatrix)*normal;p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
 fragmentShader:`uniform sampler2D day,night;uniform vec3 sun;varying vec2 u;varying vec3 n,p;void main(){vec3 N=normalize(n);float d=dot(N,sun),k=smoothstep(-.12,.16,d);
 vec3 a=texture2D(day,u).rgb,c=a*(.35+1.25*max(d,0.))*k+(texture2D(night,u).rgb*1.5+a*.05)*(1.-k);float rim=pow(1.-max(dot(N,normalize(cameraPosition-p)),0.),3.5);
 gl_FragColor=vec4(c+vec3(.16,.34,.62)*rim*(.15+.85*k),1.);
 #include <colorspace_fragment>
 }`}));scene.add(earth);
{ // real star positions, so the backdrop is the actual sky
 const n=STARS.length/3,p=new Float32Array(n*3),c=new Float32Array(n*3);
 for(let i=0;i<n;i++){const a=STARS[i*3]*Math.PI/180,d=STARS[i*3+1]*Math.PI/180,m=STARS[i*3+2],b=Math.min(1,.95-m*.13);
  toScene({x:Math.cos(d)*Math.cos(a),y:Math.cos(d)*Math.sin(a),z:Math.sin(d)},p,i*3,150);c.fill(b,i*3,i*3+3)}
 const g=new T.BufferGeometry;g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('color',new T.BufferAttribute(c,3));
 scene.add(new T.Points(g,new T.PointsMaterial({size:1.7,sizeAttenuation:false,vertexColors:true})))}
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
let sel=null,launch=null,launches=[],orbitAt=0;
const color=s=>new T.Color(groups.find(g=>g.id===s.group).color);
function rebuild(){const seen=new Set;shown=[];for(const g of groups)if(g.on&&g.sats)for(const s of g.sats)if(!seen.has(s.id)){seen.add(s.id);shown.push(s)}
 shown.sort((a,b)=>(a.id===ISS)-(b.id===ISS)); // ISS drawn last, on top
 const n=shown.length;pos=new Float32Array(n*3);vel=new Float32Array(n*3);const col=new Float32Array(n*3),size=new Float32Array(n);
 shown.forEach((s,i)=>{color(s).toArray(col,i*3);size[i]=s.id===ISS?12:n>2000?3.5:6});
 satGeo.setAttribute('position',new T.BufferAttribute(pos,3));satGeo.setAttribute('vel',new T.BufferAttribute(vel,3));satGeo.setAttribute('col',new T.BufferAttribute(col,3));satGeo.setAttribute('size',new T.BufferAttribute(size,1));satGeo.setDrawRange(0,n);
 stamp=0;orbitAt=0;renderList()}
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
/* camera */
let fly=null;const aim=v=>{fly={to:v.clone().normalize(),d:Math.max(3.6,cam.position.length()>8?6:cam.position.length()),t:0}};
R.domElement.addEventListener('pointerdown',()=>fly=null);
function resize(){const w=innerWidth,h=innerHeight;R.setSize(w,h,false);cam.aspect=w/h;const min=$('#panel').classList.contains('min');
 if(wide())cam.setViewOffset(w,h,190,0,w,h);else cam.setViewOffset(w,h,0,min?20:h*.2,w,h);cam.updateProjectionMatrix()}
addEventListener('resize',resize);
const at3=i=>new T.Vector3(pos[i*3]+vel[i*3]*satU.dt.value,pos[i*3+1]+vel[i*3+1]*satU.dt.value,pos[i*3+2]+vel[i*3+2]*satU.dt.value);
const ray=new T.Ray,ball=new T.Sphere(new T.Vector3,.995),hit=new T.Vector3;
function screen(v){ray.origin.copy(cam.position);ray.direction.copy(v).sub(cam.position).normalize();const h=ray.intersectSphere(ball,hit);if(h&&h.distanceTo(cam.position)<v.distanceTo(cam.position))return null;
 const p=v.clone().project(cam);return p.z>1?null:[(p.x+1)/2*innerWidth,(1-p.y)/2*innerHeight]}
let down;R.domElement.addEventListener('pointerdown',e=>down=[e.clientX,e.clientY]);
R.domElement.addEventListener('pointerup',e=>{if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>8)return;let best=26,pick=null;
 const test=(v,f,bias=0)=>{const p=screen(v);if(!p)return;const d=Math.hypot(p[0]-e.clientX,p[1]-e.clientY)-bias;if(d<best){best=d;pick=f}};
 if(pads.visible)launches.forEach(l=>l.lat!=null&&test(earth.localToWorld(ground(l.lat,l.lon)),()=>pickLaunch(l),3));
 shown.forEach((s,i)=>ok[i]&&test(at3(i),()=>pickSat(s,false),s.id===ISS?6:0));pick&&pick()});
/* panel */
const rows=o=>el('dl',{},...Object.entries(o).map(([k,v])=>el('div',{},el('dt',{textContent:k}),el('dd',{textContent:v,id:'d-'+k.toLowerCase().replace(/\W/g,'')}))));
function head(title,sub){const x=el('button',{className:'x',textContent:'Close',onclick:clear});return [el('div',{className:'top'},el('h2',{textContent:title}),x),el('p',{className:'sub',textContent:sub})]}
function openPanel(){const p=$('#panel');if(p.classList.contains('min'))$('#grip').click();p.scrollTop=0}
function clear(){sel=launch=null;$('#detail').hidden=true;orbitAt=0}
const km=n=>Math.round(n).toLocaleString()+' km',mi=n=>Math.round(n*.621371).toLocaleString()+' mi';
const live=t=>({Altitude:mi(t.alt)+' ('+km(t.alt)+')',Speed:Math.round(t.speed*2236.936).toLocaleString()+' mph','Over':`${Math.abs(t.lat).toFixed(1)}° ${t.lat<0?'S':'N'}, ${Math.abs(t.lon).toFixed(1)}° ${t.lon<0?'W':'E'}`});
function pickSat(s,move=true){launch=null;sel=s;orbitAt=0;const t=telemetry(s,new Date(now())),D=$('#detail');if(!t){D.replaceChildren(...head(s.name,'No current position. It may have re-entered.'));D.hidden=false;return}
 const p=s.period,per=p<200?Math.round(p)+' minutes':(p/60).toFixed(1)+' hours',yr=s.intl?.slice(0,4);
 D.replaceChildren(...head(s.name,`${orbitType(t.alt)}, catalog number ${s.id}`),el('p',{textContent:about(s)}),rows({...live(t),'One lap':per,'Orbit tilt':s.inc.toFixed(1)+'°','Launched in':yr||'Unknown'}));D.hidden=false;openPanel();
 if(move){const r=at(s,new Date(now())),o=[0,0,0];toScene(r.position,o,0);aim(new T.Vector3(...o))}}
const TZ=Intl.DateTimeFormat().resolvedOptions().timeZone;
const when=l=>{const d=new Date(l.net);if(l.prec<=2)return (l.prec===2?'About ':'')+d.toLocaleString([],{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
 if(l.prec<=5)return d.toLocaleDateString([],{weekday:'short',month:'short',day:'numeric',timeZone:'UTC'})+', time not set';if(l.prec===6)return 'Week of '+d.toLocaleDateString([],{month:'short',day:'numeric',timeZone:'UTC'});return 'No earlier than '+d.toLocaleDateString([],{month:'short',year:'numeric',timeZone:'UTC'})};
const count=l=>{if(l.prec>2)return '';let s=Math.floor((new Date(l.net)-Date.now())/1e3);if(s<0)return s>-7200?'Launch time reached':'Past';const d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60);return l.prec===2||d?(d?d+'d ':'')+h+'h '+m+'m':`${h}h ${m}m ${s%60}s`};
function pickLaunch(l){sel=null;launch=l;orbitAt=0;const D=$('#detail');D.replaceChildren(...head(l.mission||l.name,`${l.who}, ${l.rocket}`),el('p',{className:'cd',id:'cd',textContent:count(l)}),el('p',{textContent:l.desc}),rows({'Your time':when(l),Status:l.status,'Going to':l.orbit||'Not published','Launch pad':[l.pad,l.loc].filter(x=>x&&x!=='Unknown Pad').join(', ')}));D.hidden=false;openPanel();
 if(l.lat!=null)aim(earth.localToWorld(ground(l.lat,l.lon)))}
function renderList(){const q=$('#q').value.trim().toLowerCase(),m=shown.filter(s=>!q||s.name.toLowerCase().includes(q)||String(s.id)===q).sort((a,b)=>(b.id===ISS)-(a.id===ISS)||a.name.localeCompare(b.name));
 $('#count').textContent=q?`${m.length.toLocaleString()} found`:`${shown.length.toLocaleString()} on the globe`+(m.length>80?', first 80 listed':'');if(q&&!m.length)$('#count').textContent='Nothing by that name in the groups you have on.';
 $('#list').replaceChildren(...m.slice(0,80).map(s=>el('li',{},el('button',{onclick:()=>pickSat(s)},el('span',{textContent:s.name}),el('small',{textContent:groups.find(g=>g.id===s.group).name})))))}
$('#q').oninput=renderList;
function renderLaunches(){const w=$('#who').value,l=launches.filter(x=>!w||x.who===w);$('#llist').replaceChildren(...l.map(x=>{const t=el('time',{textContent:count(x)});x.t=t;return el('li',{},el('button',{onclick:()=>pickLaunch(x)},el('span',{className:'n'},el('span',{textContent:x.mission||x.name}),t),el('span',{className:'sub',textContent:`${x.who}, ${x.loc}`}),el('br'),el('span',{className:'sub',textContent:when(x)})))}))}
$('#who').onchange=renderLaunches;
function tab(k){for(const x of ['sat','launch']){$('#'+x).hidden=x!==k;$('#t-'+x).setAttribute('aria-selected',x===k)}pads.visible=k==='launch';clear();openPanel()}
$('#t-sat').onclick=()=>tab('sat');$('#t-launch').onclick=()=>tab('launch');
$('#grip').onclick=()=>{const m=$('#panel').classList.toggle('min');$('#grip').setAttribute('aria-expanded',!m);$('#grip').setAttribute('aria-label',m?'Show panel':'Hide panel');resize()};
document.querySelectorAll('#time button').forEach(b=>b.onclick=()=>{const s=+b.dataset.s;base=s===1?Date.now():now();wall=performance.now();speed=s;stamp=orbitAt=0;document.querySelectorAll('#time button').forEach(x=>x.setAttribute('aria-pressed',x===b))});
/* feeds */
const ago=t=>{const m=Math.round((Date.now()-t)/6e4);return m<2?'just now':m<90?m+' min ago':m<2880?Math.round(m/60)+' hours ago':Math.round(m/1440)+' days ago'};
function feed(){const g=groups.filter(g=>g.on&&g.sats),bad=groups.find(g=>g.fail),f=$('#feed');const saved=g.some(x=>x.from==='saved');if(bad&&!saved)return f.textContent=`Couldn’t load ${bad.name}. Tap it to try again.`;if(!g.length)return f.textContent=groups.some(x=>x.busy)?'Loading orbits':'Pick a group to show';
 const old=Math.min(...g.map(x=>x.at));f.textContent=saved?`Offline copy: stations only, orbits from ${ago(old)}`:'Orbits updated '+ago(old)}
async function turn(g,on){g.on=on;g.fail=false;if(on&&!g.sats){g.busy=true;chips();const d=await loadGroup(g.id);g.busy=false;if(d){g.sats=d.rows.map(r=>makeSat(r,g.id)).filter(Boolean);g.at=d.at;g.from=d.from}else{g.on=false;g.fail=true}}chips();rebuild();feed()}
function chips(){$('#groups').replaceChildren(...groups.map(g=>{const b=el('button',{onclick:()=>g.busy||turn(g,!g.on)},el('b'),g.name);b.style.setProperty('--c',g.color);b.setAttribute('aria-pressed',!!g.on);b.setAttribute('aria-busy',g.busy);return b}))}
async function getLaunches(){const d=await loadLaunches();launches=d.list.filter(l=>new Date(l.net)>Date.now()-72e5).sort((a,b)=>a.net<b.net?-1:1);
 const w=$('#who'),keep=w.value;w.replaceChildren(el('option',{value:'',textContent:'All agencies'}),...[...new Set(launches.map(l=>l.who))].sort().map(x=>el('option',{value:x,textContent:x})));w.value=keep;if(w.selectedIndex<0)w.value='';
 $('#lnote').textContent=launches.length?(d.from==='saved'?'Offline copy from ':'Updated ')+ago(d.at)+'. Launch times change often.':'No launches to show. Reconnect to load the schedule.';
 padGeo.setAttribute('position',new T.Float32BufferAttribute(launches.filter(l=>l.lat!=null).flatMap(l=>ground(l.lat,l.lon).toArray()),3));renderLaunches()}
/* labels + loop */
const tag=el('span',{textContent:'ISS'}),tag2=el('span');tag.style.color='var(--iss)';$('#tags').append(tag,tag2);
const put=(t,v)=>{const p=v&&screen(v);t.hidden=!p||!!$('#no3d');if(p)t.style.transform=`translate(${p[0]+11}px,${p[1]-11}px)`};
let sec=0;function frame(pt){const t=now(),d=new Date(t);if(Math.abs(t-stamp)>(speed>1?3e4:2e3))step(t);satU.dt.value=(t-stamp)/1e3;if(Math.abs(t-orbitAt)>18e5)drawOrbits(t);
 earth.rotation.y=gstime(d);earthU.sun.value.set(...sunDir(d));
 if(fly){fly.t=Math.min(1,fly.t+.02);const L=cam.position.length(),q=new T.Quaternion().setFromUnitVectors(cam.position.clone().normalize(),fly.to),r=new T.Quaternion().slerp(q,.09);cam.position.applyQuaternion(r).setLength(L+(fly.d-L)*.09);if(cam.position.clone().normalize().distanceTo(fly.to)<.004||fly.t>=1)fly=null}
 ctl.update();scene.updateMatrixWorld();cam.updateMatrixWorld();
 const i=shown.findIndex(s=>s.id===ISS),j=sel?shown.indexOf(sel):-1;put(tag,i>=0&&ok[i]?at3(i):null);
 if(j>=0&&sel.id!==ISS){tag2.textContent=sel.name;put(tag2,at3(j))}else if(launch&&launch.lat!=null){tag2.textContent=launch.pad==='Unknown Pad'?launch.loc.split(',')[0]:launch.pad||launch.loc;put(tag2,earth.localToWorld(ground(launch.lat,launch.lon)))}else tag2.hidden=true;
 R.render(scene,cam);
 if(pt-sec>(speed>1?200:1000)){sec=pt;$('#clock').textContent=d.toLocaleString([],{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit'});
  if(sel){const x=telemetry(sel,d);if(x)for(const[k,v]of Object.entries(live(x))){const e=$('#d-'+k.toLowerCase());if(e)e.textContent=v}}
  launches.forEach(l=>{if(l.t){const c=count(l);if(l.t.textContent!==c)l.t.textContent=c}});if(launch&&$('#cd'))$('#cd').textContent=count(launch)}
 requestAnimationFrame(frame)}
/* start: open on the ISS */
cam.position.set(0,2,wide()?4.6:7.4);chips();resize();requestAnimationFrame(frame);
Promise.all(groups.filter(g=>g.on).map(g=>turn(g,true))).then(()=>{const s=shown.find(x=>x.id===ISS),r=s&&at(s,new Date(now()));if(r){const o=[0,0,0];toScene(r.position,o,0);aim(new T.Vector3(...o));fly.d=wide()?4.6:7.4}});
getLaunches();setInterval(()=>{getLaunches();feed()},12e5);
setInterval(()=>groups.forEach(async g=>{if(!g.sats||!g.on)return;const d=await loadGroup(g.id);if(d&&d.at!==g.at){const id=sel?.id;g.sats=d.rows.map(r=>makeSat(r,g.id)).filter(Boolean);g.at=d.at;g.from=d.from;rebuild();if(id)sel=shown.find(s=>s.id===id)||null;feed()}}),36e5);
if(location.hash==='#test')window.T_={get shown(){return shown},get ok(){return ok},at3,screen,launches:()=>launches,telemetry,now};
