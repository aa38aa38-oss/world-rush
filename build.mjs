import * as esbuild from 'esbuild';
import fs from 'fs';
import http from 'http';
// 遊戲放在別的網址（例如 GitHub Pages）時，用環境變數 SERVER 指定房間伺服器
const SERVER=(process.env.SERVER??(process.argv.includes('--pages')?'https://world-rush.ganbei-night.workers.dev':'')).replace(/\/$/,'');
async function build(){
  const r=await esbuild.build({entryPoints:['src/main.js'],bundle:true,minify:true,format:'iife',write:false,target:'es2020',charset:'utf8',legalComments:'none',define:{SERVER:JSON.stringify(SERVER)}});
  const js=r.outputFiles[0].text.replace(/<\/script/g,'<\\/script');
  const html=fs.readFileSync('src/index.html','utf8').replace('/*__BUNDLE__*/',()=>js);
  fs.mkdirSync('dist',{recursive:true});fs.cpSync('public','dist',{recursive:true});fs.writeFileSync('dist/index.html',html);
  return html;
}
if(process.argv.includes('--serve')){
  http.createServer(async(q,s)=>{
    const u=q.url.split('?')[0],ty={'.png':'image/png','.webmanifest':'application/manifest+json'}[u.slice(u.lastIndexOf('.'))];if(ty&&fs.readdirSync('public').includes(u.slice(1))){s.writeHead(200,{'content-type':ty});return s.end(fs.readFileSync('public'+u));}
    if(u!=='/'){s.writeHead(404);return s.end();}
    try{const h=await build();s.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'});s.end(h);}
    catch(e){s.writeHead(500);s.end(String(e));}
  }).listen(5178,()=>console.log('http://localhost:5178'));
}else{const h=await build();if(process.argv.includes('--pages')){fs.mkdirSync('docs',{recursive:true});fs.cpSync('public','docs',{recursive:true});fs.writeFileSync('docs/index.html',h);fs.writeFileSync('docs/.nojekyll','');}console.log('dist/index.html',(h.length/1024|0)+' KB');}
