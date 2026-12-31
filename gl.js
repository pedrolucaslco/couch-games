'use strict';
/* Desenho do mundo em WebGL2, sem nenhuma imagem.
   - A fase é uma malha única, enviada uma vez; tijolos, azulejos e listras são linhas calculadas no shader.
   - Tudo que se move é caixa ou cilindro instanciado: um envio por quadro e 2 chamadas por jogador.
   Eixos: X = x do mapa, Y = altura, Z = y do mapa. Nos modelos, +X é a frente e +Z a direita. */
const GX=(()=>{
const el=document.getElementById('gl');let gl,ok=false,pL,pO,uL,uO,vL,nL=0,shp=[],sta=null,dyn=null,lt,cur=null;
const NF=18,MAX=3000;let name='',dc=0,tri=0,LS_={dc:0,tri:0},meshB=0,tx=null,tOn=false,tq=null,tw=[],gms=0;
const COMMON=`#version 300 es
precision highp float;precision highp sampler2D;`;
const CAMV=`uniform vec3 uE;uniform vec4 uA;uniform vec2 uT;uniform float uRo;
vec4 proj(vec3 v){v=vec3(v.x*uA.z-v.y*uA.w,v.x*uA.w+v.y*uA.z,v.z);float cr=cos(uRo),sr=sin(uRo);v=vec3(v.x,v.z*sr+v.y*cr,v.z*cr-v.y*sr);return vec4(v.z/uT.x,v.y/uT.y,1.002*v.x-.08,v.x);}`;
const LIT=`uniform sampler2D uLt;uniform vec2 uSz;uniform vec3 uFog;uniform float uFl;uniform vec4 uP[4];uniform vec3 uE;uniform float uFg;
vec3 lit(vec3 c,vec3 p,vec3 n,float em){float d=distance(p,uE),l=texture(uLt,(p.xz+n.xz*.14)/uSz).r*1.25;
 vec3 k=mix(vec3(.30,.27,.42),vec3(1.12,1.,.84),clamp(l,0.,1.))*(.3+l*1.1);
 k+=vec3(1.,.8,.5)*uFl/(1.+d*d*.35);
 for(int i=0;i<4;i++){vec3 q=uP[i].xyz-p;k+=vec3(1.,.62,.28)*uP[i].w/(1.+dot(q,q)*3.5);}
 k*=.74+.2*n.y+.1*abs(n.x);
 float f=1.-exp((-d*d*.006-d*.035)*uFg);return mix(mix(c*k,uFog,f),c,em);}`;
const VSL=COMMON+`layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in float m;${CAMV}
out vec3 P;flat out vec3 N;flat out float M;void main(){P=p;N=n;M=m;vec3 d=p-uE;gl_Position=proj(vec3(d.x*uA.x+d.z*uA.y,d.y,-d.x*uA.y+d.z*uA.x));}`;
const FSL=COMMON+`in vec3 P;flat in vec3 N;flat in float M;out vec4 o;uniform vec3 uC[8];uniform float uTh;uniform vec2 uFd;uniform float uTi;${LIT}
float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
float ln(float v,float w,float f){float d=abs(fract(v+.5)-.5);return(1.-smoothstep(w,w+f*1.3,d))*clamp(1.2-f*2.2,0.,1.);}
void main(){vec2 u=N.y!=0.?P.xz:N.x!=0.?P.zy:P.xy;vec2 f=max(fwidth(u),vec2(1e-5));vec3 c;float far=clamp(1.3-max(f.x,f.y)*7.,0.,1.);
 if(M<.5){
  if(uTh<.5){float r=u.y*8.,x=u.x*4.+.5*mod(floor(r),2.);c=mix(uC[0],uC[1],h(vec2(floor(x),floor(r)))*far+.5*(1.-far));c=mix(c,uC[2],max(ln(r,.05,f.y*8.),ln(x,.028,f.x*4.)));}
  else if(uTh<1.5){vec2 t=u*4.;c=mix(uC[0],uC[1],mod(floor(t.x)+floor(t.y),2.)*far+.5*(1.-far));float b=step(.25,u.y)*step(u.y,.5);c=mix(c,uC[3],b);c*=1.-.45*max(ln(t.x,.02,f.x*4.),ln(t.y,.02,f.y*4.));}
  else{vec2 t=u*2.;c=mix(uC[0],uC[1],h(floor(t))*.6);c*=1.-.5*max(ln(t.x,.012,f.x*2.),ln(t.y,.012,f.y*2.));float b=step(.08,u.y)*step(u.y,.2);float s=smoothstep(-.02,.02,abs(fract(u.x*3.+u.y*3.)-.5)-.25);c=mix(c,mix(uC[2],uC[3],s),b);}
 }else if(M<1.5){float k=uTh>.5&&uTh<1.5?4.:2.;vec2 t=u*k;float a=k>3.?mod(floor(t.x)+floor(t.y),2.):h(floor(t));c=mix(uC[4],uC[5],mix(.5,a,far));c*=1.-.35*max(ln(t.x,.015,f.x*k),ln(t.y,.015,f.y*k));}
 else if(M<2.5){vec2 t=u*vec2(4.,1.);c=mix(uC[6],uC[7],h(floor(t))*far+.5*(1.-far));c*=1.-.4*max(ln(t.x,.02,f.x*4.),ln(t.y,.01,f.y));}
 else if(M>3.5&&uTh>14.5){float Z=uFd.x,R=uFd.y;vec2 n=clamp(floor(u/Z+.5),vec2(0.),uSz/Z),k=u-n*Z;vec2 e=max(-u,u-uSz);float ex=max(e.x,e.y),fw=max(f.x,f.y);bool rx=abs(k.x)<R,ry=abs(k.y)<R;float s=min(abs(k.x),abs(k.y));
  if(ex<R&&(rx||ry)){c=uC[4]*(.95+.07*h(floor(u*5.))*far+.035*(1.-far));if(!(rx&&ry)){float al=rx?k.y:k.x,ac=rx?k.x:k.y,A=abs(al),w=rx?u.y:u.x,aa=fw*1.5;float nr=clamp(1.4-fw*5.,0.,1.);
    float y=(1.-smoothstep(.02,.02+aa,abs(ac)))*step(R+.8,A)*mix(.55,step(fract(w*1.3),.55),nr);c=mix(c,vec3(.95,.76,.2),y*nr);
    float z=step(R+.1,A)*step(A,R+.48)*mix(.5,step(.5,fract(ac*4.7)),nr);c=mix(c,vec3(.93),z*.9);
    float l2=step(R+.6,A)*step(A,R+.68)*step(0.,rx?al*ac:-al*ac);c=mix(c,vec3(.93),l2);}}
  else if(ex<R+.62&&s<R+.62){vec2 t=u*2.6;c=uC[5]*(1.-.16*max(ln(t.x,.03,f.x*2.6),ln(t.y,.03,f.y*2.6)));if(min(s,99.)<R+.06&&ex<R+.06)c*=.72;}
  else if(ex<0.)c=mix(uC[6],uC[7],h(floor(u/Z)))*(.96+.06*h(floor(u*2.)));
  else c=uC[7]*(.94+.08*h(floor(u*1.5)));}
 else if(M>3.5){vec2 a=abs(u)-uFd;bool in_=a.x<0.&&a.y<0.;float fw=max(f.x,f.y);
  if(in_){if(uTh<10.5){c=mix(uC[4],uC[5],h(floor(u*1.4)));c*=1.-.12*max(ln(u.x*.25,.004,f.x*.25),ln(u.y*.25,.004,f.y*.25));}
   else if(uTh<11.5){c=mix(uC[4],uC[5],mod(floor(u.y+50.),2.));c*=1.-.3*ln(u.y,.02,f.y);c+=.10*smoothstep(.72,.9,sin(u.x*.9+u.y*1.7)*.5+.5);}
   else if(uTh<12.5){c=mix(uC[4],uC[5],mod(floor(u.x*.5+50.),2.));c*=.96+.08*h(floor(u*3.));}
   else if(uTh<13.5){vec2 t=u+uFd;c=mix(uC[4],uC[5],mod(floor(t.x)+floor(t.y),2.));c*=1.-.22*max(ln(t.x,.018,f.x),ln(t.y,.018,f.y));}
   else{float y=u.y*2.5;c=mix(uC[4],uC[5],h(vec2(floor(u.x*.33+floor(y)*.37),floor(y))));c*=1.-.35*ln(y,.03,f.y*2.5);}
   if(uTh<12.5){   float d=min(abs(max(a.x,a.y)+.12),abs(u.x));d=min(d,abs(length(u)-1.7));vec2 g=vec2(abs(abs(u.x)-uFd.x)-2.4,abs(u.y)-3.);d=min(d,abs(max(g.x,g.y)));if(length(u)<.13)d=0.;
   c=mix(c,uC[3],(1.-smoothstep(.04,.04+fw,d))*.9);}}
  else if(uTh>13.5){float w=sin(u.x*.9+uTi*1.1+sin(u.y*.7+uTi*.6)*1.6)+sin(u.y*1.3-uTi*.8);c=mix(uC[6],uC[7],smoothstep(-1.2,1.4,w));c+=.16*smoothstep(1.45,1.8,w);}
  else{vec2 t=u*(uTh<10.5||uTh>12.5?1.:.6);c=mix(uC[6],uC[7],h(floor(t)));if(uTh<10.5||uTh>12.5)c*=1.-.3*max(ln(t.x,.02,f.x),ln(t.y,.02,f.y));}
 }else{vec2 t=u*vec2(1.,2.);c=vec3(.62,.55,.42);if(uTh>1.5)c=vec3(.72,.49,.16);c*=1.-.6*max(ln(t.x,.03,f.x),ln(t.y,.03,f.y*2.));}
 o=vec4(lit(c,P,N,0.),1.);}`;
const VSO=COMMON+`layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec2 e;
layout(location=3)in vec4 a;layout(location=4)in vec4 b;layout(location=5)in vec4 c;layout(location=6)in vec4 k;layout(location=7)in vec2 q;${CAMV}
uniform float uMe;out vec3 P;out vec3 N;out vec2 E;flat out vec4 K;
void main(){vec3 s=p;s.xz*=mix(1.,q.x,p.y+.5);vec4 v=vec4(s,1.);vec3 w=vec3(dot(a,v),dot(b,v),dot(c,v));N=normalize(vec3(dot(a.xyz,n),dot(b.xyz,n),dot(c.xyz,n)));E=e;K=k;
 bool gun=q.y>99.;if(q.y==uMe||(gun&&q.y!=uMe+100.)||(q.y>49.&&!gun&&q.y!=uMe+50.)){gl_Position=vec4(2.,2.,2.,1.);return;}
 if(gun){gl_Position=vec4(w.z/uT.x,w.y/uT.y,1.002*w.x-.08,w.x);gl_Position.z=gl_Position.z*.05-.94*gl_Position.w;P=uE+vec3(w.x*uA.x-w.z*uA.y,w.y,w.x*uA.y+w.z*uA.x)*.3;vec3 g=N;N=vec3(g.x*uA.x-g.z*uA.y,g.y,g.x*uA.y+g.z*uA.x);}
 else{P=w;vec3 d=w-uE;gl_Position=proj(vec3(d.x*uA.x+d.z*uA.y,d.y,-d.x*uA.y+d.z*uA.x));}}`;
const FSO=COMMON+`in vec3 P;in vec3 N;in vec2 E;flat in vec4 K;out vec4 o;uniform float uPx;${LIT}
void main(){if(K.w<0.){o=vec4(.04,.01,.03,.42);return;}vec2 f=fwidth(E)+1e-5,d=min(E,1.-E)/f;float l=1.-smoothstep(uPx*.5,uPx*.5+1.,min(d.x,d.y));l*=clamp(1.5-max(f.x,f.y)*uPx*9.,0.,1.)*(1.-K.w*.75);
 o=vec4(mix(lit(K.rgb,P,normalize(N),K.w),vec3(.09,.04,.07),l*.85),1.);}`;
function prog(v,f,names){const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS)&&!gl.isContextLost())throw Error(gl.getShaderInfoLog(x));gl.attachShader(p,x)}gl.linkProgram(p);const u={};for(const n of names)u[n]=gl.getUniformLocation(p,n);return[p,u]}
function cube(){const v=[];for(let a=0;a<3;a++)for(const s of[1,-1]){const n=[0,0,0];n[a]=s;const b=(a+1)%3,c=(a+2)%3,q=[[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]];for(const[i,j]of q){const p=[0,0,0];p[a]=s*.5;p[b]=i*s*.5;p[c]=j*.5;v.push(...p,...n,(i+1)/2,(j+1)/2)}}return v}
function cyl(k){const v=[];for(let i=0;i<k;i++){const a=i/k*Math.PI*2,b=(i+1)/k*Math.PI*2,A=[Math.cos(a)*.5,Math.sin(a)*.5],B=[Math.cos(b)*.5,Math.sin(b)*.5],m=(a+b)/2,n=[Math.cos(m),0,Math.sin(m)];
  const Q=(p,y,nn,e)=>v.push(p[0],y,p[1],...nn,.5,e);
  Q(A,-.5,n,0);Q(A,.5,n,1);Q(B,.5,n,1);Q(A,-.5,n,0);Q(B,.5,n,1);Q(B,-.5,n,0);
  for(const s of[1,-1]){const o=[0,0],N=[0,s,0];Q(o,s*.5,N,.5);if(s>0){Q(B,.5,N,0);Q(A,.5,N,0)}else{Q(A,-.5,N,0);Q(B,-.5,N,0)}}}return v}
