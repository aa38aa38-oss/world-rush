import {Geo} from './src/geo.js';
import {World,NCH,LM} from './src/world.js';
import {place,LEN} from './src/track.js';
import * as THREE from 'three';
const chk=(n,g)=>{const p=g.p,N=g.n;let bad=0,tot=0;for(let i=0;i<g.i.length;i+=3){const [a,b,c]=[0,1,2].map(k=>g.i[i+k]);const v=k=>new THREE.Vector3(p[k*3],p[k*3+1],p[k*3+2]);const q=v(b).sub(v(a)).cross(v(c).sub(v(a)));if(q.length()<1e-9)continue;tot++;if(q.dot(new THREE.Vector3(N[a*3],N[a*3+1],N[a*3+2]))<0)bad++;}console.log(n,'反向',bad,'/',tot);};
let g=new Geo();g.box(0,0,0,1,1,1);chk('box',g);g=new Geo();g.lathe([[1,0],[1,2],[0,3]],8);chk('lathe',g);g=new Geo();g.lathe([[1,0],[1,2],[0,3]],8,0,0,0,true);chk('lathe flat',g);g=new Geo();g.torus(0,0,0,3,1);chk('torus z',g);g=new Geo();g.torus(0,0,0,3,1,24,6,'x');chk('torus x',g);
g=new Geo();g.sweep(100,140,[[-5,0],[-5,3]]);chk('sweep',g);g=new Geo();g.sweep(100,140,[[-5,0],[-5,3]],8,true);chk('sweep flip',g);
{const h=new Geo();h.sweep(100,140,[[-10,0],[-10,3]]);console.log('左牆 flip=false 法線x',h.n[0].toFixed(2));}
const sc=new THREE.Scene(),w=new World(sc);let mv=0,mt=0,T=0,wi=0;for(let i=0;i<NCH;i++){const t=performance.now();const c=w.chunk(i);c.fin();const e=performance.now()-t;T+=e;mt=Math.max(mt,e);let v=0;c.grp.children.forEach(m=>{v+=m.geometry.attributes.position.count;for(const x of m.geometry.attributes.position.array)if(!isFinite(x))throw 'NaN '+i;});if(v>mv){mv=v;wi=i;}c.grp.children.forEach(m=>m.geometry.dispose());}
console.log('區塊',NCH,'最多頂點',mv,'@',wi,'平均ms',(T/NCH).toFixed(1),'最長',mt.toFixed(1));
for(const l of LM){const q=place(l.s,0),g=new Geo(q.x,q.y,q.z);const t=performance.now();l.fn(g);if(g.p.some(x=>!isFinite(x)))console.log('NaN landmark',l.s);console.log('LM',l.s,g.v,(performance.now()-t).toFixed(0)+'ms');}
