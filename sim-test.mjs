// 整場模擬：node sim-test.mjs [反應延遲秒] [grip=不甩尾] ；印出 3 關 × 3 難度
import {Sim} from './src/sim.js';import {CORNER} from './src/sim.js';Object.assign(CORNER,JSON.parse(process.env.C||'{}'));
const lvl=+(process.argv[2]||0);
for(let lv=0;lv<3;lv++)for(let df=0;df<3;df++){const s=new Sim();s.lv=lv;s.df=df;s.reset();s.go=true;s.noDrift=process.argv[3]==='grip';let k=0,cur={steer:0},n={},gl=0,boost=0;
  const HUMAN=()=>{if(!lvl)return s.auto();if(k++%Math.round(lvl*120)===0){cur=s.auto();cur.steer=Math.max(-1,Math.min(1,cur.steer*1.3+Math.sin(k*.37)*.25));}return cur;};
  while(!s.done&&s.t<300){s.step(1/120,HUMAN());if(s.p.glide)gl+=1/120;if(s.p.boost)boost+=1/120;for(const e of s.ev){const x=Array.isArray(e)?e[0]:e;n[x]=(n[x]||0)+1;}s.ev=[];if(!Number.isFinite(s.p.s+s.p.d+s.p.y))throw 'NaN';}
  console.log('第',lv+1,'關',['簡單','普通','困難'][df],s.t.toFixed(1)+'秒','名次',s.p.rank,'領先者差',(()=>{const f=Math.max(...s.ai.map(a=>a.s));return(s.p.s-f|0)+'m';})(),'撞彎',n.crash||0,'擦牆',n.wall||0,'加速',boost.toFixed(0)+'秒','滑翔',gl.toFixed(1)+'秒/'+(n.glide||0)+'次','甩尾',s.stats.drift.toFixed(0)+'秒','撿',n.orb||0);}