/* lotes de instâncias: [0] caixas, [1] cilindros */
class Lot{constructor(max,usage){this.max=max;this.d=[new Float32Array(max*NF),new Float32Array(max*NF)];this.n=[0,0];this.u=usage;this.make()}
  make(){this.b=[0,1].map(i=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,this.max*NF*4,this.u);return b});
    this.v=[0,1].map(i=>{const v=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,shp[i].b);[[3,0],[3,12],[2,24]].forEach(([s,o],j)=>{gl.enableVertexAttribArray(j);gl.vertexAttribPointer(j,s,gl.FLOAT,false,32,o)});
      gl.bindBuffer(gl.ARRAY_BUFFER,this.b[i]);[[4,0],[4,16],[4,32],[4,48],[2,64]].forEach(([s,o],j)=>{gl.enableVertexAttribArray(3+j);gl.vertexAttribPointer(3+j,s,gl.FLOAT,false,NF*4,o);gl.vertexAttribDivisor(3+j,1)});gl.bindVertexArray(null);return v})}
  clear(){this.n[0]=this.n[1]=0}
  send(){for(let i=0;i<2;i++)if(this.n[i]){gl.bindBuffer(gl.ARRAY_BUFFER,this.b[i]);gl.bufferSubData(gl.ARRAY_BUFFER,0,this.d[i],0,this.n[i]*NF)}}
  draw(){for(let i=0;i<2;i++)if(this.n[i]){gl.bindVertexArray(this.v[i]);gl.drawArraysInstanced(gl.TRIANGLES,0,shp[i].n,this.n[i]);dc++;tri+=shp[i].n/3*this.n[i]}}}
