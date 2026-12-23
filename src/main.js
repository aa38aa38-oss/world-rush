import * as THREE from 'three';
import {U,road,uber,foliage,skyMat,SKYU} from './materials.js';
import {makeAtlas,makeNoise,makeLeaf} from './atlas.js';
import {Post} from './post.js';
import {World,ORBS} from './world.js';
import {ENV,TR} from './env.js';
import {place,roadY,flatY,slope,heading,curv,B,LEN,cityAt,SEG} from './track.js';
import {Sim,PAL,FIN,sharp} from './sim.js';
import {buildCar,disposeCar,animate,DEFAULT,PU} from './car.js';
import {Garage} from './garage.js';
import {Online} from './online.js';
import {Weather,Sparks} from './fx.js';
import {Sound} from './audio.js';
import {clamp,lerp,damp,smooth} from './util.js';
const $=i=>document.getElementById(i),store={get:(k,d)=>{try{return JSON.parse(localStorage.getItem('wr.'+k))??d;}catch{return d;}},set:(k,v)=>{try{localStorage.setItem('wr.'+k,JSON.stringify(v));}catch{}}};
const stage=$('stage'),cv=$('gl'),snd=new Sound();
let R;try{R=new THREE.WebGLRenderer({canvas:cv,antialias:false,powerPreference:'high-performance',stencil:false});}catch(e){$('load').innerHTML='<b>這台裝置無法啟動 WebGL 2</b><p>請更新瀏覽器，或改用 Chrome／Safari 開啟。</p>';throw e;}
R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFShadowMap;R.info.autoReset=false;
const scene=new THREE.Scene();scene.fog=new THREE.FogExp2(0,.002);const cam=new THREE.PerspectiveCamera(60,1,.12,2600);cam.layers.enable(1);
const mir=new THREE.PerspectiveCamera(60,1,.3,900);
U.uNoise.value=makeNoise();U.uAtlas.value=makeAtlas(Math.min(8,R.capabilities.getMaxAnisotropy()));U.uLeaf.value=makeLeaf();
const sun=new THREE.DirectionalLight(0xffffff,1);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-46,right:46,top:46,bottom:-46,near:1,far:260});sun.shadow.bias=-.0006;sun.shadow.normalBias=.06;scene.add(sun,sun.target);
const sky=new THREE.Mesh(new THREE.SphereGeometry(1,40,24),skyMat(SKYU()));sky.frustumCulled=false;sky.renderOrder=-5;scene.add(sky);
const post=new Post(R),world=new World(scene),wx=new Weather(scene),sp=new Sparks(scene),sim=new Sim();
// ---------- 環境插值 ----------
const C=h=>new THREE.Color(h);const EV=ENV.map(e=>({...e,top:C(e.top),hor:C(e.hor).multiplyScalar(1),gnd:C(e.gnd),sun:C(e.sun),cc:C(e.cc),fog:C(e.fog),neon:C(e.neon),tint:C(e.tint),sd:new THREE.Vector3(...e.sd).normalize()}));
const TF=TR.map(t=>t&&t.fc?C(t.fc):null);const E={top:C(0),hor:C(0),gnd:C(0),sun:C(0),cc:C(0),fog:C(0),neon:C(0),tint:C(0),sd:new THREE.Vector3()};
function envAt(s){const c=cityAt(s);let a=EV[c],b=a,t=0;for(let j=1;j<9;j++){const w=j===8?50:62;if(Math.abs(s-B(j))<w){a=EV[j-1];b=EV[j];t=smooth(-w,w,s-B(j));}}
  for(const k of ['top','hor','gnd','sun','cc','fog','neon','tint'])E[k].lerpColors(a[k],b[k],t);E.sd.lerpVectors(a.sd,b.sd,t).normalize();for(const k of ['i','si','env','fd','night','wet','cloud','star','aur','city','mtn','disc','exp'])E[k]=lerp(a[k],b[k],t);E.wx=t<.5?a.wx:b.wx;E.wc=t<.5?a.wc:b.wc;E.wa=t<.5?a.wa*(1-t*2):b.wa*(t*2-1);E.idx=t<.5?EV.indexOf(a):EV.indexOf(b);
  E.tun=0;E.mist=0;for(let j=1;j<9;j++){const T=TR[j],d=s-B(j);if(T.tube){const k=smooth(T.tube[0]-4,T.tube[0]+14,d)*smooth(T.tube[1]+4,T.tube[1]-22,d);E.tun=Math.max(E.tun,k);}else if(T.fog){const k=Math.exp(-Math.pow(d/(j===8?38:52),2));if(k>.004){E.mist=k;E.fd+=T.fog*k;E.fog.lerp(TF[j],Math.min(1,k*1.4));E.hor.lerp(TF[j],k);E.top.lerp(TF[j],k*.85);E.gnd.lerp(TF[j],k);E.star*=1-k;E.aur*=1-k;E.city*=1-k;E.mtn*=1-k;E.cloud*=1-k;if(j===3){E.wx='sand';E.wa=Math.max(E.wa*(1-k),k);E.wc='#d9a467';}}}}
  E.wa*=1-E.tun;return E;}
