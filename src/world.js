import * as THREE from 'three';
import {Geo} from './geo.js';
import {R as A} from './atlas.js';
import {place,flatY,roadY,curv,B,SEG,LEN,HALF,cityAt,RAMPS,LEVELS,ZONES,PINS,AIR,airAt,field,otherDist,blendY,pinAt} from './track.js';
import {uber,foliage,road} from './materials.js';
import {rng,noise,fbm,smooth,lerp,clamp} from './util.js';
import {ENV,TR} from './env.js';
// 滑翔：重力換成緩降，滯空越久沉得越快
export const G=22;
// 高度跟著地形走，所以上坡路段也飛得起來；vy 為絕對垂直速度
export const flatSlope=s=>(flatY(s+2)-flatY(s-2))/4;
export const glideVy=(vy,air,dt,base)=>{const t=-1.6-air*air*1.05;return base+t+(vy-base-t)*Math.exp(-1.7*dt);};
export function glidePath(q,v){const o=[],dt=1/60;let y=flatY(q.s)+q.h,vy=flatSlope(q.s)*v+1.4*q.h/q.len*v+2.5,s=q.s,t=0,nx=q.s+44;while(t<6){s+=v*dt;t+=dt;vy=glideVy(vy,t,dt,flatSlope(s)*v);y+=vy*dt;const h=y-flatY(s);if(h<1.2)break;if(s>=nx&&o.length<6){o.push([s,h]);nx+=30;}}return o;}
export const CH=76, NCH=Math.ceil((LEN+380)/CH);
const pick=(r,a)=>a[(r()*a.length)|0], PI=Math.PI;
// ---------- 通用零件 ----------
const sign=(g,rc,x,y,z,w,h,ry=0,e=1.5,t=6)=>{g.mat('#ffffff',{e,t,r:.4}).push(x,y,z,ry);g.quad([-w/2,0,0],[w/2,0,0],[w/2,h,0],[-w/2,h,0],rc);g.pop();};
const face=sd=>sd<0?PI/2:-PI/2;
function leaves(f,x,y,z,rx,ry,n,size,r,cols,sway=1){for(let i=0;i<n;i++){const u=r()*2-1,a=r()*2*PI,q=Math.sqrt(1-u*u),k=.62+.38*r(),nx=q*Math.cos(a),ny=u,nz=q*Math.sin(a),cx=x+nx*rx*k,cy=y+ny*ry*k,cz=z+nz*rx*k,s=size*(.75+r()*.5);
  f.mat(pick(r,cols),{e:sway});const t=r()*PI,b=(r()-.5)*1.6,ux=Math.cos(t),uz=Math.sin(t),vx=-uz*Math.sin(b),vy=Math.cos(b),vz=ux*Math.sin(b),sh=.45+.55*smooth(-1,.7,ny+.2*r());
  const c0=f.col;f.col=c0.map(v=>v*sh);const P=(p,q2,U,V)=>f.vert(cx+(ux*p+vx*q2)*s,cy+vy*q2*s,cz+(uz*p+vz*q2)*s,nx,ny+.35,nz,U,V);const i0=P(-.5,-.5,0,0);P(.5,-.5,1,0);P(.5,.5,1,1);P(-.5,.5,0,1);f.i.push(i0,i0+1,i0+2,i0,i0+2,i0+3);f.col=c0;}}
function tree(g,f,s,d,H,r,cols,o={}){g.at(s,d);f.m.copy(g.m);const t=H*(o.trunk||.42);g.mat(o.bark||'#4a3a2c',{r:.9}).cyl(0,0,0,H*.035,t*1.25,6,H*.02);
  g.beam([0,t*.8,0],[H*.16,t*1.5,H*.07],H*.03,H*.012).beam([0,t*.85,0],[-H*.14,t*1.5,-H*.1],H*.03,H*.012);
  leaves(f,0,H*.68,0,H*(o.w||.32),H*.32,Math.round((o.n||20)*1.35),H*.29,r,cols);}
function palm(g,s,d,H,r){g.at(s,d,0,r()*6);const lx=H*.12;g.mat('#7a5c3c',{r:.95});for(let i=0;i<4;i++){const a=i/4,b=a+.25;g.beam([lx*a*a,H*a,0],[lx*b*b,H*b,0],.55-.12*a,.5-.14*a);}
  for(let k=0;k<11;k++){const a=k/11*2*PI+r()*.3,l=H*.38;let p=[lx,H,0];g.mat(k%2?'#4d7a2c':'#6a8f38',{r:.7});let w=.35;for(let j=1;j<=4;j++){const t=j/4,q=[lx+Math.cos(a)*l*t,H+l*(.42*t-.85*t*t),Math.sin(a)*l*t],W=.75*(1-t*.8);const nx=-Math.sin(a),nz=Math.cos(a);
      g.quad([p[0]-nx*w,p[1]-.18,p[2]-nz*w],[p[0],p[1]+.1,p[2]],[q[0],q[1]+.1,q[2]],[q[0]-nx*W,q[1]-.18,q[2]-nz*W]);g.quad([p[0],p[1]+.1,p[2]],[p[0]+nx*w,p[1]-.18,p[2]+nz*w],[q[0]+nx*W,q[1]-.18,q[2]+nz*W],[q[0],q[1]+.1,q[2]]);p=q;w=W;}}}
function lamp(g,s,sd,col='#ffdca8',kind=0){g.at(s,sd*11.3);const m=sd<0?1:-1;
  if(kind===1){g.mat('#1c2422',{r:.5,m:.6}).cyl(0,0,0,.22,.9,8,.14).cyl(0,.9,0,.09,4.3,6);g.mat(col,{e:3.2}).ball(0,5.6,0,.42,1.15,8,5);g.mat('#1c2422',{r:.5}).cyl(0,6.05,0,.3,.4,6,.02);return;}
  g.mat('#59616b',{r:.45,m:.7}).cyl(0,0,0,.13,8.2,6,.08).beam([0,8.1,0],[m*3.2,8.9,0],.13);g.mat(col,{e:6}).box(m*2.9,8.7,0,1.3,.12,.36,1,1,true);}
const lamps=(g,s0,c,k)=>{for(const o of [19,57])for(const sd of [-1,1])lamp(g,s0+o,sd,c,k);};
function lots(s0,r,n,fn){const w=[];let t=0;for(let i=0;i<n;i++){w.push(.7+r()*.8);t+=w[i];}let s=s0;for(let i=0;i<n;i++){const l=w[i]/t*CH;fn(s+l/2,l,i);s+=l;}}
function arch(g,wi,hs,wo,H,D,mat){ // 拱門：門洞半寬 wi、起拱高 hs、外半寬 wo、總高 H、厚 D
  mat();g.box((wi+wo)/2,0,0,wo-wi,H,D).box(-(wi+wo)/2,0,0,wo-wi,H,D);const n=12;
  for(const z of [D/2,-D/2])for(let i=0;i<n;i++){const a=PI-i/n*PI,b=PI-(i+1)/n*PI,p=[Math.cos(a)*wi,hs+Math.sin(a)*wi*.85],q=[Math.cos(b)*wi,hs+Math.sin(b)*wi*.85];
    const uv=[p[0],p[1],q[0],H];z>0?g.quad([p[0],p[1],z],[q[0],q[1],z],[q[0],H,z],[p[0],H,z],uv):g.quad([q[0],q[1],z],[p[0],p[1],z],[p[0],H,z],[q[0],H,z],uv);
    if(z>0)g.quad([p[0],p[1],-D/2],[q[0],q[1],-D/2],[q[0],q[1],D/2],[p[0],p[1],D/2]);}
  g.box(0,H,0,wo*2+1.4,1.4,D+1.4);}
function car(g,s,d,c,o={}){g.at(s,d,0,o.r||0);const L=o.L||4.6,W=1.85,b=o.b||.75;g.mat(c,{r:.25,m:.3}).box(0,.35,0,W,b,L,.96,.98);g.mat('#0b1016',{r:.1,m:.6}).box(0,.35+b,.15,W*.92,.62,L*.52,.82,.72);g.mat('#101010');for(const x of [-1,1])for(const z of [-1,1]){g.push(x*W*.42-.1*x,.36,z*L*.32,0,0,PI/2);g.cyl(0,-.12,0,.36,.26,8);g.pop();}
  g.mat('#ff2a1a',{e:2.5}).box(-.66,.75,L/2+.01,.4,.16,.05).box(.66,.75,L/2+.01,.4,.16,.05);if(o.taxi){g.mat('#ffd21f',{e:1.2}).box(0,.97+b,.15,.8,.22,.3);}}
const bus=(g,s,d)=>{g.at(s,d);g.mat('#b10f18',{r:.25,m:.1}).box(0,.4,0,2.6,4.1,10.5,.96,.98);g.mat('#101820',{r:.08,m:.5,e:0});for(const y of [1.5,3.2])for(const x of [-1,1])g.quad([x*1.29,y,x*4.9],[x*1.29,y,-x*4.9],[x*1.27,y+.95,-x*4.8],[x*1.27,y+.95,x*4.8]);g.quad([-1.1,1.5,5.26],[1.1,1.5,5.26],[1.1,2.4,5.22],[-1.1,2.4,5.22]).quad([-1.1,3.2,5.2],[1.1,3.2,5.2],[1.1,4.1,5.16],[-1.1,4.1,5.16]);sign(g,A.SQ[1],1.34,2.55,0,5,.6,PI/2,.5);sign(g,A.SQ[0],-1.34,2.55,0,5,.6,-PI/2,.5);};
function gantry(g,s,rc,e=1.1,col='#6b747d'){if(airAt(s))return;g.at(s,0);g.mat(col,{r:.5,m:.6}).box(-11.4,0,0,.5,8.6,.5).box(11.4,0,0,.5,8.6,.5).box(0,8,0,23,.5,.5,1,1,true).box(0,9.4,0,23,.35,.35);for(let x=-11;x<11;x+=2.2)g.beam([x,8.4,0],[x+2.2,9.5,0],.14);sign(g,rc,0,6.4,.35,8.4,4,0,e);sign(g,A.H[10],-7.6,7,.35,5,2.4,0,e);sign(g,A.H[11],7.6,7,.35,5,2.4,0,e);}
function stand(g,s,sd,L,r){g.at(s,sd*20);const m=sd<0?1:-1;g.mat('#3b424c',{r:.7});for(let k=0;k<8;k++)g.box(-m*(k*1.2-3),0,0,1.2,1.2+k*.85,L);const C=['#e63946','#f1f1f1','#ffd166','#118ab2','#06d6a0','#222','#ff7aa2'];for(let k=0;k<8;k++)for(let z=-L/2+.6;z<L/2;z+=1.05)if(r()<.82){g.mat(pick(r,C),{r:.9}).box(-m*(k*1.2-3),1.2+k*.85,z+r()*.3,.4,.72,.5,.8);g.mat(pick(r,['#e0b08c','#8d5a3c','#f0c9a8','#2a1a12'])).box(-m*(k*1.2-3),1.95+k*.85,z,.24,.28,.24,.8);}
  g.mat('#dfe5ec',{r:.4}).push(-m*2,10.4,0,0,0,m*.08).box(0,0,0,12,.25,L+1,1,1,true).pop();}