function init(){
  gl=el.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'});if(!gl)return false;
  {const e=gl.getExtension('WEBGL_debug_renderer_info');try{name=String(gl.getParameter(e?e.UNMASKED_RENDERER_WEBGL:gl.RENDERER)||'')}catch(_){}tx=gl.getExtension('EXT_disjoint_timer_query_webgl2');tq=null;tw=[]}
  const U=['uE','uA','uT','uLt','uSz','uFog','uFl','uP','uMe','uPx','uC','uTh','uFg','uFd','uRo','uTi'];[pL,uL]=prog(VSL,FSL,U);[pO,uO]=prog(VSO,FSO,U);
  shp=[cube(),cyl(12)].map(a=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(a),gl.STATIC_DRAW);return{b,n:a.length/8}});
  gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.enable(gl.SCISSOR_TEST);
  dyn=new Lot(MAX,gl.DYNAMIC_DRAW);sta=new Lot(5200,gl.STATIC_DRAW);vL=null;lt=null;return ok=true}
el.addEventListener('webglcontextlost',e=>{e.preventDefault();ok=false});
el.addEventListener('webglcontextrestored',()=>{if(init()&&cur)cur()});

/* ---------- peças ---------- */
let lot=null,M=new Float64Array([1,0,0,0,0,1,0,0,0,0,1,0]),pid=-1,glow=0;const hx={};
const rgb=h=>hx[h]||(hx[h]=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255));
/* posiciona o modelo: giro (yaw), escala e tombo para o lado */
function at(x,y,z,yaw=0,s=1,roll=0){const c=Math.cos(yaw)*s,n=Math.sin(yaw)*s,r=Math.cos(roll),t=Math.sin(roll);M[0]=c;M[1]=n*t;M[2]=-n*r;M[3]=x;M[4]=0;M[5]=r*s;M[6]=t*s;M[7]=y;M[8]=n;M[9]=-c*t;M[10]=c*r;M[11]=z}
/* k 0 caixa, 1 cilindro; eixo 1=x 2=y 3=z */
function put(k,x,y,z,sx,sy,sz,col,em=0,tap=1,ax=0,an=0){const n=lot.n[k];if(n>=lot.max)return;lot.n[k]=n+1;const d=lot.d[k];let o=n*NF,a=1,b=0,c=0,e=0,f=1,g=0,h=0,i=0,j=1;
  if(ax){const C=Math.cos(an),S=Math.sin(an);if(ax===1){f=C;g=-S;i=S;j=C}else if(ax===2){a=C;c=S;h=-S;j=C}else{a=C;b=-S;e=S;f=C}}
  for(let r=0;r<12;r+=4){const p=M[r],q=M[r+1],s=M[r+2];d[o++]=(p*a+q*e+s*h)*sx;d[o++]=(p*b+q*f+s*i)*sy;d[o++]=(p*c+q*g+s*j)*sz;d[o++]=p*x+q*y+s*z+M[r+3]}
  const C=rgb(col),w=glow;d[o++]=C[0]+(1-C[0])*w;d[o++]=C[1]+(1-C[1])*w;d[o++]=C[2]+(1-C[2])*w;d[o++]=em<0?-1:Math.max(em,w);d[o++]=tap;d[o]=pid}
