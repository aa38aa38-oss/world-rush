import * as THREE from 'three';
// 全域共用 uniform：換城市時只改這裡
export const U={uTime:{value:0},uNight:{value:0},uWet:{value:0},uNeon:{value:new THREE.Color('#ff4fa0')},uNoise:{value:null},uAtlas:{value:null},uLeaf:{value:null},
  uRefl:{value:null},uReflOn:{value:0},uRes:{value:new THREE.Vector2(1,1)},uCar:{value:new THREE.Vector4()},uRoadY:{value:0},uLamp:{value:new THREE.Color('#ffd9a0')},uSnow:{value:0}};
const bind=(m,vs,fs)=>{m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);vs(s);fs(s);};return m;};
const VHEAD=`attribute vec4 aux; varying vec4 vAux; varying vec2 vU; varying vec3 vW; varying vec3 vWN;\n`;
const FHEAD=`varying vec4 vAux; varying vec2 vU; varying vec3 vW; varying vec3 vWN;
uniform float uTime,uNight,uWet,uReflOn,uRoadY,uSnow; uniform vec3 uNeon,uLamp; uniform sampler2D uNoise,uAtlas,uRefl; uniform vec2 uRes; uniform vec4 uCar;
float gR,gM; vec3 gE; vec2 gN;
float h21(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
float rndS(float x){return h21(vec2(floor(x/3.7),3.));}
float box2(vec2 f,vec2 a,vec2 b,vec2 w){vec2 q=smoothstep(a-w,a+w,f)*(1.-smoothstep(b-w,b+w,f));return q.x*q.y;}\n`;
const vtx=s=>{s.vertexShader=VHEAD+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvAux=aux;vU=uv;vW=(modelMatrix*vec4(position,1.)).xyz;vWN=normalize(mat3(modelMatrix)*normal);');};
const inject=(s,body)=>{s.fragmentShader=FHEAD+s.fragmentShader
  .replace('#include <color_fragment>','#include <color_fragment>\n gR=vAux.y;gM=vAux.z;gE=vec3(0.);gN=vec2(0.);\n'+body)
  .replace('#include <roughnessmap_fragment>','float roughnessFactor=gR;')
  .replace('#include <metalnessmap_fragment>','float metalnessFactor=gM;')
  .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n if(dot(gN,gN)>0.) normal=normalize(normal+(viewMatrix*vec4(gN.x,0.,gN.y,0.)).xyz);')
  .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=gE;');};
// ---- 建築/道具通用材質 ----
const UBER=`
 int T=int(vAux.w+.5); vec3 base=diffuseColor.rgb; vec2 fw=fwidth(vU)+1e-4; bool wall=abs(vWN.y)<.6;
 vec4 nz=texture2D(uNoise,vU*.035); float lod=clamp(1.-max(fw.x,fw.y)*.55,0.,1.);
 if(T==0){ diffuseColor.rgb*=.93+.14*nz.b; }
 else if(T<=5&&T!=4){
   vec2 cs=T==1?vec2(1.8,3.6):T==2?vec2(2.6,3.5):T==3?vec2(3.2,3.1):vec2(2.7,3.4);
   vec2 q=vU/cs, id=floor(q), f=fract(q); vec2 w=fw/cs; float rnd=h21(id+floor(vWN.xz*3.)*17.); float g;
   if(T==1) g=box2(f,vec2(.05,.10),vec2(.95,.97),w); else if(T==2) g=box2(f,vec2(.3,.12),vec2(.7,.82),w); else if(T==3) g=box2(f,vec2(.16,.3),vec2(.84,.84),w); else g=box2(f,vec2(.28,.22),vec2(.72,.8),w);
   if(!wall) g=0.;
   float lit=step(T==1?.70:.66,rnd)*uNight; vec3 lc=mix(vec3(1.,.72,.38),vec3(.75,.88,1.),step(.82,fract(rnd*7.3)));
   if(T==1){ diffuseColor.rgb=mix(base*.55,base*.22,g); gR=mix(.5,.08,g); gM=mix(.4,.75,g); }
   else { 
     if(T==2){ float sh=box2(f,vec2(.14,.12),vec2(.29,.82),w)+box2(f,vec2(.71,.12),vec2(.86,.82),w); float rail=box2(f,vec2(.12,.06),vec2(.88,.30),w)*step(.45,fract(f.x*14.)); float cor=smoothstep(.965-w.y,.97,f.y);
       diffuseColor.rgb=base*(.9+.2*nz.b); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.38,.42),sh*.8); diffuseColor.rgb*=1.-.35*cor; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.05),rail*.8*lod); }
     else if(T==3){ vec2 tl=fract(vU*vec2(5.,5.)); diffuseColor.rgb=base*(.78+.34*nz.b)*(1.-.12*lod*step(.9,max(tl.x,tl.y))); float bars=step(.6,fract(f.x*9.))*box2(f,vec2(.16,.3),vec2(.84,.84),w)*step(.5,fract(rnd*3.7)); float ac=box2(f,vec2(.6,.05),vec2(.86,.24),w); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62),ac*step(.4,fract(rnd*5.1))); diffuseColor.rgb*=1.-.18*smoothstep(.93,.95,f.y); g*=1.-.45*bars*lod; }
     else { vec2 b=vU*vec2(2.2,6.6); b.x+=.5*mod(floor(b.y),2.); vec2 bf=fract(b); float mo=step(.92,bf.x)+step(.85,bf.y); diffuseColor.rgb=base*(.75+.4*h21(floor(b))*lod+.2*nz.b); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.38,.34),clamp(mo,0.,1.)*.4*lod); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.58,.5),box2(f,vec2(.22,.14),vec2(.78,.22),w)); }
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.05,.07,.09),g); gR=mix(.85,.12,g); gM=mix(0.,.35,g); }
   float ip=.45+.55*texture2D(uNoise,vU*.21+rnd).r; gE+=lc*g*lit*ip*(T==1?.62:.95)*(.35+.9*fract(rnd*13.7));
 } else if(T==4){ vec2 b=vU/vec2(2.4,1.25); b.x+=.5*mod(floor(b.y),2.); vec2 bf=fract(b); float mo=smoothstep(.0,.05,bf.x)*smoothstep(.0,.08,bf.y); diffuseColor.rgb=base*(.72+.3*nz.b+.2*h21(floor(b))*lod)*mix(1.,.62+.38*mo,lod); }
 else if(T==6||T==11){ vec4 tx=texture2D(uAtlas,vU); diffuseColor.rgb=tx.rgb*base; float k=vAux.x; if(T==11){ vec2 px=vU*vec2(420.,420.); float lo=clamp(1.-max(fwidth(px.x),fwidth(px.y))*.9,0.,1.); k*=mix(1.,.45+1.1*(sin(px.x*6.283)*.25+.5)*(sin(px.y*6.283)*.25+.5)*2.,lo); k*=.82+.3*sin(uTime*3.+vU.x*22.); } gE+=tx.rgb*tx.rgb*k; }
 else if(T==7){ vec4 a=texture2D(uNoise,vW.xz*.021),b=texture2D(uNoise,vW.xz*.19); diffuseColor.rgb=base*(.55+.6*a.b+.35*(b.g-.5)+.4*(b.b-.4)); diffuseColor.rgb=mix(diffuseColor.rgb,base*vec3(1.25,1.05,.6),smoothstep(.5,.75,a.r)*.4); }
 else if(T==8){ vec2 p=vW.xz; float wv=texture2D(uNoise,p*.012).b; float r=sin(dot(p,vec2(1.1,2.3))+wv*22.); float fd=clamp(1.-length(fwidth(p))*1.6,0.,1.); diffuseColor.rgb=base*(.82+.36*wv+.05*r*fd); gN=vec2(.12,.22)*cos(dot(p,vec2(1.1,2.3))+wv*22.)*fd; }
 else if(T==9){ vec4 a=texture2D(uNoise,vW.xz*.017); vec4 b=texture2D(uNoise,vW.xz*.37); diffuseColor.rgb=base*(.84+.22*a.b); gN=(a.rb-.5)*.5; gR=.55; float fd=clamp(1.-length(fwidth(vW.xz))*2.,0.,1.); gE+=vec3(.8,.9,1.)*smoothstep(.985,1.,b.g)*fd*.5*(1.-uNight); }
 else if(T==12){ vec2 p=vW.xz; vec2 n1=texture2D(uNoise,p*.013+uTime*vec2(.012,.007)).rb-.5,n2=texture2D(uNoise,p*.045-uTime*vec2(.02,.013)).br-.5; gN=(n1+n2*.7)*.55; gR=.07; gM=.1; diffuseColor.rgb=base; gE+=uNeon*uNight*.10*smoothstep(.1,.35,n2.x+n1.y); }
 else if(T==13){ vec2 b=vU*.8; vec2 bf=fract(b); float mo=step(.05,bf.x)*step(.05,bf.y); diffuseColor.rgb=base*(.75+.25*h21(floor(b))*lod+.25*nz.b)*mix(1.,.72+.28*mo,lod); gR=mix(.8,.25,uWet*(.4+.6*nz.r)); }
 else if(T==14){ vec4 a=texture2D(uNoise,vW.xz*.03+vW.y*.017),b=texture2D(uNoise,vec2(vW.x+vW.z,vW.y*2.6)*.05); float sn=smoothstep(.42,.72,vWN.y+(a.b-.5)*.75); vec3 rk=base*(.45+.75*b.b+.25*a.g); diffuseColor.rgb=mix(rk,vec3(.9,.94,1.),sn); gN=(b.rb-.5)*mix(1.1,.35,sn); gR=mix(.92,.6,sn); }
 else if(T==15){ vec4 a=texture2D(uNoise,vW.xz*.03+vW.y*.05); float cr=1.-texture2D(uNoise,(vW.xz+vW.yy)*.04).a; diffuseColor.rgb=mix(base,vec3(.86,.95,1.),a.b*.8)+cr*.12; gR=.12+.35*a.b; gN=(a.rb-.5)*.9; gE+=base*base*(.16+.35*uNight); }
 else if(T==17){ float st=step(.5,fract(vU.x/7.6)); diffuseColor.rgb=mix(base,vec3(.86),st)*(.8+.25*nz.b); float ln=smoothstep(.03,.0,abs(fract(vU.x/1.9)-.5)-.47); diffuseColor.rgb*=1.-.3*ln*lod; }
 else if(T==18){ vec2 q=vU/vec2(1.15,.62); vec2 id=floor(q),f=fract(q); vec2 w=fw/vec2(1.15,.62); float it=h21(id*3.1+floor(f.x*5.)*7.7); vec3 goods=.35+.65*cos(6.283*(it+vec3(0.,.33,.6))); float shelf=smoothstep(.10+w.y,.10,f.y); float top=smoothstep(1.5,2.6,vU.y); float item=step(f.y,.35+.55*fract(it*9.1))*step(.12,fract(f.x*5.)); vec3 inn=base*(.16+.75*top)+goods*item*.34*lod*(1.-top)*base; inn*=1.-.6*shelf*(1.-top); float fr=smoothstep(.05,.03,abs(fract(vU.x/2.3)-.5)-.0)*0.+step(.965,fract(vU.x/2.3)); inn*=1.-.85*fr; float ppl=smoothstep(.34,.26,length((vec2(fract(vU.x/3.7+.3*rndS(vU.x))-.5,(vU.y-.9)*.22))*vec2(3.2,2.))); inn*=1.-.75*ppl; diffuseColor.rgb=inn*.3; gR=.15; gE+=inn*vAux.x; }
 else if(T>=19&&T<=22){ vec2 p=vU; float st=texture2D(uNoise,p*vec2(3.1,.55)).b*.6+texture2D(uNoise,p*vec2(9.,1.3)).g*.4; vec3 cF=base*(.62+.62*st);
   if(T==20){ vec2 q=p*8.5; vec2 id=floor(q); float md=9.; float rr=0.; for(int a=-1;a<=1;a++)for(int b2=-1;b2<=1;b2++){vec2 g2=vec2(float(a),float(b2));float h=h21(id+g2+3.);vec2 o=g2+vec2(h,fract(h*7.7))*.75+.12-fract(q);float d2=length(o*vec2(1.,.85));if(d2<md){md=d2;rr=h;}} float ring=smoothstep(.40,.34,md)*smoothstep(.13,.20,md+.09*sin(rr*40.+atan(q.x,q.y)*3.)); cF=mix(cF,base*.52,smoothstep(.22,.14,md)*.8); cF=mix(cF,vec3(.022,.014,.008),ring); }
   if(T==21){ float n=texture2D(uNoise,p*vec2(.6,.35)).r; float s2=sin(p.y*30.+n*7.+abs(p.x-.35)*3.); cF=mix(cF,vec3(.02,.014,.01),smoothstep(.45,.62,s2+(n-.5)*.7)); }
   if(T==22){ vec2 q=p*vec2(15.,17.); q.x+=.5*mod(floor(q.y),2.); vec2 f2=fract(q)-vec2(.5,.0); float d2=length(f2*vec2(1.,.8)); cF=base*(.45+.95*smoothstep(.85,.1,d2)); gR=.32; gM=.25; }
   vec3 V2=normalize(cameraPosition-vW); float rim=pow(1.-abs(dot(normalize(vWN),V2)),3.); diffuseColor.rgb=cF; if(T<22) gE+=base*rim*(.22-.12*uNight); }
 if(T!=6&&T!=11&&T!=18) gE+=base*vAux.x;
 float hg=max(vW.y-uRoadY,0.); if(T!=12&&T!=6&&T!=11) gE+=diffuseColor.rgb*uNight*(uNeon*exp(-hg*.11)*.55+uLamp*exp(-hg*.2)*.35);
`;
export const uber=bind(new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide}),vtx,s=>inject(s,UBER));
uber.customProgramCacheKey=()=>'uber';
// ---- 樹葉 ----
export const foliage=bind(new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,alphaTest:.45}),s=>{vtx(s);s.vertexShader='uniform float uTime;\n'+s.vertexShader.replace('vAux=aux;','vAux=aux;transformed.xz+=aux.x*.12*vec2(sin(uTime*1.7+position.x*.6+position.y),cos(uTime*1.3+position.z*.7));');},
  s=>{s.fragmentShader='uniform sampler2D uLeaf;\n'+s.fragmentShader;inject(s,`vec4 lf=texture2D(uLeaf,vU);diffuseColor.a=lf.a;diffuseColor.rgb*=lf.rgb*1.15;gR=.85;gM=0.;gE=diffuseColor.rgb*(uNight*(uLamp*.32+uNeon*.10));`);
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal=normalize(vNormal);');});
foliage.customProgramCacheKey=()=>'leaf';
// ---- 路面：柏油、路緣石、胎痕、積水、車燈、倒影 ----  aux=(曲率,積雪,積沙,類型) uv=(d,s)
const ROAD=`
 float d=vU.x,sR=vU.y,ad=abs(d); vec2 w=fwidth(vU)+1e-4; float far=clamp(1.-w.y*.35,0.,1.);
 vec2 rp=vec2(d,sR); vec4 a=texture2D(uNoise,rp*.021),b=texture2D(uNoise,rp*.29),c=texture2D(uNoise,rp*vec2(.11,.013));
 int T=int(vAux.w+.5);
 vec3 col=vec3(.078,.080,.086)*(.75+.5*a.b)+(b.g-.5)*.035*far; float rough=.82; gM=0.;
 float crack=(1.-smoothstep(.0,.28,texture2D(uNoise,rp*.045).a))*smoothstep(.5,.7,a.r); col*=1.-.4*crack*far;
 if(T==1){ vec2 pl=fract(rp/vec2(4.25,6.)); float sm=step(.015,pl.x)*step(.012,pl.y); col=vec3(.17,.185,.20)*(.7+.6*c.b)*mix(1.,.5+.5*sm,far); rough=.42;gM=.55; }
 if(T==2){ vec2 q=rp/vec2(.9,.55);q.x+=.5*mod(floor(q.y),2.);vec2 f2=fract(q);float m=step(.07,f2.x)*step(.1,f2.y);col=vec3(.17,.155,.14)*(.7+.35*h21(floor(q))*far+.4*a.b)*mix(1.,.55+.45*m,far);rough=.75; }
 float ideal=-sign(vAux.x)*0.+clamp(vAux.x*900.,-4.5,4.5); float tm=exp(-pow((d-ideal-1.)/.55,2.))+exp(-pow((d-ideal+1.)/.55,2.)); col*=1.-.42*tm*(.45+.55*c.b); rough-=.14*tm;
 float dash=step(.55,fract(sR/12.)); float ln=(smoothstep(.09+w.x,.09,abs(ad-2.9))*dash+smoothstep(.10+w.x,.10,abs(ad-8.1))); vec3 lc=vec3(.72);
 col=mix(col,lc*(.7+.4*b.b),clamp(ln,0.,1.)*.85*(1.-.6*vAux.y)*(T==2?.35:1.)); 
 float kb=smoothstep(8.5-w.x,8.5+w.x,ad)*(1.-smoothstep(9.55,9.6,ad)); float ks=smoothstep(.5-w.y*.5,.5+w.y*.5,abs(fract(sR/3.)-.5)*2.); vec3 kc=mix(vec3(.62,.03,.04),vec3(.8),mix(.5,ks,far)); float cv=smoothstep(.0006,.0016,abs(vAux.x));
 col=mix(col,mix(vec3(.2),kc,.25+.75*cv)*(.8+.3*a.b),kb); rough=mix(rough,.5,kb); if(ad>9.6)col=vec3(.13)*(.7+.6*a.b);
 float snow=clamp(vAux.y*smoothstep(.62,.35,a.b-.12*smoothstep(4.,9.,ad)+.22*tm)*1.4,0.,1.); col=mix(col,vec3(.80,.86,.93)*(.85+.25*a.b),snow); rough=mix(rough,.6,snow);
 float sand=clamp(vAux.z*(smoothstep(.40,.62,c.b+.10*smoothstep(3.,9.,ad))),0.,1.); col=mix(col,vec3(.62,.43,.24)*(.8+.3*b.b),sand*.8); rough=mix(rough,.95,sand);
 float pud=uWet*(.35+.65*smoothstep(.40,.58,a.b))*(1.-snow); col*=1.-.45*pud; rough=mix(rough,.09,pud); gN=(texture2D(uNoise,vW.xz*.23+uTime*.05).rb-.5)*.10*pud*far;
 gR=rough; diffuseColor.rgb=col;
 // 路燈光池與車頭燈（免用真實光源，手機友善）
 float lz=(fract(sR/38.)-.5)*38.; float pool=exp(-(lz*lz*.012+pow(ad-6.5,2.)*.045)); gE+=(col+.012)*uLamp*uNight*(pool*1.35+.05)+col*uNeon*uNight*.35*smoothstep(1.,10.,ad);
 vec2 cp=vec2(d-uCar.y,sR-uCar.x); float cx=cp.x/(1.2+max(cp.y,0.)*.17); float beam=smoothstep(2.,9.,cp.y)*exp(-cx*cx*1.3)*exp(-max(cp.y,0.)*.030); gE+=(col+.015)*vec3(1.,.96,.88)*beam*3.4*uNight;
 if(uReflOn>.5){ vec2 su=gl_FragCoord.xy/uRes; su.x=1.-su.x; vec2 jit=(texture2D(uNoise,vW.xz*.37).rb-.5); vec3 V=normalize(cameraPosition-vW); float fr=.05+.95*pow(1.-max(V.y,0.),4.); vec3 rf=vec3(0.); for(int i=0;i<4;i++){float k=float(i)-1.5; rf+=min(texture2D(uRefl,su+jit*vec2(.012,.05)+vec2(0.,k*.018)).rgb,vec3(6.));} gE+=rf*.25*fr*pud*1.05; }
`;
export const road=bind(new THREE.MeshStandardMaterial({color:0xffffff}),vtx,s=>inject(s,ROAD));road.customProgramCacheKey=()=>'road';
// ---- 天空 ----
export const SKYU=()=>({top:{value:new THREE.Color()},hor:{value:new THREE.Color()},gnd:{value:new THREE.Color()},sunC:{value:new THREE.Color()},sunD:{value:new THREE.Vector3(0,1,0)},cloud:{value:.5},cloudC:{value:new THREE.Color()},star:{value:0},aur:{value:0},city:{value:0},mtn:{value:0},disc:{value:1},uTime:U.uTime,uNoise:U.uNoise,uNight:U.uNight,uNeon:U.uNeon});
export const skyMat=u=>new THREE.ShaderMaterial({uniforms:u,side:THREE.BackSide,depthWrite:false,depthTest:true,fog:false,vertexShader:`varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,
 fragmentShader:`varying vec3 vD;uniform vec3 top,hor,gnd,sunC,sunD,cloudC,uNeon;uniform float cloud,star,aur,city,mtn,disc,uTime,uNight;uniform sampler2D uNoise;
 float h1(float n){return fract(sin(n*91.7)*4375.5);}
 void main(){vec3 d=normalize(vD);float y=d.y;vec3 c=mix(hor,top,pow(clamp(y,0.,1.),.42));
 float sd=max(dot(d,sunD),0.);c+=sunC*(pow(sd,900.)*disc*14.+pow(sd,60.)*.35*disc+pow(sd,7.)*.22);
 if(star>.01&&y>0.){vec2 p=d.xz/(y+.35)*70.;vec2 i=floor(p);float r=fract(sin(dot(i,vec2(12.98,78.23)))*43758.5);float t=.6+.4*sin(uTime*2.+r*60.);c+=star*step(.975,r)*smoothstep(.32,.0,length(fract(p)-.5))*t*1.6*smoothstep(0.,.3,y);}
 if(aur>.01&&y>.02){vec2 p=d.xz/(y+.25);for(int i=0;i<3;i++){float k=float(i);float n=texture2D(uNoise,vec2(p.x*.09+k*.31+uTime*.004,k*.37+uTime*.002)).b*3.2-1.6;float b=exp(-abs(p.y*.7+n+k*.7-.6)*3.2);float r=.55+.45*texture2D(uNoise,vec2(p.x*.55+uTime*.02,k*.2)).r;c+=aur*b*r*mix(vec3(.10,1.,.55),vec3(.55,.25,1.),clamp(y*1.5+k*.12,0.,1.))*smoothstep(.02,.25,y)*.85;}}
 if(y>0.){vec2 p=d.xz/(y+.12);float n=texture2D(uNoise,p*.055+uTime*.0011).b*.66+texture2D(uNoise,p*.17-uTime*.0016).b*.34;float k=smoothstep(.62-cloud*.34,.86-cloud*.26,n)*smoothstep(.0,.16,y);float l=texture2D(uNoise,p*.055+sunD.xz*.02+uTime*.0011).b;vec3 cc=cloudC*(.72+.75*clamp((n-l)*3.+.4,0.,1.))+sunC*pow(sd,6.)*.5;c=mix(c,cc,k*.88);}
 float az=atan(d.x,-d.z);
 if(mtn>.01){for(int i=0;i<3;i++){float k=float(i);float r=texture2D(uNoise,vec2(az*(.16+.08*k)+k*.3,.3+k*.2)).b;float rr=texture2D(uNoise,vec2(az*1.1+k,.7)).b;float hh=(r*.42+rr*.09-.10-.035*k)*mtn;float m=smoothstep(hh+.0025,hh,y);float sn=smoothstep(.0,.13,texture2D(uNoise,vec2(az*1.7,y*3.+k)).b-.42+y*.5);vec3 mc=mix(hor*.55,mix(vec3(.25,.29,.4),vec3(1.,.93,.92),sn)*(sunC*.4+top*.5+.12),.35+.2*k);c=mix(c,mix(mc,hor,.45-.12*k),m);}}
 if(city>.01){for(int i=0;i<2;i++){float k=float(i);float q=az*(38.+k*24.);float id=floor(q);float hh=(.03+.11*pow(h1(id+k*77.),2.5))*city*(1.-.3*k);float m=step(y,hh);vec2 wn=vec2(fract(q)*7.,y*260.);float lt=step(.68,fract(sin(dot(floor(wn)+id,vec2(12.98,78.2)))*43758.5))*step(.25,fract(wn.x))*step(.35,fract(wn.y));c=mix(c,hor*(.45+.25*k)+vec3(1.,.78,.5)*lt*uNight*.55,m*(.82-.25*k));}}
 if(y<0.)c=mix(hor,gnd,smoothstep(0.,-.18,y));
 gl_FragColor=vec4(c,1.);}`});