function applySky(u,e){u.top.value.copy(e.top);u.hor.value.copy(e.hor);u.gnd.value.copy(e.gnd);u.sunC.value.copy(e.sun);u.sunD.value.copy(e.sd);u.cloudC.value.copy(e.cc);u.cloud.value=e.cloud;u.star.value=e.star;u.aur.value=e.aur;u.city.value=e.city;u.mtn.value=e.mtn;u.disc.value=e.disc;}
const PM=[];function bakeEnv(i){const p=new THREE.PMREMGenerator(R),sc=new THREE.Scene(),u=SKYU();applySky(u,EV[i]);u.disc.value*=.35;U.uNight.value=EV[i].night;const m=new THREE.Mesh(new THREE.SphereGeometry(20,32,16),skyMat(u));sc.add(m);
  if(EV[i].night>.5&&i!==6){const cs=[EV[i].neon,C('#ffd9a0'),C('#6fd0ff'),C('#ff5a5a')];for(let k=0;k<22;k++){const a=k/22*6.283,b=new THREE.Mesh(new THREE.BoxGeometry(1.1+k%3,.6+(k*7%5)*.9,.2),new THREE.MeshBasicMaterial({color:cs[k%4].clone().multiplyScalar(2.6)}));b.position.set(Math.sin(a)*13,1.2+(k*5%4)*1.7,Math.cos(a)*13);b.lookAt(0,1,0);sc.add(b);}for(let k=0;k<5;k++){const b=new THREE.Mesh(new THREE.BoxGeometry(.7,.1,2.2),new THREE.MeshBasicMaterial({color:C('#fff1d8').multiplyScalar(6)}));b.position.set(k%2?3:-3,9,-10+k*5);sc.add(b);}}
  const t=p.fromScene(sc,.01,.1,100,{size:128}).texture;p.dispose();PM[i]=t;}
// ---------- 車 ----------
let cfg=null,me=null;const flameC=new THREE.Color();
const foes=PAL.map((p,i)=>{const o=buildCar({c1:p[0],c2:p[1],c3:p[2],livery:[0,3,1,6,5,7,9][i],finish:[0,1,0,2,0,4,0][i],nose:i%4,pod:i%3,fin:i%3,fw:i%4,rw:i%4,rim:i%6,num:[7,22,18,30,44,63,5][i],name:['LIN','DUBOIS','HARRIS','NOUR','SATO','TAN','RIVERA'][i],helmet:p[1],...(i===2?{livery:11,head:3,legs:2,tail:4,rw:4,fw:4,c1:'#e8761c',c2:'#f6ead6',c3:'#15100c',headC:'#e8761c',maneC:'#fbf3e6',legC:'#e8761c',tailC:'#e8761c'}:i===5?{livery:13,head:7,legs:5,tail:6,rw:4,fw:4,c1:'#12a0a0',c2:'#7af0e0',c3:'#063436',headC:'#12a0a0',maneC:'#e6c25a',legC:'#12a0a0',tailC:'#12a0a0'}:{}),band:['#ffd21f','#e8112d','#f2f2f2'][i%3]},false);scene.add(o);return o;});
const orbG=new THREE.OctahedronGeometry(.42,0),orbs=new THREE.InstancedMesh(orbG,new THREE.MeshStandardMaterial({color:'#0a3a55',emissive:'#17c8ff',emissiveIntensity:2.6,roughness:.15,metalness:.3}),32);orbs.frustumCulled=false;scene.add(orbs);
const garage=new Garage({R,stage,store,U,PU,snd});
garage.onFlame=c=>flameC.set(c);
garage.onCar=(o,c)=>{if(me){me.parent?.remove(me);disposeCar(me);}me=o;cfg=c;flameC.set(c.flame);if(st!=='garage')scene.add(me);};
// ---------- 畫質 ----------
const TIER={top:{pr:2,ms:4,sh:2048,rf:.5,view:640},mid:{pr:1.4,ms:4,sh:1024,rf:.35,view:560},low:{pr:1,ms:0,sh:0,rf:0,view:430}};
let mode=store.get('q','auto'),tier='top',scale=1,rfT=null,W=1,H=1;
function quality(){const T=TIER[tier];const on=!!T.sh;if(sun.castShadow!==on)sun.castShadow=on;if(on&&sun.shadow.mapSize.x!==T.sh){sun.shadow.mapSize.set(T.sh,T.sh);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}}size();}
// 介面固定在「短邊 400」的設計畫布上，再等比縮放到任何螢幕；網頁縮放、字體大小、手機尺寸都不影響版面
let portrait=false,fit=1;
function size(){const w=innerWidth,h=innerHeight;portrait=h>w;const L=portrait?h:w,S=portrait?w:h;fit=Math.max(.2,Math.min(S/400,L/680));W=L/fit;H=S/fit;stage.style.width=W+'px';stage.style.height=H+'px';stage.style.setProperty('--k',fit);stage.style.transform=(portrait?`translateX(${w}px) rotate(90deg) `:'')+`scale(${fit})`;stage.classList.toggle('rot',portrait);const T=TIER[tier],pr=Math.min(devicePixelRatio||1,T.pr)*scale*fit;R.setPixelRatio(1);const a=Math.max(2,W*pr|0),b=Math.max(2,H*pr|0);R.setSize(a,b,false);post.size(a,b,T.ms);U.uRes.value.set(a,b);sp.u.h.value=b*1.1;cam.aspect=W/H;if(rfT){rfT.dispose();rfT=null;}if(T.rf)rfT=new THREE.WebGLRenderTarget(a*T.rf|0,b*T.rf|0,{type:THREE.HalfFloatType});U.uRefl.value=rfT?rfT.texture:null;}
let rzT=0;const rz=()=>{const f=()=>{if(!typing())size();};f();clearTimeout(rzT);rzT=setTimeout(f,350);};addEventListener('resize',rz);addEventListener('orientationchange',rz);visualViewport?.addEventListener('resize',rz);document.addEventListener('focusout',()=>setTimeout(()=>{scrollTo(0,0);rz();},120));
// 擋掉雙指與雙擊縮放（iOS 會忽略 user-scalable=no）
for(const n of ['gesturestart','gesturechange','gestureend','dblclick'])document.addEventListener(n,e=>e.preventDefault(),{passive:false});document.addEventListener('touchmove',e=>{if(e.touches.length>1||(e.scale??1)!==1)e.preventDefault();},{passive:false});
let ft=16,ftN=0,lockQ=false,prev=null;const hist=[];
// 自動降檔：若降了卻沒變快（省電模式鎖 30fps 之類），就還原並停止調整
function adapt(ms){if(ms<200)ft=lerp(ft,ms,.04);if(mode!=='auto'||lockQ||st!=='race')return;hist.push(ms);if(hist.length<90)return;const md=hist.sort((x,y)=>x-y)[45];hist.length=0;
  if(prev){if(md>prev.md*.93){tier=prev.tier;scale=prev.scale;lockQ=true;quality();return;}prev=null;}
  if(md<=20.5)return;prev={md,tier,scale};if(scale>.75)scale-=.18;else if(tier!=='low'){tier=tier==='top'?'mid':'low';scale=1;}else if(scale>.6)scale-=.15;else{prev=null;lockQ=true;return;}quality();}
