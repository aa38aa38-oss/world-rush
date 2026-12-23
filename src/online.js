// 連線對戰的畫面與流程：開房、名單、起跑、名牌、成績
import * as THREE from 'three';
import {Net} from './net.js';

import {buildCar,disposeCar} from './car.js';
import {ok} from './garage.js';
import {clamp} from './util.js';
import {LEVELS} from './track.js';
import {DIFF} from './sim.js';
import {ENV} from './env.js';
const $=i=>document.getElementById(i),el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e;};
const TC=['#ff4d5e','#19d3ff','#ffd21f','#5fe07a','#ff8a2b','#c08bff','#ff7fd0','#ffffff'];
const ERR={none:'找不到這個房號，請確認數字',full:'這個房間已經滿 8 人',dup:'這個房間已在另一個分頁開啟',lost:'連線中斷太久，已離開房間',bad:'無法加入房間',busy:'目前無法開房，請稍後再試'};
export class Online{
  // x: {store,sim,scene,cfg(),show,begin,toMenu,say,fmt,st(),fs}
  constructor(x){Object.assign(this,x);this.hum=new Map();this.on=false;this.racing=false;this.res={};this.base=(typeof SERVER==='string'&&SERVER)||location.origin;
    this.net=new Net({base:this.base.replace(/^http/,'ws'),lag:+(location.hostname==='localhost'&&new URLSearchParams(location.search).get('lag'))||0,on:(k,...a)=>this['_'+k](...a)});
    try{let t=sessionStorage.getItem('wr.tok');if(!t){t=[...crypto.getRandomValues(new Uint8Array(16))].map(b=>b.toString(16).padStart(2,'0')).join('');sessionStorage.setItem('wr.tok',t);}this.tok=t;}catch{this.tok='t'+Math.random().toString(36).slice(2).padEnd(20,'0');}
    $('nm').value=x.store.get('name','')||'車手'+(10+Math.random()*89|0);
    $('toNet').onclick=()=>{this.err('');this.show('net');this.ui();};$('nb0').onclick=()=>this.leave();$('nx').onclick=()=>this.leave();
    $('nnew').onclick=async()=>{this.fs();this.busy(true);try{const r=await fetch(this.base+'/api/new',{method:'POST'}),j=await r.json();if(!j.code)throw 0;this.enter(j.code);}catch{this.busy(false);this.err(ERR.busy);}};
    $('njoin').onclick=()=>{const c=$('nc').value.replace(/\D/g,'');if(c.length!==5)return this.err('房號是 5 個數字');this.fs();this.enter(c);};
    $('nc').addEventListener('keydown',e=>{if(e.key==='Enter')$('njoin').click();});$('nc').addEventListener('input',()=>{$('nc').value=$('nc').value.replace(/\D/g,'').slice(0,5);});
    $('nr').onclick=()=>{this.fs();const me=this.mine();if(me)this.net.raw(['r',me.ready?0:1]);};$('ngo').onclick=()=>{this.fs();this.net.raw(['go']);};$('ncar').onclick=()=>$('toGar').click();
    $('nshare').onclick=async()=>{const c=this.net.code,url=this.link(c),text=`來跟我比賽！《環球狂飆》房號 ${c}`;try{if(navigator.share&&matchMedia('(pointer:coarse)').matches)await navigator.share({title:'環球狂飆',text,url});else{await navigator.clipboard.writeText(text+' '+url);$('nshare').textContent='已複製';setTimeout(()=>$('nshare').textContent='邀請朋友',1600);}}catch(e){if(e?.name!=='AbortError')this.err('請把房號 '+c+' 告訴朋友');}};
    document.addEventListener('visibilitychange',()=>{if(this.on){this.net.raw(['a',document.hidden?1:0]);if(!document.hidden)this.net.wake();}});
    const pk=(i,l)=>{const o=$(i);l.forEach((t,k)=>{const b=el('button','',t);b.onclick=()=>{const r=this.net.room;if(!r)return;if(i==='nlv')r.lv=k;else r.df=k;this.net.raw(['l',r.lv,r.df]);this.ui();};o.append(b);});};pk('nlv',LEVELS.map((l,i)=>'第 '+(i+1)+' 關'));pk('ndf',DIFF.map(d=>d.zh));
    this.probe();}
  link(c){const u=new URL(location.href);u.search='';u.hash='';u.searchParams.set('r',c);return u.href;}
  // 有房間伺服器才顯示入口
  async probe(){try{const r=await fetch(this.base+'/api/ok',{cache:'no-store'});if(!(await r.json()).ok)return;}catch{return;}$('toNet').hidden=false;this.avail=true;const c=new URLSearchParams(location.search).get('r');if(/^\d{5}$/.test(c||'')){$('nc').value=c;this.invited=true;this.tryInvite();}}
  tryInvite(){if(this.invited&&this.avail&&this.st()==='menu'){this.invited=false;this.show('net');this.ui();}}
  mine(){return this.net.room?.pl.find(p=>p.id===this.net.id);}
  err(t){$('ne').textContent=t;}
  busy(b){for(const i of ['nnew','njoin'])$(i).disabled=b;}
  name(){const n=$('nm').value.trim().slice(0,8)||'車手';this.store.set('name',n);return n;}
  enter(code){document.activeElement?.blur?.();this.err('');this.busy(true);this.on=true;this.net.open(code,this.tok,this.name(),this.cfg());}
  leave(){if(this.on)this.net.close();this.stop();this.on=false;this.busy(false);this.err('');this.toMenu();}
  // 結束連線比賽，恢復單人狀態
  stop(){this.racing=false;this.net.race=0;this.res={};for(const h of this.hum.values()){this.scene.remove(h.o,h.tag);disposeCar(h.o);h.tag.material.map.dispose();h.tag.material.dispose();}this.hum.clear();}
  carChanged(){if(this.on)this.net.raw(['c',this.name(),this.cfg()]);}
  _link(up){if(!this.on)return;if(!up)this.racing?this.say('連線中斷，重新連線中'):this.err('連線中斷，重新連線中…');else{this.err('');this.busy(false);if(document.hidden)this.net.raw(['a',1]);}}
  _err(k){const r=this.racing;this.stop();this.on=false;this.busy(false);if(r)this.toMenu();if(r||this.st()==='net'){this.show('net');}this.ui();this.err(ERR[k]||ERR.bad);}
  _room(r){const me=this.mine();if(r.phase==='race'&&me?.race&&this.net.race!==r.start)this.begin1(r);
    if(this.racing){for(const p of r.pl){const h=this.hum.get(p.id);if(h&&h.on!==p.on){h.on=p.on;if(!p.on&&!this.res[p.id])this.say(h.name+' 斷線了');}}this.sim.host=r.host===this.net.id;for(const k in r.res)this._fin(+k,r.res[k],true);}
    this.ui();}
  begin1(r){this.stop();this.net.race=r.start;this.net.last=-9;this.racing=true;this.grid=r.grid;this.res={};this.over=false;this.sim.lv=r.lv||0;this.sim.df=r.df??1;this.sim.reset({id:this.net.id,grid:r.grid});this.sim.host=r.host===this.net.id;
    for(const g of r.grid)if(g.id!==this.net.id){const c=ok(g.cfg),o=buildCar(c,false),tag=mkTag(g.name,TC[g.id]);this.scene.add(o,tag);this.hum.set(g.id,{o,tag,name:g.name,on:1});}
    this.loadLevel(this.sim.lv,this.sim.df,()=>this.racing&&this.begin());}
  _state(id,d,b){if(!this.racing)return;this.sim.recv(id,d);if(b&&!this.sim.host)this.sim.recvBots(b);}
  _fin(id,t,quiet){if(!this.racing||this.res[id])return;this.res[id]=t;const a=this.sim.ai.find(a=>a.id===id);if(a){a.fin=t;if(a.rem&&!quiet&&!this.sim.done)this.say(a.n+' 抵達終點');}this.board();}
  _end(res){if(!this.racing)return;for(const k in res)this.res[k]??=res[k];this.over=true;if(!this.sim.done){this.sim.done=true;this.timeUp=true;this.onTimeUp();}this.board();}
  // 名次以伺服器成績為準；還沒到的依目前位置排在後面
  order(){const p=this.sim.p,id=this.net.id,l=[{id,n:this.mine()?.name||'我',s:p.s,me:true,hum:true},...this.sim.ai.map(a=>({id:a.id,n:a.n,s:a.s,hum:!!a.rem}))];for(const x of l)x.t=this.res[x.id]||(x.me?p.fin:0);return l.sort((a,b)=>a.t&&b.t?a.t-b.t:a.t?-1:b.t?1:b.s-a.s);}
  board(){if(!this.racing)return;const l=this.order(),i=l.findIndex(x=>x.me);if(this.sim.done){$('rk').textContent=i+1;const o=$('res');o.replaceChildren(...l.map((x,k)=>{const li=el('li',x.me?'me':x.hum?'hu':'');li.append(el('b','',k+1),el('span','',x.n),el('i','',x.t?this.fmt(x.t):this.over?'未完賽':'比賽中'));return li;}));}}
  events(e){if(e[0]==='bf')this.net.raw(['bf',e[1],e[2]]);if(e==='finish')this.net.raw(['f',this.sim.p.fin]);}
  frame(cam,vis){if(!this.racing)return;this.net.send(this.sim);if(this.sim.p.fin&&!this.res[this.net.id]&&(this.ft=(this.ft||0)+1)%120===0)this.net.raw(['f',this.sim.p.fin]);
    for(const [id,h] of this.hum){const a=this.sim.ai.find(a=>a.id===id);h.tag.visible=h.o.visible&&vis;if(!h.tag.visible||!a)continue;const d=cam.position.distanceTo(h.o.position),k=clamp(d*.05,.5,9);h.tag.scale.set(k*4,k,1);h.tag.position.copy(h.o.position);h.tag.position.y+=1.75+h.o.userData.lift+k*.4;}}
  ui(){const r=this.on?this.net.room:null;$('net').classList.toggle('in',!!r);if(!r)return;const me=this.mine(),own=r.owner===this.net.id;$('ncode').textContent=r.code;
    $('nl').replaceChildren(...[0,1,2,3,4,5,6,7].map(i=>{const p=r.pl.find(p=>p.id===i),li=el('li',p?(p.on?'':'off'):'bot');const sw=el('i');if(p)sw.style.background=ok(p.cfg).c1;li.append(sw,el('span','',p?p.name:'電腦車'),el('em','',p?(!p.on?'離線':r.phase==='race'&&p.race?'比賽中':i===r.owner?'房主':p.ready?'準備好了':'等待中'):''));if(p&&i===this.net.id)li.classList.add('me');if(p?.ready)li.classList.add('rdy');return li;}));
    const race=r.phase==='race',wait=r.pl.filter(p=>p.on&&!p.ready&&p.id!==r.owner).length;$('ngo').hidden=!own;$('ngo').disabled=race;$('nr').hidden=own;$('nr').textContent=me?.ready?'取消準備':'準備好了';
    for(const [i,v] of [['nlv',r.lv],['ndf',r.df]])[...$(i).children].forEach((b,k)=>{b.setAttribute('aria-pressed',k===v);b.disabled=!own||race;});const L=LEVELS[r.lv||0];$('nlt').textContent=L.zh+'：'+[0,1,2].map(k=>ENV[L.c+k].zh).join('、');
    $('ns').textContent=race?'比賽進行中，結束後就能一起跑下一場':own?(wait?`還有 ${wait} 人沒準備好，你也可以直接開始`:r.pl.length>1?'大家都準備好了':'把房號傳給朋友，空位由電腦車補上'):'等房主按下開始';}
}
function mkTag(n,c){const v=document.createElement('canvas');v.width=512;v.height=128;const g=v.getContext('2d');g.font='900 66px "Noto Sans TC","Microsoft JhengHei",sans-serif';g.textAlign='center';g.textBaseline='middle';const w=Math.min(480,g.measureText(n).width+56);g.fillStyle='rgba(8,10,20,.82)';g.fillRect(256-w/2,14,w,86);g.fillStyle=c;g.fillRect(256-w/2,100,w,10);g.fillStyle='#fff';g.fillText(n,256,60,w-30);const t=new THREE.CanvasTexture(v);t.colorSpace=THREE.SRGBColorSpace;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthWrite:false,fog:false,color:0xd8d8d8}));s.layers.set(1);s.renderOrder=20;return s;}