const arcPts=(R,cy,a0,a1,n)=>Array.from({length:n+1},(_,i)=>{const a=lerp(a0,a1,i/n);return[Math.cos(a)*R,cy+Math.sin(a)*R];});
// ---------- 地面 [高度,顏色,表面] ----------
const GND=[
 (s,u,d)=>[.12,Math.abs(d)<15?'#6d6a70':'#2a2b30',13],
 (s,u,d)=>[.12,Math.abs(d)<15?'#a89a86':'#8b8272',13],
 (s,u,d)=>{const r=smooth(960,985,u)*smooth(1200,1175,u);return r>.5?[-9,'#1c2a2c',12]:[.12,Math.abs(d)<15?'#7c7d7d':'#53624a',Math.abs(d)<15?13:7];},
 (s,u,d)=>{const a=Math.abs(d);return[(fbm(s*.011+3,d*.013)*22-6)*smooth(16,120,a)+fbm(s*.05,d*.05)*1.6*smooth(10,20,a)-.1,'#cf9f63',8];},
 (s,u,d)=>{const a=Math.abs(d);if(u>800&&u<900&&d<-16&&d>-90)return[-.6,'#20352f',12];return[.05+smooth(55,260,a)*(35+45*fbm(s*.006,d*.009)),a<15?'#8b8076':'#4f6b35',a<15?13:7];},
 (s,u,d)=>{if(d<-14&&u>540&&u<1640)return[-3.2,'#04141c',12];const a=Math.abs(d);return[.12,a<15?'#6b7075':a<40?'#27502c':'#23282c',a<15?13:a<40?7:13];},
 (s,u,d)=>{const a=Math.abs(d);return[smooth(12,60,a)*(fbm(s*.02,d*.02)*7-1.5)+smooth(110,300,a)*50*fbm(s*.007+9,d*.01),'#dfeefa',9];},
 (s,u,d)=>{if(u>230&&u<660)return[-16,'#10202c',12];return[.12,Math.abs(d)<15?'#77736e':'#33343a',13];},
 (s,u,d)=>{const a=Math.abs(d),top=smooth(1560,1800,u),n=fbm(s*.018,d*.03);if(d>0){const up=smooth(10.5,42,a)*(30+26*n)+smooth(40,300,a)*150*(.5+n);const dn=-(a-10)*.55-30*n*smooth(10,60,a);return[lerp(up,dn,top),'#5d5a60',14];}return[-(a-10.2)*(.75+.5*n)-smooth(12,60,a)*22*n,'#5d5a60',14];}];
function gnd(s,d){const c=cityAt(s),u=s-B(c);const a=GND[c](s,u,d);const nx=c<8&&u>SEG-60?c+1:c>0&&u<60?c-1:-1;
  const sea=(c===5&&u>SEG-200)||(c===6&&u<130);if(sea)return[-13,c===5?'#0a2430':'#1d4a63',12];
  if(nx<0||((nx===6||c===6)&&(c===5||nx===5)))return a;const v=nx>c?.5*smooth(SEG-60,SEG,u):.5*smooth(60,0,u);const b=GND[nx](s,nx>c?0:SEG,d);return[lerp(a[0],b[0],v),a[1],a[2]];}