// ---------- 輸入 ----------
const key={},inp={steer:0,brake:false,nitro:false};let tS=null,sx=0,tst=0;const tb={};
let typing=()=>/INPUT/.test(document.activeElement?.tagName||'');const loc=e=>portrait?[e.clientY/fit,(innerWidth-e.clientX)/fit]:[e.clientX/fit,e.clientY/fit];
$('pad').addEventListener('pointerdown',e=>{tS=e.pointerId;const [x,y]=loc(e);sx=x;try{$('pad').setPointerCapture(tS);}catch{}const k=$('stick');k.style.left=x+'px';k.style.top=(y-H*.2)+'px';k.classList.add('on');e.preventDefault();});
$('pad').addEventListener('pointermove',e=>{if(e.pointerId!==tS)return;const [x]=loc(e),r=Math.max(44,W*.075);let d=x-sx;if(Math.abs(d)>r){sx=x-Math.sign(d)*r;d=Math.sign(d)*r;}tst=Math.sign(d)*Math.pow(Math.abs(d)/r,1.25);$('knob').style.transform=`translate(${d*.6}px)`;});
for(const n of ['pointerup','pointercancel'])$('pad').addEventListener(n,e=>{if(e.pointerId===tS){tS=null;tst=0;$('stick').classList.remove('on');$('knob').style.transform='';}});
for(const [id,k] of [['bB','brake'],['bN','nitro']]){const b=$(id);b.addEventListener('pointerdown',e=>{tb[k]=1;b.classList.add('on');try{b.setPointerCapture(e.pointerId);}catch{}e.preventDefault();});for(const n of ['pointerup','pointercancel'])b.addEventListener(n,()=>{tb[k]=0;b.classList.remove('on');});}
addEventListener('keydown',e=>{if(e.repeat||typing())return;key[e.code]=1;if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space'].includes(e.code))e.preventDefault();if(e.code==='KeyC')setV(view==='fp'?'chase':'fp');if(e.code==='Escape'||e.code==='KeyP')togglePause();if(e.code==='Enter'&&(st==='menu'||st==='end'&&!online.on))start();});addEventListener('keyup',e=>{key[e.code]=0;});
document.addEventListener('contextmenu',e=>e.preventDefault());
function read(){const k=(key.ArrowRight||key.KeyD?1:0)-(key.ArrowLeft||key.KeyA?1:0);inp.steer=k||tst;inp.brake=!!(tb.brake||key.ArrowDown||key.KeyS||key.Space);inp.nitro=!!(tb.nitro||key.ShiftLeft||key.ShiftRight||key.ArrowUp||key.KeyW);}
// ---------- 狀態流程 ----------
let online=null;let st='load',paused=false,cd=0,lit=0,lastC=-1,shake=0,autoP=/[?&]auto/.test(location.search)||location.hash==='#auto',menuT=0,endT=0;const camP={d:0,y:0,x:0,fov:60,ok:false},best=store.get('best',0);
const fmt=t=>`${t/60|0}:${(t%60).toFixed(2).padStart(5,'0')}`;
$('route').innerHTML=ENV.map((e,i)=>`<i style="left:${i/9*100}%"><b>${e.zh}</b></i>`).join('')+'<u id="me"></u>';
function show(s){st=s;stage.dataset.s=s;}
// 全螢幕＋鎖定橫向。Android 直接支援；iPhone 不開放網頁全螢幕，改教玩家加入主畫面
const doc=document.documentElement,reqF=doc.requestFullscreen||doc.webkitRequestFullscreen,isF=()=>!!(document.fullscreenElement||document.webkitFullscreenElement),IPH=/iPhone|iPod/.test(navigator.userAgent);let noF=false;
if(navigator.standalone||matchMedia('(display-mode:standalone),(display-mode:fullscreen)').matches)stage.classList.add('app');
const lockL=async()=>{try{await screen.orientation.lock('landscape');}catch{}rz();};
// 有些 App 內建瀏覽器收到請求後完全不回應，所以自己等 1.5 秒確認
async function enterF(){if(!isF()){let bad=false;Promise.resolve(reqF.call(doc,{navigationUI:'hide'})).catch(()=>{bad=true;});for(let i=0;i<15&&!bad&&!isF();i++)await new Promise(r=>setTimeout(r,100));if(!isF())throw Error('fullscreen');}await lockL();}
function fullscreen(){snd.start();snd.mute(!store.get('snd',true));if(matchMedia('(pointer:coarse)').matches&&reqF&&!IPH&&!noF&&!isF())enterF().catch(()=>{});}
function tipF(){$('tiph').textContent=IPH?'iPhone 全螢幕玩法':'這個瀏覽器不能全螢幕';$('tipb').innerHTML=IPH?'<ol><li>用 Safari 打開遊戲，點 <b>分享</b>（找不到就先點 ⋯）</li><li>選 <b>加入主畫面</b></li><li>從主畫面的 <b>環球狂飆</b> 圖示打開，就是全螢幕</li></ol><p>不加也能玩：把手機橫著拿就是橫向畫面。</p>':'<p>請改用 <b>Chrome</b> 打開這個網址，再按一次全螢幕。<br>不換也能玩：把手機橫著拿就是橫向畫面。</p>';$('tip').classList.add('show');if(st==='race'&&!paused&&!online?.racing)togglePause();}
async function toggleF(){snd.start();if(isF()){noF=true;try{await(document.exitFullscreen||document.webkitExitFullscreen).call(document);}catch{}return;}noF=false;if(IPH||!reqF)return tipF();try{await enterF();}catch{tipF();}}
for(const id of ['fs','fs2'])$(id).onclick=()=>{$(id).blur();toggleF();};$('tipx').onclick=()=>$('tip').classList.remove('show');
for(const n of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(n,()=>{const f=isF();$('fs').firstChild.textContent=f?'離開全螢幕':'全螢幕';$('fs2').setAttribute('aria-label',f?'離開全螢幕':'全螢幕');rz();});
function start(){fullscreen();sim.reset();begin();}
function begin(){if(st==='garage')garage.close();lastC=-1;cd=0;lit=0;camP.ok=false;sim.go=false;paused=false;stage.classList.remove('paused');stage.classList.toggle('mp',!!online?.racing);show('race');$('lights').className='show';[...$('lights').children].forEach(l=>l.className='');}
function togglePause(){if(st!=='race')return;if(online?.racing){$('pzh').textContent='連線比賽不會暫停';stage.classList.toggle('paused');return;}$('pzh').textContent='已暫停';paused=!paused;stage.classList.toggle('paused',paused);snd.pause(paused);}
$('go').onclick=start;$('toGar').onclick=()=>{snd.start();show('garage');garage.open(me);};garage.onClose=()=>{scene.add(me);camP.snap=true;size();show(online.on?'net':'menu');online.carChanged();};$('again').onclick=()=>{if(online.on){fullscreen();online.ui();camP.snap=true;show('net');}else start();};$('pause').onclick=togglePause;$('resume').onclick=togglePause;$('restart').onclick=()=>{togglePause();start();};$('home').onclick=()=>{togglePause();online.on?online.leave():toMenu();};$('home2').onclick=()=>online.on?online.leave():toMenu();
function toMenu(){stage.classList.remove('mp','paused');sim.reset();camP.ok=false;show('menu');snd.city=0;}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&st==='race'&&!paused&&!online?.racing)togglePause();});
const QN={auto:'自動',top:'頂級',mid:'平衡',low:'省電'};const setQ=q=>{mode=q;store.set('q',q);tier=q==='auto'?'top':q;scale=1;lockQ=false;prev=null;hist.length=0;document.querySelectorAll('.q').forEach(b=>b.textContent='畫質：'+QN[q]);quality();};document.querySelectorAll('.q').forEach(b=>b.onclick=()=>{const k=Object.keys(QN);setQ(k[(k.indexOf(mode)+1)%4]);});
const setS=v=>{store.set('snd',v);document.querySelectorAll('.sd').forEach(b=>b.textContent='聲音：'+(v?'開':'關'));snd.mute(!v);};document.querySelectorAll('.sd').forEach(b=>b.onclick=()=>setS(!store.get('snd',true)));
// 視角：chase 車後、fp 第一人稱（完全不顯示自己的車）
let view=store.get('view','chase');const setV=v=>{view=v;store.set('view',v);camP.ok=false;camP.snap=true;document.querySelectorAll('.vw').forEach(b=>b.textContent='視角：'+(v==='fp'?'第一人稱':'車後'));};document.querySelectorAll('.vw,#cam').forEach(b=>b.onclick=()=>setV(view==='fp'?'chase':'fp'));
function city(i){const e=ENV[i];$('cz').textContent=e.zh;$('ce').textContent=e.en;$('ct').textContent=i?TR[i].zh:'起點';const k=$('card');k.classList.remove('in');void k.offsetWidth;k.classList.add('in');}
const say=(t,c='')=>{const m=$('msg');m.textContent=t;m.className='';void m.offsetWidth;m.className='in '+c;};
function finish(){const p=sim.p,rec=p.fin>0&&(!best0||p.fin<best0);if(rec){best0=p.fin;store.set('best',p.fin);}$('rk').textContent=p.rank;$('rt').textContent=p.fin?fmt(p.fin):'未完賽';$('rb').textContent=rec?'新紀錄':best0?'最佳 '+fmt(best0):'';$('again').textContent=online.on?'回房間':'再跑一次';$('r1').textContent=(sim.stats.top*KMH|0)+' km/h';$('r2').textContent=sim.stats.pass+' 次';$('r3').textContent=sim.stats.drift.toFixed(1)+' 秒';$('r4').textContent=sim.stats.air.toFixed(1)+' 秒';$('rh').textContent=p.rank===1?'你征服了世界之巔':p.rank<=3?'登上頒獎台':'抵達聖母峰';}
let best0=best;const KMH=4.1;if(best)$('bestL').textContent='最佳紀錄 '+fmt(best);
// ---------- 每幀 ----------
const q={},q2={},v3=new THREE.Vector3(),v4=new THREE.Vector3(),cpv=new THREE.Vector3(),cvel=new THREE.Vector3(),mt=new THREE.Matrix4(),N=new THREE.Vector3(),PP=new THREE.Vector3();const endP=new THREE.Vector3();let acc=0,T0=performance.now(),dbg=null;
function poseCar(o,c,slip,steer,dt){place(c.s,c.d,0,q);o.position.set(q.x,c.y,q.z);const pit=c.air?Math.atan2(c.vy,Math.max(c.v,20))*.55:Math.atan(slope(c.s-1));o.userData.pit=damp(o.userData.pit??0,pit,c.air?3:16,dt);o.rotation.set(o.userData.pit,-(heading(c.s)+c.yaw+slip),0);const w=c.v*dt/.36;o.userData.wheels.forEach(m=>m.rotation.x-=Math.min(w,1.1));o.userData.front.forEach(h=>h.rotation.y=-steer*.32);const ud=o.userData;animate(o,dt,c.v,c.air,steer,U.uTime.value);ud.body.position.y=ud.lift+ud.bob;ud.body.rotation.x=ud.rock;o.userData.blob.visible=!c.air;o.userData.glow.visible=!!o.userData.cfg.glowOn&&!c.air;}
function mirror(){PP.set(me.position.x,roadY(sim.p.s)+.02,me.position.z);const h=heading(sim.p.s),sl=slope(sim.p.s-2)*(sim.p.air?0:1);N.set(-Math.sin(h)*sl,1,Math.cos(h)*sl).normalize();cam.getWorldPosition(v3);const d=v3.clone().sub(PP).dot(N);if(d<.1)return false;mir.position.copy(v3).addScaledVector(N,-2*d);cam.getWorldDirection(v4);v4.reflect(N);mir.up.set(0,1,0).applyQuaternion(cam.quaternion).reflect(N);mir.lookAt(v3.copy(mir.position).add(v4));mir.projectionMatrix.copy(cam.projectionMatrix);mir.projectionMatrixInverse.copy(cam.projectionMatrixInverse);mir.updateMatrixWorld();
  const a=R.shadowMap.autoUpdate;R.shadowMap.autoUpdate=false;U.uReflOn.value=0;R.setRenderTarget(rfT);R.clear();R.render(scene,mir);R.shadowMap.autoUpdate=a;return true;}