const B=(...a)=>put(0,...a),C=(...a)=>put(1,...a),H=Math.PI/2;
const shadow=(r)=>C(0,.012,0,r*2,.004,r*2,'#000000',-1);
const D='#241a28',W_='#fff4dc',Y='#ffe14a',RED='#e8412c',TL='#35c4b5',MU='#f2b632';
const eyes=(x,y,z,s,c=Y)=>{for(const k of[-1,1]){B(x,y,z*k,.03,s,s*1.5,c,.85,1,1,-k*.35);B(x+.018,y-.1*s,z*k*.9,.02,s*.5,s*.35,D)}};
const teeth=(x,y,w,n,h,up)=>{for(let i=0;i<n;i++)B(x,y,(i-(n-1)/2)*w,.03,h,w*.62,W_,.1,up?.3:1)};
const MOD={
 asp(e,f,t){const j=e.at>0?.1:0,s=e.aw?t*22:0;shadow(.3);C(0,.09+j,0,.58,.11,.58,'#4b4560');C(0,.17+j,0,.52,.07,.52,'#8a82a0',0,.86);C(0,.22+j,0,.17,.05,.17,RED,.3,.8);B(.285,.095+j,0,.03,.06,.3,D);teeth(.3,.1+j,.055,5,.05,1);eyes(.25,.19+j,.11,.07);for(const k of[-1,1])for(let i=0;i<2;i++)B(.22,.035+j,k*.22,.2,.015,.025,W_,0,1,2,k*s+i*H)},
 tor(e,f,t){const h=e.aw?Math.abs(Math.sin(t*9))*.09:0;shadow(.27);for(const k of[-1,1]){B(0,.07+h*.5,k*.17,.07,.12,.07,'#8a8f96');B(.03,.025+h*.3,k*.17,.18,.05,.12,D)}if(!(e.at>0))for(const k of[-1,1])B(k*.07,.6+h,0,.05,.2,.32,'#d98f42');B(0,.34+h,0,.32,.38,.56,'#aeb9be',0,.92);B(0,.532+h,0,.24,.012,.42,D);B(0,.25+h,0,.335,.05,.575,RED);B(.0,.42+h,.29,.06,.05,.08,D);eyes(.165,.42+h,.12,.085);if(e.at>0)B(.17,.27+h,0,.02,.12,.22,'#ff7a2a',1);else{B(.168,.29+h,0,.02,.06,.28,D);teeth(.178,.3+h,.05,5,.035)}},
 mic(e,f,t){const s=e.aw?Math.sin(t*7)*.09:0,a=e.at>0;shadow(.42);for(const k of[-1,1]){B(k*s,.12,k*.24,.16,.24,.16,'#3c3644');B(k*s+.05,.03,k*.24,.28,.06,.2,D)}B(0,.55,0,.52,.62,.86,'#8c3444');B(0,.87,0,.44,.03,.78,'#b8525e');B(.265,.56,-.1,.02,.46,.56,D);B(.277,.56,-.1,.02,.36,.46,a?'#ffcf4a':'#6b431c',a?1:.15);eyes(.3,.64,0,0);for(const k of[-1,1])B(.292,.63,-.1+k*.11,.02,.09,.13,a?RED:Y,.9,1,1,-k*.4);for(let i=0;i<5;i++)B(.292,.46,-.26+i*.08,.02,.07,.05,a?'#8c3444':W_,.1);B(.27,.74,.29,.02,.08,.17,'#57e0b0',.8);for(let i=0;i<4;i++)B(.27,.6-(i>>1)*.09,.25+(i&1)*.08,.02,.05,.05,'#e7c9b0');for(const k of[-1,1]){B(.1+k*s,.5,k*.49,.3,.1,.1,'#5a2a34');C(.28+k*s,.5,k*.49,.16,.16,.16,RED)}},
 bos(e,f,t){const a=e.at>0,s=e.aw?Math.sin(t*6):0,m=a?.1:0;shadow(.75);for(const k of[-1,1])B(k*s*.12,.08,k*.3,.36,.16,.24,D);B(0,.8,0,.78,1.3,1.02,'#b5d2d8',0,.96);B(.385,1.2,0,.05,.42,.94,'#dcf0f0');B(.39,.55,0,.05,.78,.96,'#dcf0f0');B(.43,1.12,.4,.05,.22,.05,'#5d7f8a');B(.43,.75,.4,.05,.3,.05,'#5d7f8a');for(const k of[-1,1]){B(.425,1.24,k*.2,.03,.15,.24,'#ff4a35',1,1,1,-k*.35);B(.44,1.23,k*.18,.03,.07,.06,D)}
   B(.42,.68-m/2,-.04,.03,.34+m,.66,'#152029');if(a)B(.43,.66,-.04,.03,.24,.42,'#8ff0ff',1);for(let i=0;i<6;i++){B(.44,.8,-.3+i*.105,.03,.11,.07,W_,.15,1);B(.44,.55-m,-.3+i*.105,.03,.09,.07,W_,.15,.3)}[RED,MU,TL].forEach((c,i)=>B(.42,.3,-.25+i*.17,.03,.07,.1,c,.3));
   for(const k of[-1,1]){B(.22+m,.95+s*k*.07,k*.62,.62,.17,.17,'#8fb0ba',0,1,3,k*s*.15+(a?.5:-.2));for(let i=-1;i<2;i++)B(.58+m,.88+s*k*.07+(a?.2:-.05),k*.62+i*.07,.2,.04,.04,W_)}},
 gas(){shadow(.25);C(0,.24,0,.42,.42,.42,'#2f69b0');C(0,.5,0,.42,.1,.42,'#4c8ad0',0,.55);C(0,.58,0,.1,.08,.1,'#c9a04a');for(const k of[-1,1])B(0,.62,k*.11,.05,.15,.03,'#2f69b0');B(0,.7,0,.06,.03,.26,'#2f69b0');C(0,.13,0,.432,.05,.432,'#1d3f6b');for(let i=0;i<4;i++){const a=i*H;B(Math.cos(a)*.205,.3,Math.sin(a)*.205,.02,.16,.16,Y,.35,.05,2,-a)}}
};
function gunModel(w,p){ /* +x para longe dos olhos */
  if(w===0){C(.1,0,0,.18,.3,.18,RED,0,.62,3,-H);C(.27,0,0,.115,.06,.115,D,0,1,3,-H);C(-.06,0,0,.165,.03,.165,'#a82a1c',0,1,3,-H);C(-.078,0,0,.12,.02,.12,D,0,1,3,-H);for(let i=-1;i<2;i++)B(-.09,i*.032,0,.008,.01,.09,'#ff8a6b',.3);B(-.01,-.16,0,.08,.22,.07,'#a82a1c',0,1,3,-.25);B(-.03,-.17,.0,.11,.1,.1,'#c98f66',0,1,3,-.25)}
  if(w===1){C(.02,0,0,.09,.52,.09,'#d9a25f',0,1,3,-H);C(.06,-.005,0,.12,.1,.12,'#3b4644',0,1,3,-H);C(.34,0,0,.13,.15,.13,RED,0,1.9,3,-H);C(.265,0,0,.13,.03,.13,'#a82a1c',0,1,3,-H);B(-.16,-.06,0,.16,.09,.07,'#7a4a2a',0,1,3,.35);B(.08,-.06,-.02,.12,.09,.11,'#c98f66');B(-.15,-.08,.02,.1,.1,.1,'#c98f66')}
  if(w===2){B(.02,.0,0,.34,.13,.16,TL);B(.02,.075,0,.26,.03,.12,'#a8f0e6');B(-.03,.105,0,.2,.04,.05,'#1f7d76');B(-.155,.0,0,.02,.06,.09,MU,.3);const a=(p?p.spin||0:0);for(const k of[-1,1]){C(.27,-.01,k*.045,.02,.22,.02,'#c9d1d6',0,1,3,-H);C(.3,.045,k*.05,.018,.24,.018,'#c9d1d6',0,1,3,-H);for(let i=0;i<2;i++){const q=a*k+i*H;for(const s of[-1,1])B(.38,-.01+Math.sin(q)*.055*s+.045,k*.06+Math.cos(q)*.045*s,.15,.012,.012,W_)}C(.46,.045,k*.06,.1,.012,.1,'#c9d1d6',0,1,3,-H)}B(-.06,.115,0,.1,.05,.09,'#c98f66')}}