// ---------- 每站路邊 ----------
const TW=['#8d8377','#a89f92','#6f7a7d','#9a7f6e','#b5ada0','#7d6a62'],LEAF=['#5f7f34','#6f9040','#4c6d2c'];
const cities=[
function taipei(g,f,s0,u,r){
  if(u<150){for(const sd of [-1,1])stand(g,s0+38,sd,66,r);lamps(g,s0,'#ffd6a0');if(u===0){gantry(g,s0+62,A.H[0],1.4);}return;}
  lamps(g,s0,'#ffcf94');
  for(const sd of [-1,1])lots(s0,r,5,(s,l)=>{const h=13+r()*24|0,w=13,glass=r()<.22,H=glass?h*2.3:h;g.at(s,sd*(15+w/2));g.mat(glass?'#55708a':pick(r,TW),{t:glass?1:3,r:.8}).box(0,3.6,0,w,H,l-.4);
    // 騎樓與店面
    g.mat('#221d22').box(-sd*-1.2,0,0,w-2.4,3.6,l-.4);const x=-sd*(w/2-2.35);g.mat(pick(r,['#fff0c8','#d8ecff','#ffd6ec']),{e:1.25,t:18}).push(x,.3,0,face(sd));g.quad([-l*.42,0,.05],[l*.42,0,.05],[l*.42,2.7,.05],[-l*.42,2.7,.05]);g.pop();
    g.mat('#77706a').box(-sd*(w/2-.4),0,l/2-.6,.55,3.6,.55);
    sign(g,pick(r,A.H.slice(10)),-sd*(w/2+.08),3.5,0,l*.8,1.5,face(sd),1.3);
    const k=1+(r()*3|0);for(let i=0;i<k;i++){const Y=5.4+r()*3+i*1.5,z=(i-(k-1)/2)*l*.3;const v=A.V[(r()*8)|0];sign(g,v,-sd*(w/2+1.0),Y,z+.13,1.7,6.8,0,1.9);sign(g,v,-sd*(w/2+1.0),Y,z-.13,1.7,6.8,PI,1.2);g.mat('#26262a',{m:.5}).box(-sd*(w/2+1),Y-.05,z,1.75,6.9,.2);}
    if(r()<.4)sign(g,pick(r,A.SQ),-sd*(w/2+.1),11,0,Math.min(l*.8,9),7,face(sd),1.7,11);
    g.mat('#8f969c',{m:.6,r:.35}).cyl(r()*4-2,3.6+H,r()*4-2,1,2.2,9);g.mat('#4d5358').box(-sd*3,3.6+H,0,4,2.6,3.4);});
  for(let i=0;i<9;i++){const sd=i%2?1:-1;g.at(s0+4+i*8+r()*3,sd*12.6,.1,sd*(1.2+r()*.3));g.mat(pick(r,['#c8d2dc','#d32f3a','#2a6fd6','#f1c232','#1f1f22']),{r:.25,m:.3}).box(0,.35,0,.42,.5,1.5,.7).box(0,.6,-.6,.34,.55,.3,.6);g.mat('#111').box(0,.82,.25,.36,.16,.8).box(0,0,.6,.14,.5,.5).box(0,0,-.65,.14,.5,.5);}
  if(u>1200&&u<1420){for(const o of [12,50]){if(airAt(s0+o))continue;g.at(s0+o,0);g.mat('#333').beam([-14,8.4,0],[14,8.4,0],.05);for(let x=-10;x<=10;x+=2.5){g.mat('#e8231a',{e:1.7}).ball(x,7.6-Math.cos(x*.12)*.4,0,.55,.8,8,5);g.mat('#ffcf4a',{e:1}).cyl(x,6.6,0,.06,.5,4);}}}
  if(u>=1444&&u<1520)gantry(g,s0+38,A.H[1],1.2);
},
function paris(g,f,s0,u,r){
  lamps(g,s0,'#ffcf8a',1);const champ=u<880;
  for(const sd of [-1,1]){if(u>430&&u<690){for(let i=0;i<6;i++)tree(g,f,s0+6+i*12,sd*(58+r()*30),11,r,['#a8923a','#8b8a35','#c08a30'],{n:16});
      g.mat('#5f7a38').at(s0+38,sd*20);continue;}
    lots(s0,r,4,(s,l)=>{const w=16,h=19+(r()*2|0)*3.5;g.at(s,sd*(19+w/2));const c=pick(r,['#d9c7a4','#cfbd9a','#e2d3b4','#c9b592']);g.mat('#a8987c',{t:4}).box(0,0,0,w,4.4,l-.1);g.mat(c,{t:2}).box(0,4.4,0,w,h-4.4,l-.1);g.mat(c).box(0,h,0,w+.8,.5,l);
      g.mat('#4a5560',{r:.5,m:.3}).box(0,h+.5,0,w,5,l-.1,.72,.97);for(let z=-l/2+2;z<l/2-1;z+=3.4){g.mat('#cdbb98').box(-sd*(w/2-1.2),h+.6,z,1.5,2.4,1.5);g.mat('#ffd9a0',{e:.5}).push(-sd*(w/2-.42),h+1,z,face(sd)).quad([-.5,0,0],[.5,0,0],[.5,1.6,0],[-.5,1.6,0]).pop();}
      for(let k=0;k<4;k++)g.mat('#9c5a3c').cyl((r()-.5)*4,h+5.3,(r()-.5)*l*.7,.25,1.4,5);
      g.mat(pick(r,['#8a1622','#143a2c','#1c2c5a','#5a1b4a'])).push(-sd*(w/2+.1),3,0,face(sd)).quad([-l*.42,-.5,2.1],[l*.42,-.5,2.1],[l*.42,.7,0],[-l*.42,.7,0]).pop();g.mat('#ffe2ac',{e:.8,t:18}).push(-sd*(w/2+.06),.4,0,face(sd)).quad([-l*.4,0,0],[l*.4,0,0],[l*.4,2.4,0],[-l*.4,2.4,0]).pop();});
    for(let i=0;i<7;i++){const s=s0+5+i*11;tree(g,f,s,sd*14.2,9.5,r,champ?['#b88f2c','#d0a038','#a3832c']:['#8f8f38','#b0913a'],{n:17,w:.27});}
    for(let i=0;i<5;i++){g.at(s0+r()*76,sd*(16.6+r()));const c=pick(r,['#8a1622','#e9e0cc','#143a6a']);g.mat('#333').cyl(0,0,0,.05,2.4,4);g.mat(c).lathe([[1.6,2.1],[.02,2.7]],8);g.mat('#ddd').cyl(.9,0,0,.4,.75,7);}}
  if(u<76)gantry(g,s0+70,A.H[1],.6,'#2c3a34');if(u>1500&&u<1576)gantry(g,s0+30,A.H[2],.6,'#2c3a34');
},
function london(g,f,s0,u,r){
  lamps(g,s0,'#ffe0b0',1);const river=u>940&&u<1210;
  if(river){for(const sd of [-1,1]){g.mat('#5f97b8',{m:.3,r:.5}).sweep(s0,s0+CH,[[sd*10.8,-.8],[sd*10.8,1.5],[sd*11.3,1.5],[sd*11.3,-1.6]],9.5,sd<0);for(let z=0;z<CH;z+=9.5){g.at(s0+z,sd*11);g.mat('#e6eef2').box(0,0,0,.5,2,.5);}}
    if(u<1000||u>1130)for(const sd of [-1,1]){g.at(s0+30,sd*70,-9);g.mat('#e8e8e8',{r:.4}).box(0,.2,0,8,2.6,30,1.1,1.04);g.mat('#1c2c3c',{t:1}).box(0,2.8,2,6,2.4,20);}return;}
  for(const sd of [-1,1]){const park=(sd>0&&u>540&&u<760)||(sd<0&&u>1260&&u<1480);if(park){for(let i=0;i<5;i++)tree(g,f,s0+8+i*15,sd*(16+r()*5),12,r,LEAF,{n:20});continue;}
    lots(s0,r,4,(s,l,i)=>{const w=14,mod=u>1480&&r()<.45,h=mod?45+r()*70:13+(r()*3|0)*3.4;g.at(s,sd*(16+w/2));
      if(mod){g.mat('#6f8ea3',{t:1}).box(0,0,0,w,h,l-1,.85+r()*.15);return;}
      const c=pick(r,['#8a4a38','#9c5b42','#d8d2c2','#7c4636']);g.mat('#e4dfd2',{t:4}).box(0,0,0,w,4,l);g.mat(c,{t:5}).box(0,4,0,w,h-4,l);g.mat('#e4dfd2').box(0,h,0,w+.6,.6,l);g.mat('#474c55').box(0,h+.6,0,w,3.6,l,.25,.98);g.mat('#7c4636').box(0,h+1.5,l*.4,1.4,4,.9);for(let k=0;k<3;k++)g.mat('#c98a5c').cyl(-.4+k*.4,h+5.5,l*.4,.14,.7,5);
      g.mat(pick(r,['#123524','#7a1020','#14264d','#111'])).push(-sd*(w/2+.12),0,0,face(sd)).box(0,2.9,0,l*.8,.9,.3).pop();g.mat('#ffe6ba',{e:.9,t:18}).push(-sd*(w/2+.06),.5,0,face(sd)).quad([-l*.36,0,0],[l*.36,0,0],[l*.36,2.3,0],[-l*.36,2.3,0]).pop();});
    if(r()<.8){g.at(s0+12+r()*50,sd*12.7);g.mat('#c4111c',{r:.3}).box(0,0,0,.95,2.5,.95).box(0,2.5,0,1,.3,1,.7);g.mat('#ffeec0',{e:.8}).box(0,.6,0,.99,1.6,.6).box(0,.6,0,.6,1.6,.99);}
    if(r()<.7)bus(g,s0+16+r()*44,sd*13.4);else car(g,s0+30,sd*13,'#111');}
  if(u>300&&u<900&&(u/76|0)%2===0&&!airAt(s0+38)){g.at(s0+38,0);for(let x=-10;x<=10;x+=1.6){g.mat(pick(r,['#c4111c','#1c3a94','#f1f1f1'])).quad([x-.6,8.6-Math.cos(x*.15)*.8,0],[x+.6,8.6-Math.cos(x*.15)*.8,0],[x,7.2-Math.cos(x*.15)*.8,0],[x,7.2-Math.cos(x*.15)*.8,0]);}}
  if(u<150&&u>=76)gantry(g,s0+60,A.H[2],.6);if(u>1500&&u<1576)gantry(g,s0+30,A.H[3],.6);
},
function egypt(g,f,s0,u,r){
  const S='#d2a86c';
  if(u>1440&&u<1880){ // 神殿柱廊
    for(const o of [4.75,14.25,23.75,33.25,42.75,52.25,61.75,71.25]){for(const sd of [-1,1])for(const d of [13.4,20]){g.at(s0+o,sd*d);g.mat(S,{t:4}).lathe([[2,0],[1.8,1],[1.55,1.2],[1.5,11],[1.9,12.2],[2.6,14.2],[2.6,14.8]],12);g.mat('#2b6f7c').cyl(0,10.2,0,1.62,.7,12);g.mat('#a5402a').cyl(0,9.2,0,1.62,.5,12);}
      g.at(s0+o,0);g.mat(S,{t:4}).box(0,14.8,0,46,2.2,3.6,1,1,true);}
    for(const sd of [-1,1]){g.mat(S,{t:4}).sweep(s0,s0+CH,[[sd*24,0],[sd*24,17]],9.5,sd<0);g.at(s0+38,sd*23);g.mat('#ffb050',{e:4}).cyl(0,3,0,.5,.7,6,.1);}return;}
  for(const sd of [-1,1]){
    for(let i=0;i<4;i++)if(r()<.75)palm(g,s0+r()*76,sd*(14+r()*16),8+r()*6,r);
    if(u<330||(u>1080&&u<1380))lots(s0,r,4,(s,l)=>{if(r()<.25)return;const w=9+r()*4,h=5+r()*7;g.at(s,sd*(17+w/2+r()*4));const c=pick(r,['#c59a62','#d6b07a','#b58552']);g.mat(c,{t:0,r:.95}).box(0,-.5,0,w,h,l*.8,.95);g.mat(c).box(0,h-.6,0,w,.8,l*.8);for(let z=-l*.28;z<l*.3;z+=2.6){g.mat('#2a1c12').push(-sd*(w/2*.97+.05),h*.5,z,face(sd)).quad([-.45,0,0],[.45,0,0],[.45,1.2,0],[-.45,1.2,0]).pop();}
      g.mat(pick(r,['#a5402a','#2b6f7c','#d9a62c'])).push(-sd*(w/2+.1),2.6,0,face(sd)).quad([-l*.3,-.5,2.4],[l*.3,-.5,2.4],[l*.3,.4,0],[-l*.3,.4,0]).pop();if(r()<.25){g.mat('#e2c08c').cyl(0,h,0,1.3,16,8,1).ball(0,h+17,0,1.6,1.4);}});
    for(let i=0;i<5;i++){g.at(s0+r()*76,sd*(12.5+r()*9),-.2,r()*6);g.mat('#b98b56',{r:.95}).box(0,0,0,1+r()*2,.6+r(),1+r()*2,.6);}}
  if(u>300&&u<380)for(const sd of [-1,1]){g.at(s0+20,sd*13.5);g.mat('#c98f5a',{t:4}).box(0,0,0,4,1.6,4).box(0,1.6,0,2.4,20,2.4,.62);g.mat('#ffd76a',{m:.9,r:.2}).box(0,21.6,0,1.5,1.8,1.5,.01);}
  if(u<76)gantry(g,s0+70,A.H[3],.5,'#9a7142');if(u>1290&&u<1370)gantry(g,s0+30,A.H[4],.5,'#9a7142');
},
function kyoto(g,f,s0,u,r){
  const SK=['#ffd9e4','#ffe6ee','#ffc3d6','#fff2f6'];
  if(u<300){for(let o=3;o<CH;o+=6.3)torii(g,s0+o,10.6,8.4);for(const sd of [-1,1])for(let i=0;i<8;i++)tree(g,f,s0+4+i*9.5,sd*(16+r()*12),13+r()*5,r,['#3c5a2a','#4c6d2c','#2f4c26'],{n:14});return;}
  const bam=u>980&&u<1330,sak=u>1420;
  if(bam){for(const sd of [-1,1]){for(let i=0;i<46;i++){const d=sd*(11.6+Math.pow(r(),1.3)*20),H=13+r()*7;g.at(s0+r()*76,d);f.m.copy(g.m);const lx=-sd*(1.5+r()*2.5);g.mat(pick(r,['#7d9a3a','#93ad4a','#5f8030']),{r:.4});g.beam([0,0,0],[lx*.25,H*.6,0],.2,.16).beam([lx*.25,H*.6,0],[lx,H,0],.16,.05);leaves(f,lx*.8,H*.88,0,2.2,2.8,3,4,r,['#86a83e','#9dbb52','#6c9034']);}
      for(const o of [10,29,48,67]){g.at(s0+o,sd*11.2);toro(g);}}return;}
  for(const sd of [-1,1]){
    if(!sak&&!(sd<0&&u>740&&u<940))lots(s0,r,5,(s,l)=>{const w=10,h=6.4;g.at(s,sd*(16+w/2));g.mat('#4a3426',{r:.8}).box(0,0,0,w,h,l-.3);g.mat('#ffcf8a',{e:1.15}).push(-sd*(w/2+.05),0,0,face(sd));for(let x=-l*.38;x<l*.36;x+=1.3){g.quad([x,.5,0],[x+1,.5,0],[x+1,2.6,0],[x,2.6,0]);if(r()<.6)g.quad([x,3.9,0],[x+1,3.9,0],[x+1,5.2,0],[x,5.2,0]);}g.pop();
      g.mat('#2d3038',{r:.55});eave(g,0,h,0,w+2.6,l+.4,3.2);g.push(-sd*(w/2+.9),0,0);eave(g,0,2.9,0,2,l,.55);g.pop();
      g.mat('#e8391f',{e:1.6}).ball(-sd*(w/2+1.1),2.2,l*.3,.33,1.3,8,5);if(r()<.4)sign(g,A.V[8+(r()*4|0)],-sd*(w/2+1.3),3.6,-l*.25,.9,3.4,0,1);});
    const n=sak?9:4;for(let i=0;i<n;i++)tree(g,f,s0+(i+.5)*76/n,sd*(sak?12.2:13),sak?12.5:8,r,r()<.8||sak?SK:['#c8402a','#e0662c'],{n:sak?44:28,w:sak?.52:.38,trunk:.34,bark:'#3a2a26'});
    if(!sak)for(const o of [10,48]){g.at(s0+o,sd*11.2);toro(g);}else{for(const o of [6,25,44,63]){g.at(s0+o,sd*11);g.mat('#3a2418').box(0,0,0,.16,2.6,.16);g.mat('#ffb060',{e:2.2}).box(0,1.7,0,.6,.9,.6,.85);}}}
  if(u>380&&u<460)gantry(g,s0+30,A.H[4],.8,'#8a2418');if(u>1330&&u<1420)gantry(g,s0+30,A.H[5],.9,'#8a2418');
},
function singapore(g,f,s0,u,r){
  lamps(g,s0,'#eaf4ff');const bay=u>530&&u<1650;
  if(u>1690){return;}
  for(const o of [0,38]){g.at(s0+o,0);g.mat('#cfd6dd',{m:.7,r:.35});const P=[[-12.4,0],[-12,7],[-9,10.6],[0,12],[9,10.6],[12,7],[12.4,0]];for(let i=0;i<6;i++)g.beam([P[i][0],P[i][1],0],[P[i+1][0],P[i+1][1],0],.32);g.mat('#f2f8ff',{e:7});for(const x of [-8,-3,3,8])g.box(x,11-Math.abs(x)*.09,0,2.4,.16,.5,1,1,true);}
  for(const sd of [-1,1]){
    if(sd<0&&bay){g.mat('#9aa4ad',{t:4}).sweep(s0,s0+CH,[[-14,-3.4],[-14,.3]],9.5);for(let i=0;i<4;i++)palm(g,s0+8+i*19,-12.6,8+r()*2,r);if(r()<.6){g.at(s0+30,-45-r()*50,-3);g.mat('#fff').box(0,0,0,4,1.6,14,1.15);g.mat('#ffe2a8',{e:2}).box(0,1.6,1,2.6,1.3,7);}continue;}
    if(u<76||(u>1180&&u<1330)){if(sd>0||u<76)stand(g,s0+38,sd,66,r);continue;}
    lots(s0,r,3,(s,l)=>{const w=20,h=60+r()*120;g.at(s,sd*(27+w/2));g.mat(pick(r,['#4f7086','#6a8494','#3f5a70','#7a7f86']),{t:1}).box(0,0,0,w,h*.75,l-3).box(0,h*.75,0,w*.7,h*.25,(l-3)*.7);g.mat(pick(r,['#21d6ff','#ff3f7a','#ffffff','#8a5bff']),{e:2.4}).box(0,h*.75,0,w+.3,.6,l-2.7);if(r()<.6)sign(g,pick(r,A.SQ),-sd*(w/2+.2),9,0,12,12,face(sd),1.8,11);});
    for(let i=0;i<4;i++)r()<.5?palm(g,s0+8+i*19,sd*14,9,r):tree(g,f,s0+8+i*19,sd*16,11,r,['#3f7a34','#5a9040'],{n:18,w:.42});
    if(r()<.7)sign(g,A.V[12+(r()*2|0)],sd*13,1,20,1.6,6,0,1.5);}
  if(u>=76&&u<152)gantry(g,s0+50,A.H[5],1.3);if(u>1500&&u<1576)gantry(g,s0+30,A.H[6],1.3);
},
function antarctica(g,f,s0,u,r){
  if(u<150)return;
  for(const o of [19,57])for(const sd of [-1,1]){g.at(s0+o,sd*11.1);g.mat('#e8421c').cyl(0,0,0,.09,3,6);g.mat('#5affd0',{e:4}).box(0,3,0,.3,.5,.3);}
  for(const sd of [-1,1]){
    for(let i=0;i<5;i++){const H=3+r()*9;g.at(s0+r()*76,sd*(16+r()*26),-.6,r()*6);g.mat(pick(r,['#5fb4e6','#7cc8ee','#3f94d0']),{t:15});const n=2+(r()*3|0);for(let k=0;k<n;k++){g.push((r()-.5)*4,0,(r()-.5)*4,r()*6,(r()-.5)*.35,(r()-.5)*.35).lathe([[1.4+r(),0],[1.2+r()*.5,H*.6],[.02,H*(.8+r()*.4)]],5,0,0,0,true).pop();}}
    if(r()<.75){const S=s0+15+r()*40,D=sd*(13+r()*3);for(let i=0;i<7;i++){g.at(S+r()*7,D+sd*r()*4,.1,r()*6,.9+r()*.3);penguin(g);}}
    if(r()<.55){g.at(s0+38,sd*(90+r()*60),-2,r()*3);g.mat('#8fd0f0',{t:15}).lathe([[30+r()*16,0],[26,18],[18+r()*8,34],[.1,40+r()*22]],7,0,0,0,true);}}
  if(u>456&&u<540){for(const o of [0,20,40]){g.at(s0+20+o*.9,30,4);g.mat(o===20?'#d32f2f':'#1c64b4',{r:.35}).lathe([[.1,0],[4,.6],[6,3.5],[4.4,6.4],[.1,7]],10);g.mat('#ffe6a8',{e:2.2}).lathe([[5.95,3.1],[5.95,4.2]],10);g.mat('#445');for(const x of [-3,3])for(const z of [-3,3])g.box(x,-5,z,.4,6,.4);}}
  if(u>150&&u<228)gantry(g,s0+50,A.H[6],.9);if(u>1500&&u<1576)gantry(g,s0+30,A.H[7],.9);
},
function newyork(g,f,s0,u,r){
  if(u>226&&u<660){for(const sd of [-1,1]){g.mat('#7d6a58',{m:.4,r:.6}).sweep(s0,s0+CH,[[sd*10.8,-2],[sd*10.8,1.2],[sd*11.6,1.2],[sd*11.6,-2.4]],9.5,sd<0);}for(const o of [0,38]){g.at(s0+o,0,-2.6);g.mat('#5a5048',{m:.4}).box(0,0,0,24,.9,.9,1,1,true);}lamps(g,s0,'#ffe0b0');return;}
  lamps(g,s0,'#ffc890');const ts=u>820&&u<1500;
  for(const sd of [-1,1]){lots(s0,r,ts?3:4,(s,l)=>{const w=20,h=ts?50+r()*70:35+r()*110;g.at(s,sd*(16+w/2));const gl=r()<.35;const c=gl?pick(r,['#4c6478','#5a5f78','#3e5868']):pick(r,['#8a5a44','#a07a5c','#b8a184','#6e5348','#94877a']);
      g.mat(c,{t:gl?1:5}).box(0,0,0,w,h*.62,l-.2).box(0,h*.62,0,w*.76,h*.26,(l)*.76).box(0,h*.88,0,w*.46,h*.12,l*.46);
      if(!gl&&r()<.6){const y=h*.62;g.mat('#6b4a34').cyl(-sd*-7,y+2.4,l*.3,1.7,3,9).lathe([[1.9,0],[.02,1.5]],9,-sd*-7,y+5.4,l*.3);for(const q of [-1,1])g.mat('#333').beam([-sd*-7+q,y,l*.3+q],[-sd*-7+q,y+2.4,l*.3+q],.2);}
      g.mat(pick(r,['#ffe0b0','#d8ecff','#ffc8d8']),{e:1.2,t:18}).push(-sd*(w/2+.06),.4,0,face(sd)).quad([-l*.44,0,0],[l*.44,0,0],[l*.44,3.6,0],[-l*.44,3.6,0]).pop();
      if(ts){let y=5;for(let k=0;k<3;k++){const H=6+r()*8,W=l*(.6+r()*.35);sign(g,pick(r,A.SQ),-sd*(w/2+.5+k*.1),y,(r()-.5)*l*.2,W,H,face(sd),2,11);y+=H+1;}sign(g,A.V[14+(r()*2|0)],-sd*(w/2+1.6),6,l*.35,2.6,10,0,2);if(r()<.7)sign(g,pick(r,A.SQ),-sd*(w/2-3.5),18+r()*10,l/2+.3,9,12,0,2,11);}
      else{for(let k=1;k<5;k++){g.mat('#26221f',{m:.5});const x=-sd*(w/2+.7);g.box(x,3+k*3.4,0,1.3,.12,4,1,1,true).beam([x,3+k*3.4,-1.8],[x,6.4+k*3.4,1.8],.12);}if(r()<.5)sign(g,A.V[14+(r()*2|0)],-sd*(w/2+1.2),4.5,l*.3,1.6,6.4,0,1.6);}});
    for(let i=0;i<4;i++)if(r()<.8){const t=r()<.65;car(g,s0+8+i*18+r()*6,sd*12.5,t?'#f2b705':pick(r,['#111','#ddd','#7a1020']),{taxi:t});}
    g.at(s0+38,sd*11.4);g.mat('#3a3f3a',{m:.5}).cyl(0,0,0,.12,5.6,6).beam([0,5.5,0],[-sd*4,5.8,0],.12);g.mat('#d8a800').box(-sd*4,4.6,0,.45,1.3,.35);g.mat('#28ff6a',{e:4}).box(-sd*4,4.7,.19,.26,.26,.04);
    g.at(s0+60,sd*13);g.mat('#c4b8a8',{e:.25}).cyl(0,0,0,.5,1.1,8).lathe([[.5,1.1],[1.5,4.5],[2.6,9]],8);}
  if(u>140&&u<226)gantry(g,s0+60,A.H[7],1);if(u>1440&&u<1520)gantry(g,s0+30,A.H[8],1);
},
function everest(g,f,s0,u,r){
  const s=s0;if(u>SEG+10)return;
  if(u>60&&u<330){for(let i=0;i<5;i++){g.at(s0+8+i*14,-12.6-r()*2,-.5,r()*.6-.3);g.mat(pick(r,['#f28c1c','#ffd21f','#2a78d0','#d32f3a']),{e:.25,r:.7}).lathe([[2,0],[1.7,.9],[1,1.7],[.02,2]],6,0,0,0,true);}}
  for(const o of [18,56]){if(r()<.9&&!airAt(s0+o)){g.at(s0+o,0);const C=['#1e5bd6','#f4f4f4','#d92727','#1f9a4a','#f2c21a'];const H=9+r()*3;let i=0;g.mat('#6a4a30').box(-11.3,-2,0,.22,H+2,.22).box(11.3,-2,0,.22,H+2,.22);for(let x=-11;x<11;x+=1.15){const y=H-1.9*(1-(x*x)/121),y2=H-1.9*(1-((x+1.15)**2)/121);g.mat(C[i++%5],{r:.85,e:.06}).quad([x,y-1.05,(r()-.5)*.5],[x+1,y2-1.05,(r()-.5)*.5],[x+1,y2,0],[x,y,0]);}}}
  for(let i=0;i<9;i++){const sd=r()<.6?-1:1;g.at(s0+r()*76,sd*(10.9+r()*1.2),-.6,r()*6);g.mat('#6a666a',{t:14}).ball(0,.4,0,.6+r()*1.1,.8,6,4);}
  if(r()<.4){g.at(s0+38,-12.4,-.6);g.mat('#eceae4',{r:.8}).box(0,0,0,2.4,1.4,2.4).ball(0,2.2,0,1.1,1,10,6);g.mat('#e0a92c',{m:.8,r:.3}).cyl(0,3,0,.4,2.4,8,.04);}
  if(u<1450)for(let i=0;i<3;i++){g.at(s0+r()*76,17+r()*14,2+r()*6,r()*6);g.mat('#a9d6f0',{t:15}).lathe([[1.4,0],[1,3],[.02,6+r()*5]],5,0,0,0,true);}
  if(u>76&&u<152)gantry(g,s0+30,A.H[8],.6,'#6a4a30');
}];
function eave(g,x,y,z,w,l,h){ // 日式起翹屋簷
  const a=w/2,b=l/2,c=w*.12,e=l*.42,q=h*.22;g.box(x,y-.25,z,w,.3,l,1,1,true);g.box(x,y+.05,z,w,h*.45,l,.58,.86).box(x,y+.05+h*.45,z,w*.58,h*.55,l*.86,.2,.94);for(const i of [-1,1])for(const j of [-1,1])g.beam([x+i*a*.8,y,z+j*b*.8],[x+i*(a+.5),y+q,z+j*(b+.5)],.3,.14);}