function frame(now){requestAnimationFrame(frame);const ms=now-T0;T0=now;if(st==='load'||paused)return;adapt(ms);const t1=performance.now();tick(Math.min(ms/1000,.05));if(window.G&&G.log)G.log.push([ms,performance.now()-t1,sim.p.s|0]);}
function tick(dt,noDraw){R.info.reset();if(st==='garage'){U.uTime.value=(U.uTime.value+dt)%900;snd.music(true,.3);snd.update(0,{play:false,skid:0});garage.frame(dt,cam,W/H,portrait);if(noDraw)return;U.uReflOn.value=0;R.setRenderTarget(post.main);R.clear();R.render(garage.scene,cam);post.u.spd.value=0;post.u.exp.value=1.05;post.u.tint.value.setRGB(1,1,1);post.u.bloom.value=.35;post.u.flash.value.w=0;post.render();return;}const p=sim.p;U.uTime.value=(U.uTime.value+dt)%900;
  const mp=online?.racing;if(st==='race'||st==='end'||mp){read();if(st!=='race')inp.steer=inp.brake=inp.nitro=0;if(!sim.go){if(mp)cd=4.45+online.net.clock();else cd+=dt;const n=Math.min(5,Math.floor((cd-1.0)/.62)+1);while(lit<n){$('lights').children[lit].className='on';lit++;snd.fx('light');}if(cd>1+.62*5+.35){sim.go=true;$('lights').className='show go';setTimeout(()=>$('lights').className='',700);snd.fx('go');say('GO');}}
    // 連線時跟著伺服器時鐘走；手機卡頓超過 0.25 秒就直接跳到現在，不讓比賽時間落後
    const I=autoP?sim.auto():inp;if(mp){const c=online.net.clock();if(sim.go){if(c-sim.t>.25)sim.t=c-.25;while(sim.t+1/120<=c)sim.step(1/120,I);}acc=0;}else{acc+=dt;while(acc>=1/120){sim.step(1/120,I);acc-=1/120;}}events();if(mp)online.frame(cam,st==='race'||st==='end');}
  const c=cityAt(p.s);if(st==='race'&&sim.go&&c!==lastC&&!sim.done){lastC=c;city(c);snd.city=c;if(c)snd.fx('city');}
  const e=envAt(p.s);
  // 環境
  applySky(sky.material.uniforms,e);sky.visible=true;scene.fog.color.copy(e.fog);scene.fog.density=e.fd;U.uNight.value=Math.max(e.night,e.tun*.55);U.uWet.value=e.wet*(1-e.tun*.6);U.uNeon.value.copy(e.neon);U.uRoadY.value=roadY(p.s);U.uCar.value.set(p.s,p.d,0,0);PU.uTun.value=e.tun;PU.uS.value=p.s%1102;
  if(PM[e.idx])scene.environment=PM[e.idx];scene.environmentIntensity=e.env*(1-e.tun*.72);sun.color.copy(e.sun);sun.intensity=e.si*(1-e.tun*.95)*(1-e.mist*.6);post.u.exp.value=e.exp;post.u.tint.value.copy(e.tint);post.u.bloom.value=.30+.28*U.uNight.value;
  // 車與鏡頭
  poseCar(me,p,p.slip,p.st,dt);const bd=me.userData.body;bd.rotation.z=damp(bd.rotation.z,-p.st*.035,8,dt);if(!p.air&&!me.userData.legs.length)bd.position.y+=Math.sin(U.uTime.value*61)*.004*p.v/80;
  if(sim.net)foes.forEach(o=>o.visible=false);
  for(const a of sim.ai){const o=a.rem?online.hum.get(a.id)?.o:foes[a.look];if(!o)continue;o.visible=a.s-p.s>-40&&a.s-p.s<330&&!(Math.abs(cityAt(a.s)-c)>0&&!world.gate(cityAt(a.s),p.s));if(o.visible){poseCar(o,a,a.slip||0,a.st||0,dt);if(a.rem&&a.boost&&st==='race')for(let i=0;i<2;i++){const h=heading(a.s)+a.yaw,x=Math.sin(h),z=-Math.cos(h);sp.add(o.position.x-x*2.6,o.position.y+.47+o.userData.lift,o.position.z-z*2.6,x*(a.v-9),Math.random()*.4,z*(a.v-9),.12,.42,.8,1.8,5,0,0,-1);}}}
  me.visible=!(view==='fp'&&st==='race'&&!sim.done);const cz=orbCount();camera(dt,p,e);
  sun.position.copy(v3.set(me.position.x,me.position.y,me.position.z)).addScaledVector(v4.set(Math.sin(heading(p.s)),0,-Math.cos(heading(p.s))),22);sun.target.position.copy(sun.position);sun.position.addScaledVector(e.sd,120);
  sky.position.copy(cam.position);wx.set(e.wx,TIER[tier].sh?e.wa:e.wa*.5,e.wc,cam.position,cvel,dt,.6);effects(dt,p);sp.update(dt);
  world.update(p.s,1,TIER[tier].view);snd.city=c;snd.music(st!=='load'&&!paused,p.boost?1:.5);snd.update(p.v,{play:st==='race'&&!sim.done,boost:p.boost,air:p.air,skid:Math.max(Math.abs(p.drift),p.scrub*.8)*(p.air?0:1)});
  hud(p,c,dt);if(noDraw)return;
  const rf=rfT&&U.uWet.value>.3&&mirror();U.uReflOn.value=rf?1:0;R.setRenderTarget(post.main);R.clear();R.render(scene,cam);post.u.spd.value=st==='race'?clamp((p.v-58)/50)*.55+(p.boost?.5:0):0;post.u.time.value=U.uTime.value;
  const wf=e.mist>.0&&Math.abs(p.s-B(8))<60?e.mist*.35:0;post.u.flash.value.set(.95,.95,1,wf);post.render();}
