export const $=s=>document.querySelector(s),el=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k.filter(x=>x!=null));return e};
export const rows=o=>el('dl',{},...Object.entries(o).filter(([,v])=>v).map(([k,v])=>el('div',{},el('dt',{textContent:k}),el('dd',{textContent:v,id:'d-'+k.toLowerCase().replace(/\W/g,'')}))));
const store={get(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};export {store};
export const DIR=['north','northeast','east','southeast','south','southwest','west','northwest'],dir=az=>DIR[Math.round(((az%360)+360)%360/45)%8];
const n=x=>x>=100?Math.round(x).toLocaleString():x.toFixed(1);
export const far=km=>{const m=km*.621371;return m>=1e9?(m/1e9).toFixed(2)+' billion mi':m>=1e6?n(m/1e6)+' million mi':Math.round(m).toLocaleString()+' mi'};
export const light=km=>{const s=km/299792.458;return s<60?s.toFixed(1)+' seconds':s<3600?Math.round(s/60)+' minutes':Math.floor(s/3600)+(s<7200?' hour ':' hours ')+Math.round(s%3600/60)+' min'};
// draws text labels over the 3D view; skips any that would overlap a more important one
export function labels(host,items){const used=[];let i=0;for(const it of items){let s=host.children[i];if(!s){s=el('span');host.append(s)}
  if(!it.p){continue}const w=it.t.length*7.4+14,b=[it.p[0]-6,it.p[1]-18,it.p[0]+w,it.p[1]+6];if(used.some(u=>b[0]<u[2]&&b[2]>u[0]&&b[1]<u[3]&&b[3]>u[1]))continue;
  used.push(b);if(s.textContent!==it.t)s.textContent=it.t;s.className=it.k||'';s.hidden=false;s.style.transform=`translate(${it.p[0]+(it.c?-w/2+7:11)}px,${it.p[1]-11}px)`;i++}
 for(;i<host.children.length;i++)host.children[i].hidden=true}