const toro=g=>{g.mat('#8a8780',{r:.95}).cyl(0,0,0,.42,.3,6).cyl(0,.3,0,.18,1.1,6).cyl(0,1.4,0,.42,.2,6);g.mat('#ffc27a',{e:2.6}).box(0,1.6,0,.42,.45,.42);g.mat('#8a8780',{r:.95}).lathe([[.7,0],[.12,.5],[.02,.75]],6,0,2.05,0);};
function torii(g,s,w,h){g.at(s,0);g.mat('#d63a1c',{r:.45,e:.05}).cyl(-w,0,0,.42,h,9,.36).cyl(w,0,0,.42,h,9,.36).box(0,h-1.9,0,w*2+1.4,.6,.5,1,1,true).box(0,h,0,w*2+3.2,.6,.75,1.02,1,true);g.mat('#1c1512').box(0,h+.6,0,w*2+3.8,.38,.95,1.02,1).cyl(-w,0,0,.5,.9,9).cyl(w,0,0,.5,.9,9);}
const penguin=g=>{g.mat('#14161c',{r:.5}).lathe([[.05,0],[.26,.12],[.3,.45],[.2,.82],[.17,1],[.02,1.14]],8);g.mat('#f4f4f0').push(0,0,-.07).lathe([[.05,.05],[.24,.16],[.27,.45],[.17,.78],[.02,.84]],8).pop();g.mat('#f2a21a').box(0,.96,-.2,.07,.06,.18).box(-.1,0,-.12,.12,.06,.24).box(.1,0,-.12,.12,.06,.24);g.mat('#14161c').beam([-.28,.7,0],[-.42,.25,0],.09).beam([.28,.7,0],[.42,.25,0],.09);};
// ---------- 地標與銜接橋段（獨立網格，可視距離較遠） ----------
export const LM=[];
const lm=(s,range,fn,o={})=>LM.push({s,range,fn,c:o.c??cityAt(s),span:o.span||0,tr:o.tr||0});
lm(B(0)+720,900,(g)=>{ // 台北 101
  g.at(B(0)+720,78,0,PI/4*0,.62);const M=()=>g.mat('#3f8f86',{t:1,r:.2,m:.6});M();g.box(0,0,0,86,26,70);g.box(0,26,0,62,92,62,.72);let y=118;for(let i=0;i<8;i++){M();g.box(0,y,0,42,33,42,1.2);g.mat('#8fe8d0',{e:1.5}).box(0,y+33,0,51,1.2,51);for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]])g.mat('#ffd98a',{e:1.1}).box(a*24,y+27,b*24,3+Math.abs(b)*6,5,3+Math.abs(a)*6);y+=34;}
  M();g.box(0,y,0,30,18,30,.8).box(0,y+18,0,18,20,18,.7);g.mat('#ff4fb0',{e:3}).cyl(0,y+38,0,3.2,16,8,2);g.mat('#c8d6d6',{m:.8,r:.3}).cyl(0,y+54,0,1.6,56,8,.2);g.mat('#ff2a2a',{e:8}).ball(0,y+110,0,1.6);});
