// 擋路檢查：所有道具與地標的頂點，不能出現在路面範圍內、離路面 0.4~4.5 公尺高
import {World,NCH,LM} from './src/world.js';import {Geo} from './src/geo.js';import {place,LEN,flatY,RAMPS} from './src/track.js';import * as THREE from 'three';
const C=new Map(),K=(x,z)=>(Math.floor(x/12))+','+(Math.floor(z/12));for(let s=0;s<LEN+60;s+=2){const q=place(s,0),k=K(q.x,q.z);(C.get(k)||C.set(k,[]).get(k)).push([q.x,q.z,q.y,s]);}
const hit=(x,y,z)=>{const i=Math.floor(x/12),j=Math.floor(z/12);let b=null,m=9.3**2;for(let a=-1;a<2;a++)for(let c=-1;c<2;c++)for(const p of C.get((i+a)+','+(j+c))||[]){const d=(p[0]-x)**2+(p[1]-z)**2;if(d<m){m=d;b=p;}}if(!b)return null;const h=y-b[2];return h>.45&&h<4.5?b[3]:null;};
const rep=(n,P,o)=>{const S=new Map();for(let i=0;i<P.length;i+=3){const s=hit(P[i]+o[0],P[i+1]+o[1],P[i+2]+o[2]);if(s!==null&&!RAMPS.some(r=>s>r.s-r.len-3&&s<r.s+5)){const k=Math.round(s/20)*20;S.set(k,(S.get(k)||0)+1);}}if(S.size)console.log('擋路',n,[...S].slice(0,8).map(([a,b])=>(a/1900|0)+':'+a%1900+'x'+b).join(' '));};
const w=new World(new THREE.Scene());for(let i=0;i<NCH;i++){const c=w.chunk(i);c.fin();const g=c.grp;g.children.forEach((m,j)=>{if(j)rep('區塊'+i+(j===1?'地面':'道具'),m.geometry.attributes.position.array,g.position.toArray());});w.kill?.call;g.children.forEach(m=>m.geometry.dispose());}
for(const l of LM){const q=place(l.s,0),g=new Geo(q.x,q.y,q.z);l.fn(g);rep('地標'+(l.s/1900|0)+':'+l.s%1900,g.p,g.o);}
console.log('檢查完');
