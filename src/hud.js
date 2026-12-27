// Floating windows: drag by the title, resize from the corner, collapse, close. Your layout is remembered.
import {$,el,store} from './dom.js';
const VER='hud1';let S=store.get(VER)||{pos:{},open:{},min:{},off:{}},view='earth',z=20,cb={},back=null;const W={};
const DEF={earth:['sat'],space:['ctx'],sky:['ctx']};
export const small=()=>innerWidth<700;
const save=()=>store.set(VER,S),opens=()=>S.open[view]??=[...DEF[view]];
export const isOpen=id=>opens().includes(id)&&!W[id]?.box.hidden;
const casc=['pass','launch','explore','nasa','me','screen'];
function place(id){const w=W[id],b=w.box;if(small()){b.style.cssText='z-index:'+(b.style.zIndex||20);return}const ow=Math.min(S.pos[id]?.w||w.w,innerWidth-24),i=casc.indexOf(id)+1;let {x,y,h}=S.pos[id]||{x:id==='detail'?innerWidth-ow-16:16+i*22,y:id==='detail'?72:118+i*30}; // details on the right, everything else on the left
 x=Math.max(8-ow+90,Math.min(x,innerWidth-90));y=Math.max(8,Math.min(y,innerHeight-60));b.style.left=x+'px';b.style.top=y+'px';b.style.width=ow+'px';b.style.height=!S.min[id]&&h?Math.min(h,innerHeight-y-8)+'px':'';b.style.maxHeight=innerHeight-y-76+'px'}
// drag anything by a handle; small movements still count as taps
export function drag(node,handle,done){let s=null;handle.style.touchAction='none';handle.addEventListener('pointerdown',e=>{if(e.button||e.target.closest('.nodrag'))return;const r=node.getBoundingClientRect();s={x:e.clientX,y:e.clientY,l:r.left,t:r.top,w:r.width,h:r.height,on:false,id:e.pointerId}});
 handle.addEventListener('pointermove',e=>{if(!s||e.pointerId!==s.id)return;const dx=e.clientX-s.x,dy=e.clientY-s.y;if(!s.on&&Math.hypot(dx,dy)<6)return;if(!s.on){s.on=true;document.body.classList.add('dragging');handle.setPointerCapture(e.pointerId)}done({...s,dx,dy},false)});
 const end=e=>{document.body.classList.remove('dragging');if(s?.on){done({...s,dx:e.clientX-s.x,dy:e.clientY-s.y},true);const eat=x=>{x.stopPropagation();x.preventDefault()};addEventListener('click',eat,{capture:true,once:true});setTimeout(()=>removeEventListener('click',eat,true),60)}s=null};handle.addEventListener('pointerup',end);handle.addEventListener('pointercancel',()=>{s=null;document.body.classList.remove('dragging')})}
export function add(id,title,body,{w=340,closed}={}){const h=el('h2',{textContent:title}),mn=el('button',{className:'nodrag wb'}),cl=el('button',{className:'nodrag wb',textContent:'×'}),grab=el('div',{className:'head'},h,mn,cl),bd=el('div',{className:'body'},body),sz=el('div',{className:'size'});
 cl.setAttribute('aria-label','Close '+title);const box=el('section',{className:'win ui',id:'w-'+id,hidden:true},grab,bd,sz);box.setAttribute('aria-label',title);document.body.append(box);W[id]={box,h,bd,mn,w,closed};body.hidden=false;
 mn.onclick=()=>{S.min[id]=!S.min[id];paint(id);save();cb.layout()};cl.onclick=()=>{open(id,false);closed?.()};box.addEventListener('pointerdown',()=>front(id));
 drag(box,grab,(s,end)=>{if(small()){S.sheet=Math.max(.2,Math.min(.85,(s.h-s.dy)/innerHeight));if(S.min[id]){S.min[id]=false;paint(id)}document.documentElement.style.setProperty('--sh',S.sheet*100+'dvh')}else{S.pos[id]={...S.pos[id],x:s.l+s.dx,y:s.t+s.dy};place(id)}if(end){save();cb.layout()}});
 drag(box,sz,(s,end)=>{S.pos[id]={x:s.l,y:s.t,w:Math.max(240,s.w+s.dx),h:Math.max(140,s.h+s.dy)};place(id);if(end)save()});paint(id)}
function paint(id){const w=W[id],m=!!S.min[id];w.box.classList.toggle('min',m);w.mn.textContent=m?'+':'–';w.mn.setAttribute('aria-label',(m?'Expand ':'Collapse ')+w.h.textContent);w.mn.setAttribute('aria-expanded',!m);place(id)}
const front=id=>{W[id].box.style.zIndex=++z};
export function title(id,t){W[id].h.textContent=t;paint(id)}
export function open(id,on=true){let o=opens();const was=o.includes(id);if(on){if(small()){if(id==='detail')back=o.find(x=>x!=='detail')||back;o=[]}if(!o.includes(id))o.push(id);if(S.min[id]){S.min[id]=false;paint(id)}}else{o=o.filter(x=>x!==id);if(small()&&id==='detail'&&was&&back&&!o.length)o=[back];if(id==='detail')back=null}S.open[view]=o;save();sync();if(on){front(id);W[id].bd.scrollTop=0}if(on!==was||on)cb.changed(id,on)}
export const toggle=id=>open(id,!isOpen(id));
export function sync(){const o=opens();for(const id in W){W[id].box.hidden=!o.includes(id)||id==='ctx'&&view==='earth';if(!W[id].box.hidden)place(id)}cb.layout()}
export function setView(v,keep){view=v;let o=opens().filter(x=>x!=='detail');if(keep)o=small()?['detail']:[...o,'detail'];S.open[v]=o;sync();for(const id of o)cb.changed(id,true)}
export function reset(){S={pos:{},open:{},min:{},off:S.off};save();for(const id in W)paint(id);floaters.forEach(f=>f());sync()}
export const off=id=>!!S.off[id],setOff=(id,v)=>{S.off[id]=v;save()};
const floaters=[];export function floater(node,id){const p=()=>{const q=S.pos['_'+id];node.style.cssText=q&&!small()?`left:${Math.max(0,Math.min(q.x,innerWidth-60))}px;top:${Math.max(0,Math.min(q.y,innerHeight-44))}px;right:auto;bottom:auto;transform:none`:''};floaters.push(p);p();drag(node,node,(s,end)=>{if(small())return;S.pos['_'+id]={x:s.l+s.dx,y:s.t+s.dy};p();node.style.touchAction='none';if(end)save()})}
export function start(c){cb=c;document.documentElement.style.setProperty('--sh',(S.sheet||.42)*100+'dvh');addEventListener('resize',()=>{for(const id in W)place(id);floaters.forEach(f=>f());sync()});sync()}
// height the phone sheet covers, so the globe can sit above it
export const covered=()=>{if(!small())return 0;const w=Object.values(W).find(w=>!w.box.hidden);return (w?w.box.offsetHeight:0)+110};