lm(B(1)+250,800,(g)=>{ // 凱旋門
  g.at(B(1)+250,0);const M=()=>g.mat('#d8c39c',{t:4});arch(g,11.6,17,24,40,18,M);M();g.box(0,41.4,0,46,6,17).box(0,47.4,0,48,1,19);for(const x of [-18,18])for(const z of [9.4,-9.4]){g.mat('#bda67e').box(x,5,z,7,.8,2);for(let i=0;i<5;i++)g.box(x-2.4+i*1.2,5.8,z,1,4.6+((i*7)%3),1.2,.6);g.box(x,24,z*.99,8,6,.5);}
  for(let x=-22;x<23;x+=3)for(const z of [8.8,-8.8])g.mat('#c4ae84').box(x,42,z,1.4,3.6,.5);sign(g,A.S[3],0,22,0,7,9,0,.4);});
lm(B(1)+560,1000,(g)=>{ // 艾菲爾鐵塔（從塔底穿過）
  g.at(B(1)+560,0);const K='#7a5638',w=h=>h<46?lerp(47,27,Math.pow(h/46,.8)):h<92?lerp(27,14,(h-46)/46):lerp(14,2.2,Math.pow((h-92)/150,.62)),t=h=>h<46?lerp(13,9,h/46):h<92?lerp(9,7,(h-46)/46):0;g.mat(K,{r:.55,m:.45});
  const L=[0,8,16,24,32,40,48,58,68,80,92];for(const a of [-1,1])for(const b of [-1,1]){g.mat('#a89a80',{t:4}).box(a*41,0,b*41,17,4,17,.9);g.mat(K,{r:.55,m:.45,e:.05});for(let i=0;i<L.length-1;i++){const P=(h,p,q)=>[a*(w(h)-p*t(h)),h+2,b*(w(h)-q*t(h))];for(const [p,q] of [[0,0],[1,0],[0,1],[1,1]])g.beam(P(L[i],p,q),P(L[i+1],p,q),1.1);
      for(const [p,q,p2,q2] of [[0,0,1,0],[0,0,0,1],[1,1,1,0],[1,1,0,1]]){g.beam(P(L[i],p,q),P(L[i+1],p2,q2),.5);g.beam(P(L[i],p2,q2),P(L[i+1],p,q),.5);g.beam(P(L[i+1],p,q),P(L[i+1],p2,q2),.5);}}}
  for(let h=92;h<236;h+=9){const h2=h+9;for(const [a,b,c,d] of [[-1,-1,1,-1],[1,-1,1,1],[1,1,-1,1],[-1,1,-1,-1]]){const p=[a*w(h),h+2,b*w(h)],q=[c*w(h),h+2,d*w(h)],p2=[a*w(h2),h2+2,b*w(h2)],q2=[c*w(h2),h2+2,d*w(h2)];g.beam(p,p2,1);g.beam(p,q2,.42);g.beam(q,p2,.42);g.beam(p2,q2,.42);}}
  for(const [h,W] of [[46,62],[92,34],[232,11]]){g.box(0,h+1,0,W,3.4,W,1.04,1.04,true);g.mat('#ffca70',{e:2.2}).box(0,h+4.6,0,W*1.05,.5,W*1.05);g.mat(K,{r:.55,m:.45,e:.05});}
  for(const z of [-40,40])for(let i=0;i<14;i++){const a=i/14*PI,b=(i+1)/14*PI;g.beam([Math.cos(a)*32,10+Math.sin(a)*33,z*(1-.35*Math.sin(a))],[Math.cos(b)*32,10+Math.sin(b)*33,z*(1-.35*Math.sin(b))],1.3);}
  g.cyl(0,238,0,3,8,8,1.5).cyl(0,246,0,.6,22,6,.1);g.mat('#ffe9b0',{e:6}).ball(0,246,0,2.2);});
lm(B(2)+640,800,(g)=>{ // 大笨鐘與國會
  g.at(B(2)+640,34);const M=(c='#c2a468')=>g.mat(c,{t:4});M();g.box(0,0,0,13,58,13);for(const a of [-1,1])for(const b of [-1,1]){M('#d2b67c');g.box(a*6.3,0,b*6.3,1.7,76,1.7);g.mat('#c9a94a',{m:.5}).box(a*6.3,76,b*6.3,1.7,5,1.7,.02);}M('#d2b67c');g.box(0,58,0,15.5,15,15.5);for(const [ry,x,z] of [[0,0,7.85],[PI/2,7.85,0],[-PI/2,-7.85,0],[PI,0,-7.85]])sign(g,A.S[0],x,59.5,z,11.5,11.5,ry,1.5);M();g.box(0,73,0,13,7,13);g.mat('#39454a',{r:.5,m:.3}).box(0,80,0,14.5,8,14.5,.62);g.mat('#ffd98a',{e:2}).box(0,88,0,7,4,7);g.mat('#39454a',{m:.3}).box(0,92,0,8.6,18,8.6,.02);g.mat('#ffd36a',{m:.9,r:.2}).cyl(0,109,0,.3,6,5,.05);
  for(let i=1;i<8;i++){g.at(B(2)+650+i*15,40);g.mat('#c2a468',{t:2}).box(0,0,0,18,20,15);M('#d2b67c');g.box(-9,0,-7,1.6,26,1.6);g.mat('#39454a').box(-9,26,-7,1.7,4,1.7,.02);g.mat('#39454a').box(0,20,0,18,6,15,.2,1);}
  g.at(B(2)+780,46);M();g.box(0,0,0,22,82,22);for(const a of [-1,1])for(const b of [-1,1])g.box(a*11,0,b*11,4,90,4).box(a*11,90,b*11,4,8,4,.05);},{span:80});
lm(B(2)+1085,900,(g)=>{ // 倫敦塔橋（從塔門穿過）
  const M=()=>g.mat('#b9ab90',{t:4});for(const o of [-42,42]){g.at(B(2)+1085+o,0);arch(g,11.4,8,17,46,17,M);g.mat('#b9ab90',{t:2}).box(0,20,0,33.6,24,17.4);for(const a of [-1,1])for(const b of [-1,1]){M();g.box(a*17,-10,b*8.5,4.4,64,4.4);g.mat('#46566a',{r:.5}).box(a*17,54,b*8.5,5,13,5,.02);}g.mat('#46566a',{r:.5}).box(0,47,0,30,20,15,.12);g.mat('#ffd36a',{m:.9}).cyl(0,67,0,.4,6,5,.05);M();g.box(-14,-10,0,14,10,30).box(14,-10,0,14,10,30);}
  g.at(B(2)+1085,0);for(const x of [-9,9]){g.mat('#5f97b8',{m:.3,r:.5}).box(x,37,0,5,4.4,68,1,1,true);g.mat('#e9eef2').box(x,38.5,0,5.2,.5,68);g.mat('#ffe0a0',{e:1.5}).box(x,41.5,0,5,.3,68);}
  for(const e of [-1,1])for(const sd of [-1,1]){let p=null;for(let i=0;i<=9;i++){const t=i/9,q=place(B(2)+1085+e*(50+t*85),sd*13.6,3+38*Math.pow(1-t,2.2));const v=[q.x-g.o[0],q.y-g.o[1],q.z-g.o[2]];const m=g.m.clone();g.m.identity();g.mat('#5f97b8',{m:.3,r:.5});if(p)g.beam(p,v,1.3);g.mat('#e9eef2').beam([v[0],v[1]-3-38*Math.pow(1-t,2.2),v[2]],v,.3);g.m=m;p=v;}}},{span:140});
