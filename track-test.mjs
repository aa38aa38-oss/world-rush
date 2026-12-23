// 賽道檢查：路段不互相穿過、髮夾彎角度正確、跳台後有足夠距離
import {LEN,B,RAMPS,PINS,ZONES,LEVELS,AIR,heading,place,curv,levelOf} from './src/track.js';
const P=[];for(let s=0;s<LEN+100;s+=6){const q=place(s,0);P.push([q.x,q.z,s]);}
let m=1e9,at;for(let i=0;i<P.length;i++)for(let j=i+15;j<P.length;j++){const d=Math.hypot(P[i][0]-P[j][0],P[i][1]-P[j][1]);if(d<m){m=d;at=[P[i][2],P[j][2]];}}
console.log('不同路段最近距離',m.toFixed(1),'@',at.join(),m>46?'通過':'失敗');
for(const p of PINS){const a=(heading(p.s1+4)-heading(p.s0-4))*180/Math.PI;let k=0;for(let s=p.s0;s<p.s1;s+=2)k=Math.max(k,Math.abs(curv(s)));if(Math.abs(Math.abs(a)-180)>3)console.log('角度失敗',p,a);}
console.log('髮夾彎',[0,1,2].map(l=>PINS.filter(p=>levelOf(p.s0)===l).length).join('/'),'跳台',[0,1,2].map(l=>RAMPS.filter(p=>levelOf(p.s)===l&&p.s<LEVELS[l].fin&&p.s>LEVELS[l].s0).length).join('/'));
for(const r of RAMPS){for(const z of ZONES)if(r.s+AIR>z.s0+10&&r.s-r.len<z.s1+20)console.log('跳台太靠近髮夾彎',r.s,z);for(const q of RAMPS)if(q.s>r.s&&q.s-q.len<r.s+200)console.log('跳台太近',r.s,q.s);}
console.log('區段',ZONES.map(z=>(z.s0/1900|0)+':'+(z.s0%1900)+'-'+(z.s1%1900|0)).join(' '));
let h=0;for(let s=0;s<LEN;s+=4)if(!ZONES.some(z=>s>=z.s0&&s<=z.s1))h=Math.max(h,Math.abs(heading(s)));console.log('一般路段最大偏向',h.toFixed(2));
for(const [i,l] of LEVELS.entries())console.log('第',i+1,'關',l.fin-l.s0,'公尺');
