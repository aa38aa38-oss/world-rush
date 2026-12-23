// 賽道：以弧長 s 參數化的中心線。所有物件（車、建築、地形）都用 (s, d, h) 定位。
import {rng,smooth,lerp,clamp} from './util.js';
export const DS=4, SEG=1900, CITIES=9, LEN=SEG*CITIES, N=Math.ceil((LEN+900)/DS);
export const HALF=8.5;               // 可行駛半寬
export const B=i=>i*SEG;             // 第 i 站起點
export const cityAt=s=>clamp(Math.floor(s/SEG),0,CITIES-1);
// 三關：每關三座城市。s0=起跑格最後一排, fin=終點線
export const LEVELS=[
  {s0:58,fin:B(3)-150,zh:'城市之夜',c:0},{s0:B(3)+140,fin:B(6)-235,zh:'古都與海灣',c:3},{s0:B(6)+165,fin:LEN-20,zh:'極地到巔峰',c:6}];
export const levelOf=s=>s<B(3)?0:s<B(6)?1:2;
// 跳台 {s:起跳點, len:坡長, h:高度}
export const RAMPS=[
  [0,420,44,3.2],[0,1400,38,2.8],[0,1760,46,3.6],[1,700,44,3.4],[1,1560,40,3],[2,930,46,3.4],[2,1470,40,3],
  [3,480,44,3.4],[3,770,46,3.8],[4,470,42,3.2],[4,720,40,3],[4,1480,44,3.4],[5,240,42,3.2],[5,620,46,3.6],[5,1370,46,3.8],
  [6,340,42,3.2],[6,1080,46,3.8],[6,1450,44,3.4],[7,500,44,3.4],[7,1330,46,3.8],[7,1780,120,17],[8,1180,44,3.6],[8,1500,46,4]].map(([c,u,len,h])=>({s:B(c)+u,len,h}));
export const AIR=300;                // 起跳後保留給滑翔的距離
export const airAt=s=>RAMPS.some(r=>s>r.s-r.len&&s<r.s+AIR);
const kap=new Float32Array(N+1),head=new Float64Array(N+1),X=new Float64Array(N+1),Y=new Float64Array(N+1),Z=new Float64Array(N+1),hs=new Float64Array(N+1);
// 髮夾彎：o=Ω 型（90° 進、180° U 型、90° 出），s=連續兩個 180°。dir=往哪一側繞出去（-1 左、1 右）
const HP=[['o',0,900,-1,33],['o',1,1010,1,32],['o',2,190,-1,31],['s',3,1110,-1,30],['o',4,1020,1,29],['s',5,980,1,29],['s',6,650,-1,28],['s',7,850,-1,28],['s',8,400,-1,27],['s',8,760,-1,27]];
export const PINS=[],ZONES=[],BENDS=[];       // PINS：每個 180° 彎 {s0,s1,dir}；ZONES：整段範圍；BENDS：所有要提示的急彎
{ const turn=(s,ang,R)=>{const len=Math.abs(ang)*R/.8,n=Math.round(len/DS),i0=Math.round(s/DS),w=[];let q=0;for(let i=0;i<=n;i++){const e=smooth(0,.2,i/n)*smooth(1,.8,i/n);w.push(e);q+=e;}for(let i=0;i<=n;i++)kap[i0+i]=ang*w[i]/(q*DS);BENDS.push({s0:s,s1:(i0+n)*DS,dir:Math.sign(ang),u:Math.abs(ang)>2});return(i0+n)*DS;};
  for(const [ty,c,u,e,R] of HP){let s=B(c)+u;const a=s,pi=Math.PI,pin=(d)=>{const b=s;s=turn(s,d*pi,R);PINS.push({s0:b,s1:s,dir:d});};
    if(ty==='o'){s=turn(s,e*pi/2,42)+28;pin(-e);s=turn(s+28,e*pi/2,42);}else{pin(e);s+=64;pin(-e);}
    ZONES.push({s0:a,s1:s});}
  // 其餘彎道：直線與彎道交錯，越後面的關卡越彎；總朝向限制在 ±0.75 rad
  const CALM=[[B(1)-200,B(1)+90],[B(1)+190,B(1)+320],[B(1)+480,B(1)+640],[B(2)-150,B(2)+150],[B(2)+930,B(2)+1240],[B(6)-215,B(6)+130],[B(7)-140,B(7)+150],[B(7)+215,B(7)+675],[LEN-170,LEN+900]];
  const R=rng(77);let s=230,h=0;
  while(s<LEN-330){
    const lv=levelOf(s);let len=110+R()*120,k=(.0032+R()*.0046)*[1.15,1.35,1.5][lv];let sg=R()<.5?-1:1;if(h>.32)sg=-1;if(h<-.32)sg=1;
    const near=RAMPS.find(r=>s+len>r.s-r.len-50&&s<r.s+110);if(near){s=near.s+112;continue;}
    const zn=ZONES.find(z=>s+len>z.s0-50&&s<z.s1+30);if(zn){if(zn.s0-55-s>80&&s<zn.s0){len=zn.s0-55-s;}else{s=zn.s1+32;continue;}}
    const gr=LEVELS.find(l=>s+len>l.s0-70&&s<l.s0+90);if(gr){s=gr.s0+92;continue;} // 起跑區保持筆直
    if(CALM.some(([a,b])=>s+len>a&&s<b))k=Math.min(k,.0036);k=Math.min(k,(sg*h<0?.8+Math.abs(h):.8-Math.abs(h))/(len*.7));
    const n=Math.round(len/DS),i0=Math.round(s/DS);
    for(let i=0;i<=n;i++){const e=smooth(0,.3,i/n)*smooth(1,.7,i/n);kap[i0+i]=sg*k*e;}
    h+=sg*k*len*.7;s+=len+26+R()*80;
  }
}
// 每站的起伏幅度與海拔
const ROLL=[1.2,.8,1.2,5,4,1,4.5,1.4,5];
function baseY(s){const c=cityAt(s),u=s/SEG-c,a0=ROLL[c],a1=ROLL[Math.min(c+1,8)];
  const a=lerp(a0,a1,smooth(.85,1,u));
  let y=a*(Math.sin(s*.0131)+.6*Math.sin(s*.0229+1.3));
  y+=smooth(B(8)+60,LEN-120,s)*250;         // 聖母峰爬升
  return y;}