const _o=new THREE.Object3D();function orbCount(){let n=0;for(const o of sim.orb){if(o.s<sim.p.s-6||o.s>sim.p.s+230||o.got>=0||n>=32)continue;if(!world.gate(cityAt(o.s),sim.p.s))continue;place(o.s,o.d,0,q2);_o.position.set(q2.x,roadY(o.s)+.95+Math.sin(U.uTime.value*3+o.s)*.12,q2.z);_o.rotation.y=U.uTime.value*2.4+o.s;_o.scale.setScalar(1);_o.updateMatrix();orbs.setMatrixAt(n++,_o.matrix);}orbs.count=n;orbs.instanceMatrix.needsUpdate=true;return n;}
function camera(dt,p,e){cpv.copy(cam.position);let fov=60;
  if(st==='menu'||st==='net'&&!sim.done){menuT+=dt;const a=2.45+Math.sin(menuT*.13)*.55;const h=heading(p.s),r=6.4;cam.position.set(me.position.x+Math.sin(h+a)*r,me.position.y+1.15+.35*Math.sin(menuT*.21),me.position.z-Math.cos(h+a)*r);const rt=v4.set(Math.cos(h+a),0,Math.sin(h+a));v3.copy(me.position).addScaledVector(rt,-1.9);v3.y+=.95;cam.up.set(0,1,0);cam.lookAt(v3);fov=38;}
  else if(sim.done){endT+=dt;const a=2.6+endT*.16,h=heading(p.s),r=9;v3.set(me.position.x+Math.sin(h+a)*r,me.position.y+2.6,me.position.z-Math.cos(h+a)*r);cam.position.addScaledVector(v4.copy(me.position).sub(endP),endT>dt*1.5?1:0);endP.copy(me.position);cam.position.lerp(v3,1-Math.exp(-1.6*dt));cam.position.y=Math.max(cam.position.y,roadY(p.s)+1);cam.up.set(0,1,0);v3.copy(me.position);v3.y+=1.4;cam.lookAt(v3);fov=50;}
  else if(view==='fp'){endT=0;const t=U.uTime.value,hd=heading(p.s),h=hd+p.yaw+p.slip*.55;if(!camP.ok){camP.ok=true;camP.fy=p.y;camP.fp=0;camP.fr=0;camP.d=p.d;camP.y=p.y;camP.r=0;}
    camP.fy=p.air?p.y:Math.max(damp(camP.fy,p.y,38,dt),p.y-.12);const pit=p.air?clamp(p.vy/Math.max(p.v,30),-.3,.25)*.7:Math.atan(slope(p.s+3));camP.fp=damp(camP.fp,pit,p.air?4:11,dt);camP.fr=damp(camP.fr,p.st*.045+curv(p.s)*p.v*.07+p.drift*.03,6,dt);
    shake=damp(shake,0,5,dt);const sk=shake*.7+p.v*.00006+(p.boost?.006:0);cam.position.set(me.position.x+Math.sin(t*71)*sk,camP.fy+1.02+Math.sin(t*83+1)*sk,me.position.z+Math.cos(t*67)*sk);
    const c=Math.cos(camP.fp);v3.copy(cam.position);v3.x+=Math.sin(h)*c*10;v3.y+=Math.sin(camP.fp)*10-.25;v3.z-=Math.cos(h)*c*10;cam.up.set(Math.cos(h)*Math.sin(camP.fr),Math.cos(camP.fr),Math.sin(h)*Math.sin(camP.fr));cam.lookAt(v3);fov=64+clamp(p.v/95)*12+(p.boost?7:0);}
  else{endT=0;const bk=6.3+p.v*.012+(p.boost?.7:0);if(!camP.ok){camP.ok=true;camP.d=p.d;camP.y=p.y;camP.r=0;}camP.d=damp(camP.d,p.d*.9,9,dt);camP.y=damp(camP.y,p.y,p.air?7:15,dt);const cs=p.s-bk;place(cs,camP.d-p.slip*1.6,0,q);let y=camP.y+2.15-slope(p.s-8)*bk*.55*(p.air?0:1);y=Math.max(y,roadY(cs)+1.1);
    shake=damp(shake,0,5,dt);const sk=shake+(p.boost?.018:0)+Math.max(0,p.v-70)*.0004,t=U.uTime.value;cam.position.set(q.x+Math.sin(t*71)*sk,y+Math.sin(t*83+1)*sk,q.z+Math.cos(t*67)*sk);place(p.s+15,lerp(camP.d,p.d,.6)*.86,0,q2);camP.r=damp(camP.r,-p.st*.035-curv(p.s)*p.v*.05,5,dt);cam.up.set(Math.sin(camP.r)*Math.cos(heading(p.s)),Math.cos(camP.r),Math.sin(camP.r)*Math.sin(heading(p.s)));v3.set(q2.x,lerp(camP.y+.75,roadY(p.s+15)+.9,p.air?.15:.62),q2.z);cam.lookAt(v3);fov=57+clamp(p.v/95)*13+(p.boost?7:0);}
  camP.fov=camP.snap?fov:damp(camP.fov,fov,st==='menu'?20:4,dt);camP.snap=false;cam.fov=camP.fov;cam.updateProjectionMatrix();cam.updateMatrixWorld();cvel.copy(cam.position).sub(cpv).divideScalar(Math.max(dt,.001));if(cvel.length()>160)cvel.setLength(160);}
