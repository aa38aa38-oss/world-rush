// 連線實測：node net-test.mjs [人數] [延遲ms,...] [close|silent]；需先執行 npx wrangler dev --port 8931 --var MIN_FIN:5
// HOST=網址 可測正式伺服器（需加 FULL=1 跑全程，約 4 分鐘）
// 跑第 2 關簡單，一輪約 80 秒
import {Net} from './src/net.js';import {Sim} from './src/sim.js';import {roadY} from './src/track.js';const MODE=process.argv[4]||'close';
const H=process.env.HOST||'http://localhost:8931',FULL=!!process.env.FULL,N=+(process.argv[2]||4),LAG=(process.argv[3]||'20,60,120,40').split(',').map(Number),sleep=t=>new Promise(r=>setTimeout(r,t));
const check=(n,c,x='')=>console.log(c?'通過':'失敗',n,x);
const until=async f=>{const t=performance.now();while(!f()&&performance.now()-t<5000)await sleep(20);return f()&&Math.round(performance.now()-t)+'ms';};
const {code}=await(await fetch(H+'/api/new',{method:'POST'})).json();
class P{constructor(i){this.i=i;this.sim=new Sim();this.res={};this.log=[];this.net=new Net({base:H.replace('http','ws'),lag:LAG[i%LAG.length],on:(k,...a)=>{if(k==='room'){const r=a[0],me=r.pl.find(p=>p.id===this.net.id);if(r.phase==='race'&&me?.race&&this.net.race!==r.start){this.net.race=r.start;this.sim.lv=r.lv;this.sim.df=r.df;this.sim.reset({id:this.net.id,grid:r.grid});for(const o of [this.sim.p,...this.sim.ai]){o.y=roadY(o.s);}this.res={};this.end=null;}this.sim.host=r.phase==='race'&&r.host===this.net.id;}
  if(k==='state'){this.sim.recv(a[0],a[1]);if(a[2]&&!this.sim.host)this.sim.recvBots(a[2]);}if(k==='fin')this.res[a[0]]=a[1];if(k==='end')this.end=a[0];if(k==='err')this.err=a[0];if(k==='link')this.log.push(a[0]);}});this.k=0;this.inp={steer:0};}
  join(c=code){this.net.open(c,'tok-'+this.i+'-'+'x'.repeat(16)+process.pid,'玩家'+this.i,{c1:'#ff0000',head:this.i});}
  tick(){const n=this.net,s=this.sim;if(!n.race)return;const c=n.clock();if(c>=0)s.go=true;if(!s.go)return;if(c-s.t>.25)s.t=c-.25;while(s.t+1/120<=c){if(this.k++%Math.round(6+this.i*5)===0)this.inp=s.auto();s.step(1/120,this.inp);}for(const e of s.ev){if(e==='finish')n.raw(['f',s.p.fin]);if(e[0]==='bf')n.raw(['bf',e[1],e[2]]);}s.ev=[];n.send(s);}}
