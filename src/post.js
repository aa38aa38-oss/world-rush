// 後製：HDR → 多層泛光 → ACES 色調 → 速度模糊、色散、暗角
import * as THREE from 'three';
const V=`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const M=(u,f)=>new THREE.ShaderMaterial({uniforms:u,vertexShader:V,fragmentShader:'varying vec2 v;\n'+f,depthTest:false,depthWrite:false});
export class Post{
  constructor(r){this.r=r;this.cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);this.q=new THREE.Mesh(new THREE.PlaneGeometry(2,2));this.q.frustumCulled=false;this.sc=new THREE.Scene();this.sc.add(this.q);
    this.down=M({t:{value:null},p:{value:new THREE.Vector2()},k:{value:0}},`uniform sampler2D t;uniform vec2 p;uniform float k;void main(){vec3 c=texture2D(t,v).rgb*4.;c+=texture2D(t,v+p).rgb+texture2D(t,v-p).rgb+texture2D(t,v+vec2(p.x,-p.y)).rgb+texture2D(t,v+vec2(-p.x,p.y)).rgb;c*=.125;if(k>0.){c=min(c,vec3(12.));float l=max(c.r,max(c.g,c.b));c*=smoothstep(k,k+.9,l);}gl_FragColor=vec4(c,1.);}`);
    this.up=M({t:{value:null},b:{value:null},p:{value:new THREE.Vector2()}},`uniform sampler2D t,b;uniform vec2 p;void main(){vec3 c=texture2D(t,v+vec2(p.x*2.,0.)).rgb+texture2D(t,v-vec2(p.x*2.,0.)).rgb+texture2D(t,v+vec2(0.,p.y*2.)).rgb+texture2D(t,v-vec2(0.,p.y*2.)).rgb+2.*(texture2D(t,v+p).rgb+texture2D(t,v-p).rgb+texture2D(t,v+vec2(p.x,-p.y)).rgb+texture2D(t,v+vec2(-p.x,p.y)).rgb);gl_FragColor=vec4(c/12.*.85+texture2D(b,v).rgb,1.);}`);
    this.u={t:{value:null},b:{value:null},bloom:{value:.5},exp:{value:1},spd:{value:0},tint:{value:new THREE.Color(1,1,1)},sat:{value:1.08},flash:{value:new THREE.Vector4(1,1,1,0)},c:{value:new THREE.Vector2(.5,.56)},time:{value:0}};
    this.fin=M(this.u,`uniform sampler2D t,b;uniform float bloom,exp,spd,sat,time;uniform vec3 tint;uniform vec4 flash;uniform vec2 c;
      vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      void main(){vec2 d=v-c;float r=length(d*vec2(1.5,1.));float a=spd*smoothstep(.22,1.,r);vec3 h;
      if(a>.004){h=vec3(0.);float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5)*.16;for(int i=0;i<6;i++){float k=1.-a*.11*(float(i)/6.+j);h+=texture2D(t,c+d*k).rgb;}h/=6.;float ca=a*.006;h.r=mix(h.r,texture2D(t,c+d*(1.-ca-a*.05)).r,.5);h.b=mix(h.b,texture2D(t,c+d*(1.+ca-a*.05)).b,.5);}else h=texture2D(t,v).rgb;
      h+=texture2D(b,v).rgb*bloom;h*=exp*tint;h=aces(h);float l=dot(h,vec3(.2126,.7152,.0722));h=mix(vec3(l),h,sat);h*=1.-.42*smoothstep(.45,1.15,r);
      h=mix(h,flash.rgb,flash.a);h=mix(h*12.92,1.055*pow(max(h,0.),vec3(1./2.4))-.055,step(.0031308,h));h+=(fract(sin(dot(gl_FragCoord.xy+time,vec2(12.9898,78.233)))*43758.5453)-.5)*.014;gl_FragColor=vec4(h,1.);}`);
  }
  size(w,h,samples){this.dispose();const o={type:THREE.HalfFloatType,depthBuffer:false};
    this.main=new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType,samples});this.m=[];let a=w>>1,b=h>>1;for(let i=0;i<5;i++){this.m.push(new THREE.WebGLRenderTarget(Math.max(a,2),Math.max(b,2),o));a>>=1;b>>=1;}this.n=this.m.slice(1,4).map(t=>t.clone());}
  dispose(){if(this.main){this.main.dispose();[...this.m,...this.n].forEach(t=>t.dispose());}}
  pass(mat,to){this.q.material=mat;this.r.setRenderTarget(to);this.r.render(this.sc,this.cam);}
  render(){const D=this.down.uniforms,P=this.up.uniforms;let s=this.main;
    this.m.forEach((t,i)=>{D.t.value=s.texture;D.p.value.set(1/s.width,1/s.height);D.k.value=i===0?.85:0;this.pass(this.down,t);s=t;});
    for(let i=3;i>=1;i--){P.t.value=s.texture;P.b.value=this.m[i].texture;P.p.value.set(.5/s.width,.5/s.height).multiplyScalar(1.4);this.pass(this.up,this.n[i-1]);s=this.n[i-1];}
    this.u.t.value=this.main.texture;this.u.b.value=s.texture;this.pass(this.fin,null);}
}