function person(p){const col=COR[p.c],s=Math.sin(p.bob/2)*.13*p.mv,dn=p.down>0;at(p.x,dn?.14:0,p.y,p.a,1,dn?H*.95:0);if(!dn)shadow(.21);
  for(const k of[-1,1]){B(k*s,.12,k*.07,.1,.22,.1,'#3f5078');B(k*s+.03,.025,k*.07,.17,.05,.11,D)}B(0,.34,0,.2,.26,.3,col);B(-.13,.35,0,.1,.2,.22,'#6b4a35');B(0,.235,0,.21,.04,.31,D);B(0,.55,0,.22,.19,.24,'#d99a6c');for(const k of[-1,1])B(.112,.55,k*.055,.01,.055,.035,D);B(.112,.49,0,.01,.015,.09,'#7a3a2a');
  C(0,.665,0,.32,.09,.32,col,0,.92);C(0,.625,0,.35,.02,.35,D);B(-.28,.65,0,.26,.03,.05,D);
  B(.12,.37,.16,.24,.07,.07,col);B(.12,.37,-.13,.24,.07,.07,col,0,1,2,-.3);const m=M.slice();const a=Math.cos(p.a),n=Math.sin(p.a);if(!dn){at(p.x+a*.28-n*.09,.4,p.y+n*.28+a*.09,p.a,.8);gunModel(p.w,p);if(p.fl>0)star(.5,.0)}M.set(m)}
