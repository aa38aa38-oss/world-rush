// 連線層：不碰畫面，瀏覽器與 Node 測試共用。含對時、斷線重連、狀態打包。
import {flatY} from './track.js';
export class Net{
  constructor({base,on,lag=0}){Object.assign(this,{base,on,lag,id:-1,room:null,off:0,rtt:999,ws:null,want:false,tries:0,race:0,last:-9});}
  // 測試用延遲：有抖動但保持先後順序，和真正的 WebSocket 一樣
  jit(q){const n=performance.now(),t=this[q]=Math.max((this[q]||0)+.5,n+this.lag*(.8+Math.random()*.4));return t-n;}
  now(){return performance.now()+this.off;}
  clock(){return this.race?(this.now()-this.race)/1000:-9;}
  open(code,tok,name,cfg){Object.assign(this,{code,tok,name,cfg,want:true,tries:0,down:0});this.link();}
  link(){clearTimeout(this.tm);const w=this.ws=new WebSocket(this.base+'/api/room/'+this.code);
    w.onopen=()=>{if(w!==this.ws)return;this.rtt=999;this.raw(['j',this.tok,this.name,this.cfg,this.race]);this.ping(6);};
    w.onmessage=e=>{this.heard=performance.now();const f=()=>{if(w!==this.ws)return;let m;try{m=JSON.parse(e.data);}catch{return;}this.got(m);};this.lag?setTimeout(f,this.jit('qi')):f();};
    this.heard=performance.now();w.onclose=e=>{if(w===this.ws)this.lost(e.code,e.reason);};}
  // 斷線（或太久沒聽到伺服器）：放棄舊連線，逐步拉長間隔重連
  lost(code,why){const w=this.ws;this.ws=null;try{w?.close();}catch{}clearTimeout(this.pt);if(!this.want)return;if(code===4003){this.want=false;return this.on('err',why);}if(code===4004){this.want=false;return this.on('err','dup');}this.down||=performance.now();if(performance.now()-this.down>(this.race?60e3:110e3)){this.want=false;return this.on('err','lost');}this.on('link',false);this.tm=setTimeout(()=>this.link(),Math.min(4000,400*2**this.tries++));}
  wake(){if(!this.want||!this.ws)return;const h=this.heard;this.ping(3);setTimeout(()=>{if(this.want&&this.ws&&this.heard===h)this.lost(0);},2500);}
  raw(m){const w=this.ws;if(w?.readyState!==1)return false;const s=JSON.stringify(m);this.lag?setTimeout(()=>w.readyState===1&&w.send(s),this.jit('qo')):w.send(s);return true;}
  ping(n){clearTimeout(this.pt);if(this.ws&&performance.now()-this.heard>(this.race?5000:12000))return this.lost(0);this.raw(['p',performance.now()]);this.pt=setTimeout(()=>this.ping(Math.max(0,n-1)),n>0?250:this.race?2000:5000);}
  got(m){const t=performance.now();switch(m[0]){
    // 取往返最短的樣本估計伺服器時鐘；舊樣本慢慢放寬以跟上網路變化
    case'q':{const r=t-m[1];if(r<=this.rtt+2){this.rtt=r;const o=m[2]+r/2-t;this.off=this.race&&this.clock()>0?this.off+Math.max(-15,Math.min(15,o-this.off)):o;}else this.rtt+=4;break;}
    case'me':this.id=m[1];this.off||=m[2]-t;this.tries=0;this.down=0;this.on('link',true);break;
    case'w':this.room=m[1];this.on('room',m[1]);break;
    case'e':this.want=false;this.on('err',m[1]);break;
    case's':this.on('state',m[1],m[2],m[3]);break;
    case'f':this.on('fin',m[1],m[2]);break;
    case'end':this.on('end',m[1]);break;}}
  // 每秒 10 次；電腦車由 host 附帶在同一則訊息
  send(sim){if(sim.t-this.last<.1&&sim.t>=this.last)return;this.last=sim.t;const r=(x,n=1e3)=>Math.round(x*n)/n,p=sim.p,vd=p.vd||0;
    const m=['s',[r(sim.t),r(p.s,100),r(p.d),r(p.v,100),r(p.yaw),r(vd,100),r(p.slip),r(p.st,100),p.boost?1:0,p.air?r(Math.max(.1,p.y-flatY(p.s)),100):0]];if(sim.host)m.push(sim.ai.filter(a=>!a.rem).map(a=>[a.id,r(sim.t),r(a.s,100),r(a.d),r(a.v,100),r(a.yaw)]));this.raw(m);}
  close(){this.want=false;clearTimeout(this.tm);clearTimeout(this.pt);const w=this.ws;if(w){this.raw(['x']);this.ws=null;setTimeout(()=>w.close(),300);}this.room=null;this.race=0;this.id=-1;}
}
