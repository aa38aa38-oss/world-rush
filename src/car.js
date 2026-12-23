// 模組化單座賽車：每個外觀部位都由設定檔決定，之後的改車系統只要改 cfg 再重建
import * as THREE from 'three';
import {Geo} from './geo.js';
import {uber,U} from './materials.js';
import {lerp} from './util.js';
import {addAnimal,animate,HEADS,LEGS,TAILS} from './animal.js';
export {animate};
export const DEFAULT={c1:'#e8112d',c2:'#f7f7f7',c3:'#12131a',livery:0,finish:0,nose:0,pod:0,fin:1,fw:0,rw:0,rim:0,rimC:'#c9ced6',band:'#ffd21f',helmet:'#ffd21f',halo:'#1b1e25',num:1,name:'RUSH',numC:'#ffffff',flame:'#2f6bff',glowOn:0,glow:'#19d3ff',head:0,legs:0,tail:0,headC:'#d99a45',maneC:'#7a3f14',legC:'#6b3a1e',tailC:'#e0641c'};
// 改車選項表：介面直接由這裡產生
export const OPT={livery:['斜切','中線','雙色','迷彩','火焰','棋盤','閃電','漸層','素色','蜂巢','豹紋','虎紋','斑馬','龍鱗','獸毛','乳牛','長頸鹿'],head:HEADS,legs:LEGS,tail:TAILS,finish:['亮面','霧面','金屬','鏡面','珍珠'],nose:['標準','寬扁','尖銳','復古'],pod:['流線','方正','纖細'],fin:['無','鯊魚鰭','大背鰭'],fw:['標準','低阻','多層','立牆','無前翼'],rw:['標準','低阻','高翼','雙層','無尾翼'],rim:['十幅','五幅','渦輪','網狀','碟盤','三叉']};
const FIN=[[.34,.35,1,.05,0],[.78,.1,0,.6,0],[.28,.85,1,.08,0],[.05,1,1,.02,0],[.3,.45,1,.04,1]];
export function setPaint(m,cfg){const u=m.userData.u,f=FIN[cfg.finish]||FIN[0];u.k1.value.set(cfg.c1);u.k2.value.set(cfg.c2);u.k3.value.set(cfg.c3);u.liv.value=cfg.livery;[m.roughness,m.metalness,m.clearcoat,m.clearcoatRoughness]=f;u.pearl.value=f[4];}
export const PU={uTun:{value:0},uS:{value:0}};
function loft(g,secs,seg=20,sub=4){ // secs:[z,x,y,w,h,n]
  const S=[];const cr=(a,b,c,d,t)=>.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t);
  for(let i=0;i<secs.length-1;i++)for(let k=0;k<sub;k++){const t=k/sub,q=[-1,0,1,2].map(o=>secs[Math.min(secs.length-1,Math.max(0,i+o))]);S.push([0,1,2,3,4,5].map(j=>cr(q[0][j],q[1][j],q[2][j],q[3][j],t)));}S.push(secs[secs.length-1]);
  const P=S.map(([z,x,y,w,h,n])=>Array.from({length:seg},(_,i)=>{const a=i/seg*2*Math.PI,c=Math.cos(a),s=Math.sin(a),e=2/(n||2);return[x+Math.sign(c)*Math.pow(Math.abs(c),e)*Math.abs(w)/2,y+Math.sign(s)*Math.pow(Math.abs(s),e)*Math.abs(h)/2,z];}));
  const b=g.v;for(let i=0;i<P.length;i++)for(let j=0;j<=seg;j++){const J=j%seg,p=P[i][J],u=P[i][(J+1)%seg],d=P[i][(J+seg-1)%seg],f=P[Math.min(P.length-1,i+1)][J],k=P[Math.max(0,i-1)][J];
    const A=[u[0]-d[0],u[1]-d[1],u[2]-d[2]],B=[f[0]-k[0],f[1]-k[1],f[2]-k[2]];const n=[A[1]*B[2]-A[2]*B[1],A[2]*B[0]-A[0]*B[2],A[0]*B[1]-A[1]*B[0]];g.vert(...p,n[0],n[1],n[2],j/seg,p[2]);}
  const w=seg+1;for(let i=0;i<P.length-1;i++)for(let j=0;j<seg;j++){const a=b+i*w+j;g.i.push(a,a+1,a+w+1,a,a+w+1,a+w);}
  for(const [i,s] of [[0,-1],[P.length-1,1]]){const c=g.vert(S[i][1],S[i][2],S[i][0],0,0,s,0,0),r=P[i].map(p=>g.vert(...p,0,0,s,0,0));for(let j=0;j<seg;j++)s>0?g.i.push(c,r[j],r[(j+1)%seg]):g.i.push(c,r[(j+1)%seg],r[j]);}
  return g;}
