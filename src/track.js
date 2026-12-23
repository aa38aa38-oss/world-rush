// 賽道：以弧長 s 參數化的中心線。所有物件（車、建築、地形）都用 (s, d, h) 定位。
import {rng,smooth,lerp,clamp} from './util.js';
export const DS=4, SEG=1900, CITIES=9, LEN=SEG*CITIES, N=Math.ceil((LEN+900)/DS);
export const HALF=8.5;               // 可行駛半寬
export const B=i=>i*SEG;             // 第 i 站起點
export const cityAt=s=>clamp(Math.floor(s/SEG),0,CITIES-1);
// 跳台 {s:起跳點, len:坡長, h:高度}
export const RAMPS=[
  {s:B(1)-140,len:46,h:3.6},{s:B(1)+1050,len:36,h:2.4},{s:B(3)+1010,len:44,h:3.6},
  {s:B(5)+1300,len:36,h:2.4},{s:B(6)+760,len:44,h:3.4},{s:B(7)+900,len:38,h:2.6},{s:B(8)-120,len:120,h:17},{s:B(8)+980,len:40,h:3}];
const kap=new Float32Array(N+1),head=new Float64Array(N+1),X=new Float64Array(N+1),Y=new Float64Array(N+1),Z=new Float64Array(N+1),hs=new Float64Array(N+1);
{ // 彎道：直線與彎道交錯，總朝向限制在 ±0.75 rad，保證不會自我交叉
  const R=rng(77);let s=230,h=0;
  while(s<LEN-330){
    const len=110+R()*130,k=(.0028+R()*.0046);let sg=R()<.5?-1:1;if(h>.32)sg=-1;if(h<-.32)sg=1;
    const near=RAMPS.find(r=>s+len>r.s-r.len-50&&s<r.s+130);
    if(near){s=near.s+135;continue;}
    const n=Math.round(len/DS),i0=Math.round(s/DS);
    for(let i=0;i<=n;i++){const e=smooth(0,.3,i/n)*smooth(1,.7,i/n);kap[i0+i]=sg*k*e;}
    h+=sg*k*len*.7;s+=len+30+R()*110;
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
