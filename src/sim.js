// 比賽邏輯：純數學、固定步長、與畫面無關（之後做連線時可直接同步這些狀態）
import {LEN,HALF,B,roadY,flatY,curv,RAMPS,cityAt} from './track.js';
import {PADS,ORBS} from './world.js';
import {clamp,lerp,damp,rng,smooth} from './util.js';
export const FIN=LEN-20,G=22;
// 過彎：load=|曲率|×速度²。抓地過彎的外推力大、超過 GRIP 會推頭掉速；甩尾外推力小、掉速少，甩完有短加速
export const CORNER={push:.56,drift:.12,grip:22,scrub:.95,slide:-3,foe:.42,tb:.7,hint:30};
// 前方是否有需要甩尾的急彎
export const sharp=(s,v)=>{let m=0;for(let x=0;x<=60;x+=12)m=Math.max(m,Math.abs(curv(s+x)));return m*v*v>CORNER.hint;};
export const NAMES=['林疾風','Dubois','Harris','Nour','Sato','Tan','Rivera'];
export const PAL=[['#0b57d0','#ffd21f','#0a1020'],['#f4f4f4','#1d5bd6','#d3102b'],['#0f7a4a','#f2f2f2','#0a0f0c'],['#ff7a18','#10131c','#ffffff'],['#7a2bff','#ff5fd2','#120a24'],['#12c2c2','#ffffff','#0a2030'],['#f5c400','#101010','#ffffff']];
export class Sim{
  constructor(){this.reset();}
  // net={id,grid:[{id,name}]}：沒有真人的編號由電腦車補滿 8 台
  reset(net=null){const r=rng(11);this.net=net;this.host=!net;this.hitT=0;this.wall=0;this.t=0;this.go=false;this.done=false;this.ev=[];this.orb=ORBS.map(o=>({...o,got:-9}));this.stats={drift:0,air:0,hit:0,pass:0,top:0};
    this.p={s:58,d:4.2,v:0,yaw:0,slip:0,y:roadY(58),vy:0,air:false,airT:0,nitro:.45,boost:0,pad:0,drift:0,st:0,rank:8,fin:0,brk:0,turbo:0,scrub:0};
    this.ai=NAMES.map((n,i)=>({n,i,s:58+(i+1)*9.5,d:i%2?4.2:-4.2,v:0,y:0,vy:0,air:false,sk:73.4+i*.95+r()*.8,lane:0,lt:r()*3,ph:r()*9,yaw:0,fin:0,bump:0,boost:0,look:i,id:i}));
    if(net){const pos=k=>({s:k<4?67:58,d:[-6,-2,2,6][k%4]});const hu=net.grid.map((g,k)=>({...g,...pos(k)})),ids=new Set(hu.map(h=>h.id)),free=[0,1,2,3,4,5,6,7].filter(i=>!ids.has(i)),my=hu.find(h=>h.id===net.id);this.p.s=my.s;this.p.d=my.d;this.p.y=roadY(my.s);
      this.ai=[...hu.filter(h=>h!==my).map(h=>({n:h.name,id:h.id,i:7,rem:true,s:h.s,d:h.d,v:0,vy:0,air:false,yaw:0,fin:0,bump:0,boost:0,slip:0,st:0})),...free.map((id,k)=>({...this.ai[k],id,s:78+k*9.5}))];}
    this.ai.forEach(a=>a.y=roadY(a.s));}
  vert(o,dt){const gy=roadY(o.s),vb=o.vy-G*dt,yb=o.y+vb*dt;if(yb>gy+(o.air?0:.04)){o.y=yb;o.vy=vb;if(!o.air){o.air=true;o.airT=0;}o.airT+=dt;return 0;}
    const was=o.air,imp=-vb;o.y=gy;o.vy=(gy-roadY(o.s-1))*o.v;o.air=false;return was&&o.airT>.25?imp:0;}
  // 收到別人的狀態：記錄目標，由 follow 推算到「現在」
  recv(id,x){const a=this.ai.find(a=>a.id===id&&a.rem);if(a&&!(a.tg&&x[0]<a.tg.t))a.tg={t:x[0],s:x[1],d:x[2],v:clamp(x[3],0,120),yaw:clamp(x[4],-1,1),vd:clamp(x[5],-40,40),slip:x[6],st:x[7],boost:x[8]};}
  recvBots(l){for(const x of l){const a=this.ai.find(a=>a.id===x[0]&&!a.rem);if(a&&!(a.tg&&x[1]<a.tg.t))a.tg={t:x[1],s:x[2],d:x[3],v:clamp(x[4],0,120),yaw:clamp(x[5],-1,1),vd:x[4]*Math.sin(x[5]),slip:0,st:0,boost:0};}}
  follow(a,dt){const g=a.tg;if(!g)return;const age=clamp(this.t-g.t,0,5),run=Math.min(age,1.2),v=age>1.2?damp(a.v,0,1.5,dt):g.v,ps=g.s+g.v*run,pd=clamp(g.d+g.vd*Math.min(age,.3),-HALF-.75,HALF+.75),e=ps-a.s;
    if(Math.abs(e)>45){a.s=ps;a.d=pd;a.y=roadY(ps);a.vy=0;a.air=false;}else a.s+=Math.max(0,v+(age>1.2?0:e*7))*dt;a.v=v;a.d=damp(a.d,pd,10,dt);a.yaw=damp(a.yaw,g.yaw,10,dt);a.slip=damp(a.slip||0,g.slip,8,dt);a.st=damp(a.st||0,g.st,8,dt);a.boost=g.boost;this.vert(a,dt);}
  step(dt,inp){const p=this.p,E=this.ev;if(!this.go)return;this.t+=this.done&&!this.net?0:dt;
    // ---- 玩家 ----
    p.st=damp(p.st,inp.steer,11,dt);const k=curv(p.s);const drifting=inp.brake&&Math.abs(p.st)>.25&&p.v>38&&!p.air;
    const load=Math.abs(k)*p.v*p.v,C=CORNER;p.scrub=!drifting&&!p.air?clamp((load-C.grip)/20,0,1.3):0;
    if(drifting&&load>12)p.turbo=Math.min(1.2,p.turbo+dt);else if(!drifting&&p.turbo){if(p.turbo>.45&&!p.air){p.pad=Math.max(p.pad,C.tb+p.turbo*.5);E.push('turbo');}p.turbo=0;}
    p.drift=damp(p.drift,drifting?Math.sign(p.st):0,drifting?6:4,dt);
    if(inp.nitro&&p.nitro>0&&p.v>12&&!this.done){if(!p.boost)E.push('nitro');p.boost=1;p.nitro=Math.max(0,p.nitro-dt*.42);}else p.boost=0;
    p.pad=Math.max(0,p.pad-dt);const top=this.done?0:73+(p.boost?17:0)+(p.pad>0?10:0);let acc=(top-p.v)*(p.v<top?.62:.7)+(p.v<60&&!this.done?9:0);if(p.boost||p.pad>0)acc+=9;
    if(inp.brake&&!this.done)acc-=drifting?(load>12?C.slide:10):44;if(!this.done)acc-=p.scrub*20*C.scrub;if(this.done)acc=-Math.min(26,p.v*1.4+3);p.v=clamp(p.v+acc*dt,0,108);
    const auth=.27+.14*Math.abs(p.drift),yt=p.st*auth*smooth(4,30,p.v);p.yaw=damp(p.yaw,yt,p.air?1.6:8,dt);p.slip=damp(p.slip,p.drift*.34+p.st*.04,6,dt);
    const push=p.air?0:k*p.v*p.v*lerp(C.push,C.drift,Math.min(1,Math.abs(p.drift)*1.25));p.d+=(p.v*Math.sin(p.yaw)-push)*dt;p.s+=p.v*Math.cos(p.yaw)/(1-clamp(p.d*k,-.3,.3))*dt;
    const lim=HALF+.75;if(Math.abs(p.d)>lim){const sg=Math.sign(p.d),vn=Math.abs(p.v*Math.sin(p.yaw)-push);p.d=sg*lim;if(vn>3.2&&!this.wall){E.push(['wall',sg,vn]);this.stats.hit++;p.v*=1-clamp(vn*.012,.03,.22);p.yaw=-sg*.05;}else p.v-=p.v*.10*dt;this.wall=.25;}this.wall=Math.max(0,(this.wall||0)-dt)||0;
    const imp=this.vert(p,dt);if(imp){E.push(['land',imp]);p.nitro=Math.min(1,p.nitro+.06);}if(p.air)this.stats.air+=dt;
    if(drifting){p.nitro=Math.min(1,p.nitro+dt*(load>12?.20:.07));this.stats.drift+=dt;}p.nitro=Math.min(1,p.nitro+dt*.012);p.brk=inp.brake?1:0;this.stats.top=Math.max(this.stats.top,p.v);
    for(const q of PADS)if(Math.abs(q.s-p.s)<4&&Math.abs(q.d-p.d)<2.6&&!p.air&&p.pad<1){p.pad=1.5;E.push('pad');}
    for(const o of this.orb)if(o.got<0&&Math.abs(o.s-p.s)<2.4&&Math.abs(o.d-p.d)<2.1&&p.y-roadY(o.s)<3){o.got=this.t;p.nitro=Math.min(1,p.nitro+.045);E.push('orb');}
    // ---- 對手 ----
    let rank=1;let ref=p.s;if(this.net){let n=1;for(const a of this.ai)if(a.rem){ref+=a.s;n++;}ref/=n;}const prog=ref/LEN;
    for(const a of this.ai){const own=!a.rem&&this.host;if(!own)this.follow(a,dt);else{a.lt-=dt;if(a.lt<0){a.lt=1.6+((a.ph=a.ph*1.7%9)/9)*2.6;a.lane=(((a.ph*3.3)%1)*2-1)*6;}
      let L=a.lane+clamp(curv(a.s+30)*620,-3,3);for(const b of [...this.ai,p])if(b!==a&&b.s>a.s&&b.s-a.s<17&&Math.abs(b.d-a.d)<2.3)L=b.d+(a.d>=b.d?3.1:-3.1);L=clamp(L,-7.2,7.2);
      const gap=ref-a.s;let tv=a.sk+clamp(gap*.05,-8,9)+Math.sin(this.t*.31+a.i)*1.8+prog*1.6-clamp(Math.abs(curv(a.s))*a.v*a.v-22,0,24)*CORNER.foe;if(a.s>FIN+40)tv=0;if((this.done||this.net)&&a.s>FIN)tv=Math.min(tv,Math.max(0,(LEN+110-a.i*9-a.s)*.8));
      a.v=damp(a.v,tv,a.v<tv?.80:1.3,dt);const vy=clamp((L-a.d)*.9,-9,9);a.yaw=damp(a.yaw,a.v>5?Math.asin(clamp(vy/a.v,-.3,.3)):0,4,dt);a.d+=a.v*Math.sin(a.yaw)*dt+(a.bump||0)*dt;a.bump=damp(a.bump||0,0,5,dt);a.d=clamp(a.d,-HALF-.4,HALF+.4);a.s+=a.v*dt;this.vert(a,dt);}
      const ds=a.s-p.s,dd=a.d-p.d;if(Math.abs(ds)<5.1&&Math.abs(dd)<1.95&&Math.abs(a.y-p.y)<1.3&&!this.done){const sg=Math.sign(dd)||1;if(Math.abs(dd)>1.1||Math.abs(ds)<3.6){const f=1.95-Math.abs(dd);p.d-=sg*f*(own?.4:.6);if(own){a.d+=sg*f*.6;a.bump=sg*6;}p.v*=.996;}else if(ds>0){p.v=Math.min(p.v,a.v*.97);if(own)a.v+=2.5;}else if(own)a.v=Math.min(a.v,p.v*.95);if(!this.hitT){E.push(['bump',sg]);this.hitT=.5;}}
      if(ds>4&&ds<26&&Math.abs(dd)<1.7&&p.v>45)p.nitro=Math.min(1,p.nitro+dt*.07);
      if(a.ahead===true&&ds<-5){E.push('pass');this.stats.pass++;p.nitro=Math.min(1,p.nitro+.05);}a.ahead=ds>5?true:ds<-5?false:a.ahead;
      if(!a.fin&&a.s>FIN){a.fin=this.t;if(this.net&&own)E.push(['bf',a.id,this.t]);}if(a.fin&&!p.fin?true:a.s>p.s&&!p.fin)rank++;}
    this.hitT=Math.max(0,(this.hitT||0)-dt)||0;if(!p.fin)p.rank=rank;if(!p.fin&&p.s>=FIN){p.fin=this.t;this.done=true;E.push('finish');}
  }
  auto(){const p=this.p;let td=0;const o=this.orb.find(o=>o.got<0&&o.s>p.s+8&&o.s<p.s+90);if(o)td=o.d;for(const a of this.ai)if(a.s>p.s&&a.s-p.s<26&&Math.abs(a.d-p.d)<2.4)td=a.d+(p.d>a.d?3.4:-3.4);td=clamp(td,-6.5,6.5);const k=curv(p.s+8);const dr=!this.noDrift&&(sharp(p.s-18,p.v)&&Math.abs(k)*p.v*p.v>17),c=lerp(CORNER.push,CORNER.drift,Math.min(1,Math.abs(p.drift)*1.25)),st=clamp((td-p.d)*.16+k*p.v*c/(.27+.14*Math.abs(p.drift))-p.yaw*.6,-1,1);return{steer:dr&&Math.abs(st)<.3?Math.sign(k)*.3:st,brake:dr,nitro:p.nitro>.55||(p.boost&&p.nitro>.05)};}
}