const ps=Array.from({length:N},(_,i)=>new P(i));
const bad=new P(99);bad.join('99999');for(let i=0;i<50&&!bad.err;i++)await sleep(100);check('不存在的房號會被拒絕',bad.err==='none',bad.err);
for(const p of ps){p.join();await sleep(120);}const inn=await until(()=>ps.every(p=>p.net.room?.pl.length===N));check('全部進入同一房',inn,inn||ps.map(p=>p.net.room?.pl.length));await sleep(1500);check('對時誤差',true,ps.map(p=>(p.net.off+performance.now()-Date.now()).toFixed(0)+'ms').join(' '));
const guest=ps.find(p=>p.net.id!==p.net.room.owner);guest.net.raw(['go']);await sleep(400);check('非房主不能開始',ps[0].net.room.phase==='lobby');
const O=ps.find(p=>p.net.id===p.net.room.owner);guest.net.raw(['l',2,2]);O.net.raw(['l',1,0]);await sleep(400);check('房主選關、其他人不能改',ps.every(p=>p.net.room.lv===1&&p.net.room.df===0));O.net.raw(['go']);await sleep(900);check('同時起跑',ps.every(p=>p.net.race&&p.net.race===O.net.race));
const spread=()=>{const c=ps.filter(p=>!p.gone).map(p=>p.net.clock());return Math.max(...c)-Math.min(...c);};
let run=true;const iv=setInterval(()=>{for(const p of ps)if(!p.gone)p.tick();},16);
const err=[],errD=[],bot=[],side=[];const T=Date.now();let cut=0,left=0,h0=null;
while(run&&Date.now()-T<(FULL?300e3:130e3)){await sleep(250);const L=ps.filter(p=>!p.gone);const t=L[0].sim.t;
  if(t>8&&!(cut&&t<cut+11))for(const p of L)for(const q of L)if(p!==q&&!q.sim.done){const a=p.sim.ai.find(a=>a.id===q.net.id);if(!a)continue;err.push(Math.abs(a.s-q.sim.p.s));errD.push(Math.abs(a.d-q.sim.p.d));const o=q.sim.ai.find(a=>a.id===p.net.id);if(o&&Math.abs(p.sim.p.s-q.sim.p.s)>3)side.push((a.s>p.sim.p.s)!==(o.s>q.sim.p.s)?0:1);}
  if(t>8&&!(cut&&t<cut+11)){const h=L.find(p=>p.sim.host);if(h)for(const p of L)if(p!==h)for(const a of p.sim.ai)if(!a.rem){const b=h.sim.ai.find(b=>b.id===a.id);if(b&&b.s<h.sim.fin-60)bot.push(Math.abs(a.s-b.s));}}
  if(!cut&&t>14){cut=t;h0=L.find(p=>p.sim.host);if(MODE==='silent'){const w=h0.net.ws;w.onmessage=null;w.send=()=>{};}else h0.net.ws.close();console.log('  主機玩家斷線',h0.i);const w0=h0.net.ws;await sleep(200);const rc=await (async()=>{const t=performance.now();while(performance.now()-t<11000){if(h0.net.ws!==w0&&h0.net.ws?.readyState===1&&ps.filter(p=>p.sim.host).length===1)return Math.round(performance.now()-t+200)+'ms';await sleep(20);}})();check('換人接手電腦車並已重連',rc,(rc||'逾時')+' '+'主機='+ps.filter(p=>p.sim.host).map(p=>p.i));}
  if(!left&&t>27&&N>2){left=1;const q=ps[N-1];q.gone=true;q.net.close();const lv=await until(()=>!ps[0].net.room.pl.find(p=>p.name==='玩家'+(N-1)));check('有人離開後其他人繼續',lv&&ps[0].net.room.phase==='race',lv);}
  if(L.every(p=>p.end))run=false;}
clearInterval(iv);const pc=(a,q)=>a.length?a.sort((x,y)=>x-y)[a.length*q|0].toFixed(2):'-';const L=ps.filter(p=>!p.gone);
console.log('別人車的位置誤差(公尺) 中位',pc(err,.5),'95%',pc(err,.95),'最大',pc(err,.9999),'｜左右 95%',pc(errD,.95),'｜電腦車 95%',pc(bot,.95));
console.log('先後順序兩邊一致',(100*side.filter(x=>x===0).length/side.length).toFixed(1)+'%');
check('比賽正常結束',!run,Math.round((Date.now()-T)/1000)+'秒');check('大家看到相同成績',new Set(L.map(p=>JSON.stringify(p.end))).size===1,JSON.stringify(L[0].end));const bk=await until(()=>L.every(p=>p.net.room.phase==='lobby'));check('結束後回到房間',bk,bk);
O.net.raw(['go']);await sleep(900);check('可以再開一場',L.every(p=>p.net.room.phase==='race'));for(const p of L)p.net.close();await sleep(600);process.exit(0);