function star(x,s=0){for(let i=0;i<3;i++)B(x,0,0,.05,.3-i*.05+s,.09,i?'#ffd84a':'#fffbe0',1,1,1,i*1.05+Math.random())}
const PK={
 hp(){C(0,.06,0,.3,.07,.3,'#d98b3c');C(0,.11,0,.33,.03,.33,'#6bb545',.1);C(0,.14,0,.3,.04,.3,RED,.1);B(0,.165,0,.27,.015,.27,Y,.2,1,2,.7);C(0,.215,0,.31,.09,.31,'#eba650',0,.7)},
 am(){[-1,0,1].forEach(i=>{C(0,.12,i*.1,.085,.22,.085,i?RED:MU,.15);C(0,.25,i*.1,.04,.03,.04,'#d9dfe2');C(0,.07,i*.1,.09,.1,.09,D)})},
 w1(){gunModel(1)},w2(){gunModel(2)},
 key(){B(0,.16,0,.02,.22,.34,'#ff5b45',.7);B(.0,.2,0,.026,.04,.345,D);B(.012,.12,-.09,.01,.05,.08,MU,.8)},
 gear(){C(0,.16,0,.2,.05,.2,MU,.3,1,3,H);for(let i=0;i<8;i++){const a=i*Math.PI/4;B(0,.16+Math.sin(a)*.115,Math.cos(a)*.115,.05,.05,.05,MU,.3,1,1,-a)}C(.002,.16,0,.08,.055,.08,'#7a4a10',0,1,3,H)}
};

/* ---------- fase ---------- */
function level(G){cur=()=>level(G);if(!ok)return;const{w,h,grid,t}=G,WH=t.wh,v=[];
  const quad=(p,n,m)=>{for(const i of[0,1,2,0,2,3])v.push(...p[i],...n,m)},op=i=>{const c=grid[i];return c===0||c===3||c===4};
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(!op(i))continue;
    quad([[x,0,y],[x,0,y+1],[x+1,0,y+1],[x+1,0,y]],[0,1,0],1);quad([[x,WH,y],[x+1,WH,y],[x+1,WH,y+1],[x,WH,y+1]],[0,-1,0],2);
    const f=(j,p,n)=>{const c=grid[j];if(!op(j))quad(p,n,c===2?3:0)};
    f(i-1,[[x,0,y+1],[x,0,y],[x,WH,y],[x,WH,y+1]],[1,0,0]);f(i+1,[[x+1,0,y],[x+1,0,y+1],[x+1,WH,y+1],[x+1,WH,y]],[-1,0,0]);
    f(i-w,[[x,0,y],[x+1,0,y],[x+1,WH,y],[x,WH,y]],[0,0,1]);f(i+w,[[x+1,0,y+1],[x,0,y+1],[x,WH,y+1],[x+1,WH,y+1]],[0,0,-1])}
  mesh(v);const tw=w*LS,th=h*LS,px=new Uint8Array(tw*th);for(let i=0;i<px.length;i++)px[i]=Math.min(255,G.light[i]/1.25*255);light(px,tw,th);
  /* enfeites fixos: lâmpadas, batentes, canos, prateleiras e painéis */
  lot=sta;sta.clear();pid=-1;glow=0;
  for(const[x,y]of G.lamps){at(x,0,y);B(0,WH-.05,0,.02,.12,.02,D);C(0,WH-.15,0,.32,.12,.32,RED,0,.45);C(0,WH-.23,0,.17,.06,.17,'#fff4c0',1)}
  for(const d of G.doors){const ns=!op(d.y*w+d.x-1);d.ns=ns;at(d.x+.5,0,d.y+.5,ns?H:0);const c=d.lock?RED:'#c9a36a';if(WH>1.02)B(0,(1+WH)/2,0,.3,WH-1,1,'#4a3a40');for(const k of[-1,1])B(0,.5,k*.485,.22,1,.05,c);B(0,.985,0,.22,.05,1,c)}
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(grid[i]!==5)continue;[[1,0],[-1,0],[0,1],[0,-1]].forEach(([a,b],k)=>{const X=x+a,Y=y+b;if(X<0||Y<0||X>=w||Y>=h||grid[Y*w+X])return;at(x+.5+a*.5,0,y+.5+b*.5,Math.atan2(b,a));
    if(G.li===0){for(const[z,r,c]of[[-.28,.12,'#a8683f'],[.0,.08,'#5f8f98'],[.24,.13,'#a8683f']]){C(.06,WH/2,z,r,WH,r,c);C(.06,.34,z,r*1.35,.07,r*1.35,c)}}
    else if(G.li===1){for(const y of[.62,.92]){B(.1,y,0,.2,.03,.8,'#8a5630');for(let j=0;j<4;j++){const c=[RED,MU,TL,W_][(j+x+y*7|0)%4],q=.12+((j*37+x*11)%5)*.02;(j&1?C:B)(.1,y+.015+q/2,-.29+j*.19,.1,q,.11,c)}}}
    else{B(.04,.75,0,.08,.6,.8,'#33474d');B(.085,.86,0,.01,.24,.64,'#0d1518');for(let j=0;j<8;j++)B(.093,.78+((j*5+x*3)%7)*.016,-.27+j*.077,.006,.03+((j*3+y)%4)*.03,.03,'#57e0b0',1);for(let j=0;j<5;j++)B(.09,.57,-.26+j*.13,.03,.06,.07,[RED,MU,'#57e0b0'][j%3],.7)}})}
  sta.send()}