export function rampY(s){for(const r of RAMPS){const t=(s-(r.s-r.len))/r.len;if(t>0&&t<=1)return r.h*t*t*(1.6-.6*t);if(t>1&&s<r.s+DS)return r.h*(1-(s-r.s)/DS);}return 0;}
for(let i=0;i<=N;i++){
  if(i){head[i]=head[i-1]+kap[i-1]*DS;const m=(head[i]+head[i-1])/2;X[i]=X[i-1]+Math.sin(m)*DS;Z[i]=Z[i-1]-Math.cos(m)*DS;}
  Y[i]=baseY(i*DS);
}
{let acc=0;const w=45;for(let i=0;i<=N;i++){acc=0;let c=0;for(let j=-w;j<=w;j+=3){acc+=head[clamp(i+j,0,N)];c++;}hs[i]=acc/c;}}
const samp=(A,s)=>{const f=clamp(s/DS,0,N-1.001),i=f|0;return A[i]+(A[i+1]-A[i])*(f-i);};
export const curv=s=>samp(kap,s), heading=s=>samp(head,s), roadY=s=>samp(Y,s)+rampY(s), flatY=s=>samp(Y,s);
export const slope=s=>(roadY(s+1.5)-roadY(s-1.5))/3;
// 世界座標；遠處側向改用平滑朝向，避免彎道內側地形打結
export function place(s,d,h=0,out={}){
  const a=heading(s),f=smooth(25,140,Math.abs(d)),hh=lerp(a,samp(hs,s),f);
  let px=samp(X,s),pz=samp(Z,s);
  if(s<0){px+=Math.sin(a)*s;pz-=Math.cos(a)*s;}
  out.x=px+Math.cos(hh)*d;out.z=pz+Math.sin(hh)*d;out.y=flatY(s)+h;out.h=hh;return out;}

// ---- 髮夾彎附近：同一塊地可能同時靠近好幾段路，用這些函式決定歸哪一段、高度多少 ----
// 回傳附近的中心線取樣；離髮夾彎很遠就回傳 null（不需要處理）
export function field(s){if(!ZONES.some(z=>s>z.s0-420&&s<z.s1+420))return null;const F=[];for(let q=s-620;q<=s+620;q+=8){if(q<0||q>LEN+700)continue;F.push([samp(X,q),samp(Z,q),samp(Y,q),q]);}return F;}
// 與「別段路」的最近距離
export function otherDist(F,s,x,z,gap=45){let m=1e12;for(const f of F){if(Math.abs(f[3]-s)<gap)continue;const a=f[0]-x,b=f[1]-z,q=a*a+b*b;if(q<m)m=q;}return Math.sqrt(m);}
// 以距離加權的地面高度：只跟位置有關，所以相鄰路段的地面會接在一起
export function blendY(F,x,z){let w=0,y=0;for(const f of F){const a=f[0]-x,b=f[1]-z,q=1/((a*a+b*b+4)**2);w+=q;y+=q*f[2];}return y/w;}
export const pinAt=s=>PINS.find(p=>s>p.s0&&s<p.s1);