const wheel=(s,d,R,col,neon)=>lm(s,800,(g)=>{g.at(s,d,-2,.5);const C=R+8;g.mat(col,{m:.5,r:.35}).torus(0,C,2,R,.8,48,6).torus(0,C,-2,R,.8,48,6);g.mat(neon,{e:3}).torus(0,C,0,R+.6,.35,64,5);for(let i=0;i<28;i++){const a=i/28*2*PI,x=Math.cos(a),y=Math.sin(a);g.mat('#dfe8ee',{m:.5}).beam([0,C,0],[x*R,C+y*R,0],.18);g.mat('#cfe6f5',{r:.1,m:.4,e:.3}).ball(x*(R+4),C+y*(R+4),0,2.2,.8,8,5);}g.mat(col,{m:.5}).beam([-R*.55,0,14],[0,C,0],2.2,1.4).beam([R*.55,0,14],[0,C,0],2.2,1.4).ball(0,C,0,3);});
wheel(B(2)+1370,-74,56,'#e8eef2','#ff5a8a');wheel(B(5)+1490,-96,66,'#dfe6ee','#42e0ff');
const pyr=(s,d,W,H)=>lm(s,1100,(g)=>{g.at(s,d,-8,.25);const n=26;for(let i=0;i<n;i++){const w=W*(1-i/n);g.mat(i>n-5?'#ecd9ae':'#cfa263',{t:4}).box(0,H*i/n,0,w,H/n,w,.985);}g.mat('#d9b27a',{t:8}).box(0,-4,0,W*1.3,5,W*1.3,.9);});
pyr(B(3)+560,150,150,104);pyr(B(3)+820,-175,170,116);pyr(B(3)+1090,135,110,74);
lm(B(3)+660,700,(g)=>{ // 人面獅身像
  g.at(B(3)+660,-42,-1,-PI/2-.5,1.25);const M=()=>g.mat('#c79a5e',{t:4});M();g.box(0,0,8,12,10,34,.8,.95).box(0,8,18,11,4,12,.7);for(const x of [-4.4,4.4])g.box(x,0,-17,3.4,3.6,20,.9);g.box(0,8,-7,8.6,6,8,.8).push(0,13,-9);g.mat('#c79a5e',{r:.95}).ball(0,3.6,0,3.5,1.25,12,8);g.mat('#b98a4c',{t:0});g.box(0,-1.5,1.6,11,8,3.4,.62,.8).box(0,5.8,.6,7,2,5.6,.6);g.mat('#8a6236').box(-1.3,4.2,-3.2,1.1,.5,.5).box(1.3,4.2,-3.2,1.1,.5,.5).box(0,2.4,-3.5,.9,1.6,.7,.5).box(0,1.5,-3.3,2,.4,.5);g.pop();});
const pagoda=(s,d,k=1)=>lm(s,700,(g)=>{g.at(s,d,1,.3,k);g.mat('#8f8a80',{t:4}).box(0,-3,0,20,4.5,20);let y=1.5,w=11.5;for(let i=0;i<5;i++){g.mat('#a83a22',{r:.6}).box(0,y,0,w,5,w);g.mat('#ffd296',{e:1.2});for(const [ry,x,z] of [[0,0,1],[PI/2,1,0],[-PI/2,-1,0],[PI,0,-1]])g.push(x*(w/2+.06),y+1,z*(w/2+.06),ry).quad([-w*.3,0,0],[-w*.08,0,0],[-w*.08,2.6,0],[-w*.3,2.6,0]).quad([w*.08,0,0],[w*.3,0,0],[w*.3,2.6,0],[w*.08,2.6,0]).pop();g.mat('#2c2f36',{r:.6});eave(g,0,y+5,0,w+7,w+7,2.8);y+=7;w-=1.15;}g.mat('#d8a83a',{m:.9,r:.25}).cyl(0,y+.5,0,.25,11,6,.08);for(let i=0;i<7;i++)g.torus(0,y+3+i,0,.8-.06*i,.13,12,4,'z');});
pagoda(B(4)+560,42,1.25);pagoda(B(4)+1380,-48,1.4);
lm(B(4)+850,500,(g)=>{ // 金閣
  g.at(B(4)+850,-44,-.4,.2,1.3);const G=()=>g.mat('#f0b429',{m:.85,r:.28,e:.18});g.mat('#6a4a30').box(0,-1,0,19,1.6,16);g.mat('#7a5a3c').box(0,.6,0,14,4.2,11);g.mat('#ffe0a8',{e:1}).box(0,1.2,0,14.1,2.4,8);G();g.box(0,4.8,0,17,.5,14,1,1,true).box(0,5.3,0,13.6,4.2,10.8);g.mat('#5a4030',{r:.6});eave(g,0,9.5,0,18,15,2);G();g.box(0,11.2,0,8.4,3.8,8.4);g.mat('#5a4030',{r:.6});eave(g,0,15,0,12.6,12.6,2.8);G();g.cyl(0,17.5,0,.2,2,6).ball(0,19.6,0,.7);});
lm(B(5)+900,900,(g)=>{ // 濱海灣三塔與空中花園
  const at=()=>g.at(B(5)+900,-150,-3,.12,.9);at();for(const z of [-62,0,62]){for(const x of [-1,1]){g.push(x*7,0,z,0,0,x*.05);g.mat('#9fb4c4',{t:1}).box(0,0,0,11,128,40,.92);g.pop();}g.mat('#7ae8ff',{e:2}).box(15,2,z,.6,122,.7);}
  g.mat('#e6ebee',{r:.4});g.push(0,127,0);for(let i=0;i<14;i++){const a=(i-7)/7,b=(i-6)/7,w=x=>17*Math.sqrt(Math.max(.02,1-x*x*.96));g.quad([-w(a),0,a*112],[w(a),0,a*112],[w(b),0,b*112],[-w(b),0,b*112]).quad([w(a),0,a*112],[w(a)*1.1,7,a*114],[w(b)*1.1,7,b*114],[w(b),0,b*112]).quad([-w(b),0,b*112],[-w(b)*1.1,7,b*114],[-w(a)*1.1,7,a*114],[-w(a),0,a*112]).quad([-w(a)*1.1,7,a*114],[-w(b)*1.1,7,b*114],[w(b)*1.1,7,b*114],[w(a)*1.1,7,a*114]);}g.mat('#b48cff',{e:3}).box(0,-.8,0,14,.7,190,1,1,true);g.mat('#ffd9a0',{e:2}).box(6,7,0,9,1.6,150);g.pop();
  g.mat('#dfe9ee',{r:.3,e:.25});for(let i=0;i<9;i++){const a=(i-4)*.33;g.push(38,0,95,-a);g.beam([0,2,0],[12,20-Math.abs(i-4)*1.6,0],4.5,1);g.pop();}});
lm(B(5)+420,600,(g)=>{ // 擎天巨樹
  for(const [o,d,H] of [[-70,-30,34],[-30,-44,44],[-34,30,38],[10,-30,38],[24,34,46],[62,-34,30],[70,30,32]]){g.at(B(5)+420+o,d);g.mat('#5b2a6e',{r:.6,e:.35}).lathe([[3,0],[2,H*.3],[1.8,H*.7],[3.6,H*.88],[H*.33,H]],14);for(let i=0;i<20;i++){const a=i/20*2*PI,c=Math.cos(a),s=Math.sin(a);g.mat(i%2?'#ff4fd8':'#7a5bff',{e:3});g.beam([c*2.3,H*.55,s*2.3],[c*4.2,H*.87,s*4.2],.18).beam([c*4.2,H*.87,s*4.2],[c*H*.36,H*1.02,s*H*.36],.2,.1);}g.mat('#3fe08a',{e:.5});g.torus(0,0,0,0.01,0.01,3,3);}},{span:80});
lm(B(6)-40,700,(g)=>{ // 破冰貨輪甲板
  const s0=B(6)-190,s1=B(6)+110;for(const sd of [-1,1]){g.mat('#b3261c',{r:.5,m:.2}).sweep(s0,s1,[[sd*20,0],[sd*20.4,-9],[sd*18,-14]],10,sd<0);g.mat('#e9edf0').sweep(s0,s1,[[sd*20.05,-.2],[sd*20.2,-2]],10,sd<0);g.mat('#4d5a60',{r:.6,m:.3}).sweep(s0,s1,[[sd*10.4,0],[sd*20,0]],10,sd<0);g.mat('#f2f2f2').sweep(s0,s1,[[sd*19.7,1],[sd*19.7,1.14]],10,sd<0);
    const r=rng(41+sd);for(let k=0;k<11;k++){const s=s0+14+k*25;if(s>s1-20)break;for(let y=0;y<1+(r()*3|0);y++){g.at(s+r()*2,sd*15.4,y*2.9);g.mat(pick(r,['#c8451c','#1d5fa8','#2c8a5a','#d8a21c','#8a8f94']),{r:.6,m:.2}).box(0,0,0,5.4,2.8,12);}}
    for(const s of [s0+60,s0+200]){g.at(s,sd*18.6);g.mat('#ffc21c',{r:.5}).box(0,0,0,1.6,26,1.6).beam([0,24,0],[-sd*17,31,-6],1.1,.5);g.mat('#fff2c8',{e:6}).box(-sd*1,20,0,1,.6,1);}}
  g.at(s0+84,0);g.mat('#eef2f4',{r:.4}).box(-15.5,0,0,8,24,16).box(15.5,0,0,8,24,16).box(0,13,0,40,9,16,1,1,true);g.mat('#ffe9b0',{e:1.6}).box(0,17,8.05,36,2.4,.1);g.mat('#b3261c').cyl(12,24,0,3,10,12,2.6).cyl(-12,24,0,3,10,12,2.6);sign(g,A.H[6],0,13.2,8.2,9,3.4,0,1.2);
  g.at(s1,0);for(const sd of [-1,1])g.mat('#b3261c',{r:.5}).beam([sd*20,-6,0],[sd*11.4,-4,-22],8,3);},{span:260,tr:6});
lm(B(6)+1100,600,(g)=>{for(const [o,k] of [[-120,1],[60,1.25],[240,1.1]]){g.at(B(6)+1100+o,0);const r=rng(o+400);g.mat('#6cc0ea',{t:15});for(const sd of [-1,1]){let p=[sd*16*k,-2,0];for(let i=1;i<=6;i++){const a=i/6*PI/2,q=[sd*Math.cos(a)*16*k+(r()-.5)*1.5,Math.sin(a)*17*k,(r()-.5)*2];if(i===6)q[0]=0;g.beam(p,q,8-i*.6,7.4-i*.6);p=q;}}for(let i=0;i<9;i++){const x=(i-4)*2.6*k;g.push(x,13*k-Math.abs(x)*.42,0).lathe([[.5,0],[.02,-3-r()*2]],5,0,0,0,true).pop();}}},{span:240});
lm(B(7)+445,900,(g)=>{ // 布魯克林大橋
  const S=B(7)+445,O=[-115,115];for(const o of O){g.at(S+o,0);arch(g,11.6,16,19,56,11,()=>g.mat('#a08a72',{t:4}));g.mat('#a08a72',{t:4}).box(-15.3,-18,0,9,18,15).box(15.3,-18,0,9,18,15).box(0,57,0,40,3,13);}
  const m0=g.m.clone();g.m.identity();const P=(s,d,h)=>{const q=place(s,d,h);return[q.x-g.o[0],q.y-g.o[1],q.z-g.o[2]];};for(const sd of [-1,1]){let p=null;for(let i=-16;i<=16;i++){const x=i*14,a=Math.abs(x),h=a<115?4+52*Math.pow(a/115,2):56-52*(a-115)/112,v=P(S+x,sd*12.4,h);g.mat('#c9ccd0',{m:.5,r:.4});if(p)g.beam(p,v,.5);g.beam(P(S+x,sd*12.4,0),v,.13);g.mat('#ffe6b0',{e:5}).ball(v[0],v[1]+.4,v[2],.4,1,5,3);p=v;}}g.m=m0;},{span:240});
