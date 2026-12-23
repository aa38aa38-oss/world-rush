// 動物部位：頭、四肢、尾巴。各自獨立，可任意混搭；顏色用 key 記錄以便即時換色
import * as THREE from 'three';
import {Geo} from './geo.js';
import {uber} from './materials.js';
import {damp,clamp,lerp} from './util.js';
const PI=Math.PI,FUR=19,SPOT=20,STRIPE=21,SCALE=22;
export const LIFT=.40;
export const HEADS=['無','獅','豹','虎','狐','狼','馬','龍'],LEGS=['輪子','馬腿','獅腿','豹腿','狼腿','龍爪'],TAILS=['無','獅尾','狐尾','馬尾','豹尾','狼尾','龍尾'];
// 選到部位時帶入的自然色，之後仍可任意改
export const NAT={livery:{10:['#dc9c40','#a5651f','#1a110a'],11:['#e8761c','#f6ead6','#15100c'],12:['#f4f1ea','#d9d4c8','#141312'],13:['#157a4c','#43c98a','#07331f'],14:['#e0641c','#fbf3e6','#2a1712'],15:['#f5f2ec','#e2a58f','#17140f'],16:['#c97a2b','#8e4c18','#f3dfb4']},
 head:{1:['#d99a45','#7a3f14'],2:['#dc9c40','#f3e3c4'],3:['#e8761c','#fbf3e6'],4:['#e0641c','#fbf3e6'],5:['#7d858f','#d9dde2'],6:['#6b3a1e','#1a120e'],7:['#157a4c','#e6c25a']},
 legs:{1:'#6b3a1e',2:'#d99a45',3:'#dc9c40',4:'#7d858f',5:'#157a4c'},tail:{1:'#d99a45',2:'#e0641c',3:'#1f1511',4:'#dc9c40',5:'#7d858f',6:'#157a4c'}};
export const PRESET={獅王:{livery:14,head:1,legs:2,tail:1,cols:['#d99a45','#f3e0bd','#7a3f14']},獵豹:{livery:10,head:2,legs:3,tail:4},猛虎:{livery:11,head:3,legs:2,tail:4,legC:'#e8761c',tailC:'#e8761c'},赤狐:{livery:14,head:4,legs:4,tail:2,legC:'#2a1712'},烈馬:{livery:8,head:6,legs:1,tail:3,cols:['#6b3a1e','#f4efe6','#1a120e']},飛龍:{livery:13,head:7,legs:5,tail:6},四獸合體:{livery:10,head:1,legs:1,tail:2}};
function tube(g,secs,seg=12){ // secs:[z,x,y,w,h] 圓滑截面，沿 z
  const S=[],cr=(a,b,c,d,t)=>.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t);for(let i=0;i<secs.length-1;i++)for(let k=0;k<3;k++){const q=[-1,0,1,2].map(o=>secs[clamp(i+o,0,secs.length-1)]);S.push([0,1,2,3,4].map(j=>cr(q[0][j],q[1][j],q[2][j],q[3][j],k/3)));}S.push(secs[secs.length-1]);
  const P=S.map(([z,x,y,w,h])=>Array.from({length:seg},(_,i)=>{const a=i/seg*2*PI;return[x+Math.cos(a)*Math.abs(w)/2,y+Math.sin(a)*Math.abs(h)/2,z];})),b=g.v,N=P.length;
  for(let i=0;i<N;i++)for(let j=0;j<=seg;j++){const J=j%seg,u=P[i][(J+1)%seg],d=P[i][(J+seg-1)%seg],f=P[Math.min(N-1,i+1)][J],k=P[Math.max(0,i-1)][J],A=[0,1,2].map(q=>u[q]-d[q]),B=[0,1,2].map(q=>f[q]-k[q]);const n=[A[1]*B[2]-A[2]*B[1],A[2]*B[0]-A[0]*B[2],A[0]*B[1]-A[1]*B[0]];if(Math.hypot(...n)<1e-7){n[2]=i?1:-1;}g.vert(...P[i][J],...n,j/seg*(S[i][3]+S[i][4])*1.57,P[i][J][2]);}
  const w=seg+1;for(let i=0;i<N-1;i++)for(let j=0;j<seg;j++){const a=b+i*w+j;g.i.push(a,a+1,a+w+1,a,a+w+1,a+w);}return g;}
