// npm run build -> dist/ for hosting, plus skywatch.html (everything in one file)
import {build} from 'esbuild';import fs from 'fs';
// satellite.js ships an optional multi-threaded engine we don't use; leave it out of the bundle
const noWasm={name:'no-wasm',setup(b){b.onLoad({filter:/satellite\.js[\\/]dist[\\/]wasm[\\/]index\.js$/},()=>({contents:''}))}};
const opt={plugins:[noWasm],entryPoints:['src/main.js'],bundle:true,minify:true,format:'iife',write:false,target:'es2022'};
fs.mkdirSync('dist/assets',{recursive:true});
const b64=f=>`data:font/woff2;base64,${fs.readFileSync('node_modules/@fontsource/'+f).toString('base64')}`;
const face=(n,w,f)=>`@font-face{font-family:"${n}";font-weight:${w};font-display:swap;src:url(${b64(f)}) format("woff2")}`;
const css=face('Barlow',400,'barlow/files/barlow-latin-400-normal.woff2')+face('Barlow',500,'barlow/files/barlow-latin-500-normal.woff2')+face('Barlow Condensed',600,'barlow-condensed/files/barlow-condensed-latin-600-normal.woff2')+fs.readFileSync('src/style.css','utf8');
const html=fs.readFileSync('src/index.html','utf8');
const js=async l=>(await build({...opt,loader:{'.jpg':l,'.webp':l,'.bin':'binary'},outdir:'dist',assetNames:'assets/[name]',publicPath:''})).outputFiles;
for(const f of await js('file')){const p=f.path.endsWith('.js')?'dist/app.js':f.path;fs.writeFileSync(p,f.contents)}
fs.writeFileSync('dist/style.css',css);fs.writeFileSync('dist/index.html',html.replace('<!--CSS-->',`<link rel="stylesheet" href="style.css?v=${Date.now()}">`).replace('<!--JS-->',`<script src="app.js?v=${Date.now()}"></script>`));
const one=(await js('dataurl')).find(f=>f.path.endsWith('.js')).text.replace(/<\/script/gi,'<\\/script');
fs.writeFileSync('skywatch.html',html.replace('<!--CSS-->',()=>`<style>${css}</style>`).replace('<!--JS-->',()=>`<script>${one}</script>`));