lm(B(7)+560,900,(g)=>{ // 自由女神
  g.at(B(7)+560,-120,-16,PI*.62,1.15);g.mat('#7d7a6c',{t:7}).cyl(0,0,0,40,2.5,14);g.mat('#b8a88a',{t:4}).box(0,2,0,34,9,34,.92).box(0,11,0,16,26,16,.8);g.push(0,37,0);const C=()=>g.mat('#6fae98',{r:.7,e:.12});C();g.lathe([[5.4,0],[5,6],[4,16],[3.6,22],[4,26],[3.2,29],[1.3,30.5]],14);for(let i=0;i<14;i++){const a=i/14*2*PI;g.beam([Math.sin(a)*5.5,0,Math.cos(a)*5.5],[Math.sin(a)*3.5,22,Math.cos(a)*3.5],.8,.5);}g.ball(0,33,0,2.2,1.25,12,8);g.cyl(0,34.4,0,2.4,.9,12);for(let i=0;i<7;i++){const a=(i-3)*.42;g.beam([Math.sin(a)*2.2,35,-Math.cos(a)*2.2],[Math.sin(a)*5,37.6,-Math.cos(a)*5],.45,.08);}
  g.beam([3,27,0],[6.4,35,-1],2.4,1.7).beam([6.4,35,-1],[7,44,-1],1.6,1.1).cyl(7,44,-1,1,1.8,8,1.7);g.mat('#ffc24a',{e:6}).ball(7,47.4,-1,1.3,1.7,8,6);C();g.beam([-3.4,26,0],[-5,20,-3],2.2,1.6).box(-4.6,18.5,-4,3.6,6,1,.95);g.pop();});
lm(B(7)+1350,1000,(g)=>{ // 帝國大廈
  g.at(B(7)+1350,74);const M=()=>g.mat('#b7a68e',{t:5});M();g.box(0,0,0,62,24,50).box(0,24,0,48,64,40).box(0,88,0,38,92,32).box(0,180,0,30,26,26).box(0,206,0,22,12,20);g.mat('#d0d4da',{m:.6,r:.3}).cyl(0,218,0,7,24,12,5).lathe([[5,0],[1.4,8]],12,0,242,0).cyl(0,250,0,1.1,38,6,.2);g.mat('#ff4a3a',{e:2.4}).box(0,206,0,22.4,10,20.4,.98);g.mat('#ff2a2a',{e:8}).ball(0,288,0,1.3);});
lm(LEN-20,1500,(g)=>{ // 聖母峰終點
  g.at(LEN-20,0);g.mat('#1b1e28',{r:.4,m:.4}).box(-11.6,-1,0,1.8,12,1.8).box(11.6,-1,0,1.8,12,1.8).box(0,10,0,26,4.6,1.6,1,1,true);sign(g,A.H[9],0,10.2,.85,9,4.2,0,1.2);sign(g,A.H[10],-8,10.6,.85,6,3,0,1);sign(g,A.H[11],8,10.6,.85,6,3,0,1);
  g.at(LEN+250,0,-6);g.mat('#6a676c',{t:14}).lathe([[90,-60],[52,-18],[24,8],[9,24],[1,34]],11,0,0,0,true);g.mat('#c8ccd2',{m:.6}).cyl(0,33,0,.16,8,6);sign(g,A.S[3],2.2,38,0,4.2,2.6,0,.5);},{span:260});
// 第 1、2 關的終點門
for(const l of LEVELS.slice(0,2))lm(l.fin,900,(g)=>{g.at(l.fin,0);g.mat('#1b1e28',{r:.4,m:.4}).box(-11.6,-1,0,1.8,12,1.8).box(11.6,-1,0,1.8,12,1.8).box(0,10,0,26,4.6,1.6,1,1,true);sign(g,A.H[9],0,10.2,.85,9,4.2,0,1.2);sign(g,A.H[10],-8,10.6,.85,6,3,0,1);sign(g,A.H[11],8,10.6,.85,6,3,0,1);for(const x of [-11.6,11.6])g.mat('#ffd21f',{e:2.4}).box(x,-1,.95,.5,12,.1);});
// 銜接 1：運輸機
lm(B(1)-30,900,(g)=>{const a=B(1)-128,b=B(1)+70,R=13;const arc=arcPts(R,3.6,-.28,PI+.28,18);g.mat('#aeb8c2',{r:.4,m:.6,e:.05}).sweep(a,b,arcPts(R+.7,3.6,-1.2,PI+1.2,24),14,true);g.mat('#59636e',{r:.6,m:.4,e:.16}).sweep(a,b,arc,14);
  for(let s=a+3;s<b;s+=11){g.at(s,0);g.mat('#8d98a3',{m:.6,r:.4});for(let i=0;i<18;i++)g.beam([arc[i][0]*.975,3.6+(arc[i][1]-3.6)*.975,0],[arc[i+1][0]*.975,3.6+(arc[i+1][1]-3.6)*.975,0],.4);}
  for(const x of [-4,4])for(let s=a+6;s<b;s+=9){g.at(s,x);g.mat('#eaf5ff',{e:7}).box(0,15.1,0,.5,.12,5,1,1,true);}for(const sd of [-1,1])for(let s=a+4;s<b;s+=5.5){g.at(s,sd*10.75);g.mat(sd<0?'#ff3a2a':'#2aff8a',{e:4}).box(0,1.2,0,.12,.3,1.2);}
  g.at(a,0);g.mat('#d3102b',{e:1.3}).torus(0,3.6,0,R+.4,.5,40,6);g.mat('#aeb8c2',{r:.4,m:.6}).box(0,16.8,-10,2.4,34,20,1,.55).box(0,50,-12,64,1.8,13,1,.7);sign(g,A.H[10],0,17.6,1,12,5,0,2);
  g.at(a+105,0);for(const sd of [-1,1]){g.push(sd*62,14,0,sd*.12,0,-sd*.05);g.mat('#aeb8c2',{r:.4,m:.6}).box(0,0,0,100,2,22,1,.7,true);g.pop();for(const x of [28,52]){g.push(sd*x,10,-9,0,PI/2);g.mat('#d8dee4',{m:.5}).lathe([[2,-7],[3,-3],[3,4],[2.4,6]],12);g.pop();}}},{span:240,tr:1});
// 銜接 2：海底隧道
lm(B(2),500,(g)=>{const a=B(2)-130,b=B(2)+130,R=12.6;g.mat('#8b9094',{r:.7,t:4,e:.05}).sweep(a,b,arcPts(R,3,-.24,PI+.24,20),13);for(let s=a;s<=b;s+=13){g.at(s,0);const m=Math.abs(s-B(2))<65;g.mat(m?'#39c8ff':'#fff0c8',{e:m?3.5:3});const p=arcPts(R-.15,3,.1,PI-.1,18);for(let i=0;i<18;i++)g.beam([p[i][0],p[i][1],0],[p[i+1][0],p[i+1][1],0],.28);}
  for(const sd of [-1,1])g.mat('#ffffff',{e:3.4}).sweep(a,b,[[sd*11.3,1.5],[sd*11.35,1.72]],13,sd<0);
  for(const [s,z] of [[a,1],[b,-1]]){g.at(s,0);arch(g,12.7,3,26,20,3,()=>g.mat('#a7a59c',{t:4}));g.mat('#5c6b45',{t:7}).box(-40,0,-z*14,28,17,32,.8).box(40,0,-z*14,28,17,32,.8);sign(g,A.H[z>0?2:1],0,15.6,z*2.6,9,4,z>0?0:PI,1.2);}},{span:280,tr:2});
// 銜接 7：冰洞 → 地鐵
lm(B(7),500,(g)=>{const a=B(7)-120,m=B(7),b=B(7)+130,r=rng(8);const base=arcPts(13,3,-.3,PI+.3,14).map(p=>[p[0]*(1+r()*.12),p[1]*(1+r()*.12)]);g.mat('#3f9fdc',{t:15}).sweep(a,m+6,base,10);
  for(let i=0;i<60;i++){const s=a+r()*122,x=(r()-.5)*20;g.at(s,x,13.5-Math.abs(x)*.35);g.mat('#a8e4ff',{t:15,e:.4}).lathe([[.5,1.5],[.02,-1.5-r()*3.4]],5,0,0,0,true);}for(let i=0;i<14;i++){g.at(a+6+i*8.5,(i%2?1:-1)*11.4,0);g.mat(i%3?'#38b8ff':'#6affd8',{e:2.6}).lathe([[.7,0],[.02,2.2+r()*2]],5,0,0,0,true);}
  g.at(a,0);g.mat('#8fd0f0',{t:15});for(let i=0;i<15;i++){const q=i/14*PI,R=17;g.push(Math.cos(q)*R,Math.sin(q)*R,0,r()*3).ball(0,0,0,5+r()*2.4,1,6,4).pop();}
  g.mat('#e6e0d0',{r:.25,t:13}).sweep(m,b,[[11.6,0],[11.6,4.2],[10.2,7.6],[6.4,9],[-6.4,9],[-10.2,7.6],[-11.6,4.2],[-11.6,0]],10);for(const sd of [-1,1]){g.mat('#1d6a4a',{e:.3}).sweep(m,b,[[sd*11.5,2.5],[sd*11.5,3.1]],10,sd<0);}
  for(let s=m+5;s<b;s+=10){g.at(s,0);g.mat('#24503c',{m:.4}).box(-10.9,0,0,.6,7.4,.6).box(10.9,0,0,.6,7.4,.6).box(0,8.3,0,18,.5,.6,1,1,true);g.mat('#fff6dc',{e:7}).box(-3.4,8.1,3,.4,.14,5,1,1,true).box(3.4,8.1,3,.4,.14,5,1,1,true);if(((s-m)/10|0)%3===1){sign(g,A.H[7],-11.3,3.6,0,5,2,PI/2,1.3);sign(g,A.SQ[0],11.3,3.5,0,4,3,-PI/2,1.3);}}
  g.at(b,0);g.mat('#6e5348',{t:5}).box(-18,0,8,12,26,16).box(18,0,8,12,26,16).box(0,9.2,8,24.2,17,16,1,1,true);sign(g,A.SQ[2],0,11,-.2,12,12,PI,2,11);},{span:260,tr:7});