/* ---------- quadro: monta os objetos uma vez, desenha uma vez por jogador ---------- */
function build(G,t){lot=dyn;dyn.clear();pid=-1;glow=0;
  for(const o of G.co){at(o.x,0,o.y,o.x*7,o.sz);C(0,.015,0,.8,.03,.8,D);B(.1,.08,.1,.24,.14,.2,'#8a82a0',0,1,2,.4);B(-.15,.07,-.08,.2,.12,.28,'#aeb9be',0,1,3,.4);B(.05,.06,-.24,.16,.08,.1,RED);C(-.1,.1,.2,.08,.2,.08,MU,0,1,1,.9)}
  for(const d of G.doors){if(d.o>=1)continue;at(d.x+.5,0,d.y+.5,d.ns?H:0);const s=-d.o,c=d.lock?'#a84a42':['#a37844','#8fb5ae','#c2953c'][G.li],e=d.lock?'#7d3034':['#85603a','#739a93','#9a7530'][G.li];B(0,.48,s,.1,.96,.95,e);for(const k of[-1,1]){B(k*.052,.72,s,.01,.36,.74,c);B(k*.052,.25,s,.01,.38,.74,c);B(k*.06,.49,s+.34,.03,.06,.1,d.lock?'#ff3b2f':'#57e0b0',1);if(d.lock){B(k*.062,.72,s,.01,.18,.3,'#ff5b45',.8);B(k*.07,.75,s,.01,.04,.3,D)}}}
  if(G.exit){at(G.exit.x,0,G.exit.y,t*1.5);C(0,.02,0,.9,.03,.9,'#0f4a38');C(0,.035,0,.7,.02,.7,'#22c58a',1);const y=.45+Math.sin(t*3)*.06;B(0,y+.2,0,.1,.3,.14,'#57ffc0',1);B(0,y-.02,0,.1,.2,.36,'#57ffc0',1,.08,1,Math.PI)}
  for(const k of G.pk){at(k.x,.05,k.y);shadow(.16);at(k.x,.08+Math.sin(t*3+k.b)*.03+(k.k[0]==='w'?.2:0),k.y,t*1.6+k.b,k.k==='key'?1.15:k.k[0]==='w'?.9:.9);PK[k.k]()}
  for(const e of G.en){glow=e.hu>0?.65:0;at(e.x,0,e.y,e.k==='gas'?0:e.fa||0,e.k==='bos'?1.02:1);MOD[e.k](e,0,e.an)}glow=0;
  for(const s of G.sh){at(s.x,s.z,s.y,t*9,1);if(s.s==='toast'){B(0,0,0,.05,.18,.18,'#8c4f1c',.1,1,3,t*7);B(0,0,0,.055,.13,.13,'#f0b765',.4,1,3,t*7)}else if(s.s==='ray'){B(0,0,0,.17,.17,.17,'#ffb42a',1,1,1,.8);B(0,0,0,.13,.13,.24,'#fffbe0',1,1,1,.3)}else{B(0,0,0,.18,.18,.18,'#8fdcf5',.7,1,1,.6)}}
  G.pl.forEach((p,i)=>{if(p.out)return;pid=i;glow=p.hurt>.7?.5:0;person(p);glow=0;
    if(!p.down){pid=100+i;const bx=Math.cos(p.bob/2)*.012*p.mv,by=Math.abs(Math.sin(p.bob/2))*.014*p.mv;const q=p.rc||[0,0,1.6,1],ar=q[2]/q[3],ty=Math.min(.95,Math.max(.5,.62*ar/1.5))/ar,dn=Math.max(0,ty-.5)*.55;at(.72-p.rec*.06,-.23-dn-by-p.sw*.35,(ar<1?.06:.1)+bx,-.13,.82);gunModel(p.w,p);if(p.fl>0)star([.38,.5,.5][p.w],p.w===1?.15:0)}});pid=-1;
  for(const a of G.pa){at(a.x,a.z,a.y,a.l*9);const s=a.s*1.3;B(0,0,0,s,s,s,a.c,a.hot?1:.5)}
  dyn.send()}