const RN=Math.random;
function effects(dt,p){if(st!=='race')return;const h=heading(p.s)+p.yaw+p.slip,fx=Math.sin(h),fz=-Math.cos(h),rx=Math.cos(h),rz=Math.sin(h),X=me.position,V=p.v;const at=(b,r,u)=>[X.x-fx*b+rx*r,X.y+u,X.z-fz*b+rz*r];
  if(p.boost||p.pad>.8)for(let i=0;i<2;i++){const a=at(2.5+RN()*.3,(RN()-.5)*.1,.47+me.userData.lift);sp.add(...a,fx*(V-9),RN()*.4,fz*(V-9),.09+RN()*.07,.42,.25+flameC.r*5,.25+flameC.g*5,.25+flameC.b*5,0,0,-1);}
  if(Math.abs(p.drift)>.3&&!p.air)for(const sd of [-.8,.8]){const a=at(1.8,sd,.15);const g=U.uNight.value>.5?.10:.4;sp.add(...a,fx*V*.35+(RN()-.5)*2,1+RN(),fz*V*.35+(RN()-.5)*2,.6,.7,g,g,g,.3,0,3);}
  if(p.scrub>.25&&!p.air&&RN()<p.scrub)for(const sd of [-.8,.8]){const a=at(-1.4,sd,.12),g=U.uNight.value>.5?.10:.4;sp.add(...a,fx*V*.4+(RN()-.5)*2,.8+RN(),fz*V*.4+(RN()-.5)*2,.4,.5,g,g,g,.25,0,3);}
  if(U.uWet.value>.35&&V>30&&!p.air)for(const sd of [-.85,.85]){const a=at(1.9,sd,.12);sp.add(...a,fx*V*.62+(RN()-.5)*2,2+RN()*1.6,fz*V*.62+(RN()-.5)*2,.26,.20,.07,.08,.09,.09,6,1.8);}
  const surf=ENV[cityAt(p.s)].surf;if((surf[0]>.5||surf[1]>.5)&&V>25&&!p.air&&!E.tun){const a=at(2,(RN()-.5)*1.8,.15);const c=surf[0]>.5?[.62,.68,.76]:[.55,.38,.2];sp.add(...a,fx*V*.45+(RN()-.5)*3,1.6+RN()*2,fz*V*.45+(RN()-.5)*3,.55,.5,c[0]*.3,c[1]*.3,c[2]*.3,.25,1.5,2.6);}
  if(V>70&&!p.air&&RN()<.10)burst(3,0,2.2);}
