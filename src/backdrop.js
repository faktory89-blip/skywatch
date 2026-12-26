// The real sky as a backdrop: 28,424 cataloged stars with their true colors, plus the Milky Way.
import * as T from 'three';
import BIN from '../assets/stars.bin';import MW from '../assets/milkyway.webp';
let geo,tex;const all=[];
function stars(){if(geo)return geo;const d=new DataView(BIN.buffer,BIN.byteOffset,BIN.byteLength),n=d.byteLength/6,p=new Float32Array(n*3),c=new Float32Array(n*3),m=new Float32Array(n);
 for(let i=0;i<n;i++){const a=d.getUint16(i*6,true)/65535*2*Math.PI,e=d.getInt16(i*6+2,true)/32767*Math.PI/2,v=d.getInt8(i*6+5)/60;m[i]=d.getUint8(i*6+4)/25-2;
  p.set([Math.cos(e)*Math.cos(a),Math.cos(e)*Math.sin(a),Math.sin(e)],i*3);
  const t=Math.max(0,Math.min(1,(v+.3)/1.9));c.set([t<.3?.68+t*1.07:1,t<.3?.8+t*.6:1.02-(t-.3)*.55,t<.35?1:1-(t-.35)*.95],i*3)} // blue-white through yellow to orange
 geo=new T.BufferGeometry;geo.setAttribute('position',new T.BufferAttribute(p,3));geo.setAttribute('c',new T.BufferAttribute(c,3));geo.setAttribute('m',new T.BufferAttribute(m,1));return geo}
// returned group uses sky coordinates (x: RA 0h, z: north pole); rotate it into your scene
export function backdrop(R,{horizon=0,gain=1}={}){const g=new T.Group,far='gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*w,1.)).xyww;';
 if(!tex){tex=new T.TextureLoader().load(MW);tex.generateMipmaps=false;tex.minFilter=T.LinearFilter;tex.wrapS=T.RepeatWrapping}
 const U={px:{value:R.getPixelRatio()},gain:{value:gain},hz:{value:horizon},mw:{value:tex},zoom:{value:1}};
 const s=new T.Points(stars(),new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:`attribute vec3 c;attribute float m;uniform float px,gain,hz,zoom;varying vec4 k;void main(){vec3 w=mat3(modelMatrix)*position;${far}
  float b=pow(10.,-.4*(m-2.2)*.62)*gain*zoom;gl_PointSize=clamp(2.3+2.9*sqrt(b),2.3,11.)*px;k=vec4(c,clamp(.42+b*1.1,0.,1.)*(hz>.5&&w.y<0.?.16:1.));}`,
  fragmentShader:`varying vec4 k;void main(){float r=length(gl_PointCoord-.5)*2.;float a=exp(-r*r*3.4)*smoothstep(1.,.75,r);gl_FragColor=vec4(mix(k.rgb,vec3(1.),a*.45),a*k.a);
  #include <colorspace_fragment>
  }`}));
 const m=new T.Mesh(new T.SphereGeometry(1,48,32),new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,vertexShader:`varying vec3 p;varying float y;void main(){p=position;vec3 w=mat3(modelMatrix)*position;y=w.y;${far}}`,
  fragmentShader:`uniform sampler2D mw;uniform float gain,hz;varying vec3 p;varying float y;void main(){vec3 n=normalize(p);float v=texture2D(mw,vec2(atan(n.y,n.x)/6.2831853,.5+asin(n.z)/3.1415927)).r;gl_FragColor=vec4(mix(vec3(.34,.42,.78),vec3(1.,.80,.62),smoothstep(.1,.8,v))*pow(v,1.25)*.30*gain*(hz>.5&&y<0.?.12:1.),1.);
  #include <colorspace_fragment>
  }`}));
 s.frustumCulled=m.frustumCulled=false;m.renderOrder=-11;s.renderOrder=-10;g.add(m,s);g.U=U;all.push(g);return g}
export const showStars=on=>all.forEach(g=>g.visible=on);