function blade(g,pts,ch,th,ang){ // 翼片：pts=[[x,y,z]] 由左到右
  for(let i=0;i<pts.length-1;i++){const s=[pts[i],pts[i+1]].map(([x,y,z])=>{const c=Math.cos(ang),q=Math.sin(ang);return[[x,y,z],[x,y+th+ch*.35*q,z+ch*.35*c],[x,y+ch*q+.008,z+ch*c],[x,y+ch*.35*q-.004,z+ch*.35*c]];});
    for(let k=0;k<4;k++){const n=(k+1)%4;g.quad(s[0][n],s[0][k],s[1][k],s[1][n]);}}}
const mirror=f=>{f(-1);f(1);};
export function paintMat(cfg){const u={k1:{value:new THREE.Color(cfg.c1)},k2:{value:new THREE.Color(cfg.c2)},k3:{value:new THREE.Color(cfg.c3)},liv:{value:cfg.livery},pearl:{value:0}};
  const m=new THREE.MeshPhysicalMaterial({color:0xffffff,roughness:.34,metalness:.35,clearcoat:1,clearcoatRoughness:.05,envMapIntensity:1.35});m.userData.u=u;setPaint(m,cfg);
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,u,PU,U);s.vertexShader='varying vec3 vO,vON;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvO=position;vON=normal;');
    s.fragmentShader=`varying vec3 vO,vON;uniform vec3 k1,k2,k3,uNeon,uLamp;uniform float liv,pearl,uTun,uS,uNight;uniform sampler2D uNoise;
     vec3 wor(vec2 q){vec2 id=floor(q),f=fract(q);float a=9.,b=9.,r=0.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec2 g=vec2(float(i),float(j));float h=fract(sin(dot(id+g,vec2(12.98,78.23)))*43758.5);float d=length(g+vec2(h,fract(h*7.7))*.8+.1-f);if(d<a){b=a;a=d;r=h;}else if(d<b)b=d;}return vec3(a,b,r);}\n`+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
     float z=vO.z,x=abs(vO.x),y=vO.y;vec3 k=k1;float w=fwidth(z)+fwidth(x)+fwidth(y);
     #define SS(e) smoothstep(-w,w,e)
     if(liv<.5){float q=z*.62-y*1.1+.62;k=mix(k,k2,SS(q-.60)*(1.-SS(q-.76))*SS(x-.05));k=mix(k,k3,SS(q-.82)*SS(x-.05));k=mix(k,k3,SS(.33-y));k=mix(k,k2,SS(.045-x)*SS(-1.05-z));}
     else if(liv<1.5){k=mix(k,k2,SS(.10-abs(x-.13)));k=mix(k,k3,SS(.42-y)*SS(z+.4));}
     else if(liv<2.5){k=mix(k1,k2,SS(vO.x));k=mix(k,k3,SS(z-1.1));}
     else if(liv<3.5){float n=texture2D(uNoise,vec2(z*.22+x*.1,y*.4+vO.x*.13)).b;k=mix(k,k3,SS((n-.52)*.3));k=mix(k,k2,SS((.40-n)*.3));}
     else if(liv<4.5){float n=texture2D(uNoise,vec2(y*.9+x*.5,z*.16)).r,f=-z*.75+.15+(n-.5)*2.6-abs(y-.5)*.5;k=mix(k,k2,SS((f-.55)*.4));k=mix(k,k3,SS((f-1.05)*.4));}
     else if(liv<5.5){vec2 g=vec2(z,y*1.0+x*.9)*6.5;vec2 fg=(fract(g)-.5)*(1.-2.*mod(floor(g),2.));float ck=SS(fg.x*fg.y>0.?.06:-.06);k=mix(k,k2,ck*SS(z-.35));k=mix(k,k3,(1.-ck)*SS(z-.35));k=mix(k,k2,SS(.03-abs(z-.33)));}
     else if(liv<6.5){float zz=abs(fract(z*.9+.2)-.5)*.42;float b=y-.38-zz-x*.08;k=mix(k,k2,SS(.055-abs(b)));k=mix(k,k3,SS(-.055-b));}
     else if(liv<7.5){k=mix(k1,k2,smoothstep(-1.6,.9,z));k=mix(k,k3,smoothstep(.9,2.4,z));}
     else if(liv<8.5){}
     else if(liv>9.5){vec2 p=vec2(z,y*1.05+x*.85);float n=texture2D(uNoise,p*.35).b,st=texture2D(uNoise,p*vec2(.6,3.4)).b;float bel=smoothstep(.36,.24,y);
       if(liv<10.5){vec3 w2=wor(p*5.2);k*=.8+.4*st;float rg=smoothstep(.43,.36,w2.x)*smoothstep(.12,.21,w2.x+.10*sin(w2.z*50.+w2.x*9.));k=mix(k,k2,smoothstep(.24,.15,w2.x));k=mix(k,k3,rg);}
       else if(liv<11.5){k*=.82+.36*st;k=mix(k,k2,bel);float s2=sin(z*15.+(n-.5)*13.+x*3.);k=mix(k,k3,smoothstep(.35,.55,s2+(st-.5)*.6-bel*.8));}
       else if(liv<12.5){float s2=sin(z*17.+(n-.5)*11.+y*4.);k=mix(k1,k3,smoothstep(-.12,.12,s2));}
       else if(liv<13.5){vec2 q=p*vec2(9.,11.);q.x+=.5*mod(floor(q.y),2.);vec2 f=fract(q)-vec2(.5,0.);float d=length(f*vec2(1.,.8));k=mix(k3,mix(k1,k2,smoothstep(.55,.1,d)*.8),smoothstep(.92,.62,d));}
       else if(liv<14.5){k*=.74+.52*st;k=mix(k,k2*(.85+.3*st),smoothstep(.50,.34,y+(st-.5)*.12));k=mix(k,k3,smoothstep(1.5,2.2,z)*.7);}
       else if(liv<15.5){float m=texture2D(uNoise,p*.21+.13).b;k=mix(k,k3,SS((m-.52)*.5));k=mix(k,k2,bel*.6);}
       else{vec3 w2=wor(p*3.4);k=mix(k3,mix(k1,k2,w2.z*.7),smoothstep(.03,.09,w2.y-w2.x));}}
     else{vec2 h=vec2(z+vO.x*.2,y+x*.7)*vec2(5.2,6.);h.x+=.5*mod(floor(h.y),2.);vec2 q=abs(fract(h)-.5);float e=max(q.x*.87+q.y*.5,q.y);float r=fract(sin(dot(floor(h),vec2(12.98,78.23)))*43758.5);k=mix(k,r>.62?k2:(r<.25?k3:k1),SS((.40-e)*.18));k=mix(k,k3,SS((e-.41)*.18));}
     if(pearl>.5){float fr=1.-abs(normalize(vNormal).z);k=mix(k,k.gbr*1.1+.05,smoothstep(.15,.85,fr)*.75);}
     diffuseColor.rgb=k;`).replace('#include <emissivemap_fragment>',`float st=pow(max(sin(vO.z*1.15-uS*.57),0.),26.)*smoothstep(.1,.9,vON.y);totalEmissiveRadiance+=vec3(1.,.97,.92)*st*uTun*.9+uLamp*uNight*(1.-uTun)*.45*pow(max(sin(vO.z*.6-uS*.1653),0.),18.)*smoothstep(.2,.95,vON.y);totalEmissiveRadiance+=diffuseColor.rgb*(uNight*(.10+uNeon*.16*(1.-abs(vON.y))));`);};
  m.customProgramCacheKey=()=>'paint';return m;}
function bodyGeo(cfg,hi){const p=new Geo(),g=new Geo(),sg=hi?26:14,sb=hi?5:2;p.mat('#fff');
  const NS=[[[-2.86,0,.25,.16,.09,2.4],[-2.5,0,.30,.24,.15,2.5],[-1.9,0,.385,.33,.24,2.7]],[[-2.8,0,.26,.40,.08,3.4],[-2.5,0,.30,.44,.13,3.4],[-1.9,0,.37,.46,.22,3.2]],[[-3.05,0,.27,.05,.04,2],[-2.6,0,.30,.13,.10,2],[-1.9,0,.38,.26,.22,2.3]],[[-2.8,0,.40,.20,.16,2],[-2.5,0,.43,.27,.23,2],[-1.9,0,.46,.35,.29,2.1]]][cfg.nose]||[];
  if(cfg.head)NS.splice(0,9,[-2.12,0,.74,.44,.46,2],[-1.85,0,.66,.46,.48,2.2],[-1.55,0,.54,.48,.44,2.6]);if(cfg.legs)mirror(q=>{p.ball(q*.58,.60,-1.42,.29,1.0,hi?16:9,8);p.ball(q*.62,.60,1.50,.34,1.0,hi?16:9,8);});
  loft(p,[...NS,[-1.2,0,.45,.46,.36,3],[-.55,0,.47,.60,.46,3.2],[-.1,0,.47,.70,.48,3.4],[.5,0,.47,.76,.50,3.2],[1.2,0,.46,.60,.44,2.8],[1.9,0,.43,.34,.30,2.4],[2.25,0,.42,.2,.2,2.2]],sg,sb);
  loft(p,[[.12,0,.86,.26,.24,2.4],[.3,0,.84,.34,.42,2.6],[.7,0,.76,.44,.54,2.6],[1.2,0,.66,.36,.46,2.4],[1.75,0,.56,.22,.32,2.2],[2.2,0,.48,.12,.2,2]],sg,sb);
  mirror(q=>{loft(p,([[[-.28,.60,.50,.40,.30,3.4],[-.05,.62,.49,.50,.36,3.2],[.4,.61,.47,.54,.38,3],[1,.50,.42,.48,.32,2.8],[1.6,.32,.36,.32,.22,2.4],[2.05,.18,.33,.16,.14,2]],[[-.28,.60,.47,.42,.38,5],[-.05,.62,.47,.54,.44,5],[.6,.62,.46,.56,.44,5],[1.2,.56,.44,.50,.40,4.5],[1.7,.40,.40,.36,.32,4],[2.05,.24,.36,.2,.22,3]],[[-.28,.50,.54,.26,.26,3],[-.05,.50,.52,.30,.28,2.8],[.4,.47,.48,.30,.26,2.6],[1,.38,.42,.26,.22,2.4],[1.6,.26,.36,.2,.18,2.2],[2.05,.16,.33,.12,.12,2]]][cfg.pod]||[]).map(s=>[s[0],q*s[1],...s.slice(2)]),hi?18:10,sb);
    g.mat('#050608',{r:.5}).push(q*(cfg.pod===2?.50:.60),cfg.pod===2?.55:.51,-.295).box(0,-.1,0,.33,.2,.03).pop();
    g.mat('#101216',{r:.35,m:.3});g.beam([q*.36,.62,-.45],[q*.66,.74,-.42],.03);p.push(q*.73,.71,-.44).box(0,0,0,.2,.09,.09,.9).pop();});
  if(cfg.fin===1)p.box(0,.84,1.35,.022,.26,.95,1,.62);if(cfg.fin===2)p.box(0,.66,1.5,.024,.56,1.35,1,.72);
  const C=()=>g.mat('#15171c',{r:.42,m:.35});C();
  g.box(0,.07,.25,1.52,.045,3.1,.98).box(0,.10,2.05,.95,.16,.55,.96,.4);mirror(q=>{for(let i=0;i<3;i++)g.box(q*(.14+i*.16),.07,2.3,.014,.22,.42);g.box(q*.77,.1,.3,.02,.1,2.6);});
  // 座艙、頭枕、安全帽、方向盤
  g.mat('#07080a',{r:.8}).push(0,.70,-.22).box(0,-.1,0,.46,.13,.82,.94).pop();g.key('helmet',cfg,{r:.12,m:.1}).ball(0,.80,-.06,.155,1.08,hi?18:10,hi?12:7);g.mat('#0b0e18',{r:.03,m:.9}).push(0,.81,-.075).lathe([[.158,-.045],[.163,0],[.156,.05]],14,0,0,0,false,Math.PI*1.1,Math.PI*.45).pop();
  C();g.box(0,.70,-.48,.26,.13,.03);
  // Halo
  const H=[];for(let i=0;i<=14;i++){const a=lerp(-.5*Math.PI,1.5*Math.PI,i/14);const t=i/14*Math.PI;H.push([-Math.cos(t)*.33,.93-.05*Math.cos(t)*Math.cos(t),.34-Math.sin(t)*.86]);}g.key('halo',cfg,{r:.3,m:.5});for(let i=0;i<14;i++)g.beam(H[i],H[i+1],.05);g.beam([0,.94,-.52],[0,.66,-.78],.045,.05).beam(H[0],[-.3,.66,.42],.05).beam(H[14],[.3,.66,.42],.05);
  // 前翼
  const fw=[[-.98,.13,-2.52],[-.6,.10,-2.66],[-.22,.14,-2.78],[0,.15,-2.8],[.22,.14,-2.78],[.6,.10,-2.66],[.98,.13,-2.52]];const up=(k,z)=>fw.map(([x,y,Z])=>[x,y+k*(.4+.6*Math.min(1,Math.abs(x)*1.3)),Z+z]);
  if(cfg.fw!==4){C();blade(g,fw,.26,.02,.05);blade(p,up(.055,.2),.17,.014,.35);if(cfg.fw!==1)blade(p,up(.12,.34),.15,.013,.5);if(cfg.fw===0||cfg.fw===2)blade(g,up(.19,.45),.12,.012,.62);if(cfg.fw===2){blade(p,up(.26,.54),.12,.012,.75);blade(g,up(.33,.61),.10,.012,.85);}
  mirror(q=>{p.box(q*.985,.07,-2.33,.018,cfg.fw===3?.46:cfg.fw===1?.16:cfg.fw===2?.38:.24,.52,1,.8);if(cfg.fw===3)p.box(q*.62,.10,-2.36,.014,.30,.36,1,.6);if(!cfg.head)g.beam([q*.1,.27,-2.6],[q*.1,.16,-2.68],.03);else g.beam([q*.1,.50,-2.0],[q*.1,.16,-2.62],.04);});}
  // 尾翼
  const RW=cfg.rw,ry=[.90,.78,1.10,.98,.9][RW],rw=[.50,.50,.64,.56,.5][RW];if(RW!==4){const rb=(y,z)=>[[-rw,y,z],[-rw*.5,y-.02,z-.02],[0,y-.03,z-.03],[rw*.5,y-.02,z-.02],[rw,y,z]];C();blade(g,rb(ry,2.28),.30,.022,.16);blade(p,rb(ry+.085,2.50),.2,.016,.62);if(RW===3){blade(g,rb(ry-.24,2.24),.26,.018,.14);blade(p,rb(ry-.17,2.44),.16,.014,.5);}
  mirror(q=>{p.box(q*(rw+.012),ry-.42,2.42,.02,.66,.5,1,.86);g.beam([q*.1,.5,2.1],[q*.1,ry,2.4],.03);});blade(g,[[-rw,.42,2.3],[rw,.42,2.3]],.2,.015,.3);}
  g.mat('#ff1a10',{e:5}).box(0,.30,2.36,.09,.16,.03);if(RW!==4)mirror(q=>g.mat('#ff1a10',{e:3}).box(q*(rw+.012),ry-.3,2.68,.024,.2,.012));
  g.mat('#c9a86a',{m:.9,r:.3}).push(0,.47,2.3,0,Math.PI/2).cyl(0,0,0,.055,.16,10).pop();
  // 懸吊
  C();if(!cfg.legs)mirror(q=>{for(const [z,w] of [[-1.72,.72],[1.68,.62]]){g.beam([q*.2,.42,z-.28],[q*w,.45,z],.025).beam([q*.2,.42,z+.28],[q*w,.45,z],.025).beam([q*.2,.24,z-.25],[q*w,.22,z],.025).beam([q*.2,.24,z+.25],[q*w,.22,z],.025).beam([q*.2,.52,z],[q*w,.25,z],.022);}});
  g.mat('#ffd21f',{e:.3}).box(0,1.11,.3,.12,.045,.16);
  return[p.build(),g.build()];}
function wheelGeo(cfg,w,hi){const g=new Geo(),R=.36,n=hi?28:14;g.push(0,0,0,0,0,Math.PI/2);const h=w/2;g.mat('#0d0d0f',{r:.85}).lathe([[.225,-h],[.30,-h-.005],[.345,-h+.02],[R,-h+.06],[R,h-.06],[.345,h-.02],[.30,h+.005],[.225,h]],n);
  for(const s of [-1,1])g.key('band',cfg,{r:.6,e:.12}).lathe(s>0?[[.318,h+.0035],[.292,h+.0085]]:[[.292,-h-.0085],[.318,-h-.0035]],n);
  g.mat('#1a1c20',{m:.7,r:.35}).lathe([[.225,-h],[.2,-h+.05],[.2,h-.05],[.225,h]],n);g.key('rimC',cfg,{m:.85,r:.22});for(const s of [-1,1]){const k=[10,5,14,0,0,3][cfg.rim];if(cfg.rim===3)for(let i=0;i<12;i++)for(const v of [-.42,.42]){const a=i/12*6.2832;g.beam([Math.cos(a)*.05,s*(h-.03),Math.sin(a)*.05],[Math.cos(a+v)*.215,s*(h-.015),Math.sin(a+v)*.215],.016);}if(cfg.rim===4){g.lathe(s>0?[[.218,h-.02],[.12,h+.008],[.001,h+.004]]:[[.001,-h-.004],[.12,-h-.008],[.218,-h+.02]],n);g.key('c1',cfg,{m:.5,r:.25});g.lathe(s>0?[[.165,h+.0045],[.14,h+.0095]]:[[.14,-h-.0095],[.165,-h-.0045]],n);g.key('rimC',cfg,{m:.85,r:.22});}for(let i=0;i<k;i++){const a=i/k*6.2832;g.beam([Math.cos(a)*.04,s*(h-.03),Math.sin(a)*.04],[Math.cos(a+(cfg.rim===2?.35:0))*.215,s*(h-.015),Math.sin(a+(cfg.rim===2?.35:0))*.215],cfg.rim===5?.085:cfg.rim===1?.055:.026);}g.cyl(0,s>0?h-.04:-h,0,.05,.04,10);}
  g.mat('#ff5a1a',{e:.15,m:.5}).cyl(0,-.02,0,.17,.03,16);g.pop();return g.build();}
export function buildCar(cfg,hi=true){cfg={...DEFAULT,...cfg};const o=new THREE.Group(),b=new THREE.Group();const [a,c]=bodyGeo(cfg,hi);const pm=paintMat(cfg);const m1=new THREE.Mesh(a,pm),m2=new THREE.Mesh(c,uber);m1.castShadow=m2.castShadow=true;b.add(m1,m2);o.add(b);const dc=decals(m1,cfg,hi);b.add(dc);
  const F=cfg.legs?null:wheelGeo(cfg,.31,hi),Rr=cfg.legs?null:wheelGeo(cfg,.40,hi);o.userData={body:b,paint:pm,front:[],wheels:[],cfg};
  addAnimal(o,b,cfg,hi);
  if(!cfg.legs)for(const [x,z,f] of [[-.86,-1.72,1],[.86,-1.72,1],[-.82,1.68,0],[.82,1.68,0]]){const h=new THREE.Group(),w=new THREE.Mesh(f?F:Rr,uber);w.castShadow=hi;h.position.set(x,.36,z);h.add(w);o.add(h);o.userData.wheels.push(w);if(f)o.userData.front.push(h);}
  // 車底接觸陰影
  const sh=new THREE.Mesh(new THREE.PlaneGeometry(3.4,7),shadowMat());sh.rotation.x=-Math.PI/2;sh.position.y=.045;sh.renderOrder=1;sh.layers.set(1);o.add(sh);o.userData.blob=sh;o.userData.decal=dc;const gl=new THREE.Mesh(new THREE.PlaneGeometry(4.6,8),glowMat(cfg.glow));gl.rotation.x=-Math.PI/2;gl.position.y=.06;gl.renderOrder=2;gl.layers.set(1);gl.visible=!!cfg.glowOn;o.add(gl);o.userData.glow=gl;o.rotation.order='YXZ';addWings(o,b,cfg);return o;}
// 滑翔翼：平常收起不畫，滑翔時由 setWings 展開
function addWings(o,b,cfg){const W=[-1,1].map(s=>{const g=new Geo();g.key('c1',cfg,{m:.3,r:.3});const top=[[.0,.02,-.75],[1.5,.16,-.35],[2.7,.38,.35]],bot=[[.0,.02,.75],[1.5,.16,.62],[2.7,.38,.85]];for(let i=0;i<2;i++){const a=top[i],c=top[i+1],d=bot[i],e=bot[i+1],m=v=>[v[0]*s,v[1],v[2]];s>0?g.quad(m(d),m(e),m(c),m(a)):g.quad(m(a),m(c),m(e),m(d));}g.key('c2',cfg,{e:.5,r:.4});for(let i=0;i<2;i++)g.beam([top[i][0]*s,top[i][1],top[i][2]],[top[i+1][0]*s,top[i+1][1],top[i+1][2]],.09);g.mat('#19d3ff',{e:3}).box(2.7*s,.34,.6,.07,.3,.6,.8);const h=new THREE.Group();h.position.set(s*.42,.62,.35);h.add(new THREE.Mesh(g.build(),uber));h.visible=false;b.add(h);return h;});o.userData.wings=W;o.userData.wk=0;}
export function setWings(o,on,dt){const u=o.userData;if(!u.wings||!on&&u.wk<.01){if(u.wk){u.wk=0;u.wings.forEach(w=>w.visible=false);}return;}u.wk+=((on?1:0)-u.wk)*(1-Math.exp(-9*dt));u.wings.forEach((w,i)=>{w.visible=true;w.scale.set(.05+.95*u.wk,1,.5+.5*u.wk);w.rotation.z=(i?1:-1)*(1-u.wk)*.9;});}
let _s;function shadowMat(){return _s||(_s=new THREE.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 v;void main(){vec2 q=abs(v)/vec2(.62,.80);float d=length(max(q-vec2(.45,.6),0.)/vec2(.7,.5));gl_FragColor=vec4(0.,0.,0.,.72*smoothstep(1.,.0,d));}'}));}
const glowMat=c=>new THREE.ShaderMaterial({uniforms:{c:{value:new THREE.Color(c)}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-4,vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform vec3 c;varying vec2 v;void main(){vec2 q=max(abs(v)*vec2(2.3,4.)-vec2(.7,2.1),0.);float d=length(q);gl_FragColor=vec4(c*1.9*exp(-d*2.6)*smoothstep(1.,.75,max(abs(v.x),abs(v.y))),1.);}'});
// 貼字：把號碼與車名投影到車身曲面上，換任何車身都會貼合
function decalTex(cfg){const c=document.createElement('canvas');c.width=1024;c.height=256;const x=c.getContext('2d');x.textAlign='center';x.textBaseline='middle';x.lineJoin='round';const F='"Saira Condensed","Arial Black","Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
  const dr=(t,cx,w,z)=>{t=String(t);if(!t)return;x.font=`italic 900 ${z}px ${F}`;while(x.measureText(t).width>w&&z>20){z-=6;x.font=`italic 900 ${z}px ${F}`;}x.lineWidth=z*.10;x.strokeStyle='#0b0c12';x.strokeText(t,cx,138);x.fillStyle=cfg.numC;x.fillText(t,cx,138);};dr(cfg.num,128,210,230);dr(cfg.name,640,700,200);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;}
function decals(body,cfg,hi){const P=[],Nn=[],Uv=[],I=[];const V=body.geometry.attributes.position.array,X=body.geometry.index.array,n=[0,0,0];
  // 沿座標軸投影：只比對貼字範圍內的三角形，比一般射線快很多
  const put=(nx,ny,fn,dir,u0,u1)=>{const ax=dir[0]?0:1,A=ax?0:1,B=2,sg=-(dir[0]||dir[1]),id=[],c0=fn(0,0),c1=fn(1,1),lo=[Math.min(c0[A],c1[A]),Math.min(c0[B],c1[B])],hi2=[Math.max(c0[A],c1[A]),Math.max(c0[B],c1[B])],T=[];
    for(let i=0;i<X.length;i+=3){const p=X[i]*3,q=X[i+1]*3,r=X[i+2]*3,a0=V[p+A],a1=V[q+A],a2=V[r+A];if(Math.max(a0,a1,a2)<lo[0]||Math.min(a0,a1,a2)>hi2[0])continue;const b0=V[p+B],b1=V[q+B],b2=V[r+B];if(Math.max(b0,b1,b2)<lo[1]||Math.min(b0,b1,b2)>hi2[1])continue;const D=(b1-b2)*(a0-a2)+(a2-a1)*(b0-b2);if(Math.abs(D)<1e-9)continue;T.push([p,q,r,a2,b2,(b1-b2)/D,(a2-a1)/D,(b2-b0)/D,(a0-a2)/D]);}
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){const o=fn(i/nx,j/ny);let best=-9,bt=null;for(const t of T){const x=o[A]-t[3],y=o[B]-t[4],l=t[5]*x+t[6]*y;if(l<-1e-4)continue;const m=t[7]*x+t[8]*y;if(m<-1e-4||l+m>1.0001)continue;const h=(V[t[0]+ax]*l+V[t[1]+ax]*m+V[t[2]+ax]*(1-l-m))*sg;if(h>best){best=h;bt=t;}}
      if(!bt){id.push(-1);continue;}const [p,q,r]=bt,e=[0,1,2].map(k=>V[q+k]-V[p+k]),f=[0,1,2].map(k=>V[r+k]-V[p+k]);n[0]=e[1]*f[2]-e[2]*f[1];n[1]=e[2]*f[0]-e[0]*f[2];n[2]=e[0]*f[1]-e[1]*f[0];const L=Math.hypot(...n)||1;if(n[ax]/L*sg<.25){id.push(-1);continue;}
      id.push(P.length/3);const w=[...o];w[ax]=best*sg;P.push(w[0]+n[0]/L*.006,w[1]+n[1]/L*.006,w[2]+n[2]/L*.006);Nn.push(n[0]/L,n[1]/L,n[2]/L);Uv.push(u0+(u1-u0)*i/nx,j/ny);}
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,q=[id[a],id[a+1],id[a+nx+2],id[a+nx+1]];if(q.some(v=>v<0))continue;if(Math.hypot(P[q[0]*3]-P[q[2]*3],P[q[0]*3+1]-P[q[2]*3+1],P[q[0]*3+2]-P[q[2]*3+2])>.45)continue;I.push(q[0],q[1],q[2],q[0],q[2],q[3]);}};
  const m=hi?1:.5,N=k=>Math.max(2,Math.round(k*m));
  put(N(6),N(8),(u,v)=>[.13-.26*u,2,-1.86+.5*v],[0,-1,0],0,.25);
  for(const s of [1,-1]){put(N(14),N(5),(u,v)=>[s*2,.36+.25*v,s>0?.98-1.05*u:-.07+1.05*u],[-s,0,0],.25,1);put(N(6),N(6),(u,v)=>[s*2,(cfg.rw===2?.76:cfg.rw===1?.44:.58)+.32*v,s>0?2.6-.34*u:2.26+.34*u],[-s,0,0],0,.25);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(Nn,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(Uv,2));g.setIndex(I);
  const mt=new THREE.MeshStandardMaterial({map:decalTex(cfg),alphaTest:.45,roughness:.35,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2});return new THREE.Mesh(g,mt);}
export function setDecal(o,cfg){const m=o.userData.decal.material;m.map.dispose();m.map=decalTex(cfg);}
export function disposeCar(o){o.traverse(m=>{if(m.geometry)m.geometry.dispose();});o.userData.paint.dispose();o.userData.decal.material.map.dispose();o.userData.decal.material.dispose();o.userData.glow.material.dispose();}

const _k=new THREE.Color();export function setPart(o,key,color){_k.set(color);const seen=new Set();o.traverse(m=>{const g=m.geometry,t=g?.userData.tags?.[key];if(!t||seen.has(g))return;seen.add(g);const a=g.attributes.color;for(const i of t)a.setXYZ(i,_k.r,_k.g,_k.b);a.needsUpdate=true;});}