const PL=new Float32Array(16);
function lights(G,c){PL.fill(0);const l=[];for(const s of G.sh)if(s.s!=='toast')l.push([s.x,s.z,s.y,s.s==='ice'?.4:.9]);for(const p of G.pl)if(p.fl>0&&p!==c.p)l.push([p.x,.5,p.y,1.1]);if(G.exit)l.push([G.exit.x,.5,G.exit.y,.35]);l.sort((a,b)=>Math.hypot(a[0]-c.x,a[2]-c.y)-Math.hypot(b[0]-c.x,b[2]-c.y));for(let i=0;i<4&&i<l.length;i++)PL.set(l[i],i*4)}
function view(G,c,r,me,flash){lights(G,c);const L=Math.min(.95,Math.max(.5,.62*(r[2]/r[3])/1.5));c.L=L;c.ty=L*r[3]/r[2];c.p=0;c.li=G.li;shot(c,r,G.t,{me,fl:c.fl*1.1+flash,fg:1,sz:[G.w,G.h]})}
function shot(c,r,t,o){const k=el.width/innerWidth,x=Math.round(r[0]*k),y=Math.round((innerHeight-r[1]-r[3])*k),w=Math.round(r[2]*k),h=Math.round(r[3]*k),sz=o.sz||[1,1],fd=o.fd||[1,1];
  gl.viewport(x,y,w,h);gl.scissor(x,y,w,h);const f=t.fog.map(v=>v/255);gl.clearColor(...f,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  for(const[p,u]of[[pL,uL],[pO,uO]]){gl.useProgram(p);gl.uniform3f(u.uE,c.x,c.eye,c.y);gl.uniform4f(u.uA,Math.cos(c.a),Math.sin(c.a),Math.cos(c.p),Math.sin(c.p));gl.uniform2f(u.uT,c.L,c.ty);gl.uniform1i(u.uLt,0);gl.uniform2f(u.uSz,...sz);gl.uniform3f(u.uFog,...f);gl.uniform1f(u.uFl,o.fl||0);gl.uniform1f(u.uFg,o.fg);gl.uniform1f(u.uRo,o.ro||0);gl.uniform4fv(u.uP,PL);
    if(p===pL){gl.uniform3fv(u.uC,t.col);gl.uniform1f(u.uTh,c.li);gl.uniform2f(u.uFd,...fd);gl.uniform1f(u.uTi,o.ti||0);gl.bindVertexArray(vL.v);gl.drawArrays(gl.TRIANGLES,0,nL);dc++;tri+=nL/3}
    else{gl.uniform1f(u.uMe,o.me==null?-9:o.me);gl.uniform1f(u.uPx,Math.max(1,k*1.25));sta.draw();dyn.draw()}}}
/* cena aberta (futebol): um chão só, luz de dia e enfeites fixos montados por fn */
const api={at,B,C,shadow,MOD,own(v){pid=v}};
function mesh(v){if(vL){gl.deleteVertexArray(vL.v);gl.deleteBuffer(vL.b);gl.deleteTexture(lt)}
  vL={v:gl.createVertexArray(),b:gl.createBuffer()};nL=v.length/7;meshB=v.length*4;gl.bindVertexArray(vL.v);gl.bindBuffer(gl.ARRAY_BUFFER,vL.b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.STATIC_DRAW);[[3,0],[3,12],[1,24]].forEach(([s,o],j)=>{gl.enableVertexAttribArray(j);gl.vertexAttribPointer(j,s,gl.FLOAT,false,28,o)});gl.bindVertexArray(null)}
function light(px,w,h){lt=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,lt);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,w,h,0,gl.RED,gl.UNSIGNED_BYTE,px);for(const[a,b]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,a,b)}
function scene(fn){cur=()=>scene(fn);if(!ok)return;const E=95,v=[],p=[[-E,0,-E],[-E,0,E],[E,0,E],[E,0,-E]];for(const i of[0,1,2,0,2,3])v.push(...p[i],0,1,0,4);mesh(v);light(new Uint8Array([165]),1,1);PL.fill(0);lot=sta;sta.clear();pid=-1;glow=0;fn(api);sta.send()}
function dynamic(fn){lot=dyn;dyn.clear();pid=-1;glow=0;fn(api);dyn.send()}
/* medidor de tempo da placa: uma consulta por quadro, lida alguns quadros depois */
function tBegin(){if(!tOn||!tx||tq||tw.length>5)return;tq=gl.createQuery();gl.beginQuery(tx.TIME_ELAPSED_EXT,tq)}
function tEnd(){LS_={dc,tri};if(tq){gl.endQuery(tx.TIME_ELAPSED_EXT);tw.push(tq);tq=null}while(tw.length&&gl.getQueryParameter(tw[0],gl.QUERY_RESULT_AVAILABLE)){const z=tw.shift();if(!gl.getParameter(tx.GPU_DISJOINT_EXT)){const v=gl.getQueryParameter(z,gl.QUERY_RESULT)/1e6;if(v>0)gms=gms?gms*.93+v*.07:v}gl.deleteQuery(z)}}
function stat(){const sm=ok?gl.getParameter(gl.SAMPLES)||1:1,p=el.width*el.height;return{w:el.width,h:el.height,dc:LS_.dc,tri:LS_.tri,obj:ok?dyn.n[0]+dyn.n[1]+sta.n[0]+sta.n[1]:0,gpuMs:gms,gpuT:!!tx,vram:p*8*sm+p*8+(MAX+5200)*NF*8+meshB+cvs.width*cvs.height*4}}
function begin(q){dc=tri=0;tBegin();const w=Math.round(innerWidth*q),h=Math.round(innerHeight*q);if(el.width!==w||el.height!==h){el.width=w;el.height=h}gl.bindTexture(gl.TEXTURE_2D,lt)}
return{init,level,build,view,begin,scene,dynamic,shot,stat,end(){if(ok)tEnd()},timer(v){tOn=v;if(!v)gms=0},get gpuName(){return name},get ok(){return ok},get n(){return dyn.n[0]+dyn.n[1]+sta.n[0]+sta.n[1]}}})();
