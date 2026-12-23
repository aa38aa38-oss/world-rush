// 髮夾彎手感：不同玩法通過每個急彎區的時間、撞牆次數、最低速度（無對手）
import {Sim} from './src/sim.js';import {ZONES,levelOf,roadY,curv} from './src/track.js';
const near=(s,m)=>{for(let x=0;x<m;x+=6)if(Math.abs(curv(s+x))>.016)return Math.sign(curv(s+x));return 0;};
const M={'完美甩尾':s=>s.auto(),
'提早按、方向打滿':s=>{const k=near(s.p.s,25),a=s.auto();return k?{steer:k,brake:true}:a;},
'晚 0.6 秒才甩尾':s=>{const n=Math.sign(near(s.p.s,1)),a=s.auto();s.w=n?(s.w||0)+1/120:0;return n?{steer:s.w>.25?n:0,brake:s.w>.6}:{...a,brake:false};},
'不甩尾、有轉向':s=>{s.noDrift=true;return s.auto();},
'不甩尾、方向打滿':s=>{const k=near(s.p.s,6),a=s.auto();return k?{steer:k}:{...a,brake:false};},
'完全不轉':s=>near(s.p.s,1)?{steer:0}:{...s.auto(),brake:false}};
for(let df=0;df<3;df++)for(const [n,f] of Object.entries(M)){let T=0,W=0,V=99;for(const z of ZONES){const s=new Sim();s.lv=levelOf(z.s0);s.df=df;s.reset();s.ai=[];s.orb=[];s.go=true;Object.assign(s.p,{s:z.s0-120,d:0,v:73,y:roadY(z.s0-120),nitro:0});while(s.p.s<z.s1+80&&s.t<60){s.step(1/120,f(s));if(s.p.s<z.s1)V=Math.min(V,s.p.v);W+=s.ev.filter(e=>e[0]==='wall').length;s.ev=[];}T+=s.t;}
console.log(['簡單','普通','困難'][df],n.padEnd(10,'　'),'平均每區',(T/ZONES.length).toFixed(2)+'秒','撞牆',W,'最低',(V*4.1|0)+'km/h');}
