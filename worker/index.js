// 環球狂飆連線伺服器：一個房間 = 一個 Durable Object。伺服器只管房間、名單、起跑時間與成績，車輛位置原樣轉送。
import {DurableObject} from 'cloudflare:workers';
const J=(o,s=200,h={})=>new Response(JSON.stringify(o),{status:s,headers:{'content-type':'application/json','cache-control':'no-store',...h}});
export default{
  async fetch(q,env){const u=new URL(q.url),o=q.headers.get('origin');
    // 只接受自己的網址，或 ALLOW 裡列出的遊戲網址（例如 GitHub Pages）
    const own=!o||o===u.origin,al=(env.ALLOW||'').split(',').map(s=>s.trim()).filter(Boolean);if(!own&&!al.includes(o))return J({e:'origin'},403);const H=own?{}:{'access-control-allow-origin':o,vary:'Origin'};
    if(u.pathname==='/api/ok')return J({ok:1},200,H);
    if(u.pathname==='/api/new'&&q.method==='POST'){for(let i=0;i<12;i++){const c=String(10000+crypto.getRandomValues(new Uint32Array(1))[0]%90000);if(await env.ROOM.get(env.ROOM.idFromName(c)).open(c))return J({code:c},200,H);}return J({e:'busy'},503,H);}
    const m=u.pathname.match(/^\/api\/room\/(\d{5})$/);
    if(m){if(q.headers.get('upgrade')!=='websocket')return J({e:'ws'},426);return env.ROOM.get(env.ROOM.idFromName(m[1])).fetch(q);}
    return J({e:'404'},404);}
};
const MAX=8,HOLD=120e3,num=(x,a,b)=>typeof x==='number'&&x>=a&&x<=b;
const cleanName=n=>String(n??'').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g,'').trim().slice(0,8)||'車手';
// 外觀設定只允許「短字串或整數」的平面物件；內容由各玩家端再驗證一次
function cleanCfg(c){const o={};if(c&&typeof c==='object'&&!Array.isArray(c))for(const k of Object.keys(c).slice(0,40)){const v=c[k];if(!/^\w{1,12}$/.test(k))continue;if(Number.isInteger(v)&&v>=0&&v<1000)o[k]=v;else if(typeof v==='string'&&v.length<=12)o[k]=v;}return o;}
export class Room extends DurableObject{
  constructor(ctx,env){super(ctx,env);this.rate=new Map();this.seen={};this.min=+env.MIN_FIN||40;ctx.blockConcurrencyWhile(async()=>{this.r=await ctx.storage.get('r')||null;});}
  async open(code){if(this.r)return false;this.r={code,phase:'lobby',owner:-1,host:-1,lv:0,df:1,start:0,grid:null,first:0,res:{},born:Date.now(),pl:{}};await this.save();return true;}
  async save(){if(!this.r)return;await this.ctx.storage.put('r',this.r);await this.arm();}
  ids(){return Object.keys(this.r.pl).map(Number);}
  att(ws){return ws.deserializeAttachment()||{id:-1,at:0};}
  cast(m,not){const s=JSON.stringify(m);for(const w of this.ctx.getWebSockets()){const a=this.att(w);if(a.id>=0&&a.id!==not)try{w.send(s);}catch{}}}
  view(){const r=this.r;return['w',{code:r.code,phase:r.phase,owner:r.owner,host:r.host,lv:r.lv||0,df:r.df??1,start:r.start,grid:r.grid,res:r.res,pl:this.ids().map(i=>{const p=r.pl[i];return{id:i,name:p.name,cfg:p.cfg,ready:p.ready,on:p.on,race:p.race};})}];}
  // owner：可以按開始的人；host：負責計算電腦車的人（切到背景就換手）
  elect(){const r=this.r,on=this.ids().filter(i=>r.pl[i].on);if(!r.pl[r.owner])r.owner=on[0]??this.ids()[0]??-1;const c=on.filter(i=>r.phase!=='race'||r.pl[i].race);if(!c.includes(r.host)||r.pl[r.host].away)r.host=c.find(i=>!r.pl[i].away)??c[0]??-1;}
  async sync(){this.elect();await this.save();this.cast(this.view());}
  async arm(){const r=this.r,t=[];if(!r)return;for(const i of this.ids()){const p=r.pl[i];if(!p.on)t.push(p.off+HOLD);}if(!this.ids().length)t.push(r.born+HOLD);if(r.phase==='race')t.push(r.first?r.first+60e3:r.start+600e3);if(this.ctx.getWebSockets().some(w=>this.att(w).id<0))t.push(Date.now()+15e3);if(t.length)await this.ctx.storage.setAlarm(Math.max(Date.now()+500,Math.min(...t)));else await this.ctx.storage.deleteAlarm();}
  async alarm(){const r=this.r,n=Date.now();for(const w of this.ctx.getWebSockets()){const a=this.att(w);if(a.id<0&&n-a.at>14e3)w.close(4000,'idle');}if(!r)return;
    for(const i of this.ids())if(!r.pl[i].on&&n-r.pl[i].off>=HOLD-600)delete r.pl[i];
    if(!this.ids().length&&n-r.born>=HOLD-600){this.r=null;await this.ctx.storage.deleteAll();return;}
    if(r.phase==='race'&&n>=(r.first?r.first+60e3:r.start+600e3)-600)this.over();await this.sync();}
  async fetch(){if(this.ctx.getWebSockets().length>=20)return J({e:'busy'},503);const [a,b]=Object.values(new WebSocketPair());this.ctx.acceptWebSocket(b);b.serializeAttachment({id:-1,at:Date.now()});if(this.r)await this.arm();else await this.ctx.storage.setAlarm(Date.now()+15e3);return new Response(null,{status:101,webSocket:a});}
  over(){const r=this.r;if(r.phase!=='race')return;r.phase='lobby';r.first=0;for(const i of this.ids())r.pl[i].ready=0;this.cast(['end',r.res]);}
  check(){const r=this.r;if(r.phase==='race'&&!this.ids().some(i=>r.pl[i].race&&r.pl[i].on&&!r.res[i]))this.over();}
  async webSocketMessage(ws,msg){
    if(typeof msg!=='string'||msg.length>3000)return ws.close(4001,'size');
    const n=Date.now(),k=this.rate.get(ws)||{t:n,c:0};if(n-k.t>2000){k.t=n;k.c=0;}if(++k.c>80)return ws.close(4002,'rate');this.rate.set(ws,k);
    let m;try{m=JSON.parse(msg);}catch{return;}if(!Array.isArray(m))return;const a=this.att(ws),r=this.r;
    if(m[0]==='p')return ws.send(JSON.stringify(['q',m[1],n]));
    if(m[0]==='j'){if(a.id>=0)return;return this.join(ws,m);}
    if(a.id<0||!r||!r.pl[a.id])return;const p=r.pl[a.id],id=a.id;
    switch(m[0]){
      case's':{if(r.phase!=='race'||!p.race)return;const d=m[1];if(!Array.isArray(d)||d.length!==10||!d.every(Number.isFinite))return;const o=['s',id,d];if(id===r.host&&Array.isArray(m[2])&&m[2].length<=7&&m[2].every(b=>Array.isArray(b)&&b.length===6&&b.every(Number.isFinite)&&!r.pl[b[0]]?.race))o.push(m[2]);this.cast(o,id);
        // 負責電腦車的人無聲斷線（沒有關閉訊號）超過 2.5 秒就換人
        this.seen[id]=n;if(p.away===2)p.away=0;const h=r.host;if(h!==id&&r.pl[h]&&n>r.start+3000&&n-(this.seen[h]||r.start)>2500){r.pl[h].away=2;this.elect();if(h!==r.host)return this.sync();}return;}
      case'r':p.ready=m[1]?1:0;return this.sync();
      case'l':if(id!==r.owner||r.phase!=='lobby'||![0,1,2].includes(m[1])||![0,1,2].includes(m[2]))return;r.lv=m[1];r.df=m[2];return this.sync();
      case'c':p.name=cleanName(m[1]);p.cfg=cleanCfg(m[2]);return this.sync();
      case'a':p.away=m[1]?1:0;{const h=r.host;this.elect();if(h!==r.host)return this.sync();}return;
      case'go':if(id!==r.owner||r.phase!=='lobby')return;{for(const i of this.ids())if(!r.pl[i].on)delete r.pl[i];const ids=this.ids(),h=ids.slice();for(let i=h.length-1;i>0;i--){const j=crypto.getRandomValues(new Uint32Array(1))[0]%(i+1);[h[i],h[j]]=[h[j],h[i]];}for(const i of ids)Object.assign(r.pl[i],{race:1,ready:0});r.phase='race';r.start=n+6000;r.first=0;r.res={};r.grid=h.map(i=>({id:i,name:r.pl[i].name,cfg:r.pl[i].cfg}));return this.sync();}
      case'f':if(r.phase!=='race'||!p.race||r.res[id]||!num(m[1],this.min,900)||Math.abs((n-r.start)/1000-m[1])>8)return;r.res[id]=+m[1].toFixed(3);r.first||=n;this.cast(['f',id,r.res[id]]);this.check();return this.sync();
      case'bf':if(r.phase!=='race'||id!==r.host||!num(m[1],0,7)||!Number.isInteger(m[1])||r.pl[m[1]]?.race||r.res[m[1]]||!num(m[2],this.min,900))return;r.res[m[1]]=+m[2].toFixed(3);this.cast(['f',m[1],r.res[m[1]]]);return this.save();
      case'x':ws.serializeAttachment({id:-2,at:n});delete r.pl[id];this.check();await this.sync();return ws.close(1000,'bye');
    }}
  async join(ws,m){const r=this.r,no=e=>{ws.send(JSON.stringify(['e',e]));ws.close(4003,e);};if(!r)return no('none');const tok=String(m[1]||'');if(!/^[\w-]{16,40}$/.test(tok))return no('bad');
    let id=this.ids().find(i=>r.pl[i].tok===tok);
    if(id===undefined){for(let i=0;i<MAX;i++)if(!r.pl[i]){id=i;break;}if(id===undefined)return no('full');r.pl[id]={tok,ready:0,race:0};}
    else for(const w of this.ctx.getWebSockets())if(w!==ws&&this.att(w).id===id){w.serializeAttachment({id:-2,at:Date.now()});try{w.close(4004,'dup');}catch{}}
    const p=r.pl[id];Object.assign(p,{name:cleanName(m[2]),cfg:cleanCfg(m[3]),on:1,away:0});if(r.phase==='race'&&p.race&&m[4]!==r.start){p.race=0;this.check();}
    ws.serializeAttachment({id,at:Date.now()});ws.send(JSON.stringify(['me',id,Date.now()]));await this.sync();}
  async gone(ws){this.rate.delete(ws);const a=this.att(ws),r=this.r;if(a.id<0||!r?.pl[a.id])return;ws.serializeAttachment({id:-2,at:0});const p=r.pl[a.id];p.on=0;p.off=Date.now();p.ready=0;await this.sync();}
  async webSocketClose(ws,code){try{ws.close(code===1005||code===1006?1000:code);}catch{}await this.gone(ws);}
  async webSocketError(ws){await this.gone(ws);}
}
