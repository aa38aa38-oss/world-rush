// 以 Canvas 即時繪製的招牌圖集、雜訊、樹葉貼圖（原創，無外部素材）
import * as THREE from 'three';
import {rng} from './util.js';
const S=2048,F='"Noto Sans TC","PingFang TC","Microsoft JhengHei","Hiragino Sans",sans-serif',L='"Arial Black","Helvetica Neue",Arial,sans-serif';
export const R={V:[],SQ:[],H:[],S:[]};
const rect=(x,y,w,h)=>[(x+2)/S,1-(y+h-2)/S,(x+w-2)/S,1-(y+2)/S];
for(let i=0;i<16;i++)R.V.push(rect(i*128,0,128,512));
for(let i=0;i<4;i++)R.SQ.push(rect(i*512,512,512,512));
for(let i=0;i<12;i++)R.H.push(rect(i%4*512,1024+(i>>2)*256,512,256));
for(let i=0;i<8;i++)R.S.push(rect(i*256,1792,256,256));
export function makeAtlas(aniso){
  const c=document.createElement('canvas');c.width=c.height=S;const g=c.getContext('2d');g.fillStyle='#111';g.fillRect(0,0,S,S);g.textAlign='center';g.textBaseline='middle';
  const V=[['士林夜市','#d3102b','#ffe45c'],['牛肉麵','#ffd21f','#b10f12'],['珍珠奶茶','#f8f1e4','#7a3b12'],['卡拉歡唱','#2a0b57','#ff5fd2'],['藥局','#0b7d3e','#ffffff'],['滷肉飯','#b5121b','#ffffff'],['西門町','#0b1a4a','#4fe3ff'],['大旅社','#101010','#ff3b3b'],
    ['居酒屋','#a31515','#fff3d8'],['抹茶','#2f5a2c','#f3efd6'],['拉麵','#1b1b1b','#ffb52e'],['祇園','#efe6d0','#1b1b1b'],['海南雞飯','#e4451f','#fff3c4'],['肉骨茶','#114a5c','#ffe28a'],['BROADWAY','#1a0f2e','#ffca3a'],['PIZZA','#c21c1c','#ffffff']];
  V.forEach(([t,b,f],i)=>{const x=i*128;g.fillStyle=b;g.fillRect(x,0,128,512);g.strokeStyle=f;g.lineWidth=5;g.strokeRect(x+9,9,110,494);g.fillStyle=f;const ch=[...t],n=ch.length,h=470/n,z=Math.min(88,h*.92);g.font=`900 ${z}px ${F}`;ch.forEach((k,j)=>g.fillText(k,x+64,24+h*(j+.5)));});
  const sq=(i,f)=>{g.save();g.beginPath();g.rect(i*512,512,512,512);g.clip();g.translate(i*512,512);f();g.restore();};
  const grad=(a,b,c2,w=512,h=512)=>{const q=g.createLinearGradient(0,0,w,h);q.addColorStop(0,a);q.addColorStop(.5,b);q.addColorStop(1,c2);g.fillStyle=q;g.fillRect(0,0,w,h);};
  sq(0,()=>{grad('#ff2d55','#ff7a18','#ffd21f');g.fillStyle='#fff';g.font=`900 118px ${L}`;g.fillText('WORLD',256,190);g.fillText('RUSH',256,310);g.fillStyle='#16060a';for(let i=0;i<9;i++)g.fillRect(i*60+(i%2)*0,420,30,30),g.fillRect(i*60+30,450,30,30);});
  sq(1,()=>{grad('#03132e','#0b57d0','#38e1ff');g.fillStyle='#fff';for(let i=0;i<7;i++){g.globalAlpha=.12+.1*i;g.beginPath();g.ellipse(256,270,230-i*30,120-i*15,-.5,0,7);g.fill();}g.globalAlpha=1;g.fillStyle='#03132e';g.font=`900 96px ${L}`;g.fillText('LUMA',256,275);});
  sq(2,()=>{grad('#180033','#7a00ff','#ff3bd4');g.strokeStyle='#fff';g.lineWidth=16;for(let i=0;i<6;i++){g.globalAlpha=.25+.12*i;g.strokeRect(40+i*34,40+i*34,432-i*68,432-i*68);}g.globalAlpha=1;g.fillStyle='#fff';g.font=`900 190px ${F}`;g.fillText('速',256,262);});
  sq(3,()=>{grad('#eafff4','#23d18b','#036b4a');g.fillStyle='#04231a';g.font=`900 92px ${L}`;g.fillText('NOVA',256,150);g.fillText('COLA',256,250);g.fillStyle='#fff';for(let i=0;i<26;i++){g.beginPath();g.arc((i*83)%512,330+(i*47)%170,8+(i%5)*6,0,7);g.fill();}});
  const Hs=[['台北 TAIPEI','#0a6b3a','#fff'],['PARIS','#123a8c','#fff'],['LONDON','#b3121d','#fff'],['القاهرة CAIRO','#0d5a7d','#fff'],['京都 KYOTO','#7c1420','#ffe9c9'],['SINGAPORE','#d3122b','#fff'],['ANTARCTICA 90°S','#0b2b47','#bfefff'],['NEW YORK','#0a6b3a','#fff'],['EVEREST 8,849 m','#20264a','#ffd76b'],['終點 FINISH','#101010','#fff'],['WORLD RUSH','#e8112d','#fff'],['LUMA  ENERGY','#0b57d0','#fff']];
  Hs.forEach(([t,b,f],i)=>{const x=i%4*512,y=1024+(i>>2)*256;g.fillStyle=b;g.fillRect(x,y,512,256);if(i===9){for(let k=0;k<16;k++)for(let j=0;j<2;j++){g.fillStyle=(k+j)%2?'#fff':'#111';g.fillRect(x+k*32,y+j*24,32,24);g.fillRect(x+k*32,y+208+j*24,32,24);}}else{g.strokeStyle=f;g.lineWidth=6;g.strokeRect(x+12,y+12,488,232);}g.fillStyle=f;let z=110;g.font=`900 ${z}px ${F}`;while(g.measureText(t).width>440){z-=4;g.font=`900 ${z}px ${F}`;}g.fillText(t,x+256,y+132);});
  const s=(i,f)=>{g.save();g.beginPath();g.rect(i*256,1792,256,256);g.clip();g.translate(i*256,1792);f();g.restore();};
  s(0,()=>{g.fillStyle='#3a2f1a';g.fillRect(0,0,256,256);g.fillStyle='#fff8e0';g.beginPath();g.arc(128,128,116,0,7);g.fill();g.strokeStyle='#141414';g.lineWidth=6;g.beginPath();g.arc(128,128,108,0,7);g.stroke();for(let i=0;i<12;i++){g.save();g.translate(128,128);g.rotate(i*Math.PI/6);g.fillStyle='#141414';g.fillRect(-4,-102,8,24);g.restore();}g.lineWidth=9;g.beginPath();g.moveTo(128,128);g.lineTo(128,44);g.moveTo(128,128);g.lineTo(180,152);g.stroke();});
  for(const k of [1,2])s(k,()=>{g.fillStyle='#e8112d';g.fillRect(0,0,256,256);g.fillStyle='#fff';if(k===2){g.translate(256,0);g.scale(-1,1);}for(const o of [0,128]){g.beginPath();g.moveTo(o+10,20);g.lineTo(o+62,20);g.lineTo(o+118,128);g.lineTo(o+62,236);g.lineTo(o+10,236);g.lineTo(o+66,128);g.fill();}});
  s(3,()=>{['#1e5bd6','#f4f4f4','#d92727','#1f9a4a','#f2c21a'].forEach((c,i)=>{g.fillStyle=c;g.fillRect(i*51.2+3,0,45,230);g.fillStyle='#0004';for(let j=0;j<9;j++)g.fillRect(i*51.2+10,24+j*22,31,4);});});
  s(4,()=>{g.fillStyle='#ffd21f';g.fillRect(0,0,256,256);g.fillStyle='#111';g.font=`900 84px ${L}`;g.fillText('TAXI',128,132);});
  s(5,()=>{const R2=rng(5);g.fillStyle='#fff3d8';g.fillRect(0,0,256,256);['#d3102b','#0b7d3e','#e98a15'].forEach((c,i)=>{g.fillStyle=c;g.fillRect(0,i*86,256,60);});g.fillStyle='#fff';g.font=`900 48px ${F}`;['蚵仔煎','雞排','臭豆腐'].forEach((t,i)=>g.fillText(t,128,32+i*86));});
  s(6,()=>{g.fillStyle='#fff';g.fillRect(0,0,256,256);g.fillStyle='#d3122b';g.beginPath();g.arc(128,128,84,0,7);g.fill();});
  s(7,()=>{grad('#ffe9a8','#ffb84a','#ff7a2e',256,256);});
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=aniso;return t;}
export function makeNoise(){ // R 平滑雜訊 G 細顆粒 B 多倍頻 A 裂紋
  const n=256,d=new Uint8Array(n*n*4),R0=rng(3),tab=new Float32Array(65536);for(let i=0;i<65536;i++)tab[i]=R0();
  const v=(x,y,p,o)=>{const i=Math.floor(x),j=Math.floor(y);let u=x-i,w=y-j;u=u*u*(3-2*u);w=w*w*(3-2*w);const h=(a,b)=>tab[(((a%p+p)%p)+((b%p+p)%p)*p+o*977)&65535];return (h(i,j)*(1-u)+h(i+1,j)*u)*(1-w)+(h(i,j+1)*(1-u)+h(i+1,j+1)*u)*w;};
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const k=(y*n+x)*4,X=x/n,Y=y/n;d[k]=v(X*8,Y*8,8,0)*255;d[k+1]=tab[k/4&65535]*255;
    let f=0,a=.5;for(let o=0,p=4;o<6;o++,p*=2){f+=a*v(X*p,Y*p,p,o+1);a*=.5;}d[k+2]=f*255;
    const q=v(X*16,Y*16,16,9);d[k+3]=Math.min(1,Math.abs(q-.5)*9)*255;}
  const t=new THREE.DataTexture(d,n,n);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t;}
export function makeLeaf(){const n=256,c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d'),r=rng(9);
  for(let i=0;i<230;i++){const a=r()*7,q=Math.sqrt(r())*104,x=128+Math.cos(a)*q,y=128+Math.sin(a)*q,l=150+r()*105|0;g.save();g.translate(x,y);g.rotate(r()*7);g.fillStyle=`rgb(${l},${l},${l})`;g.beginPath();g.ellipse(0,0,13+r()*5,5.5+r()*3,0,0,7);g.fill();g.restore();}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=2;return t;}