function burst(n,side,b=0){const p=sim.p,h=heading(p.s),fx=Math.sin(h),fz=-Math.cos(h),rx=Math.cos(h),rz=Math.sin(h);for(let i=0;i<n;i++)sp.add(me.position.x-fx*b+rx*side,me.position.y+.1+RN()*.3*Math.abs(side),me.position.z-fz*b+rz*side,fx*p.v*(.45+RN()*.4)-rx*side*RN()*5+(RN()-.5)*4,1.5+RN()*5,fz*p.v*(.45+RN()*.4)-rz*side*RN()*5+(RN()-.5)*4,.25+RN()*.4,.10,7,3.2,.8,0,14);}
const buzz=n=>{try{navigator.userActivation?.hasBeenActive!==false&&navigator.vibrate?.(n);}catch{}};
function events(){for(const e of sim.ev){const n=Array.isArray(e)?e[0]:e;if(online.racing)online.events(e);if(n==='bf')continue;snd.fx(n);if(n==='wall'){shake=.05+e[2]*.012;burst(26,e[1]);buzz(40);}if(n==='land'){shake=.05+Math.min(e[1],16)*.012;burst(16,0,1.8);buzz(25);if(sim.p.airT>.7)say('騰空 '+sim.p.airT.toFixed(1)+' 秒');}if(n==='bump'){shake=.09;burst(10,e[1]);buzz(20);}if(n==='pad'){say('加速','c');}if(n==='turbo')say('甩尾加速','c');if(n==='pass')say('超車！第 '+Math.max(1,sim.p.rank)+' 名');if(n==='finish'){finish();if(online.racing)online.board();setTimeout(()=>{if(sim.done&&st==='race'){stage.classList.remove('paused');show('end');}},1900);}}sim.ev.length=0;}
let hT=0;function hud(p,c,dt){hT-=dt;if(hT>0)return;hT=.05;$('spd').textContent=Math.round(p.v*KMH);$('pos').textContent=p.rank;$('time').textContent=fmt(p.fin||sim.t);$('nb').style.transform=`scaleX(${p.nitro.toFixed(3)})`;$('bN').style.setProperty('--n',p.nitro.toFixed(3));$('bN').classList.toggle('rdy',p.nitro>.25);$('bB').classList.toggle('hint',st==='race'&&sim.go&&!sim.done&&!p.air&&!p.brk&&sharp(p.s,p.v));$('me').style.left=clamp(p.s/LEN)*100+'%';[...$('route').querySelectorAll('i')].forEach((n,i)=>n.className=i===c?'now':i<c?'past':'');$('fps').textContent=dbg?`${(1000/ft).toFixed(0)} fps ${tier} x${scale.toFixed(2)} ${R.info.render.calls}dc ${(R.info.render.triangles/1000|0)}k`:'';}
online=new Online({store,sim,scene,cfg:()=>cfg,show,begin,toMenu,say,fmt,st:()=>st,fs:fullscreen});online.onTimeUp=()=>{finish();$('rh').textContent='時間到';show('end');};
// ---------- 載入 ----------
async function boot(){garage.init();setQ(mode);setV(view);setS(store.get('snd',true));const bar=$('bar'),nx=()=>new Promise(r=>setTimeout(r,0));let n=0;const tot=9+14,pg=()=>bar.style.transform=`scaleX(${++n/tot})`;for(let i=0;i<9;i++){bakeEnv(i);pg();await nx();}for(let i=0;i<14;i++){world.update(sim.p.s,2,640);pg();await nx();}while(world.update(sim.p.s,2,640))await nx();
  envAt(sim.p.s);R.compile(scene,cam);tick(.016);show('menu');online.tryInvite();requestAnimationFrame(t=>{T0=t;frame(t);});}
if(/[?&]dbg/.test(location.search))dbg=1;
if(location.hostname==='localhost')window.G={K:curv,sim,tick,online,world,cam,scene,R,start,show,E,U,post,setQ,setV,garage,get me(){return me;},auto(v){autoP=v;},stop(){paused=true;},go(s,o={}){st='race';show('race');sim.go=true;lastC=cityAt(s);const p=sim.p;p.s=s;p.d=o.d||0;p.v=o.v??70;p.y=roadY(s);p.vy=0;p.air=false;sim.ai.forEach((a,i)=>{a.s=s+14+i*11;a.d=i%2?3.4:-3.4;a.v=68;a.y=roadY(a.s);a.vy=0;a.air=false;});camP.ok=false;$('lights').className='';while(world.update(p.s,3,640));paused=true;for(let i=0;i<(o.n||4);i++)tick(.016,i<(o.n||4)-1);}};
boot();