const both=f=>{f(-1);f(1);};
const tuft=(g,a,b,w)=>{g.beam(a,[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],w,w*1.15);g.beam([(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],b,w*1.15,.006);};
function eyes(g,x,y,z,r,col='#ffb31a'){both(s=>{g.mat('#120c08',{r:.4}).ball(s*x,y,z+.012,r*1.3,.95,10,6);g.mat(col,{r:.08,e:.9}).ball(s*x*1.03,y,z-.012,r,1,10,6);g.mat('#050505',{r:.05}).ball(s*x*1.05,y,z-.012-r*.72,r*.45,1.6,8,5);});}
function headGeo(k,cfg,q){const g=new Geo(),F=(t=FUR)=>g.key('headC',cfg,{r:.85,t}),M=(o={})=>g.key('maneC',cfg,{r:.85,t:FUR,...o}),D=()=>g.mat('#16100d',{r:.35}),W=()=>g.mat('#fbf6ec',{r:.3}),seg=q?18:10;
  if(k>=1&&k<=3){const t=k===2?SPOT:k===3?STRIPE:FUR;F(t);tube(g,[[-.34,0,-.02,.24,.20],[-.24,0,.03,.40,.36],[-.08,0,.05,.56,.54],[.12,0,.04,.58,.58],[.34,0,-.02,.46,.48],[.5,0,-.08,.40,.42]],seg);
    F();tube(g,[[-.55,0,-.05,.13,.11],[-.50,0,-.05,.19,.16],[-.36,0,-.03,.23,.20],[-.2,0,.02,.22,.22]],seg);
    g.mat('#fbf3e6',{r:.85,t:FUR});both(s=>g.ball(s*.075,-.115,-.47,.092,.8,10,6));tube(g,[[-.47,0,-.235,.10,.06],[-.40,0,-.225,.20,.10],[-.2,0,-.17,.28,.14]],seg);
    g.mat('#4a0f12',{r:.5}).box(0,-.215,-.36,.17,.06,.2);D().push(0,-.03,-.56).lathe([[.001,-.045],[.05,.0],[.06,.03],[.001,.045]],10).pop();W();both(s=>{g.lathe([[.001,-.27],[.02,-.17]],6,s*.075,0,-.50);g.lathe([[.018,-.21],[.001,-.13]],6,s*.055,0,-.46);});
    both(s=>{F(t);g.push(s*.215,.27,.02,s*-.25,0,s*-.35).lathe([[.105,0],[.10,.08],[.05,.15],[.001,.17]],10).pop();D().push(s*.21,.285,-.06,s*-.25,-.12,s*-.35).lathe([[.06,0],[.055,.06],[.001,.12]],8).pop();
      F().push(s*.135,.155,-.29,0,.35,s*.35).box(0,0,0,.15,.045,.10,.8).pop();g.mat('#f4efe2',{r:.4});for(let i=0;i<3;i++)g.beam([s*.11,-.10-i*.022,-.50],[s*.42,-.06-i*.06,-.42],.005,.002);});eyes(g,.135,.095,-.315,.043,k===3?'#9be03a':'#ffb31a');
    if(k===1){M();const rg=[[.12,.30,.60,-.12,22,.12],[.26,.34,.72,.12,24,.13],[.40,.34,.74,.42,22,.14]];rg.forEach(([z,r0,r1,back,n,w],j)=>{for(let i=0;i<n;i++){const a=(i+j*.5)/n*2*PI,v=.88+.24*((i*7+j*3)%5)/5,c=Math.cos(a),s=Math.sin(a),dn=s<0?1.25:1;tuft(g,[c*r0*.85,s*r0*.85,z-.05],[c*r1*v,s*r1*v*dn-.02,z+back+.10],w);}});}
    else{M();both(s=>{for(let i=0;i<4;i++)tuft(g,[s*.24,-.05-i*.05,-.10+i*.05],[s*(.40-i*.03),-.16-i*.07,.08+i*.04],.08);});}}
  if(k===4||k===5){const fx=k===4;F();tube(g,[[-.62,0,-.13,.05,.05],[-.55,0,-.11,.13,.12],[-.36,0,-.07,.19,.19],[-.20,0,.01,.36,.34],[0,0,.05,.50,.46],[.2,0,.01,.46,.46],[.45,0,-.08,.38,.42]],seg);M();tube(g,[[-.57,0,-.17,.07,.05],[-.36,0,-.16,.17,.11],[-.15,0,-.15,.32,.20],[.1,0,-.16,.36,.26],[.36,0,-.22,.24,.22]],seg);D().ball(0,-.105,-.625,.042,.85,10,6);W();both(s=>g.lathe([[.001,-.235],[.013,-.165]],6,s*.045,0,-.48));
    const e=fx?.40:.30;both(s=>{F();g.push(s*.165,.20,.02,s*-.2,-.08,s*-.20).lathe([[.12,0],[.105,e*.35],[.06,e*.72],[.001,e]],4,0,0,0,true).pop();D().push(s*.168,.215,-.06,s*-.2,-.13,s*-.20).lathe([[.07,0],[.055,e*.4],[.001,e*.78]],4,0,0,0,true).pop();if(fx)D().push(s*.165,.20,.02,s*-.2,-.08,s*-.20).lathe([[.064,e*.71],[.001,e*1.03]],4,0,0,0,true).pop();M();for(let i=0;i<7;i++)tuft(g,[s*.2,.06-i*.045,-.06+i*.02],[s*(.40-i*.02),-.06-i*.07,.14+i*.02],.085);});
    F();for(let i=0;i<14;i++){const a=i/13*PI;tuft(g,[Math.cos(a)*.2,Math.sin(a)*.2,.16],[Math.cos(a)*.36,Math.sin(a)*.32+.02,.46],.10);}eyes(g,.12,.075,-.235,.036,fx?'#ffb31a':'#9fd8ff');}
  if(k===6){F();tube(g,[[-.74,0,-.33,.14,.12],[-.68,0,-.31,.22,.20],[-.5,0,-.20,.20,.22],[-.28,0,-.05,.26,.32],[-.06,0,.06,.32,.40],[.12,0,.04,.30,.44],[.34,0,-.10,.34,.48],[.5,0,-.16,.38,.46]],seg);g.mat('#f7f2e8',{r:.8,t:FUR}).push(0,.075,-.33,0,-.55).box(0,-.01,0,.075,.02,.42,.7).pop();D();both(s=>g.ball(s*.07,-.30,-.735,.028,.8,8,5));g.mat('#3a1c1c').box(0,-.40,-.70,.14,.012,.10);
    both(s=>{F().push(s*.095,.24,.02,s*-.3,0,s*-.12).lathe([[.05,0],[.055,.08],[.001,.22]],8).pop();});eyes(g,.145,.09,-.14,.038,'#5a2c10');M();for(let i=0;i<16;i++){const t=i/15,z=-.10+t*.62,y=.27-t*.12;for(const s of [-1,0,1])tuft(g,[s*.03,y,z],[s*.17+(s?0:.1),y+.10-Math.abs(s)*.24,z+.30],.075);}for(let i=0;i<5;i++)tuft(g,[(i-2)*.03,.25,-.06],[(i-2)*.05,.08,-.30],.05);}
  if(k===7){F(SCALE);tube(g,[[-.72,0,-.06,.16,.10],[-.64,0,-.04,.25,.17],[-.44,0,-.01,.25,.20],[-.24,0,.05,.40,.32],[0,0,.07,.50,.42],[.24,0,.01,.42,.42],[.5,0,-.08,.40,.42]],seg);tube(g,[[-.66,0,-.22,.12,.06],[-.5,0,-.21,.20,.08],[-.22,0,-.16,.34,.16],[.05,0,-.13,.36,.2]],seg);g.mat('#ff5a1a',{e:1.6}).box(0,-.17,-.46,.15,.06,.30);W();both(s=>{for(let i=0;i<5;i++){g.lathe([[.001,-.175-(i?0:.03)],[.016,-.09]],5,s*(.075+i*.012),0,-.63+i*.085);g.lathe([[.014,-.19],[.001,-.115]],5,s*(.07+i*.014),0,-.59+i*.085);}});D();both(s=>g.ball(s*.055,.015,-.71,.022,.8,8,5));
    M({t:0,r:.35});both(s=>{g.beam([s*.15,.22,.06],[s*.27,.40,.34],.10,.07).beam([s*.27,.40,.34],[s*.24,.62,.62],.07,.008).beam([s*.23,.10,.10],[s*.44,.12,.36],.08,.006).beam([s*.2,-.10,.05],[s*.38,-.16,.3],.07,.006);});for(let i=0;i<6;i++)g.push(0,.25-i*.02,-.08+i*.12,0,.5).lathe([[.045,0],[.001,.17-i*.008]],4,0,0,0,true).pop();F(SCALE);both(s=>g.push(s*.13,.20,-.22,0,.25,s*.3).box(0,0,0,.15,.06,.2,.7).pop());eyes(g,.15,.13,-.27,.040,'#ffe11a');}
  return g.build();}
function legGeos(k,cfg,hind,q){const n=q?12:7,t=k===3?SPOT:k===5?SCALE:FUR,T=hind?1.22:1,w=[0,1.12,1.36,1.14,1.08,1.3][k];const L=()=>g=>g.key('legC',cfg,{r:.8,t});const A=new Geo(),Bb=new Geo(),C=new Geo(),r=(v)=>v*w;
  L()(A).lathe([[.001,-.55],[r(.075),-.50],[r(.085)*1.0,-.42],[r(.13)*T,-.24],[r(.175)*T,-.06],[r(.165)*T,.08],[r(.09)*T,.19],[.001,.22]],n);
  L()(Bb).lathe([[.001,-.45],[r(.052),-.42],[r(.046),-.32],[r(.062),-.14],[r(.085),-.02],[r(.075),.05],[.001,.09]],n);
  if(k===1){Bb.mat('#f4efe6',{r:.85,t:FUR}).lathe([[r(.060),-.44],[r(.064),-.36],[r(.050),-.27]],n);C.mat('#f4efe6',{r:.85,t:FUR}).lathe([[.058,-.05],[.056,.03],[.001,.06]],n);C.mat('#15110f',{r:.25}).lathe([[.105,-.145],[.085,-.10],[.062,-.045]],n).lathe([[.001,-.145],[.105,-.144]],n);}
  else if(k===5){L()(C).ball(0,-.04,0,.075,.9,n,6);for(const a of [-.5,0,.5]){const s=Math.sin(a),c=-Math.cos(a);C.key('legC',cfg,{r:.6,t}).beam([0,-.05,0],[s*.17,-.10,c*.17],.075,.055);C.mat('#f1e3b4',{r:.25}).beam([s*.17,-.10,c*.17],[s*.27,-.145,c*.27],.05,.005);}C.mat('#f1e3b4',{r:.25}).beam([0,-.06,.05],[0,-.145,.17],.045,.005);}
  else{L()(C);tube(C.push(0,-.085,0),[[-.21,0,-.01,.10*w,.07],[-.15,0,.0,.185*w,.11],[-.03,0,.015,.17*w,.13],[.09,0,.01,.11*w,.10]],n);C.pop();C.mat('#f3ead8',{r:.8,t:FUR});for(let i=0;i<4;i++)C.ball((i-1.5)*.043*w,-.10,-.19+Math.abs(i-1.5)*.012,.030,.9,7,5);C.mat('#17110e',{r:.2});for(let i=0;i<4;i++)C.beam([(i-1.5)*.043*w,-.11,-.21],[(i-1.5)*.046*w,-.14,-.255],.016,.003);}
  return[A.build(),Bb.build(),C.build()];}
const TL={1:[7,.20],2:[6,.21],3:[5,.20],4:[8,.20],5:[5,.19],6:[8,.21]};
function tailGeos(k,cfg,q){const [n,l]=TL[k],N=q?12:7,o=[];const R={1:t=>.036,2:t=>.055+.15*Math.sin(Math.min(1,t*1.12)*PI)**.8,3:t=>.06,4:t=>.062-.018*t,5:t=>.05+.10*Math.sin(Math.min(1,t*1.1)*PI)**.8,6:t=>.15*(1-t)+.02}[k];
  for(let i=0;i<n;i++){const g=new Geo(),a=i/n,b=(i+1)/n,tip=i===n-1;const ty=k===4?SPOT:k===6?SCALE:FUR,white=(k===2&&i>=n-2),dark=(k===5&&tip)||(k===4&&tip);if(white)g.mat('#fbf6ec',{r:.85,t:FUR});else if(dark)g.mat('#1a120d',{r:.85,t:FUR});else g.key('tailC',cfg,{r:.8,t:ty});
    if(k!==3){const s=[];for(let j=-1;j<=4;j++){const u=j/3,z=u*l*1.0,t=lerp(a,b,u);if(tip&&j>=3){s.push([l*1.05,0,0,.004,.004]);break;}const r=Math.max(.012,R(clamp(t)));s.push([z,0,0,r*2,r*2]);}tube(g,s,N);}
    if(k===2||k===5){const r0=R((a+b)/2);for(let j=0;j<(q?9:5);j++){const an=j/(q?9:5)*2*PI+i;tuft(g,[Math.cos(an)*r0*.75,Math.sin(an)*r0*.75,0],[Math.cos(an)*r0*1.12,Math.sin(an)*r0*1.12,l*1.15],r0*.5);}}
    if(k===1&&tip){g.key('maneC',cfg,{r:.9,t:FUR});for(let j=0;j<12;j++){const an=j/12*2*PI;tuft(g,[0,0,.02],[Math.cos(an)*.09,Math.sin(an)*.09,.34],.07);}}
    if(k===3){g.key('tailC',cfg,{r:.55,t:FUR});const m=q?13:7,sp=.035+.13*Math.sin(Math.min(1,(a+.12)*1.05)*PI*.8);for(let j=0;j<m;j++){const an=j*2.399,rr=Math.sqrt(j/m)*sp,x=Math.cos(an)*rr,y=Math.sin(an)*rr;tuft(g,[x*.8,y*.8,-.03],[x*1.12,y*1.12-.03*a,l*(tip?1.9:1.35)],.05);}}
    if(k===6){g.key('maneC',cfg,{r:.35});g.push(0,R(a)*.85,l*.4,0,.5).lathe([[.05*(1-a)+.012,0],[.001,.16*(1-a)+.05]],4,0,0,0,true).pop();if(tip)both(s=>g.quad([0,0,l*.7],[s*.17,0,l*1.0],[0,0,l*1.7],[0,0,l*1.2]));}
    o.push(g.build());}return o;}
const J=(x,y,z)=>{const g=new THREE.Group();g.position.set(x,y,z);g.rotation.order='YXZ';g.userData.joint=true;return g;};
const mesh=(g,sh)=>{const m=new THREE.Mesh(g,uber);m.castShadow=sh;return m;};
export function addAnimal(o,b,cfg,hi){const u=o.userData;u.lift=cfg.legs?LIFT:0;u.ph=0;u.legs=[];u.tail=[];u.head=null;b.position.y=u.lift;
  if(cfg.head){const h=J(0,.80,-2.28);h.add(mesh(headGeo(cfg.head,cfg,hi),true));b.add(h);u.head=h;}
  if(cfg.legs){for(const hind of [0,1]){const G=legGeos(cfg.legs,cfg,hind,hi);for(const s of [-1,1]){const h=J(s*(hind?.86:.78),.60,hind?1.50:-1.42),k=J(0,-.50,0),f=J(0,-.42,0);h.add(mesh(G[0],true),k);k.add(mesh(G[1],true),f);f.add(mesh(G[2],true));b.add(h);u.legs.push({h,k,f,hind,off:(hind?0:PI*.95)+(s>0?.75:0)});}}}
  if(cfg.tail){const G=tailGeos(cfg.tail,cfg,hi),l=TL[cfg.tail][1];let p=b;G.forEach((g,i)=>{const j=J(0,i?0:.56,i?l:2.12);j.add(mesh(g,true));p.add(j);u.tail.push(j);p=j;});}
  animate(o,0,0,false,0,0);}
// 奔跑：步頻隨車速提高（視覺上限每秒約 3.6 步），四腳依序落地；騰空時前後腿伸展
export function animate(o,dt,v,air,steer=0,t=0){const u=o.userData;if(!u.legs)return 0;const run=clamp(v/22),w=v>.3?Math.min(22.5,5+v*.30):0,pp=u.ph;u.ph+=w*dt;u.air=damp(u.air||0,air?1:0,air?7:12,dt);u.run=damp(u.run||0,run,6,dt);const A=u.run,q=u.air,ph=u.ph;
  for(const L of u.legs){const a=ph+L.off,s=Math.sin(a),c=Math.cos(a),sw=Math.max(0,c);let h,k,f;if(L.hind){h=.34+A*(.78*s-.05);k=-.62-A*(.95*sw-.25*Math.max(0,-c));f=.30+A*(.55*sw-.25*Math.max(0,-s));}else{h=-.02+A*(.85*s+.10);k=-.02-A*1.35*sw;f=.04+A*(.35*sw-.3*Math.max(0,-s));}
    L.h.rotation.x=lerp(h,L.hind?-1.05:1.25,q);L.k.rotation.x=lerp(k,L.hind?-.30:-.25,q);L.f.rotation.x=lerp(f,L.hind?-.45:-.35,q);}
  const amp=u.legs.length?A:0;u.bob=amp*(1-q)*.075*Math.sin(ph*1+.6);u.rock=amp*(1-q)*.050*Math.sin(ph-.5);
  if(u.legs.length&&q<.5){let low=9;for(const L of u.legs){const a=L.h.rotation.x,b=a+L.k.rotation.x,c=b+L.f.rotation.x,y=.60-.50*Math.cos(a)-.42*Math.cos(b),z=(L.hind?1.5:-1.42)-.50*Math.sin(a)-.42*Math.sin(b);for(const tz of [-.24,.09]){const Y=y-.145*Math.cos(c)-tz*Math.sin(c),Z=z-.145*Math.sin(c)+tz*Math.cos(c);low=Math.min(low,Y*Math.cos(u.rock)-Z*Math.sin(u.rock));}}const need=-low-u.lift;if(u.bob<need)u.bob=need;}
  if(u.head)u.head.rotation.set(-u.rock*1.4+.04*Math.sin(t*1.7)*(1-A)-q*.18,-steer*.28,-steer*.10);
  const n=u.tail.length,F=u.cfg?.tail;u.tail.forEach((j,i)=>{const e=i/n,sp=lerp(2.2,11,A),base=(F===2||F===5?[-.30,.05]:F===3?[.10,.10]:F===6?[-.12,.02]:[-.42,.07])[i?1:0];j.rotation.x=base*(1-A*.35)+(i?.07+.10*A:.05)*Math.sin(t*sp-i*.75);j.rotation.y=(i?.10:.06)*Math.sin(t*sp*.62-i*.6)+steer*.10;});
  return u.legs.length&&!air&&v>4&&Math.floor(pp/(PI/2))!==Math.floor(ph/(PI/2))?1:0;}
