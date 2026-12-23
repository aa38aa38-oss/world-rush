// 幾何合併器：把一個區塊的所有建築/道具寫進同一個 BufferGeometry（一次繪製）
import * as THREE from 'three';
import {place,curv,otherDist} from './track.js';
const _c=new THREE.Color();
export class Geo{
  constructor(ox=0,oy=0,oz=0){this.o=[ox,oy,oz];this.p=[];this.n=[];this.c=[];this.u=[];this.a=[];this.i=[];this.v=0;this.m=new THREE.Matrix4();this.stack=[];this.tags={};this.k=null;this.col=[1,1,1];this.aux=[0,.8,0,0];this.F=null;this.mk=null;}
  // 髮夾彎內側或別段路的地盤：把上一個 at() 之後畫的東西全部撤掉
  cut(){if(!this.mk)return;for(const m of this.mk)if(m){const g=m[0];g.v=m[1];g.i.length=m[2];g.p.length=g.n.length=g.c.length=m[3];g.u.length=m[4];g.a.length=m[5];}this.mk=null;}
  // 設定目前材質 color, {e:自發光, r:粗糙, m:金屬, t:表面類型}
  key(k,cfg,o){this.mat(cfg[k],o);this.k=k;return this;} // 可即時換色的部位
  mat(color,o={}){this.k=null;_c.set(color);this.col=[_c.r,_c.g,_c.b];this.aux=[o.e||0,o.r??.8,o.m||0,o.t||0];return this;}
  // 以賽道座標設定原點
  at(s,d,h=0,rot=0,sc=1){const q=place(s,d,h);if(this.F){this.cut();const A=Math.abs(d),k=curv(s);if(A>11.6&&(Math.abs(k)>.014&&Math.sign(k)===Math.sign(d)||otherDist(this.F,s,q.x,q.z)<Math.max(A+(A>14?3:0),18)))this.mk=[this,this.pair].map(g=>g&&[g,g.v,g.i.length,g.p.length,g.u.length,g.a.length]);}this.m.makeRotationY(-q.h+rot);if(sc!==1)this.m.scale(new THREE.Vector3(sc,sc,sc));this.m.setPosition(q.x-this.o[0],q.y-this.o[1],q.z-this.o[2]);return this;}
  push(x=0,y=0,z=0,ry=0,rx=0,rz=0,s=1){this.stack.push(this.m.clone());const t=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz,'YXZ'));if(s!==1)t.scale(new THREE.Vector3(s,s,s));t.setPosition(x,y,z);this.m.multiply(t);return this;}
  pop(){this.m=this.stack.pop();return this;}
  vert(x,y,z,nx,ny,nz,u,v){const e=this.m.elements;
    this.p.push(e[0]*x+e[4]*y+e[8]*z+e[12],e[1]*x+e[5]*y+e[9]*z+e[13],e[2]*x+e[6]*y+e[10]*z+e[14]);
    let a=e[0]*nx+e[4]*ny+e[8]*nz,b=e[1]*nx+e[5]*ny+e[9]*nz,c=e[2]*nx+e[6]*ny+e[10]*nz;const l=Math.hypot(a,b,c)||1;
    this.n.push(a/l,b/l,c/l);this.c.push(...this.col);this.u.push(u,v);this.a.push(...this.aux);if(this.k)(this.tags[this.k]||(this.tags[this.k]=[])).push(this.v);return this.v++;}
  quad(a,b,c,d,uv){ // 逆時針四點
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=d[0]-a[0],vy=d[1]-a[1],vz=d[2]-a[2];
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,lu=Math.hypot(ux,uy,uz),lv=Math.hypot(vx,vy,vz);
    const U=uv||[0,0,lu,lv];
    const i=this.vert(...a,nx,ny,nz,U[0],U[1]);this.vert(...b,nx,ny,nz,U[2],U[1]);this.vert(...c,nx,ny,nz,U[2],U[3]);this.vert(...d,nx,ny,nz,U[0],U[3]);
    this.i.push(i,i+1,i+2,i,i+2,i+3);return this;}
  // 底面中心在 (x,y,z) 的方塊，可向上收縮 tx,tz
  box(x,y,z,w,h,d,tx=1,tz=tx,bottom=false){const a=w/2,b=d/2,c=a*tx,e=b*tz,Y=y+h;
    this.quad([x-a,y,z+b],[x+a,y,z+b],[x+c,Y,z+e],[x-c,Y,z+e]);
    this.quad([x+a,y,z-b],[x-a,y,z-b],[x-c,Y,z-e],[x+c,Y,z-e]);
    this.quad([x+a,y,z+b],[x+a,y,z-b],[x+c,Y,z-e],[x+c,Y,z+e]);
    this.quad([x-a,y,z-b],[x-a,y,z+b],[x-c,Y,z+e],[x-c,Y,z-e]);
    if(tx>0.01){const t=this.aux[3];if(t<6)this.aux[3]=0;this.quad([x-c,Y,z+e],[x+c,Y,z+e],[x+c,Y,z-e],[x-c,Y,z-e]);
      if(bottom)this.quad([x-a,y,z-b],[x+a,y,z-b],[x+a,y,z+b],[x-a,y,z+b]);this.aux[3]=t;}
    return this;}
  beam(a,b,w,w2=w){const d=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),l=d.length();if(l<1e-5)return this;this.stack.push(this.m.clone());
    const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.divideScalar(l));
    this.m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(...a),q,new THREE.Vector3(1,1,1)));this.box(0,0,0,w,l,w,w2/w,w2/w);return this.pop();}
  // 旋轉體：prof=[[r,y],...]
  lathe(prof,seg=10,x=0,y=0,z=0,flat=false,sweep=Math.PI*2,start=0){
    if(flat){for(let j=0;j<prof.length-1;j++)for(let i=0;i<seg;i++){const a=start+i/seg*sweep,b=start+(i+1)/seg*sweep,[r,h]=prof[j],[R,H]=prof[j+1];
      const P=(r,h,a)=>[x+Math.sin(a)*r,y+h,z+Math.cos(a)*r];
      if(r<.001)this.quad(P(r,h,a),P(R,H,b),P(R,H,a),P(R,H,a));else this.quad(P(r,h,a),P(r,h,b),P(R,H,b),P(R,H,a));}return this;}
    let L=0;for(let j=0;j<prof.length-1;j++){const [r,h]=prof[j],[R,H]=prof[j+1],dl=Math.hypot(R-r,H-h)||1,nr=(H-h)/dl,ny=-(R-r)/dl,b0=this.v;
      for(let i=0;i<=seg;i++){const a=start+i/seg*sweep,s=Math.sin(a),c=Math.cos(a),u=a*Math.max(r,R);
        this.vert(x+s*r,y+h,z+c*r,s*nr,ny,c*nr,u,L);this.vert(x+s*R,y+H,z+c*R,s*nr,ny,c*nr,u,L+dl);}
      for(let i=0;i<seg;i++){const q=b0+i*2;this.i.push(q,q+2,q+3,q,q+3,q+1);}L+=dl;}
    return this;}
  cyl(x,y,z,r,h,seg=8,r2=r){this.lathe([[r,0],[r2,h]],seg,x,y,z);if(r2>.02)this.lathe([[r2,0],[0,0.001]],seg,x,y+h,z);return this;}
  ball(x,y,z,r,sy=1,seg=8,rows=5){const p=[];for(let i=0;i<=rows;i++){const a=-Math.PI/2+i/rows*Math.PI;p.push([Math.cos(a)*r,Math.sin(a)*r*sy]);}return this.lathe(p,seg,x,y,z);}
  torus(x,y,z,R,r,seg=24,tube=6,ax='z'){const b0=this.v;for(let i=0;i<=seg;i++)for(let j=0;j<=tube;j++){const a=i/seg*6.28319,b=j/tube*6.28319,cr=R+Math.cos(b)*r,ca=Math.cos(a),sa=Math.sin(a),nz=Math.sin(b),nr=Math.cos(b);
      if(ax==='z')this.vert(x+ca*cr,y+sa*cr,z+nz*r,ca*nr,sa*nr,nz,a*R,b*r);else this.vert(x+nz*r,y+sa*cr,z-ca*cr,nz,sa*nr,-ca*nr,a*R,b*r);}
    for(let i=0;i<seg;i++)for(let j=0;j<tube;j++){const q=b0+i*(tube+1)+j,w=tube+1;this.i.push(q,q+w,q+w+1,q,q+w+1,q+1);}return this;}
  // 沿賽道延伸的管道/牆 pts=[[d,h],...] 內面朝中心
  sweep(s0,s1,pts,step=8,flip=false){const save=this.m;this.m=new THREE.Matrix4();const n=Math.max(1,Math.round((s1-s0)/step));let U=0;
    for(let k=0;k<pts.length-1;k++){const A=pts[k],C=pts[k+1],w=Math.hypot(C[0]-A[0],C[1]-A[1]),nl=[-(C[1]-A[1])/w,(C[0]-A[0])/w],b0=this.v,sg=flip?-1:1;
      for(let i=0;i<=n;i++){const s=s0+(s1-s0)*i/n;for(const [q,uu] of [[A,U],[C,U+w]]){const t=place(s,q[0],q[1]);
          this.vert(t.x-this.o[0],t.y-this.o[1],t.z-this.o[2],Math.cos(t.h)*nl[0]*sg,nl[1]*sg,Math.sin(t.h)*nl[0]*sg,s-s0,uu);}}
      for(let i=0;i<n;i++){const q=b0+i*2;if(!flip)this.i.push(q,q+1,q+3,q,q+3,q+2);else this.i.push(q,q+3,q+1,q,q+2,q+3);}U+=w;}
    this.m=save;return this;}
  build(){this.cut();const g=new THREE.BufferGeometry(),f=(a,n)=>new THREE.BufferAttribute(new Float32Array(a),n);
    g.setAttribute('position',f(this.p,3));g.setAttribute('normal',f(this.n,3));g.setAttribute('color',f(this.c,3));g.setAttribute('uv',f(this.u,2));g.setAttribute('aux',f(this.a,4));
    g.setIndex(this.v>65535?new THREE.BufferAttribute(new Uint32Array(this.i),1):new THREE.BufferAttribute(new Uint16Array(this.i),1));g.computeBoundingSphere();g.userData.tags=this.tags;return g;}
}