// ---------- 區塊建造 ----------
function buildRoad(s0){const q=place(s0+CH/2,0),o=[q.x,q.y,q.z],D=[-10.4,-8.5,-4.2,0,4.2,8.5,10.4],n=CH/DS4,P=[],Nn=[],U=[],X=[],I=[];const t={};
  for(let i=0;i<=n;i++){const s=s0+i*DS4,c=cityAt(s),e=ENV[c].surf,k=curv(s);const ship=s>B(6)-190&&s<B(6)+110,tn=TR.some((T,j)=>T&&T.tube&&s>B(j)+T.tube[0]&&s<B(j)+T.tube[1]);const ty=ship?1:(c===4?2:(s>B(1)-128&&s<B(1)+70?1:0));let sn=e[0],sa=e[1];if(tn||ship){sn=0;sa=0;}
    const y=roadY(s),sl=(roadY(s+2)-roadY(s-2))/4;for(const d of D){place(s,d,0,t);P.push(t.x-o[0],y-o[1]+.02,t.z-o[2]);const l=Math.hypot(1,sl);Nn.push(-Math.sin(t.h)*sl/l,1/l,Math.cos(t.h)*sl/l);U.push(d,s);X.push(k,sn,sa,ty);}}
  const w=D.length;for(let i=0;i<n;i++)for(let j=0;j<w-1;j++){const a=i*w+j;I.push(a,a+1,a+w+1,a,a+w+1,a+w);}
  const g=new THREE.BufferGeometry(),F=(a,k)=>new THREE.BufferAttribute(new Float32Array(a),k);g.setAttribute('position',F(P,3));g.setAttribute('normal',F(Nn,3));g.setAttribute('uv',F(U,2));g.setAttribute('aux',F(X,4));g.setIndex(I);g.computeBoundingSphere();return[g,o];}
const DS4=4;
const GD=[10.3,13,16,21,28,38,52,72,100,140,200,290];
function buildGround(s0,o,seaOnly){const g=new Geo(...o),n=8,st=CH/n,F=field(s0+CH/2);g.m.identity();const pt=(s,d,h)=>{const q=place(s,d,h);if(F){const a=Math.abs(d),D=otherDist(F,s,q.x,q.z),w=smooth(11,18,a);q.y=lerp(flatY(s),blendY(F,q.x,q.z),w)+h*(1-smooth(.25,.5,a/(a+D)));}return[q.x-o[0],q.y-o[1],q.z-o[2]];};
  const own=(s,d)=>{const q=place(s,d,0),D=otherDist(F,s,q.x,q.z);return D<13?-9:D>=Math.abs(d)-1?1:0;};
  const H=new Map(),gh=(i,k)=>{const key=i*100+k;let v=H.get(key);if(!v){const d=k<0?GD[-k-1]*-1:GD[k-1],s=s0+i*st;v=gnd(s,d);H.set(key,v);}return v;};
  const nrm=(s,d)=>{const e=2,a=pt(s-e,d,gnd(s-e,d)[0]),b=pt(s+e,d,gnd(s+e,d)[0]),c=pt(s,d-e,gnd(s,d-e)[0]),f=pt(s,d+e,gnd(s,d+e)[0]);const x=[f[0]-c[0],f[1]-c[1],f[2]-c[2]],y=[b[0]-a[0],b[1]-a[1],b[2]-a[2]];const m=[x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0]];const l=Math.hypot(...m)||1;return m.map(v=>v/l*(m[1]<0?-1:1));};
  const c=cityAt(s0+1),rough=c===3||c===6||c===8||c===4;
  for(let i=0;i<n;i++)for(const sd of [-1,1])for(let k=1;k<GD.length;k++){const A=gh(i,sd*k),Bv=gh(i+1,sd*k),C=gh(i,sd*(k+1)),D=gh(i+1,sd*(k+1)),s=s0+i*st,d=sd*GD[k-1],e=sd*GD[k];if(F&&k>1){const w=own(s,d)+own(s,e)+own(s+st,d)+own(s+st,e);if(w<=0)continue;}const mid=gnd(s+st/2,(d+e)/2);g.mat(mid[1],{t:mid[2],r:mid[2]===12?.08:.92});
    const flat=mid[2]===12,h=v=>flat?mid[0]:v[0];const V=[[s,d,h(A)],[s,e,h(C)],[s+st,e,h(D)],[s+st,d,h(Bv)]];const ix=V.map(v=>{const p=pt(...v),m=rough&&!flat?nrm(v[0],v[1]):[0,1,0];return g.vert(...p,...m,v[1],v[0]);});
    if(sd>0)g.i.push(ix[0],ix[1],ix[2],ix[0],ix[2],ix[3]);else g.i.push(ix[0],ix[2],ix[1],ix[0],ix[3],ix[2]);}
  return g.build();}
// 氮氣加速板
export const PADS=[];{const r=rng(123);for(let s=300;s<LEN-250;s+=190+r()*150){if(RAMPS.some(q=>s>q.s-q.len-30&&s<q.s+150)||ZONES.some(z=>s>z.s0-150&&s<z.s1+10))continue;PADS.push({s,d:[-5.2,0,5.2][(r()*3)|0]});}}
// 氮氣：地面的放在路邊（要離開好走的路線去撿）；空中的沿著滑翔路徑排列，h=離路面高度
export const ORBS=[];{const r=rng(321);let sd=1;for(let s=250;s<LEN-200;s+=135+r()*70){if(RAMPS.some(q=>s+30>q.s-q.len&&s<q.s+AIR-60)||ZONES.some(z=>s+30>z.s0-30&&s<z.s1))continue;sd=r()<.3?sd:-sd;const d=sd*(5.8+r()*1.4);for(let i=0;i<4;i++)ORBS.push({s:s+i*9,d,h:0});}
  RAMPS.forEach((q,n)=>{const e=n%2?1:-1;glidePath(q,82).forEach(([s,h],i)=>ORBS.push({s,d:e*Math.sin(i*1.05)*4.6,h}));});ORBS.sort((a,b)=>a.s-b.s);}
export class World{
  constructor(scene){this.scene=scene;this.ch=new Map();this.lms=LM.map(l=>({...l,mesh:null}));this.shadows=true;}
  chunk(i){const s0=i*CH,[rg,o]=buildRoad(s0),grp=new THREE.Group();grp.position.set(...o);const c=Math.min(8,cityAt(s0+CH/2)),u=s0-B(c),r=rng(i*31+7);
    const rm=new THREE.Mesh(rg,road);rm.receiveShadow=true;const gm=new THREE.Mesh(buildGround(s0,o),uber);gm.receiveShadow=true;rm.layers.set(1);gm.layers.set(1);
    const fin=()=>{const g=new Geo(...o),f=new Geo(...o);g.F=field(s0+CH/2);g.pair=f;
    const inTr=TR.some((T,j)=>T&&T.tube&&s0+CH>B(j)+T.tube[0]&&s0<B(j)+T.tube[1]),ship=s0+CH>B(6)-195&&s0<B(6)+112;
    if(!inTr&&!ship)cities[c](g,f,s0,u,r);
    for(const sd of [-1,1]){const inner=[[sd*10.15,0],[sd*10.15,.85],[sd*10.5,.95],[sd*10.6,0]];g.mat(ENV[c].bar,{t:17,r:.5}).sweep(s0,s0+CH,inner,CH/12,sd<0);}
    // 彎道箭頭牌
    for(let s=s0+6;s<s0+CH;s+=6){const k=curv(s),big=Math.abs(k)>.016;if(!big&&((s-s0)/6|0)%2===0)continue;if(Math.abs(k)>.0035&&!inTr){const sd=k>0?-1:1;g.at(s,sd*10.9,.9);sign(g,A.S[k>0?1:2],0,0,0,big?3.4:2,big?2.9:1.7,-sd*(big?.9:.5),big?1.5:.8);}}
    for(const p of PADS)if(p.s>=s0&&p.s<s0+CH){for(let k=0;k<4;k++){const a=p.s-4+k*2.2;const W=1.9,h=.07,L=(s,d)=>{const q=place(s,d,0);return[q.x-o[0],roadY(s)-o[1]+h,q.z-o[2]];};g.m.identity();g.mat('#19e0ff',{e:2.6});g.quad(L(a,p.d-W),L(a+1.4,p.d),L(a+2.4,p.d),L(a+1,p.d-W)).quad(L(a+1.4,p.d),L(a,p.d+W),L(a+1,p.d+W),L(a+2.4,p.d));}}
    for(const p of RAMPS){const S=p.s-p.len;if(p.s>=s0&&p.s<s0+CH){g.at(p.s,0);for(const x of [-10.8,10.8]){g.mat('#ffb000',{e:1.4}).box(x,0,0,.4,p.h+3.4,.4);}}for(let s=S+3;s<p.s-3;s+=7)if(s>=s0&&s<s0+CH){const L=(s,d)=>{const q=place(s,d,0);return[q.x-o[0],roadY(s)-o[1]+.09,q.z-o[2]];};g.m.identity();g.mat('#ffb000',{e:1.8});for(const x of [-4.5,4.5])g.quad(L(s,x-1.6),L(s+1.6,x),L(s+2.8,x),L(s+1.2,x-1.6)).quad(L(s+1.6,x),L(s,x+1.6),L(s+1.2,x+1.6),L(s+2.8,x));}}
    const pm=new THREE.Mesh(g.build(),uber);pm.castShadow=pm.receiveShadow=true;grp.add(pm);if(f.v){const fm=new THREE.Mesh(f.build(),foliage);fm.castShadow=fm.receiveShadow=true;grp.add(fm);}
    grp.traverse(m=>{m.matrixAutoUpdate=false;m.updateMatrix();});grp.updateMatrixWorld(true);};
    grp.add(rm,gm);grp.traverse(m=>{m.matrixAutoUpdate=false;m.updateMatrix();});grp.updateMatrixWorld(true);grp.visible=false;this.scene.add(grp);return{grp,c,s0,fin};}
  kill(k){const c=this.ch.get(k);this.scene.remove(c.grp);c.grp.children.forEach(m=>m.geometry.dispose());this.ch.delete(k);}
  gate(c,p){ // 城市 c 目前是否可見
    if(c>0&&p<B(c)-TR[c].a)return false;if(c<8&&p>B(c+1)+TR[c+1].b)return false;return true;}
  update(p,budget=1,view=640){const i0=Math.max(0,Math.floor((p-100)/CH)),i1=Math.min(NCH-1,Math.floor((p+view)/CH));let made=0;
    for(const k of [...this.ch.keys()])if(k<i0||k>i1+1)this.kill(k);
    for(const c of this.ch.values())if(c.fin&&made<budget){c.fin();c.fin=null;made++;}
    for(let i=i0;i<=i1&&made<budget;i++)if(!this.ch.has(i)){this.ch.set(i,this.chunk(i));made++;}
    for(const c of this.ch.values()){const near=c.s0-p<130;c.grp.visible=this.gate(c.c,p)||near;}
    for(const l of this.lms){const d=l.s-p,near=d<l.range+l.span&&d>-160-l.span/2-(l.tr?80:0);if(!near){if(l.mesh){this.scene.remove(l.mesh);l.mesh.geometry.dispose();l.mesh=null;}continue;}
      if(!l.mesh){if(made>=budget)continue;made++;const q=place(l.s,0),g=new Geo(q.x,q.y,q.z);l.fn(g);const m=new THREE.Mesh(g.build(),uber);m.position.set(q.x,q.y,q.z);m.castShadow=m.receiveShadow=true;m.matrixAutoUpdate=false;m.updateMatrix();m.updateMatrixWorld(true);l.mesh=m;this.scene.add(m);}
      l.mesh.visible=l.tr?(this.gate(l.tr,p)||this.gate(l.tr-1,p)):this.gate(l.c,p);}
    return made;}
}
