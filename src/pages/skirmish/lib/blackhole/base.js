// @ts-nocheck
// 바탕: 그리기 도구, 이어지는 잡음, 세계마다의 점(입자) 만들기
// 원본: https://zero.humanisedigital.com/ (Humanise Digital). 쓰도록 허락받은 작품을 ZERO의 인트로로 옮긴 것입니다.
// 모양과 움직임이 원본과 어긋나지 않게 계산식과 짧은 이름을 그대로 두었습니다. 옮기며 바꾼 것은 docs/skirmish-intro.md에 적었습니다.
/** @param {{ gl: any, phone: boolean, calm: boolean, soft: boolean, canvas: () => any, width?: number }} env */
export function createBase(env) {
  const innerWidth = env.width ?? window.innerWidth;

  const TAU = Math.PI * 2,
    cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
    mix = (a, b, k) => a + (b - a) * k,
    ss = (a, b, x) => {
      x = cl((x - a) / (b - a));
      return x * x * (3 - 2 * x);
    },
    ez = (c, t, r, dt) => c + (t - c) * (1 - Math.exp(-r * dt));
  const v3 = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    len: (a) => Math.hypot(a[0], a[1], a[2]),
    nor: (a) => {
      const l = Math.hypot(a[0], a[1], a[2]) || 1;
      return [a[0] / l, a[1] / l, a[2] / l];
    },
    mix: (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)],
  };
  const QS = { has: () => false, get: () => null },
    CAP = false;
  const gl = env.gl;
  const HF = !!(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"));
  gl.getExtension("OES_texture_float_linear");
  const PAR = gl.getExtension("KHR_parallel_shader_compile");
  const PHONE = env.phone,
    CALM = env.calm;
  const SOFT = env.soft;
  const NP = +QS.get("n") || (SOFT ? 12000 : PHONE ? 72000 : 150000);
  const COLD = QS.get("cold"),
    MK = (n) => {
      if (COLD) console.log("MK " + n + " " + (performance.now() | 0));
    };
  MK("gl");
  function prog(vs, fs) {
    if (COLD) fs = fs.replace(/void main\(\)\s*\{/, "void main(){if(gl_FragCoord.x<-" + COLD + ".5)discard;");
    const p = gl.createProgram();
    const s = [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ].map(([t, c]) => {
      const h = gl.createShader(t);
      gl.shaderSource(h, c);
      gl.compileShader(h);
      gl.attachShader(p, h);
      return h;
    });
    gl.linkProgram(p);
    return { p, s, u: null };
  }
  function fin(P) {
    if (P.u) return P;
    if (!gl.getProgramParameter(P.p, gl.LINK_STATUS))
      console.error(gl.getProgramInfoLog(P.p), ...P.s.map((s) => gl.getShaderInfoLog(s)));
    P.u = {};
    const n = gl.getProgramParameter(P.p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const a = gl.getActiveUniform(P.p, i);
      P.u[a.name] = gl.getUniformLocation(P.p, a.name);
    }
    return P;
  }
  let U;
  const use = (P) => {
    gl.useProgram(P.p);
    U = fin(P).u;
  };
  const f1 = (n, x) => U[n] && gl.uniform1f(U[n], x),
    f2 = (n, a) => U[n] && gl.uniform2f(U[n], a[0], a[1]),
    f3 = (n, a) => U[n] && gl.uniform3f(U[n], a[0], a[1], a[2]),
    f4 = (n, a) => U[n] && gl.uniform4f(U[n], a[0], a[1], a[2], a[3]),
    m3 = (n, a) => U[n] && gl.uniformMatrix3fv(U[n], false, a);
  const tex = (n, t, i, k = gl.TEXTURE_2D) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(k, t);
    U[n] && gl.uniform1i(U[n], i);
  };
  const NS = 64,
    NL = 16;
  const NZ = new Float32Array(NS ** 3 * 4);
  let NT;
  let seed = 7;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  {
    const r = new Float32Array(NL ** 3 * 4);
    for (let i = 0; i < r.length; i++) r[i] = rnd();
    const w = [];
    for (let i = 0; i < 4; i++) {
      const t = (i + 0.5) / 4,
        a = 1 - t;
      w.push([
        (a * a * a) / 6,
        (3 * t * t * t - 6 * t * t + 4) / 6,
        (3 * a * a * a - 6 * a * a + 4) / 6,
        (t * t * t) / 6,
      ]);
    }
    let A = r,
      d = [NL, NL, NL];
    for (let ax = 0; ax < 3; ax++) {
      const e = d.slice();
      e[ax] = NS;
      const B = new Float32Array(e[0] * e[1] * e[2] * 4),
        st = [1, d[0], d[0] * d[1]][ax];
      for (let z = 0; z < e[2]; z++)
        for (let y = 0; y < e[1]; y++)
          for (let x = 0; x < e[0]; x++) {
            const c = [x, y, z],
              o = c[ax],
              b = o >> 2,
              ww = w[o & 3];
            c[ax] = 0;
            const base = c[0] + d[0] * (c[1] + d[1] * c[2]),
              q = (x + e[0] * (y + e[1] * z)) * 4;
            for (let k = 0; k < 4; k++) {
              const s = (base + ((b + k - 1 + NL) % NL) * st) * 4,
                g = ww[k];
              B[q] += A[s] * g;
              B[q + 1] += A[s + 1] * g;
              B[q + 2] += A[s + 2] * g;
              B[q + 3] += A[s + 3] * g;
            }
          }
      A = B;
      d = e;
    }
    for (let i = 0; i < A.length; i++) NZ[i] = cl(0.5 + (A[i] - 0.5) * 1.75);
    const u = new Uint8Array(A.length);
    for (let i = 0; i < A.length; i++) u[i] = (NZ[i] * 255 + 0.5) | 0;
    NT = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_3D, NT);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, NS, NS, NS, 0, gl.RGBA, gl.UNSIGNED_BYTE, u);
    for (const [k, v] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.REPEAT],
      [gl.TEXTURE_WRAP_T, gl.REPEAT],
      [gl.TEXTURE_WRAP_R, gl.REPEAT],
    ])
      gl.texParameteri(gl.TEXTURE_3D, k, v);
  }
  function nz(x, y, z, o) {
    x = x * 4 - 0.5;
    y = y * 4 - 0.5;
    z = z * 4 - 0.5;
    const X = Math.floor(x),
      Y = Math.floor(y),
      Z = Math.floor(z);
    x -= X;
    y -= Y;
    z -= Z;
    for (let c = 0; c < 4; c++) o[c] = 0;
    for (let k = 0; k < 8; k++) {
      const i = k & 1,
        j = (k >> 1) & 1,
        l = k >> 2,
        w = (i ? x : 1 - x) * (j ? y : 1 - y) * (l ? z : 1 - z),
        s = (((X + i) & 63) + 64 * (((Y + j) & 63) + 64 * ((Z + l) & 63))) * 4;
      o[0] += NZ[s] * w;
      o[1] += NZ[s + 1] * w;
      o[2] += NZ[s + 2] * w;
      o[3] += NZ[s + 3] * w;
    }
    return o;
  }
  const gs = () => {
    let u = 0;
    for (let i = 0; i < 4; i++) u += rnd();
    return (u - 2) * 1.1;
  };
  const HD = `#version 300 es
precision highp float;precision highp int;precision highp sampler3D;precision highp sampler2DArray;
uniform sampler3D uN;uniform float uT;uniform vec3 uM;uniform float uE;uniform float uJx;
vec4 N(vec3 p){return texture(uN,p/16.);}
mat2 R(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float h1(float n){return fract(sin(n*91.3458)*47453.5453);}
const float TAU=6.2831853;
`;
  const FSV =
    HD + `out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
  const PLACE = `
uniform sampler2D uPA,uCA,uPB,uCB;uniform sampler2DArray uW;uniform int uSA,uSB;uniform float uX,uDir,uVl,uFr,uIn,uCell,uPh,uSc,uFull;uniform vec2 uV,uVw,uSt;uniform vec4 uJ;uniform float uBorn,uMini,uHer;uniform sampler2D uPC,uCC;uniform float uFm,uGx;uniform vec3 uEl,uEt,uEc;uniform vec2 uPm;uniform vec4 uEk;uniform vec2 uSl,uEr;uniform float uNw;uniform vec4 uHp[8];uniform vec4 uHa[2];float gE=0.;
float herK(vec4 h){return h.y>.965?0.:smoothstep(h.z-.07,h.z+.07,uHer*1.17-.08);}
float faceK(vec4 h){return smoothstep(0.,1.,clamp(uFm*1.6-h.w*.6,0.,1.));}
float gG,gSt;vec3 gA;const float GO=.56,WSC=.78;
vec4 hh(float f){return vec4(h1(f*.0131+.11),h1(f*.0173+3.7),h1(f*.0117+7.3),h1(f*.0191+1.9));}
void place(int s,ivec2 tc,vec4 q,vec4 c,vec4 h,out vec3 p,out vec3 col,out float z){
  p=q.xyz;col=c.rgb;z=q.w;gG=-1.;gA=vec3(0.);float t=uT;vec2 m=uM.xy;
  if(s==0){ 
    vec2 f0=p.xy;float g=N(vec3(p.xy*1.7,p.z+t*.16)).x,g2=N(vec3(p.xy*5.+vec2(0.,-t*.5),3.)).y;
    float gl=smoothstep(.56,.80,g)*1.2+pow(smoothstep(.60,.9,g2),2.)*2.2;col*=.62+gl;
    if(uFull>0.){float w=length(p.xy-vec2(0.,.05))*.62+(N(vec3(p.xy*.8,t*.06)).y-.5)*.9-t*.085;float b=fract(w)*6.,i0=floor(b),f=smoothstep(0.,1.,b-i0);
#define PL(I) (I<.5?vec3(.42,.36,1.):I<1.5?vec3(1.,.62,.34):I<2.5?vec3(.24,.90,.84):I<3.5?vec3(.28,.62,1.):I<4.5?vec3(.62,.92,.44):vec3(1.,.44,.30))
float i1=mod(i0+1.,6.);vec3 e=mix(PL(i0),PL(i1),f);float wv=pow(.5+.5*sin(w*18.85),3.);col=mix(col,e*(dot(col,vec3(.4))+.02)*2.2,uFull*(.18+.60*wv)*(uHer>0.?.40:1.));}col+=vec3(1.,.80,.52)*pow(max(0.,sin(t*(1.2+h.x*2.)+h.y*40.)),24.)*.9*c.a;
    p.z+=.012*sin(t*.9+p.y*2.);vec2 d=p.xy-m;float w=exp(-dot(d,d)*9.)*uE;col*=1.+w*1.6;col+=vec3(1.,.62,.30)*w*.35*c.a;p.z+=w*.10*(.4+h.x);p.xy+=normalize(d+1e-4)*w*.02*h.y;
    float ya=clamp(m.x,-1.4,1.4)*.13*uE+.05*sin(t*.31),pi=-clamp(m.y,-1.2,1.2)*.09*uE;p.z-=.2;p.xz=R(ya)*p.xz;p.yz=R(pi)*p.yz;p.z+=.2;
    if(uSl.x!=0.||uSl.y!=0.){vec3 pl=p;
      float e=clamp((uSl.y-.60*mix(clamp(.5+p.x*.46,0.,1.),h.w,.30))/.40,0.,1.),k=e*e*(3.-2.*e),s0=uSl.x,s1=uSl.x-1.,go=e*(1.-e)*4.,gap=uVw.y>1.6?1.34:1.72;
#define SLT(S) vec3((S)*gap+sign(S)*max(0.,abs(S)-1.)*.5,abs(S)*(uVw.y>1.6?.10:.02),-min(abs(S),2.)*1.05)
      vec3 a=p*mix(1.,.80,min(1.,abs(s0)))+SLT(s0),b=p*mix(1.,.80,min(1.,abs(s1)))+SLT(s1);p=mix(a,b,k);float ka=1.;if(uNw>0.){float ea=clamp((1.-uNw-.50*mix(clamp(.5-p.x*sign(s0)*.3,0.,1.),h.w,.6)-.12*h.z)/.38,0.,1.);ka=ea*ea*(3.-2.*ea);p=mix(pl*.92+vec3(0.,0.,.05),p,ka);go=max(go,ka*(1.-ka)*4.);}vec3 w=N(vec3(p.x*.55+t*.10,p.y*.9,h.y*1.3+t*.05)).xyz-.5;p+=vec3(w.x*.5,w.y*1.0+.20*sin(p.x*2.6+h.z*1.6),w.z*1.3)*go*(.55+.6*h.z);
      float d0=mix(1.,.34,min(1.,abs(s0)))*step(abs(s0),1.5),d1=mix(1.,.34,min(1.,abs(s1)))*step(abs(s1),1.5);col*=mix(d0,d1,k)*(uNw>0.?smoothstep(0.,.3,ka)*mix(.35,1.,ka):1.);col=mix(col,(col*.8+vec3(1.,.70,.44)*dot(col,vec3(.4)))*1.25,go*.65);z*=1.-.15*go;}
  }else if(s==1){ 
    float a=q.w;z=h.x<.04?2.:.8;if(c.a>.5){float f=fract(a+t*.03*(.5+h.y));z*=.6+1.2*pow(1.-abs(f*2.-1.),6.);col*=.45+1.8*pow(1.-abs(fract(a*3.-t*.22)*2.-1.),10.);}
    p.xz=R(t*.035)*p.xz;p.yz=R(.42)*p.yz;vec2 d=p.xy-m;float w=exp(-dot(d,d)*7.)*uE;col*=1.+w*3.5;
  }else if(s==2){ 
    p.xz=R(t*.02)*p.xz;p.xy=R(.25)*p.xy;vec2 d=p.xy-m;float w=exp(-dot(d,d)*4.)*uE;col*=.75+w*1.1;{float away=smoothstep(.35,2.3,length(d))*uE;float lu=dot(col,vec3(.35,.4,.25));col=mix(col,vec3(1.,.20,.10)*lu*1.6,away*.80);col=mix(col,vec3(.55,.70,1.)*lu*1.2,w*.5);}z*=1.+w*.4;
  }else if(s==3||s==4){ 
    float r=length(p.xz),a=atan(p.z,p.x);if(c.a<.5){float sp=s==4?.05:.012;float i0=s==4?.78:.86;float f=fract((r-.34)/2.6-t*sp*(1.+h.x));f=pow(f,1.25);float r2=i0+f*2.2;if(s==4&&h.w<.80){float j=floor(h.y*18.),L=log(r2);a=(j/18.)*TAU+L*5.4+t*.10+.17*sin(j*2.4+L*3.-t*.21)+.10*sin(j*1.3+L*7.+t*.17)+(h.w-.40)*.035;p.y*=.35;float cj=mod(j,6.);vec3 wc=cj<1.?vec3(1.,.70,.42):cj<2.?vec3(.56,.88,.66):cj<3.?vec3(1.,.60,.36):cj<4.?vec3(.44,.76,1.):cj<5.?vec3(1.,.70,.56):vec3(.74,.62,1.);col=mix(col,wc*dot(col,vec3(.5,.4,.3)),.80*smoothstep(1.0,1.9,r2))*1.25;}else a+=t*.32/pow(r2,1.5)*.5+pow(3.-r2,2.)*.35;if(s==4&&h.z>.90){float g=fract(h.x+t*.09);r2=i0*(1.-g*g*.98);a+=g*g*5.;col*=1.8;}r=r2;p=vec3(cos(a)*r,p.y*r,sin(a)*r);col*=smoothstep(3.0,2.2,r)*(.5+1.6*smoothstep(1.7,.8,r));}
    else{ 
      float f=q.w;z=1.2;p+=vec3(sin(t*.2),0.,cos(t*.2))*.02;col*=.8+.4*sin(t*2.+h.x*9.);}
    float ti=s==4?-.16:.30;if(s==4){p.y*=.4;col*=.72;}p.yz=R(ti)*p.yz;p.xy=R(s==4?.20:.22)*p.xy;if(s==4)col*=vec3(1.25,.80,.46)*mix(1.,p.z>0.?1.:smoothstep(.46,.62,length(p.xy)),1.-uHer);vec2 d=p.xy-m;float w=exp(-dot(d,d)*6.)*uE;col*=1.+w*1.2;
    if(s==4&&uBorn<1.){vec3 o=(h.xyz-.5)*.016;p=mix(o,p,uBorn*uBorn);col*=mix(.012,1.,uBorn);}
  }else if(s==5){ 
    float r=length(p);p*=1.+.05*sin(r*7.-t*1.9)+.03*sin(r*13.-t*3.1);vec2 d=p.xy-m;float l=length(d);float w=exp(-l*1.7)*uE;float rp=sin(l*16.-t*6.);p+=vec3(d/(l+.05)*rp*.06,rp*.14)*w;col*=.85+w*(.8+1.1*max(0.,rp));p.xz=R(t*.03)*p.xz;
  }else if(s==6){ 
    float r=length(p.xz);p.xz=R(t*.05)*p.xz;p.yz=R(.62+.06*sin(t*.11))*p.yz;p.xy=R(.30)*p.xy;vec2 d=p.xy-m;float l2=dot(d,d);float w=exp(-l2*7.)*uE;col*=1.+w*2.;col*=.7+.6*pow(max(0.,sin(t*(.6+h.x)+h.y*50.)),6.);
  }else if(s==7){ 
    float r=length(p.xz),a=atan(p.z,p.x);float om=.16/pow(max(r,.2),1.5);if(c.a>.5){float R0=q.w;float A=h1(R0*7.)*TAU+t*.16/pow(R0,1.5);p+=vec3(cos(A),0.,sin(A))*R0;z=1.3;}else{a+=t*om;p=vec3(cos(a)*r,p.y,sin(a)*r);}
    p.yz=R(.42)*p.yz;p.xy=R(-.16)*p.xy;vec2 d=p.xy-m;float l=length(d);float w=exp(-l*l*10.)*uE;col*=1.+w*1.6;
  }else if(s==8){ 
    float sd=h.x<.5?-1.:1.;float dv=uCell;vec3 o=vec3(sd*.46*dv,0.,0.);float sc=mix(1.,.80,dv);
    if(c.a>.75){float a=q.x+t*.25+sd*dv*1.4;float rr=.17+.02*sin(q.x*3.+t);p=vec3(q.z*rr*cos(a),q.y*.36,q.z*rr*sin(a));p.xy=R(.5+t*.05)*p.xy;p*=sc;z=1.1;}
    else if(c.a>.25){p+=vec3(sin(t*.5+h.y*30.),cos(t*.43+h.z*30.),sin(t*.37+h.w*30.))*.05;p*=sc;}
    else{float w=N(p*1.6+vec3(0.,t*.10,0.)).x-.5;p*=1.+w*.16;p*=sc;p.xz=R(t*.07)*p.xz;col*=mix(1.,smoothstep(-.02,.10,p.x*sd+.46),dv);}
    p+=o;p.xy=R(.24+.05*sin(t*.2))*p.xy;vec2 d=p.xy-m;float l=length(d);float w=exp(-l*l*5.)*uE;col*=1.+w*1.4;
  }else if(s==9){ 
    float id=q.w;vec2 vv=uJ.zw;z=.9;
    if(id<4.5){float bg=step(id,.5),ph=t*mix(2.1+h1(id)*.5,1.55,bg)+id*1.7,big=mix(.17+.17*h1(id*3.1),1.,bg);
#define PU(x) pow(.5+.5*sin(x),2.)
      float th=p.x,L=p.y,pu=PU(ph);vec3 o;
#define RIM(x) (.90*(.50-.13*PU(x)))
      if(c.a<.1){float v=L,cu=1.-.10*smoothstep(.80,1.,v),rad=sin(v*1.62)*(.50-.13*pu*v)*cu*(1.+.022*sin(th*16.)*v*v);o=vec3(cos(th)*rad,cos(v*1.62)*.43*(1.+.20*pu)+.02-.014*abs(sin(th*8.))*smoothstep(.93,1.,v)+p.z,sin(th)*rad);float w=sin(ph-v*3.2);col*=.42+.45*pow(v,4.)+.75*pow(max(0.,w),6.)*v+.4*pow(1.-v,6.);}
      else if(c.a<.5){vec2 g=vec2(.19,0.)+vec2(cos(L),sin(L))*vec2(.085,.075)*(1.-.12*pu);g=vec2(cos(th)*g.x-sin(th)*g.y,sin(th)*g.x+cos(th)*g.y);g*=1.+p.z;o=vec3(g.x,(.395-1.25*dot(g,g))*(1.+.16*pu),g.y);col*=.8+.6*pu;}
      else if(c.a>.9){float k=p.z,ln=(.75+1.25*k)*(1.+.05*sin(ph-1.)),lag=ph-L*2.7;float r=mix(RIM(ph),RIM(lag)*(1.-.40*L),smoothstep(0.,.16,L))+.030*sin(3.14159*min(1.,L*4.))*(1.-pu);
        o=vec3(cos(th)*r,.0-L*ln,sin(th)*r);float am=L*L*.26+L*.035;o.x+=am*sin(L*4.2-ph*.62+th*.9);o.z+=am*.8*cos(L*3.7-ph*.55+th*.7);o.x+=.030*L*sin(L*13.-ph*1.4+k*40.);
        o.xy-=vec2(vv.x,vv.y)*L*L*.55;col*=(1.15-.95*L)*(.8+.9*pow(max(0.,sin(lag*1.+k*2.)),10.));}
      else{float e=p.z,la=ph-L*2.2,wd=(.035+.120*sin(3.14159*pow(L,.65)))*(1.-.5*L);float fr=sin(L*34.-ph*.8+th*3.)*.030*abs(e)*smoothstep(.02,.2,L);float r=.030+.10*L*(1.-.35*PU(la));vec2 dr=vec2(cos(th),sin(th)),tn=vec2(-dr.y,dr.x);vec2 g=dr*(r+fr)+tn*e*wd*cos(L*3.+th);
        o=vec3(g.x,.22-L*1.55+.35*fr,g.y);o.x+=.13*L*L*sin(L*3.4-ph*.55+th*.4);o.z+=.10*L*L*cos(L*3.-ph*.5);o.xy-=vv*L*L*.40;col*=(1.1-.85*L)*(.55+.6*abs(e));z=1.;}
      o.xz=R(t*.10+id)*o.xz;o.yz=R(-.30)*o.yz;o*=big;float an=bg>.5?clamp(vv.x*-1.1,-1.,1.)+.07*sin(t*.33):.3*sin(t*.2+id);o.xy=R(-an)*o.xy;
      if(bg>.5)p=vec3(uJ.xy,0.)+o;else{float k=h1(id*5.3);p=o+vec3((h1(id*1.9)-.5)*1.7*uVw.x+.3*sin(t*.1+id),mod(h1(id*2.)*4.+t*.05*(1.+k)+pu*.03,4.6)-2.3,-1.5*k-.8);col*=.5;}}
    else if(id<6.5){float v=p.y*3.14159,k=id-5.,row=p.z;vec3 o=vec3(cos(p.x)*sin(v)*.17,cos(v)*.27-.05*sin(v),sin(p.x)*sin(v)*.17);o.x*=1.+.08*sin(t*.9+k*2.);
      if(row>.5){float b=p.y*2.2-t*.42+k*.4;vec3 rbw=.5+.5*cos(TAU*(b+vec3(0.,.33,.67)));col=mix(vec3(dot(rbw,vec3(.33))),rbw,.72)*(.05+.34*pow(.5+.5*sin(p.y*30.-t*5.+p.x),4.));}else col*=.30+.9*pow(1.-abs(cos(p.x+t*.25+k*2.)),0.)*pow(abs(cos(v)),6.);
      o.xz=R(t*.25+k*2.)*o.xz;o.xy=R(.7*sin(t*.13+k*2.4)+.4)*o.xy;p=o*(.86-.26*k)+vec3((k<.5?.52:-.36)*uVw.x+.16*sin(t*.11+k*3.),(k<.5?-.52:.92)+.14*sin(t*.17+k),-.35-.7*k);z=.85;}
    else if(id<7.5){float u=p.x,a=u*17.5+t*.035,r=.10+.92*u;vec2 dr=vec2(cos(a),sin(a));float f=p.y;vec3 o=vec3(dr*(r+.020*sin(u*30.+t*.4)),.12*sin(u*7.+t*.2));o.xy+=(dr*.8+vec2(-dr.y,dr.x)*(.7+.3*p.z))*-f*(.055+.075*u)+f*f*.03*vec2(sin(t*.5+u*20.+p.z*2.),cos(t*.4+u*17.));
      float g=pow(.5+.5*sin(u*15.-t*.75),14.);col*=(f<=0.?1.1:.62*(1.-.7*f))*(.42+3.4*g);col=mix(col,col.brg*1.1,.35*sin(u*6.));o.yz=R(.62)*o.yz;o.xy=R(.25)*o.xy;p=o*1.10+vec3(-.60*uVw.x,.42,-2.0);z=.8;}
    else if(id<8.5){float k=fract(t/58.+.30),W=uVw.x*1.55+2.2,dir=1.;float y=abs(p.y),wg=smoothstep(.10,.44,y);float fl=sin(p.x*8.5+t*2.1);vec3 o=vec3(p.x-.5,p.y*(1.-.10*fl*fl*wg),p.z+fl*.17*wg-.22*smoothstep(.95,1.25,p.x)+.05*sin(p.x*3.+t*1.05));
      col*=.40+1.9*pow(max(0.,sin(p.x*8.5+t*2.1)),8.)*wg;o*=1.75;o.yz=R(.98)*o.yz;o.xy=R(.10+.10*sin(t*.12))*o.xy;p=o+vec3(mix(-W,W,k),-.62+.30*sin(t*.09),-1.7);vec2 d=p.xy*.72-m;col*=.75+3.2*exp(-dot(d,d)*1.5)*uE;z=1.;}
    else if(id>9.5){vec2 vw=uVw*1.215;
#define hj(a) fract((a)*.6180340+.17)
#define GY(gx) ((mix(-.86,-.44,step(2.,uVw.y))+.34*smoothstep(.30,1.,abs(gx)/vw.x))*vw.y+.045*sin((gx)*4.7)+.025*sin((gx)*11.+1.))
      if(id<10.5){float k=fract(t/47.+.62),W=uVw.x*1.35+.9;vec2 at=vec2(mix(W,-W,k),.50*uVw.y+.10*sin(t*.31));float l=max(0.,p.x-1.),y=abs(p.y);vec3 o=vec3(min(p.x,1.),p.yz);float fl=sin(p.x*11.+t*3.4),wg=smoothstep(.07,.20,y)*step(p.x,1.);o.z+=fl*.075*wg+.030*sin(p.x*3.4+t*1.7);col*=1.+1.6*pow(max(0.,fl),6.)*wg;
        if(l>0.){vec2 to=m/.80-at;float rc=uE*exp(-dot(to,to)*.35),B=mix(1.5+1.1*sin(t*.8),clamp(-to.y*1.6,-2.2,2.2),rc)+.001;o.x=1.+.40*sin(B*l)/B;o.z-=.40*(1.-cos(B*l))/B+.02;}
        o.x=-(o.x-.5);o*=1.05;o.yz=R(-.80)*o.yz;o.xy=R(.16*sin(t*.27))*o.xy;p=o+vec3(at,-.75);z=.95;}
      else if(id<11.5){float j=floor(h.x*3.),sc=.46+.16*hj(j*2.3+1.),X0=mod(hj(j*1.7+.3)*2.*vw.x+j*.9+t*.030*(1.+.4*j),2.6*vw.x)-1.3*vw.x,s=p.x,l=p.y,sd=p.z;float hp=.175+.030*sin(s*3.1416)+.008*sin(t*1.6+s*6.);vec3 o;
        if(c.a<.2){float nk=smoothstep(.84,1.,s),r=.036*(1.+.18*sin(s*82.))*mix(1.,.80,nk)*smoothstep(0.,.05,s)*(1.-.75*smoothstep(.97,1.,s));o=vec3(s*.62,hp+sin(l)*r-.10*nk*nk+.02*nk*sin(t*.9+j),cos(l)*r);col*=1.9;}
        else if(c.a<.5){float bd=1.-.35*l;o=vec3(s*.62+.01-.03*l-.085*l*l,hp+.025+l*.21*(.72+.4*sin(s*3.6)),sd*(.018+.10*l));o.x+=.006*bd*(h.z-.5);col*=.45+1.5*l*l;}
        else{float ph=t*2.1-s*7.6+sd*1.57,sw=.034*cos(ph),lf=.030*max(0.,sin(ph));o=vec3(s*.62+sw*l+.012*sin(l*3.14),hp*(1.-l)+lf*l,sd*(.02+.045*sin(l*1.9)));col*=.7+.8*smoothstep(.85,1.,l);}
        float X=X0+o.x*sc*2.;o.y=o.y*sc*2.+GY(X0+.31*sc*2.)+.02;p=vec3(X,o.y,-.86+o.z*sc*2.+.12*j);z=.85;}
      else if(id<12.5){float X=p.x*vw.x*1.25;p=vec3(X,GY(X)-p.y*.22,-.62-p.z*.9);p.y+=.05*(p.z+.9);col*=.6+.9*pow(h.x,4.);z=.8;}
      else{float j=floor(h.y*9.),sd=mod(j,2.)*2.-1.,X=sd*(.44+.56*hj(j*2.9+.7))*uVw.x*1.16,H=.42+.62*hj(j*3.7+2.),l=p.x,dz=-1.05+.5*hj(j*5.1);vec2 tp=vec2(X,GY(X)+H),to=m/.80-tp;float nr=uE*exp(-dot(to,to)*1.6);vec2 ln=vec2(.10*sin(t*.42+j*1.3)+.05*sin(t*.9+j),0.)+to*nr*.22;
        if(c.a<.5){float r=.010+.006*step(.5,fract(l*17.));p=vec3(X+ln.x*l*l+cos(p.y)*r,GY(X)+(H+ln.y)*l,dz+sin(p.y)*r);col*=1.1+.7*l;}
        else{float op=mix(.62+.16*sin(t*.55+j*2.),1.55,nr),A=p.y+j,aL=(.24+.12*hj(j*1.3))*(1.+.25*nr),b=l*op+.25,q=l*aL;vec3 dr=vec3(cos(A),0.,sin(A)),tn=vec3(-dr.z,0.,dr.x);float rr=q*sin(b*.95),yy=q*cos(b*.62)+.02+.012*sin(l*9.-t*2.+A*2.);p=vec3(X+ln.x,GY(X)+H+ln.y,dz)+dr*rr+vec3(0.,yy,0.)+tn*p.z*.050*sin(3.1416*pow(l,.7))+vec3(0.,abs(p.z)*.012,0.);p.xy+=vec2(ln.x*.5*l,0.);col*=.55+.7*l+1.5*pow(.5+.5*sin(l*6.-t*1.3+j*2.),12.)+1.6*nr;}
        z=.85;}
      }
    else{p+=.10*sin(vec3(t*.21,t*.17,t*.13)+h.xyz*40.);vec2 d=p.xy-m;float w=exp(-dot(d,d)*3.2)*uE,tk=pow(.5+.5*sin(t*(.6+h.y)+h.x*60.),18.);col*=.12+2.2*tk+5.*w*(.3+.7*sin(t*3.+h.z*50.)*sin(t*3.+h.z*50.));z=.8+.9*tk+w;}
    if(h.w>.955){p=vec3((h.x-.5)*6.,mod(h.y*4.-t*.03*(1.+h.z),4.)-2.,(h.z-.5)*2.);col=vec3(.35,.6,.75)*.42;z=.6;}
    vec2 d=p.xy-m;col*=1.+1.2*exp(-dot(d,d)*5.)*uE;
  }else if(s==10){ 
    float hh=max(0.,p.y+1.3);float wd=(N(vec3(p.x*.5-t*.35,p.y*.3,p.z*.5+t*.1)).x-.5)*.20+uV.x*.05;p.x+=wd*hh*hh*.35*(c.a>.5?1.25:.9);if(c.a>.5){p+=(N(p*3.+t*.25).xyz-.5)*.05;}
    vec2 d=p.xy-m;float w=exp(-dot(d,d)*4.5)*uE;col*=1.+w*2.4;
    if(h.w>.96){p=vec3((h.x-.5)*5.+.2*sin(t*.3+h.y*20.),mod(h.y*3.+t*.04*(.5+h.z),3.2)-1.6,(h.z-.5)*2.2);col=vec3(1.,.86,.45)*(.3+.7*pow(max(0.,sin(t*.8+h.x*40.)),4.));z=.9;}
  }else if(s==11){ 
    if(c.a>.5){float k=q.x;ivec3 a=ivec3(int(q.y+.5),int(q.z+.5),0);float f=mod(t*30.*GO/(q.w*WSC)+h1(k*3.7)*30.,30.);int i=int(f);a.z=i;vec4 A=texelFetch(uW,a,0);a.z=(i+1)%30;vec4 B=texelFetch(uW,a,0);vec4 w=mix(A,B,f-float(i));
      float nr=smoothstep(1.05,.0,abs(k-gSt)),tall=uVw.y>1.6?1.:0.;vec3 o=vec3((k-2.5)*.70+.10-(k<.5?.10:0.),-1.0,0.);o.x-=tall*(gSt-2.5)*.62;vec3 b=w.xyz;b.xz=R(1.30)*b.xz;p=o+b*WSC;
      float n=clamp(w.w,0.,1.);col=c.rgb*(.05+.62*n*n)*(.30+.9*smoothstep(-1.,.3,p.y))*(.6+.8*h.y)*mix(.55,2.1,nr);if(c.a>.99){float ru=exp(-pow((fract(p.y*.42-t*.16+k*.17)-.5)*5.,2.));col=c.rgb*n*(.55+1.1*ru)*mix(.62,mix(1.7,1.15,tall),nr)*mix(1.,.62,tall);}else col+=vec3(1.,.74,.42)*nr*n*.22*h.y;vec2 d=p.xy-m;col*=1.+exp(-dot(d,d)*6.)*uE*1.6;z=c.a>.99?mix(1.12,.80,tall):.72;}
    else if(c.a>.2){float x=mod(p.x-t*GO*.96+4.,8.)-4.;p.x=x;float b=q.w;float hh=b*b;p.x+=hh*(.10*sin(t*1.3+x*2.+p.z*3.)+.04)+hh*uV.x*.04;p.y+=b*(c.a-.2)*2.6;p.x+=b*b*(h1(floor(q.z*400.))-.5)*.28;col*=.2+2.6*b*b;vec2 d=p.xy-m;col*=1.+exp(-dot(d,d)*6.)*uE*2.5;z=.8;}
    else{p.x+=.1*sin(t*.2+h.x*9.);p.y+=.04*sin(t*.4+h.y*20.);col*=.6;}
  }else if(s==12){ 
    float ox=gSt*5.4;if(c.a>.8){int k=int(q.z+.5);vec4 H=uHp[k];float ag=uHa[k>>2][k&3];if(ag<=0.){p=vec3(9.);col*=0.;}else{float rr=length(q.xy),on=smoothstep(0.,.30,ag*1.15-rr-.22*h.x),we=exp(-ag*.42);vec2 l=vec2(q.x*sign(H.w),q.y)*abs(H.w);l*=mix(.25+.5*h.z,1.,on);p=vec3(H.xy+R(H.z)*l,0.);col*=on*(1.+2.6*we);col=mix(col,vec3(dot(col,vec3(.4)))*vec3(1.35,1.1,.8),we*.45);z*=1.+.5*we;}p.x-=ox;}
    else if(c.a>.2&&c.a<.45){p.x=mod(p.x-ox+3.5,7.)-3.5;}else p.x-=ox;
    vec2 fl=m+vec2(sin(t*7.3),cos(t*6.1))*.012;vec2 d=p.xy-fl;float b=.92+.08*sin(t*11.)+.06*sin(t*17.3);float amb=.10+.05*sin(t*3.);float w=mix(1.05*exp(-dot(p.xy,p.xy)*.42),exp(-dot(d,d)*1.55)*1.25+.12,uE)*b;col*=w+amb*.5;p.z=(N(vec3(p.xy*1.1,2.)).x-.5)*.35;float ya=m.x*.05*uE;p.xz=R(ya)*p.xz;
  }else if(s==13){ 
    p.xz=R(t*.03+uSc+uGx+uEr.x)*p.xz;p.yz=R(-.30+uEr.y)*p.yz;float f=smoothstep(-.02,.22,p.z);{float da=smoothstep(.0,.55,dot(normalize(p),normalize(vec3(.86,.42,-.36))));col*=c.a>.5?1.-.80*da:1.+1.6*da;}col*=f*(.72+.4*h.x);if(c.a>.5)col*=.75+.35*sin(t*(1.+3.*h.y)+h.z*60.);vec2 d=p.xy-m;float w=exp(-dot(d,d)*14.)*uE*f;col*=1.+w*3.;z*=1.+w*.5;
  }else if(s==14){ 
    float k=q.w;vec4 g=vec4(h1(k*1.37+.2),h1(k*2.11+5.),h1(k*3.7+9.),h1(k*.91+2.));vec2 ex=uMini>.5?vec2(2.6,2.2):vec2(min(uVw.x*2.2,5.4),uVw.y*2.1);
    vec3 o=vec3((fract(k*.7549+.13)-.5)*ex.x,(fract(k*.5698+.41)-.5)*ex.y,(g.z-.62)*3.4);o+=vec3(sin(t*.23+g.x*40.),sin(t*.19+g.y*40.),sin(t*.17+g.w*40.))*.13;
    p.xz=R(t*(g.x-.5)*.9+g.y*6.)*p.xz;p.xy=R(t*(g.w-.5)*.7+g.z*6.)*p.xy;p=o+p*(.8+.5*g.w);gA=o;gG=k;z=.95;
    col*=1.35*exp(min(o.z,.4)*.62)*(uVw.x>uVw.y?mix(1.,.22,smoothstep(1.12,1.45,abs(o.x))):mix(1.,.30,smoothstep(1.35,1.75,abs(o.y))));vec2 d=o.xy-m;col*=1.+1.5*exp(-dot(d,d)*4.)*uE;
  }else if(s==15){ 
    float L=floor(q.w/3.+.01),P=q.w-L*3.;vec3 o=vec3((mod(L,2.)-.5)*1.16,(.5-floor(L*.5))*1.10,0.);
    float a=clamp((gSt-.5-L*.45-(2.-P)*.65)/1.5,0.,1.);a=a*a*(3.-2.*a);
    vec3 pc=P<.5?vec3(-.25,-.36,0.):P<1.5?vec3(.10,-.26,0.):vec3(.06,.20,0.);vec3 g=vec3(h1(q.w*3.1+.7),h1(q.w*5.3+1.9),h1(q.w*7.7+.3))-.5;
    vec3 l=p-pc;float fr=1.-a;l.xz=R(fr*(3.+g.x*4.))*l.xz;l.xy=R(fr*(2.+g.y*5.))*l.xy;
    vec3 fp=vec3(g.x*3.2,g.y*2.6,g.z*1.8)+.12*vec3(sin(t*.6+q.w),cos(t*.5+q.w*2.),0.);
    vec3 w=l+pc;w.xz=R(.42*sin(t*.33+L*1.6))*w.xz;w.yz=R(.20*sin(t*.27+L*2.3))*w.yz;p=mix(o+w,l+fp,fr);gA=mix(o,fp,fr);gG=a>.98?L+100.:q.w;z=.95;
    float fl=exp(-pow((gSt-2.0-L*.45-(2.-P)*.65)*2.6,2.));col*=.95+fl*2.2+.25*sin(t*1.3+L*1.7);vec2 d=p.xy-m;col*=1.+.8*exp(-dot(d,d)*5.)*uE;
  }else if(s==16){ 
    float k=floor(q.w);bool cp=c.a>.5,sd=abs(abs(c.a-.5)-.25)<.1;float kf=sd?q.w:k;float cy=mod(gSt,20.);float on=cp?smoothstep(kf*.2+.8,kf*.2+2.0,cy):1.;float sep=smoothstep(14.,18.5,cy);float back=cy<2.&&gSt>19.?smoothstep(0.,2.,cy):1.;
    bool mi=uMini>.5;float Rg=mi?.92:min(.93,uVw.x*.70),cs=mi?.56:.50*Rg/.93+.03;
    float ph=kf*.1396263+t*.06,th=kf*.8377580+t*.22+(cp?3.14159:0.);vec2 e=vec2(cos(th),sin(th));vec3 b;if(sd){float fa=q.x+kf*.9773844*(cp?-1.:1.);b=vec3(cos(fa)*q.y*.86,e*(.36+sin(fa)*q.y)+vec2(-e.y,e.x)*cos(fa)*q.y*.5);{float a_=fract(q.z*17.3)*6.2832,y_=fract(q.z*91.7)*2.-1.;p=vec3(cos(a_)*sqrt(1.-y_*y_),y_,sin(a_)*sqrt(1.-y_*y_))*(.034+.6*max(0.,q.y-.026));}col*=.80+1.5*pow(.5+.5*sin(kf*.4188790-t*1.5+(cp?2.:0.)),8.);}else{float rr=.36-p.x*.50;b=vec3(p.y,e*rr+vec2(-e.y,e.x)*p.z);p.x+=.03;}
    b*=cs;vec2 er=vec2(sin(ph),cos(ph));float Rw=Rg*(1.+.035*sin(ph*3.+t*.31)+.028*sin(ph*2.-t*.23));b=vec3(er*(Rw+b.y)+vec2(er.y,-er.x)*b.x,b.z+.09*sin(ph*2.+t*.27));vec3 cl_=vec3(er*Rw,0.);
    float tx=mi?.42:.40+.16*sin(t*.23),ty=.30*sin(t*.17+.6);b.yz=R(tx)*b.yz;b.xz=R(ty)*b.xz;cl_.yz=R(tx)*cl_.yz;cl_.xz=R(ty)*cl_.xz;vec4 g=vec4(h1(k*1.7+.4),h1(k*2.9+6.),h1(k*4.3+2.),h1(k*.77+3.));
    vec3 o=vec3(er*(g.y<.5?1.42+.4*g.w:.18+.40*g.w)*Rg/.93+.08*vec2(sin(t*.3+g.w*20.),cos(t*.4+g.z*20.)),(g.z-.6)*1.4);vec3 l=(p-vec3(.3,0.,0.))*.62;l.xz=R(t*.5*(g.w-.3)+g.y*6.)*l.xz;l.xy=R(t*.4*(g.x-.5)+g.z*6.)*l.xy;
    p=mix(o+l,b,on);gA=mix(o,cl_,on);{vec2 dv=uVw.y>1.6?vec2(0.,1.):vec2(1.,0.);p.xy+=dv*(cp?1.:-1.)*sep*1.02;p.z-=sep*.9;}col*=(1.-sep*.30)*back*(gSt>1.?smoothstep(20.,18.6,cy):1.);gG=k+(cp?50.:0.);z=sd?.78:.86;
    col*=(cp?mix(.55,1.,on):1.)*(1.+2.6*exp(-pow((cy-k*.2-2.0)*2.4,2.))*(cp?1.:.6))*(.62+.55*smoothstep(-.6,.6,p.z));vec2 d=p.xy-m;col*=1.+1.*exp(-dot(d,d)*5.)*uE;
  }else if(s==17){ 
    float e=max(0.,gSt-1.15),g=1.-exp(-e*.85),pre=1.-.62*smoothstep(.35,1.1,gSt);vec3 n=normalize(p+1e-5);float r=length(p);
    p.xz=R(t*.03)*p.xz;n.xz=R(t*.3)*n.xz;vec3 st=n*.24*pre*pow(h.x,.34);float lag=clamp(g*1.25-(r-.8)*-.12,0.,1.);p=mix(st,p*(1.+.03*sin(t*.4+r*5.)+min(.22,e*.012)),g);
    col=mix(vec3(1.,.70,.42)*.035,col,smoothstep(0.,.35,g));col*=1.+3.*exp(-e*1.6)*step(.001,e);col*=.75+.7*pow(max(0.,sin(t*(.5+h.x)+h.y*50.)),4.);p.yz=R(.3)*p.yz;vec2 d=p.xy-m;col*=1.+1.6*exp(-dot(d,d)*6.)*uE;
  }else if(s==18){ 
    float k=floor(q.w);vec4 g=vec4(h1(k*1.37+.2),h1(k*2.11+5.),h1(k*3.7+9.),h1(k*.91+2.));float X=(g.x-.5)*(uMini>.5?2.6:6.4),Z=1.1-g.y*3.4;float fl=-1.22*(4.2-Z)/4.2;float H=.45+1.15*g.z*g.z;
    if(c.a>.6){float u=p.x;vec2 sw=(N(vec3(X*.4+t*.09,u*.5-t*.12,Z*.4)).xy-.5)*.75+vec2(sin(t*.7+g.w*30.+u*3.)*.05,0.);vec3 b=vec3(X,fl,Z);vec2 to=clamp(m-vec2(X,fl+H*.6),-1.,1.)*.30*uE*exp(-abs(m.x-X)*.9);p=b+vec3((sw.x+to.x)*pow(u,1.6)+p.y,u*H*(1.+to.y*.35),sw.y*pow(u,1.6)+p.z);vec2 d=p.xy-m;col*=.75+.5*sin(t*.8+u*9.-g.w*20.)*u+1.8*exp(-dot(d,d)*3.)*uE;z=.9;}
    else if(c.a>.2){float f=fract(h.y+t*(.045+.05*h.z));float r=.012+.020*h.w*f;float a=p.x;vec3 b=vec3(X+.10*sin(t*1.7+h.x*30.+f*9.),fl+H+f*3.2,Z);p=b+vec3(cos(a)*r,sin(a)*r,0.);col*=smoothstep(0.,.05,f)*smoothstep(1.,.8,f)*1.2;vec2 d=b.xy-m;col*=1.+2.*exp(-dot(d,d)*4.)*uE;z=.65;}
    else{p.y=-1.22*(4.2-p.z)/4.2-.03+p.y*.55;col*=.8;}
  }else if(s==19){ 
    float hd=.62;vec2 dir=vec2(cos(hd),sin(hd));float ph=t*1.5;float LN=2.15;vec2 g;float hgt=0.;float su=.05*sin(ph*2.);
    #define BD(S) ((.085*sin((S)*6.6-ph)*(.30+(S)*1.15))+pow(max(0.,1.-(S)*3.2),1.6)*tn)
    vec2 mg=vec2(m.x,m.y/.80);vec2 hdp=dir*(LN*.46);float tn=clamp(dot(mg-hdp,vec2(-dir.y,dir.x)),-.8,.8)*.30*uE;
    if(c.a>.9){float S=p.x;g=vec2((.46-S)*LN+su,p.y*1.45+BD(S));hgt=p.z*1.45;}
    else if(c.a>.6){float at=abs(q.w),sd=sign(q.w);float sg=sin(ph+(at>.45?3.14:0.)+(sd>0.?0.:3.14));float an=sg*.50*sd;vec2 l=vec2(p.x-.02,p.y)*1.65;l=R(-an)*l;float S=at;g=vec2((.46-S)*LN+su+l.x,l.y+sd*.14+BD(S));hgt=.02+max(0.,-sg)*.05;}
    if(c.a>.6){vec2 w=dir*g.x+vec2(-dir.y,dir.x)*g.y;p=vec3(w.x,w.y*.80+hgt*.62,.0+hgt*.8-w.y*.55);vec2 d=p.xy-m;float l0=exp(-dot(d,d)*3.2)*uE;col*=.95+1.7*l0;z=.72;float wet=smoothstep(.15,-.75,g.x);col=mix(col,col*vec3(.45,.85,1.05),wet*.75);}
    else{vec2 w=p.xy;float sh=dot(w,dir)+.42+.10*sin(t*.5)+.12*(N(vec3(w*.7,t*.05)).x-.5);if(c.a>.2){float a=N(vec3(w*1.4,t*.12)).y;float cr=exp(-abs(a-.5)*26.);float rp=length(w-dir*(-.75));cr+=.7*pow(.5+.5*sin(rp*17.-t*3.),6.)*exp(-rp*1.6);col*=cr*smoothstep(.02,-.10,sh)*1.1;col+=vec3(.55,.62,.62)*exp(-pow((sh)*16.,2.))*.42*h.x;z=.8;}
      else{col*=smoothstep(-.02,.15,sh)*(.7+.5*h.y);z=.65;}p=vec3(w.x,w.y*.80,-w.y*.55-.02);vec2 d=p.xy-m;col*=1.+1.6*exp(-dot(d,d)*3.)*uE;}
  }else if(s==20){ 
    vec3 I=normalize(vec3(.40,.34,.85));float e=gSt-1.62,th=max(0.,e)*.30;float hit=step(0.,e);
    if(c.a>.8){float an=acos(clamp(dot(normalize(p),I),-1.,1.));float nn=N(vec3(p*2.4+3.)).x;float fr=exp(-pow((an-th)*9.,2.))*hit*exp(-th*.55);float bu=hit*smoothstep(th,th*.2,an)*exp(-an*1.5)*(.35+1.1*smoothstep(.42,.7,nn));col=col*(1.-.75*hit*smoothstep(th+.1,th-.3,an))+vec3(1.,.42,.12)*(fr*.95+bu*.55)+vec3(1.,.85,.6)*hit*exp(-an*an*60.)*1.2;p*=1.+fr*.035;}
    else{float f=c.a>.3?fract(h.y+max(0.,e)*(.10+.08*h.z)):0.;
      if(c.a>.3&&e>0.&&e>h.y*2.2){float a=q.x,rg=q.y;vec3 U=normalize(cross(I,vec3(0.,1.,.1))),V=cross(I,U);vec3 T=U*cos(a)+V*sin(a);float an=rg*f;float ht=q.z*4.*f*(1.-f)*(1.+rg*.3);p=(I*cos(an)+T*sin(an))*(1.005+ht);col*=(1.-f*.72)*(.5+.9*h.w)*exp(-max(0.,e-14.)*.05);z=.8;}
      else if(e<0.){vec3 w=I*(1.02+(-e)*1.55)+vec3(-.5,.75,.1)*(-e)*.8;vec3 bk=normalize(I*1.55+vec3(-.4,.6,.08));p=w+bk*q.w*(c.a>.3?0.:.62)+q.xyz*step(c.a,.3);col*=c.a>.3?0.:1.8;z=.9;}
      else{col*=0.;p=I;}}
    p.xz=R(.05*sin(t*.2)+uGx)*p.xz;float f2=smoothstep(-.05,.18,p.z);col*=c.a>.8?f2:mix(step(1.0,length(p.xy)),1.,f2);vec2 d=p.xy-m;col*=1.+1.6*exp(-dot(d,d)*7.)*uE;
  }else if(s==21){ 
    float zz=p.z,go=t*.62;if(c.a>.8){float k=q.w,tr=mod(k,2.),z0=.95-floor(k*.5)*.56-tr*.18,zn=mod(z0+go+4.61,6.16)-4.61;zz+=zn-z0;float gy=-.98+(1.-zz)*.27,ah=zn+3.30+.10*tr,on=smoothstep(0.,.10,ah),st=exp(-max(0.,ah)*2.1)*on;p=vec3(p.x+(1.-on)*.0,gy+p.y*on+st*.05*h.x*h.x*(1.-smoothstep(0.,.5,ah)),zz);col*=on*(1.+3.2*st)*exp(min(zz,.4)*.20);z=.62*(1.+.5*st);}
    else if(c.a>.3){zz=mod(zz+go+5.35,6.6)-5.35;float gy=-.98+(1.-zz)*.27;p=vec3(p.x,gy+p.y,zz);col*=exp(min(zz,.4)*.12)*1.2*smoothstep(-5.35,-4.4,zz);z=.6;}else{p=vec3(p.x+.2*sin(t*.3+h.x*9.),mod(p.y-t*.07*(.6+h.y),3.4)-1.5,p.z);z=.7;}
    vec2 d=p.xy-m;float w=exp(-dot(d,d)*3.2)*uE;col*=1.+2.2*w;
  }}
uniform sampler2D uO;uniform float uSim;
vec3 at(int id,float x,out vec3 col,out float z,out float kk){
  ivec2 tc=ivec2(id&511,id>>9);float f=float(id);vec4 h=hh(f);
  vec4 qa=texelFetch(uPA,tc,0),ca=texelFetch(uCA,tc,0),qb=texelFetch(uPB,tc,0),cb=texelFetch(uCB,tc,0);
  float D=h.x*.34;float k=clamp((x-D)/.66,0.,1.);k=k*k*(3.-2.*k);float fk=0.;if(uHer>0.){k=herK(h);if(k>.001){fk=faceK(h);if(fk>0.){qb=mix(qb,texelFetch(uPC,tc,0),fk);cb=mix(cb,texelFetch(uCC,tc,0),fk);}fk=4.*fk*(1.-fk);}}kk=k;vec3 a=vec3(0.),b=vec3(0.),c1=vec3(0.),c2=vec3(0.);float z1=1.,z2=1.;
  gSt=uSt.x;if(k<.999)place(uSA,tc,qa,ca,h,a,c1,z1);gSt=uSt.y;if(k>.001)place(uSB,tc,qb,cb,h,b,c2,z2);
  if(uHer>0.){b*=.80;b.y+=.02;if(fk>0.){b.xy=R(fk*(.10+.55*h.x)*(h.y<.5?-1.:1.)*.5)*b.xy;b*=1.+fk*(h.x-.25)*.16;b.z+=fk*(h.y-.5)*.5;c2*=1.+fk*1.1*h.w;}float w=length(b.xy);b.xy=R(.10*sin(uT*.7-w*4.))*b.xy;c2*=uVw.y>1.6?.60:1.15;c1*=mix(1.,.30,uHer);if(uVw.y>1.6){z2*=.66;b*=1.06;}}float L=uHer>0.?0.:2.7;float za=exp(-uDir*L*x),zb=exp(uDir*L*(1.-x));a*=za;b*=zb;
  float g=4.*k*(1.-k)*(uHer>0.?.4:1.);vec3 p=mix(a,b,k);col=mix(c1,c2,k);z=mix(z1,z2,k);
  float r=length(p.xy);p.xy=R(g*1.5*exp(-r*.35)*uDir)*p.xy;p+=(N(p*.8+vec3(0.,uT*.2,h.y*2.)).xyz-.5)*g*.7;col*=1.+g*.5;{float mxc=max(col.r,max(col.g,col.b));col*=1.+g*.5*clamp(.55/(mxc+.02)-1.,0.,9.);col=mix(col,(col*1.25+vec3(.05,.04,.035))*pow(h.y,5.)*5.5,min(1.,g*1.15));}
  if(uSim>.002){vec4 of=texelFetch(uO,tc,0)*uSim;p+=of.xyz*(1.-g);col*=1.+of.w*(1.-g);}
  if(uPm.x>.002&&uMini<.5){float e=uPm.x,rr=length(p.xy);int m=int(uPm.y+.5);if(m==1){p*=1.+e*(.45+1.5*h.y*h.y);}else if(m==2){float s_=mix(1.,.30+.05*sin(uT*3.),min(1.,e*.75));p.xy=R(e*1.6*(1.-min(rr,1.4)/1.4))*p.xy*s_;p.z*=s_;col*=1.+.9*e;}else if(m==3){p.xy=R(e*2.6*exp(-rr*.55)*(1.+.25*sin(uT*.5)))*p.xy;p.xz=R(e*1.1*p.y)*p.xz;}
    else if(m==4){vec3 q_=N(p*.55+vec3(0.,uT*.05,h.y*.35)).xyz-.5;p+=q_*e*3.4+(vec3(h.x,h.y,h.w)-.5)*e*.35;}else if(m==5){float n_=6.,y_=(floor(p.y*n_)+.5)/n_;float k_=min(1.,e);p.x+=e*.42*sin(y_*9.+uT*.7);p.y=mix(p.y,y_+(p.y-y_)*.12,k_)*(1.+.25*e);p.z+=e*.5*sin(y_*5.-uT*.5);}
    else{float i_=floor(h.w*5.)-2.,a_=abs(i_);p.xy*=1.-.10*a_*min(1.,e);p.x+=i_*e*.62;p.z-=a_*e*.55;p.xy+=.05*e*a_*vec2(sin(uT*1.1+i_),cos(uT*.9+i_*2.));col*=mix(1.,a_<.5?1.6:1.25/(1.+.45*a_),min(1.,e));}}
  if(uEl.y>.002){vec3 Lp=vec3(1.5*cos(uT*.23+1.),.75*sin(uT*.31)+.25,.9)-p;float lu=dot(col,vec3(.36,.46,.18));col=mix(col,uEt*lu*2.1,min(.95,uEl.y*.80))*(1.+uEl.y*1.9*exp(-dot(Lp,Lp)*.9));}
  if(uEl.z>.002&&h.z<.10+.12*uEl.z&&uMini<.5){float on=smoothstep(h.x*.8,h.x*.8+.2,uEl.z);vec4 e=fract(vec4(h.w*17.3+h.x*3.1,h.y*23.7+h.x,h.x*31.3+h.y*5.,h.w*41.9+h.y*3.));vec3 vb=vec3(min(uVw.x,3.)*2.3,uVw.y*2.3,4.4);vec3 o=(e.xyz-.5)*vb;float sp=uEk.w*(.6+.8*e.w),tw=1.;int m=int(uEk.z+.5);
    if(m==1){o.y=mod(o.y-uT*sp,vb.y)-vb.y*.5;o.x+=.10*sin(uT*.8+e.w*40.)*min(1.,.5/sp);}else if(m==2){o.y=mod(o.y+uT*sp,vb.y)-vb.y*.5;o.x+=.12*sin(uT*1.3+e.w*40.+o.y*2.);}
    else if(m==3){o+=.24*vec3(sin(uT*.6*sp+e.w*40.),cos(uT*.5*sp+e.x*40.),sin(uT*.4*sp+e.y*30.));tw=.18+1.7*pow(max(0.,sin(uT*(.9+e.w)+e.x*50.)),5.);}
    else if(m==4){float f=fract(e.w+uT*.09*uEk.w);o=normalize(e.xyz-.5+1e-3)*(.22+f*3.6);tw=smoothstep(0.,.08,f)*(1.-f)*1.7;}
    else{float a=e.w*TAU+uT*(.12+.22*e.x)*uEk.w,r=1.10+.55*e.y*e.y;o=vec3(cos(a)*r,0.,sin(a)*r);o.xy=R(e.x*6.)*o.xy;o.yz=R(e.z*6.)*o.yz;tw=step(.60,h.y)*1.5*(o.z<0.&&length(o.xy)<1.03?0.:1.);}
    if(m<4)o.z-=.4;p=mix(p,o,on);col=mix(col,uEc*tw*(.35+.9*e.w*e.w),on);z=mix(z,m==3?1.35:1.05,on);gE=on;}
  if(uIn<1.){float q=clamp((uIn*1.5-h.y*.5),0.,1.);q=q*q*(3.-2.*q);float an=(1.-q)*(3.+h.z*3.);vec3 o=vec3(h.x-.5,h.w-.5,h.z-.5)*vec3(9.,9.,6.);p=mix(o,p,q);p.xy=R(an)*p.xy;col*=smoothstep(0.,.35,uIn)*mix(.4,1.,q);}
  return p;}
`;
  const PVS =
    HD +
    PLACE +
    `
uniform vec4 uVp;uniform vec2 uPl,uSh;vec3 view(vec3 p){p.xy+=p.z*uPl;return vec3((p.xy-uVp.xy)*uVp.z,p.z*uVp.w);}
uniform float uH,uPx,uLn,uGa,uOc,uMS,uTh,uFz,uBt,uBk;uniform vec4 uFo;uniform vec3 uMO;uniform mat3 uCm;uniform float uGb;uniform vec4 uDu;uniform vec3 uDv;uniform int uStr;out vec3 vC;out float vS;
vec3 rush(vec3 p,inout vec3 c){float w=4.2-p.z;p.xy=R(uBk)*p.xy;if(uFo.w>0.){c*=mix(1.,smoothstep(19.,8.,w)*smoothstep(.35,1.5,w),uFo.w);}
  if(uBt>.001&&w>.1){float b=uBt*.62,ct=w/length(vec3(p.xy,w)),gm=1./sqrt(1.-b*b);p.xy*=mix(1.,1.18,uBt)*ct/(gm*(ct+b))*(1.+b);float lu=dot(c,vec3(.36,.44,.20));float ed=length(p.xy)*4.2/w;c=mix(c,mix(vec3(.62,.80,1.5),vec3(1.5,.46,.20),smoothstep(.15,1.9,ed))*lu*1.5,uBt*.72);}return p;}
void main(){vec3 c;float z,k;
  if(uDu.w>0.){float i=float(gl_VertexID>>1),e=float(gl_VertexID&1);vec3 h=vec3(h1(i*.1371+.1),h1(i*.3113+2.),h1(i*.5331+5.)),B=vec3(15.,11.,26.);vec3 q=(fract(h-uDu.xyz/B)-.5)*B;q=uCm*q;vec3 dv=uCm*uDv;if(q.z>-.3){gl_Position=vec4(2.,2.,2.,1.);return;}q+=dv*e*(dv.z>0.?min(1.,(-.3-q.z)/dv.z):1.);q.xy=R(uBk)*q.xy;float w=-q.z;
    gl_Position=vec4(q.xy*4.2/uVw,0.,w);vC=mix(vec3(.55,.66,1.),vec3(1.,.78,.55),h1(i*.77))*uDu.w*smoothstep(12.5,6.,w)*smoothstep(.25,1.4,w)*(.25+h.x)*(1.-e*.9);vS=0.;return;}
  if(uLn>.5){int id=(gl_VertexID>>1)*3;float e=float(gl_VertexID&1);vec3 p=at(id,uX,c,z,k);
    vec3 c2;float z2,k2;vec3 q=at(id,clamp(uX-uVl,0.,1.),c2,z2,k2);float g=4.*k*(1.-k)+.25*step(.001,uX)*step(uX,.999);p=view(mix(p,q,e));float w=4.2-p.z;
    if(w<.15){gl_Position=vec4(2.,2.,2.,1.);return;}gl_Position=vec4((p.xy*4.2+uSh*w)/uVw,0.,w);vC=c*uGa*.30*(1.-e)*min(1.,abs(uVl)*22.)*min(1.,g*1.4);vS=0.;return;}
  bool fz=uFz!=0.;int id=fz?(gl_VertexID>>1)*uStr:gl_VertexID*uStr;vec3 p=at(id,uX,c,z,k);
  if(fz){float e=float(gl_VertexID&1);p+=uFo.xyz;p.z=min(p.z,3.95);p.z-=e*uFz*(.5+h1(float(id)*.37));p=rush(view(p),c);float w=max(.2,4.2-p.z);gl_Position=vec4((p.xy*4.2+uSh*w)/uVw,0.,w);vC=c*uGa*.55*(1.-e*.92);vS=0.;return;}
  if(uMini>.5){p*=uSA==17?.74:uSA==2||uSA==5?.55:uSA==10||uSA==1||uSA==3||uSA==18||uSA==21?.78:uSA==20?1.05:1.;c*=smoothstep(1.30,1.08,length(p))*(uSA==11||uSA==10?2.6:uSA==5||uSA==2?1.5:1.);}if(uTh>0.){bool kp=id%5==0;c*=kp?1.+uTh*1.7:1.-uTh;z*=kp?1.+.22*uTh:1.;}if(uGb>0.){c*=smoothstep(uGb*1.06,uGb*.86,length(p));p=uCm*p;}if(uFo.w>0.)p+=uFo.xyz;p=rush(view(p*uMS+uMO),c);float w=4.2-p.z;if(w<.15){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;return;}
  if(uOc>.5){ivec2 tc=ivec2(id&511,id>>9);float fa=texelFetch(uCA,tc,0).a,fb=texelFetch(uCB,tc,0).a;float o=(uSA==11&&fa>.5||uSA==10&&fa<.5||uSA==19&&fa>.6?1.-k:0.)+(uSB==11&&fb>.5||uSB==10&&fb<.5||uSB==19&&fb>.6?k:0.);o*=1.-gE;bool tr=uSA==10&&k<.5||uSB==10&&k>=.5;if(o<.02){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;return;}gl_Position=vec4((p.xy*4.2+uSh*w)/uVw,0.,w);vC=vec3(o*o*(tr?.75:.92));gl_PointSize=vS=uVp.z*uMS*uPx*(tr?2.6:uSA==11&&uSB==11||uSA==11&&k<.5||uSB==11&&k>=.5?5.6:4.5)*(uPm.y>5.5?1.+1.1*min(1.,uPm.x):1.)*sqrt(293./float(textureSize(uCA,0).y))*(uVw.y>1.6?.40:1.)*4.2/w*(1.+1.1*uTh);return;}
  gl_Position=vec4((p.xy*4.2+uSh*w)/uVw,0.,w);float s=uPx*z*4.2/w*uMS*pow(uVp.z,.8);float al=1.;if(s<1.2){al=s*s/1.44;s=1.2;}float mx=uH*.022;if(s>mx){al*=mx*mx/(s*s);s=mx;}
  al*=smoothstep(.15,1.2,w);vC=c*al*uGa;vS=s;gl_PointSize=s;}`;
  const SIM =
    HD +
    PLACE +
    `uniform sampler2D uVs;uniform float uDt;uniform vec2 uMV;uniform vec4 uPu[4],uSw;layout(location=0)out vec4 O1;layout(location=1)out vec4 O2;
void main(){ivec2 tc=ivec2(gl_FragCoord.xy);float f=float(tc.x+tc.y*512);vec4 h=hh(f);float hk=uHer>0.?herK(h):0.,uXs=uHer>0.?0.:uX;bool b=uHer>0.?hk>.5:uX>=.5;int s=b?uSB:uSA;gSt=b?uSt.y:uSt.x;vec4 q=b?texelFetch(uPB,tc,0):texelFetch(uPA,tc,0),c=b?texelFetch(uCB,tc,0):texelFetch(uCA,tc,0);if(uHer>0.&&b){float fk=faceK(h);q=mix(q,texelFetch(uPC,tc,0),fk);c=mix(c,texelFetch(uCC,tc,0),fk);}vec4 o=texelFetch(uO,tc,0),v=texelFetch(uVs,tc,0);
  vec3 p,co;float z;place(s,tc,q,c,h,p,co,z);if(uHer>0.&&b)p*=.8;bool grp=gG>=0.;vec3 a=(grp?gA:p)+o.xyz;vec4 g=grp?vec4(h1(gG*1.31+.7),h1(gG*2.77+1.1),h1(gG*3.91+4.),h1(gG*.63+8.)):h;
  vec2 d=a.xy-uM.xy;float r2=dot(d,d)+a.z*a.z*.35,r=sqrt(r2+1e-4);vec2 n=d/r,tn=vec2(-n.y,n.x);float sp=length(uMV);vec3 F=vec3(0.);float K=14.,D=3.6,ht=0.,E=uE;
  if(s==4){F.xy=-n*(.9/(r2+.10))*E+tn*.5*exp(-r2*3.)*E+uMV*exp(-r2*5.)*.8;K=5.;D=2.;}
  else if(s==5){K=26.;D=1.5;F.xy=n*exp(-r2*9.)*3.*E;}
  else if(s==2){F.xy=d*(.95-1.5*exp(-r2*5.))*E*2.2+uMV*exp(-r2*1.6)*.9;K=6.;D=3.2;}
  else if(s==6){F.xy=-n*(.50/(r2+.05))*exp(-r2*2.4)*E+uMV*exp(-r2*8.)*.8;K=3.4;D=1.2;}
  else if(s==17){F.xy=n*(.60/(r2+.07))*exp(-r2*1.3)*E+uMV*exp(-r2*5.)*1.6;K=4.;D=2.;}
  else if(s==7){F.xy=(-n*.75/(r2+.05)+tn*1.9*exp(-r2*4.))*E+uMV*exp(-r2*6.)*1.2;if(c.a>.5)F*=.25;K=4.;D=1.8;}
  else if(s==14){float he=(.35*E+min(sp,4.)*.9)*exp(-r2*2.2);F=(vec3(h1(g.x*9.+floor(uT*7.+g.y*7.)),h1(g.y*9.+floor(uT*6.+g.z*7.)),h1(g.z*9.+floor(uT*8.+g.x*7.)))-.5)*he*26.;F.xy+=uMV*exp(-r2*3.)*.9;F.y+=he*1.4;K=2.2;D=2.6;ht=he*.5;}
  else if(s==15){float L=gG>=100.?gG-100.:floor(gG/3.+.01);float ch=(L<.5||abs(L-2.)<.5)?-1.:1.;F.xy=n*ch*(.75/(r2+.22))*E+uMV*exp(-r2*4.)*.5;K=7.;D=2.4;ht=sp*exp(-r2*5.)*.35;}
  else if(s==16){float fr=c.a>.5?1.:.0;F.xy=-n*r*exp(-r2*1.4)*(3.+5.*fr)*E+uMV*exp(-r2*3.)*(1.4+fr);K=9.;D=1.7;}
  else if(s==8){F.xy=n*exp(-r2*8.)*6.*E+uMV*exp(-r2*5.)*1.5;K=38.;D=2.2;}
  else if(s==9){vec4 w=N(vec3(a.xy*1.3,uT*.15));F.xy=uMV*exp(-r2*1.8)*2.4+tn*sp*exp(-r2*3.)*1.6+(w.xy-.5)*sp*exp(-r2*1.2)*5.;F.y+=.15*sp*exp(-r2*2.);K=9.;D=2.8;bool bo=c.a<.5&&h.w<.93;if(bo){F*=.45;K=22.;D=3.5;}
   if(uSw.z>.003){vec2 e=a.xy-uSw.xy;float q2=dot(e,e),e1=sqrt(q2)+.02,w1=uSw.z*exp(-q2*1.5);F.xy+=(vec2(-e.y,e.x)*6.5-e*2.4)/(e1+.12)*w1*(bo?.8:1.);K*=1.-(bo?.35:.86)*w1;D=mix(D,1.7,w1*(bo?.2:.8));ht+=w1*(bo?.05:.22);}}
  else if(s==10){float lf=step(.5,c.a);float wi=exp(-r2*2.2);F.xy=uMV*wi*(lf>.5?3.2:.35)*(.5+h.x)+vec2(uV.x*.12,0.)*lf;ht=0.;if(lf>.5&&h.y>.45&&h.w<.96){if(sp*wi>.9)o.w=min(1.6,o.w+uDt*9.);float lo=smoothstep(.05,.8,o.w);F.y-=2.1*lo;F.x+=sin(uT*(2.+h.x*3.)+h.z*40.)*2.4*lo;K=mix(12.,.12,lo);D=mix(3.4,1.6,lo);}else{K=30.;D=5.;}}
  else if(s==11){if(c.a>.5){F=vec3(0.);K=60.;D=12.;}else{F.xy=uMV*exp(-r2*2.5)*(c.a>.2?2.*q.w*q.w:3.2);if(c.a<=.2){F+=(N(a*1.5+uT*.1).xyz-.5)*sp*exp(-r2*1.5)*7.;F.y+=sp*exp(-r2*2.)*.8;K=.8;D=1.3;}else{K=22.;D=2.2;}}}
  else if(s==12){float br=exp(-r2*15.);if(sp*br>.9)o.w=min(1.3,o.w+uDt*7.*h.x);float lo=smoothstep(.05,.9,o.w);F.xy=uMV*br*2.6*(.3+h.y)+n*sp*br*1.6;F.z=sp*br*3.*h.z;F+=(N(vec3(a.xy*2.2,uT*.2)).xyz-.5)*3.*lo;K=mix(18.,.5,lo);D=mix(6.,1.7,lo);}
  else if(s==13){float f2=step(0.,p.z);F=normalize(p)*(E*1.2+sp*2.6)*exp(-r2*16.)*2.2*f2*(c.a>.5?1.:.2)*h.y;K=16.;D=3.;ht=sp*exp(-r2*10.)*1.2*f2;}
  else if(s==0){float lo=smoothstep(.90,.99,h.y);F.xy=-n*exp(-r2*1.6)*lo*(3.+9.*h.z)*E*smoothstep(.02,.3,r)+(vec2(h.x,h.w)-.5)*lo*5.*exp(-r2*2.)*E+uMV*exp(-r2*8.)*(.12+2.*lo);F.z=lo*4.*h.x*exp(-r2*3.)*E;ht=lo*exp(-r2*3.)*E*1.1;K=mix(60.,5.,lo);D=mix(8.,2.,lo);}
  else if(s==1){F.xy=uMV*exp(-r2*7.)*3.4-n*exp(-r2*7.)*1.6*E;K=c.a>.5?70.:20.;D=1.1;}
  else if(s==3){F.xy=-n*(.50/(r2+.05))*E+uMV*exp(-r2*6.)*1.;if(c.a>.5&&q.w<.01)F*=.35;K=3.4;D=1.2;}
  else if(s==18){if(c.a>.6){F.xy=(-n*1.2*E*exp(-r2*2.)+uMV*exp(-r2*3.)*1.3)*q.x;K=9.;D=2.2;}else if(c.a>.2){F.xy=n*exp(-r2*5.)*2.*E+uMV*exp(-r2*3.)*1.1;F.y+=sp*exp(-r2*3.)*1.6;K=1.6;D=1.8;}else K=30.;}
  else if(s==19){if(c.a>.6){K=60.;D=12.;}else{F.xy=uMV*exp(-r2*3.5)*(c.a>.2?1.4:.9)+n*sp*exp(-r2*4.)*.5;K=c.a>.2?6.:2.;D=2.6;}}
  else if(s==20){if(c.a>.8){F=normalize(p)*(sp*1.6+E*.5)*exp(-r2*9.)*step(0.,p.z);K=18.;D=2.4;ht=sp*exp(-r2*9.)*.5;}else{F.xy=n*(.4/(r2+.08))*exp(-r2*2.)*E+uMV*exp(-r2*4.)*1.6;K=3.;D=1.6;}}
  else if(s==21){float br=exp(-r2*10.);if(c.a>.3){if(sp*br>1.)o.w=min(1.2,o.w+uDt*6.*h.x);float lo=smoothstep(.05,.9,o.w);F.xy=uMV*br*1.8*(.3+h.y);F.y+=sp*br*1.4*h.z;K=mix(20.,1.2,lo);D=mix(6.,2.,lo);F.y-=br*E*.35;}else{F.xy=uMV*exp(-r2*3.)*2.2;K=1.5;D=1.6;}}
  for(int i=0;i<4;i++){vec4 u=uPu[i];if(u.w<=.001)continue;vec2 e=a.xy-u.xy;float l=length(e)+1e-3;float w=exp(-pow((l-u.z*1.5)*6.5,2.))*u.w*exp(-u.z*1.1);if(s==11&&c.a>.5||s==19&&c.a>.6)w=0.;F.xy+=e/l*w*(s==17?15.:s==5?12.:s==13?.7:s==0?1.4:8.);ht+=w*(s==13?2.2:.7);}
  if(uEl.x>.002&&!(s==11&&c.a>.5||s==19&&c.a>.6)){float e=uEl.x;int m=int(uEk.x+.5);vec4 w=N(vec3(a.xy*.6-vec2(uT*.55,0.),uT*.13));float R1=length(a.xy);vec3 X=vec3(0.);
    if(m==1)X=vec3(5.2*(w.x-.10)+1.6*sin(uT*.8+a.y),(w.y-.5)*6.,(w.z-.5)*3.);else if(m==2)X.xy=vec2(-a.y,a.x)/(R1+.25)*(4.5+3.*sin(uT*.9));else if(m==3)X=(w.xyz-.5)*11.+vec3(0.,1.6,0.);
    else if(m==4)X.xy=(vec2(h1(floor(uT*14.)+g.x*7.),h1(floor(uT*13.)+g.y*9.))-.5)*34.;else if(m==5)X.xy=-a.xy*(5.+2.5*sin(uT*1.3));else X.xy=a.xy/(R1+.05)*13.*pow(.5+.5*sin(uT*2.1-R1*3.4),4.);
    if(s==0)X*=.13;F+=X*e*(K>28.?2.2:1.);K*=mix(1.,s==0?1.:.55,e);ht+=e*(m==4||m==6?length(X)*.03:.0);}
  float tr=4.*uXs*(1.-uXs);K+=tr*30.;D+=tr*9.;F*=1.-tr;float dt=uDt;vec3 ac=F*1.6-o.xyz*K;v.xyz=(v.xyz+ac*dt)*exp(-D*dt);float ml=length(v.xyz);if(ml>5.)v.xyz*=5./ml;o.xyz+=v.xyz*dt;float ol=length(o.xyz);{float mo=s==9?.75+1.1*uSw.z:3.;if(ol>mo)o.xyz*=mo/ol;}
  float gl=min(1.6,ml*.42+ht);bool hold=s==10||s==12||s==21&&c.a>.3;o.w=hold?max(0.,o.w-dt*(s==10?.26:.30)):mix(o.w,gl,1.-exp(-(gl>o.w?14.:2.2)*dt));O1=o;O2=v;}`;
  const PFS =
    HD +
    `in vec3 vC;in float vS;uniform float uLn,uOc;out vec4 O;void main(){if(uOc>.5){vec2 q=gl_PointCoord*2.-1.;O=vec4(0.,0.,0.,vC.x*max(0.,1.-dot(q,q)));return;}float k=1.;if(uLn<.5){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;k=mix(1.-r*.4,exp(-r*3.)*1.5,smoothstep(2.4,7.,vS));}O=vec4(vC*k,1.);}`;
  const BGSRC =
    HD +
    `in vec2 uv;out vec4 O;uniform int uSA,uSB;uniform float uX,uDir,uCell,uIn,uSc,uBorn,uMap,uTilt;uniform vec2 uVw,uSt;uniform vec3 uCt;uniform float uHer;uniform vec4 uJ,uDe,uVp,uFb,uFq,uMk;uniform vec2 uGs;uniform vec3 uEl,uEt;uniform float uBk,uBt;float gSt;
float fb(vec3 p){return N(p).x*.5+N(p*2.03).y*.28+N(p*4.1).z*.14+N(p*8.3).w*.08;}
vec3 irid(float x){return .5+.5*cos(TAU*(x+vec3(0.,.33,.67)));}
float st(vec2 q,float s){vec2 g=q*s,i=floor(g);vec2 f=fract(g)-.5;float h=h1(i.x*1.7+i.y*37.1);vec2 o=(vec2(h1(h*91.),h1(h*57.))-.5)*.7;return step(.86,h)*smoothstep(.10,0.,length(f-o))*h1(h*13.);}
vec3 stars(vec2 q){return vec3(.75,.85,1.)*(st(q,9.)+st(q+3.3,17.)*.7)*.7;}
uniform float uHg;
vec3 hole(vec2 q,float inc,float br,float op){q=R(-.22)*q;vec3 ro=vec3(0.,0.,9.);vec3 rd=normalize(vec3(q*.62,-2.6));float cz=cos(inc),sz=sin(inc);mat3 B=mat3(1.,0.,0.,0.,cz,sz,0.,-sz,cz);ro=B*ro;rd=B*rd;
  vec3 p=ro,v=rd,c=vec3(0.);float S=.62;p/=S;vec3 hv=cross(p,v);float h2=dot(hv,hv);float b=dot(-p,v);p+=v*max(0.,b-9.);float T=1.;bool dead=false;
  for(int i=0;i<90;i++){float r=length(p);if(r<1.02*(1.-uHg)){dead=true;break;}if(r>12.&&dot(p,v)>0.)break;float dt=clamp(.13*(r-.85),.035,.9);vec3 o=p;v+=-1.5*(1.-uHg)*h2*p/pow(max(r,.2),5.)*dt;p+=v*dt;
    if(o.y*p.y<0.){vec3 h=mix(o,p,o.y/(o.y-p.y));float rr=length(h.xz);if(rr>1.9&&rr<8.){float a=atan(h.z,h.x);float w=7./pow(rr,1.5);float m=0.;for(int j=0;j<2;j++){float ph=fract(uT*.05+float(j)*.5);float kk=1.-abs(ph*2.-1.);float an=a+w*(ph-.5)*7.;m+=kk*(N(vec3(rr*1.7,cos(an)*2.2,sin(an)*2.2)).x*.42+N(vec3(rr*5.5,cos(an)*4.,sin(an)*4.)).y*.34+N(vec3(rr*15.,cos(an)*6.,sin(an)*6.)).z*.24);}
      float d=smoothstep(.34,.72,m)*smoothstep(1.9,2.5,rr)*smoothstep(8.,3.,rr);float dop=1.+.6*dot(normalize(vec3(h.z,0.,-h.x)),-normalize(v));vec3 e=mix(vec3(1.,.28,.10),vec3(1.,.88,.72),clamp(pow(2.4/rr,1.5)*dop,0.,1.))*d*pow(2.6/rr,1.7)*pow(dop,2.4)*br;c+=T*e*1.6;T*=exp(-d*1.1);}}}
  if(!dead){vec3 d=normalize(v);vec3 s0=stars(d.xy/(abs(d.z)+.4)*2.*(1.+.5*(1.-op)));c+=T*mix(s0*vec3(1.3,.35,.2),s0,op)*.8*smoothstep(0.,.75,op);}
  return c;}
float su(float a,float b){float h=clamp(.5+.5*(b-a)/.3,0.,1.);return mix(b,a,h)-.3*h*(1.-h);}
#define DE(P) (uDe.z*exp(-dot((P).xy-mp,(P).xy-mp)*7.)+uDe.w*exp(-dot((P).xy-mp,(P).xy-mp)*3.)*sin(length((P).xy-mp)*15.-uT*11.))
vec3 cell(vec2 q){ 
  vec2 mp=R(-(.24+.05*sin(uT*.2)))*uDe.xy;vec3 c=mix(vec3(.004,.022,.030),vec3(.010,.055,.060),fb(vec3(q*.7,uT*.03)));for(int i=0;i<7;i++){float f=float(i);vec2 o=vec2(h1(f+.3)-.5,h1(f+7.7)-.5)*vec2(5.5,4.)+.15*vec2(sin(uT*.13+f),cos(uT*.11+f*2.));float r=.16+.4*h1(f*3.3);float d=length(q-o)-r;c+=vec3(.10,.42,.40)*(exp(-d*d*90.)*.13+.035*smoothstep(.03,-.05,d));}
  q=R(-(.24+.05*sin(uT*.2)))*q;float dv=uCell;vec3 ro=vec3(q*.7,3.),rd=normalize(vec3(q*.10,-1.));float t=1.6;float hit=0.;vec3 p;float s=.46*dv,ra=mix(.86,.69,dv);float mn=9.;
  for(int i=0;i<44;i++){p=ro+rd*t;float w=(N(p*1.4+vec3(0.,uT*.12,0.)).x-.5)*.16+(N(p*3.7-uT*.1).y-.5)*.03+DE(p);float a=length(p-vec3(-s,0.,0.))-ra,b=length(p-vec3(s,0.,0.))-ra;float kk=.30;float h=clamp(.5+.5*(b-a)/kk,0.,1.);float d=mix(b,a,h)-kk*h*(1.-h)+w;mn=min(mn,d);if(d<.004){hit=1.;break;}t+=d*.72;if(t>5.)break;}
  if(hit>.5){vec2 e=vec2(.012,0.);
    #define D(P) (su(length((P)-vec3(-s,0.,0.)),length((P)-vec3(s,0.,0.)))-ra+(N((P)*1.4+vec3(0.,uT*.12,0.)).x-.5)*.16+(N((P)*3.7-uT*.1).y-.5)*.03+DE(P))
    vec3 n=normalize(vec3(D(p+e.xyy)-D(p-e.xyy),D(p+e.yxy)-D(p-e.yxy),D(p+e.yyx)-D(p-e.yyx)));float nv=max(0.,n.z);float f=pow(1.-nv,2.6);
    vec3 in_=mix(vec3(.02,.16,.15),vec3(.16,.07,.20),fb(p*1.3+n*.5+uT*.03));c=c*.5+in_*(.35+.5*nv);c+=irid(f*1.1+n.y*.35+uT*.03)*f*1.05;c+=vec3(.85,1.,.95)*pow(max(0.,dot(n,normalize(vec3(-.5,.75,.55)))),42.)*1.5;c+=vec3(1.,.6,.45)*pow(max(0.,dot(n,normalize(vec3(.6,-.6,.35)))),14.)*.35;
    vec2 d=p.xy-R(-(.24))*uM.xy;c+=vec3(1.,.72,.42)*exp(-dot(d,d)*7.)*uE*(.12+f*.7);}
  else c+=vec3(.25,.75,.70)*exp(-mn*9.)*.22;
  return c;}
uniform sampler2D uArt;uniform vec4 uSw;
vec3 eddy(vec2 e,float w,float an){float r=length(e)+1e-3,lr=log(r+.02),b=atan(e.y,e.x)+lr*1.9-an;vec2 u=vec2(cos(b),sin(b));vec4 n1=N(vec3(u*.75,lr*.55+an*.10)),n2=N(vec3(u*1.9+n1.xy*.35,lr*1.1+an*.17+3.)),n3=N(vec3(u*4.2+n2.xy*.4,lr*1.7+an*.23+7.));
 float f=exp(-abs(n1.x-.5)*30.)*.55+exp(-abs(n2.y-.5)*24.)*.45+exp(-abs(n3.z-.5)*16.)*.22+.22*smoothstep(.4,.8,n2.x);float en=smoothstep(.02,.20,r)*exp(-r*r*1.35);return(mix(vec3(.10,.55,.72),vec3(.70,1.,.96),smoothstep(.7,.05,r))*f*en*.62+vec3(.20,.80,.90)*exp(-pow((r-.085)*26.,2.))*.35)*w;}
vec3 bg(int s,vec2 q){float t=uT,l=length(q);vec2 m=uM.xy;vec3 c=vec3(0.);
  if(s==0){c=vec3(.020,.022,.060)*exp(-l*l*.35)+vec3(.10,.035,.045)*exp(-dot(q-vec2(1.3,.1),q-vec2(1.3,.1))*.8)*.6+vec3(.02,.05,.13)*exp(-dot(q+vec2(1.3,-.2),q+vec2(1.3,-.2))*.8)*.7;c*=.6+.8*fb(vec3(q*.6,t*.03));}
  else if(s==1){float n=fb(vec3(q*.55+vec2(t*.01,0.),1.));c=vec3(.035,.055,.16)*smoothstep(.42,.8,n)*1.4+vec3(.16,.05,.10)*smoothstep(.55,.85,fb(vec3(q*.7,5.)))*.8+stars(q);}
  else if(s==2){for(int i=0;i<3;i++){float f=float(i);vec2 g=R(f*1.9+t*.004*(f-1.))*(q-m*.06*(2.-f)*uE)*(1.15+f*.75)+f*7.3;vec4 a=N(vec3(g,f*3.1+t*.012));vec4 b=N(vec3(g*2.+a.xy*1.6,f*5.+t*.02));a+=(N(vec3(g*4.3,9.+f))-.5)*.22;float v=abs(a.x-.5)*1.5+abs(b.y-.5)*.55;float li=exp(-v*30.)+.10*exp(-v*9.);float nd=exp(-(abs(a.x-.5)+abs(a.y-.5)+abs(b.y-.5)*.4)*24.);c+=(mix(vec3(.20,.12,.62),vec3(.55,.28,.62),b.x)*li*.75+vec3(1.,.66,.36)*nd*1.5)/(1.+f*.75);}c*=(.30+.9*exp(-dot(q-m,q-m)*.9)*uE+.55*exp(-l*l*.25))*.8;}
  else if(s==3){c=hole(q*1.25,.30,.38,exp(-gSt*.35));vec2 d=R(-.22)*q-vec2(1.08,.09);c+=vec3(1.,.20,.07)*(.020/(dot(d,d)+.012))*.35;}
  else if(s==4){float r=length(q);if(uBorn>.01){c=hole(q*.92,.95,1.25,1.);c+=vec3(.5,.35,.8)*exp(-pow((r-.62)*5.,2.))*.05*(1.-.75*uHg);c*=uBorn*mix(1.,.80*smoothstep(.58,1.05,length(q*vec2(1.05,.84))),uHer);}
    if(uBorn<1.){float br=1.+.10*sin(t*1.7)+.05*sin(t*4.1);vec2 e=q;float a=atan(e.y,e.x);float ra=N(vec3(cos(a)*3.,sin(a)*3.,t*.12)).x;c+=(1.-uBorn)*br*(vec3(1.,.93,.82)*.00052/(r*r+.00016)+vec3(1.,.62,.34)*exp(-r*7.)*.11*(.6+.9*ra)+vec3(.30,.26,.62)*exp(-r*2.0)*.030);}}
  else if(s==5){vec2 d=q-m;float ld=length(d);float w=exp(-ld*1.6)*uE*sin(ld*16.-t*6.);float cu=0.;for(int i=0;i<3;i++){float f=float(i);vec2 g=q*(1.0+f*.9)*(1.-.10*sin(l*4.-t*.8))+f*5.1+w*.25;vec4 e1=N(vec3(g*.9,f*2.7+t*.13));vec2 g2=g+(e1.xy-.5)*2.6;float a1=N(vec3(g2*1.5,4.+f+t*.10)).z,a2=N(vec3(g2*3.1,t*.16-f)).w;cu+=(exp(-abs(a1-.5)*34.)*1.0+exp(-abs(a2-.5)*26.)*.42)/(1.+f*.5);}float rg=.5+.5*sin(l*8.-t*1.9);vec3 base=mix(vec3(1.,.80,.52),vec3(.62,.13,.05),smoothstep(0.,1.9,l));c=base*(.05+.26*exp(-l*l*.9))+mix(vec3(1.,.90,.74),vec3(1.,.42,.16),smoothstep(.2,2.0,l))*min(cu,2.2)*.62*(.55+.6*rg)*exp(-l*l*.14)+vec3(1.,.95,.86)*exp(-l*l*6.)*.6;}
  else if(s==6){vec2 g=R(-.30)*q;g.y/=.58;float r=length(g);c=vec3(1.,.74,.45)*exp(-r*r*16.)*.75+vec3(.20,.13,.26)*exp(-r*r*1.5)*.32+stars(q*.8);c+=vec3(.04,.05,.13)*smoothstep(.45,.8,fb(vec3(g*1.2,t*.01)))*exp(-r*r*.7);}
  else if(s==7){float r=l/.235;if(r<1.){float zz=sqrt(1.-r*r);vec3 n=vec3(q/.235,zz);n.xz=R(t*.10)*n.xz;float f=fb(n*2.2+t*.05),g=fb(n*6.+vec3(t*.1));c=mix(vec3(1.,.36,.08),vec3(1.,.92,.70),smoothstep(.35,.62,f*.6+g*.4))*(1.05-.5*pow(1.-zz,2.))*1.35;}
    float a=atan(q.y,q.x);float ray=fb(vec3(cos(a)*3.,sin(a)*3.,t*.08-l*.6));c+=vec3(1.,.50,.20)*(.024/(l*l+.03))*(.5+.9*ray)*smoothstep(.90,1.05,r+.02);vec2 g=R(.16)*q;g.y/=.42;float d=length(g);c+=vec3(.42,.20,.12)*exp(-pow((d-1.)*1.5,2.))*.10*(.4+fb(vec3(g*2.,t*.03)))+stars(q)*.7;}
  else if(s==8)c=cell(q);
  else if(s==9){vec2 e_=q-uSw.xy;float w_=uSw.z,r_=length(e_);if(w_>.003)q=uSw.xy+R(-w_*2.2*exp(-r_*r_*2.))*e_;float y=q.y*.33+.5;c=mix(vec3(.0006,.0035,.011),vec3(.006,.060,.100),smoothstep(.05,1.15,y)*smoothstep(.05,1.15,y));vec4 sw=N(vec3(q*.45,t*.035));float a=(q.x*.55+(q.y-2.4)*.12+(sw.x-.5)*.10)/(1.+.35*(2.4-q.y));float ry=N(vec3(a*5.,t*.08,1.)).x*N(vec3(a*13.,t*.12,4.)).y;c+=vec3(.08,.40,.52)*smoothstep(.17,.50,ry)*pow(clamp(y-.12,0.,1.1),2.6)*.75;
   c+=vec3(.010,.030,.060)*pow(smoothstep(.42,.80,sw.y*.6+N(vec3(q*1.1+sw.zw,t*.05)).z*.4),2.)*(1.2-y);vec2 d=q-m;float w=exp(-dot(d,d)*2.2)*uE;c+=vec3(.03,.24,.26)*w*(.10+.55*smoothstep(.45,.75,N(vec3(q*2.6+sw.xy*2.,t*.22)).x));c+=vec3(.05,.26,.34)*exp(-dot(q-uJ.xy,q-uJ.xy)*2.2)*.20;if(w_>.003){c*=1.-.82*w_*exp(-r_*r_*42.)-.25*w_*exp(-r_*r_*2.);c+=eddy(e_,w_,uSw.w);}}
  else if(s==10){float y=q.y*.33+.5;vec2 su=vec2(.75,.95);vec2 d=q-su;float r=length(d);float a=atan(d.y,d.x);float sh=N(vec3(cos(a)*5.,sin(a)*5.,t*.03)).x*.6+N(vec3(cos(a)*13.,sin(a)*13.,t*.05)).y*.4;c=mix(vec3(.005,.018,.016),vec3(.050,.088,.048),smoothstep(-.2,1.1,y));c+=vec3(1.,.80,.40)*(exp(-r*.95)*.17*smoothstep(.36,.70,sh)+.022/(r*r+.05));float ms=fb(vec3(q.x*.7+t*.02,q.y*1.5,t*.02));c+=vec3(.15,.19,.10)*ms*exp(-pow((q.y+.8)*1.3,2.))*.5;}
  else if(s==11){float hz=q.y+.93;vec3 sk=mix(vec3(1.,.40,.13),vec3(.26,.10,.20),smoothstep(0.,1.0,hz));sk=mix(sk,vec3(.018,.026,.085),smoothstep(.5,2.1,hz));vec2 d=q-vec2(.05,-.18);float r=length(d);sk+=vec3(1.,.55,.22)*(.10/(r*r*1.6+.22));float su=smoothstep(.745,.735,r);{float an=atan(d.y,d.x)/6.28318,w1=r*r*26.+an*4.-t*.026+.22*sin(an*18.85+t*.1),w2=r*r*26.-an*3.+t*.020+.22*sin(an*12.566-t*.08);float l1=pow(.5+.5*cos(6.28318*w1),5.),l2=pow(.5+.5*cos(6.28318*w2),5.),rim=smoothstep(.30,.745,r);vec3 sc=vec3(1.,.63,.28)*(1.02+.35*q.y)*(1.-.40*rim)+(vec3(1.,.70,.34)*l1+vec3(1.,.52,.28)*l2)*.62*rim*rim;sk=mix(sk,sc,su);}float cl=fb(vec3(q.x*.35+t*.008,q.y*2.4,2.));sk*=1.-.28*smoothstep(.45,.7,cl)*smoothstep(-.1,.5,hz)*(1.-su*.4);vec3 gr=vec3(.030,.012,.010)*(1.+1.6*exp(hz*2.));c=mix(gr,sk*.62,smoothstep(-.012,.02,hz+.05*(N(vec3(q.x*.7,1.,1.)).x-.5)));}
  else if(s==12){vec2 w_=q+vec2(gSt*5.4,0.);float n=fb(vec3(w_*1.1,2.)),n2=N(vec3(w_*9.,1.)).y*.6+N(vec3(w_*24.,2.)).x*.4;float e=.016;
    #define RK(Q) (fb(vec3((Q)*1.3,2.))+.30*fb(vec3((Q)*4.6,5.))+.12*fb(vec3((Q)*15.,8.)))
    float n0=RK(w_);vec3 nn=normalize(vec3(RK(w_+vec2(e,0.))-n0,RK(w_+vec2(0.,e))-n0,e*2.4));vec3 a=mix(vec3(.30,.155,.075),vec3(.56,.36,.21),smoothstep(.32,.66,n))*(.75+.5*n2);{float st=floor(w_.x/5.4+.5);if(st!=0.&&st>-1.5&&st<3.5){vec2 e_=vec2(w_.x-st*5.4,w_.y)+(vec2(n2,N(vec3(w_*7.,4.)).x)-.5)*.035;if(max(abs(e_.x),abs(e_.y))<1.79){float k_=st<0.?0.:st;vec2 a_=texture(uArt,vec2((k_+.5+e_.x/3.6)*.25,.5-e_.y/3.6)).rg;float wr=smoothstep(.20,.52,fb(vec3(w_*2.4,k_+3.))+.35*n2-.10);wr=mix(.42,1.,wr);a=mix(a,vec3(.43,.095,.036)*(.65+.7*n2),a_.r*wr*.94);a=mix(a,vec3(.98,.80,.58)*(.7+.5*n2),a_.g*wr*.85);}}}
    vec3 L=vec3(mix(vec2(.0),m+vec2(sin(t*7.3),cos(t*6.1))*.012,uE)-q,.62);float d2=dot(L,L);float fl=.92+.08*sin(t*11.)+.06*sin(t*17.3);c=a*vec3(1.,.72,.46)*max(0.,dot(nn*vec3(-1.,-1.,1.),normalize(L)))*fl/(.55+d2*1.5)*mix(.92,.62,uE);}
  else if(s==13){float R0=1.02;c=stars(q)*step(R0,l);vec3 sd=normalize(vec3(.86,.42,-.36));if(l<R0){vec3 n=vec3(q,sqrt(R0*R0-l*l))/R0;float dl=dot(n,sd);float f=pow(1.-n.z,3.);c=vec3(.004,.008,.020)+vec3(.05,.16,.42)*f*(.35+.9*smoothstep(-.35,.5,dl))+vec3(.30,.42,.55)*smoothstep(.0,.6,dl)*.6;}
    else{float a=(l-R0);vec2 u=q/l;float lit=.25+.95*smoothstep(-.6,.9,dot(u,normalize(sd.xy)));c+=vec3(.10,.30,.80)*exp(-a*13.)*.75*lit+vec3(1.,.62,.36)*exp(-a*34.)*pow(max(0.,dot(u,normalize(sd.xy))),7.)*1.0;}}
  else if(s==14){float y=q.y/uVw.y*.5+.5;c=mix(vec3(.030,.017,.008),vec3(.050,.075,.050),smoothstep(0.,1.,y));float a=(q.x*.5+(q.y-2.6)*.10)/(1.+.30*(2.6-q.y));float ry=N(vec3(a*5.,t*.12,1.)).x*N(vec3(a*11.,t*.18,4.)).y;c+=mix(vec3(.42,.34,.16),vec3(.40,.26,.74),N(vec3(a*3.,1.,t*.05)).z)*smoothstep(.20,.52,ry)*pow(clamp(y,0.,1.2),1.5)*.50;float su=fb(vec3(q.x*.9,q.y*2.2-t*.05,t*.05));c+=vec3(.22,.15,.05)*smoothstep(.45,.75,su)*.16;c+=vec3(.95,.30,.08)*exp(-pow((y+.08)*4.6,2.))*(.14+.16*N(vec3(q.x*.8,t*.12,2.)).x);vec2 d=q-m;float hz=N(vec3(q*3.+vec2(0.,-t*.9),t*.3)).x;c+=vec3(1.,.50,.18)*exp(-dot(d,d)*3.2)*uE*(.05+.13*hz);}
  else if(s==15){float n=fb(vec3(q*.7,t*.03));c=vec3(.010,.012,.026)*(1.+2.*n);for(int i=0;i<4;i++){float L=float(i);vec2 o=vec2((mod(L,2.)-.5)*1.16,(.5-floor(L*.5))*1.10);vec2 d=q-o;vec3 k=i==0?vec3(1.,.55,.22):i==1?vec3(.25,.62,1.):i==2?vec3(.40,.95,.45):vec3(1.,.30,.52);c+=k*exp(-dot(d,d)*3.6)*.050*smoothstep(1.8+L*.45,3.6+L*.45,gSt);}
    vec2 d=q-m;float fl=0.;float an=atan(d.y,d.x),dl=length(d);c+=vec3(.45,.60,1.)*exp(-dl*dl*7.)*.07*uE;c+=vec3(.45,.60,1.)*exp(-abs(sin(an*4.+N(vec3(d*2.,t*.3)).x*5.))*9.)*exp(-dl*2.4)*.055*uE;}
  else if(s==16){float n=fb(vec3(q*.8+vec2(t*.02,0.),t*.03));c=mix(vec3(.004,.014,.016),vec3(.018,.050,.044),n)*(1.2-.25*l);c+=vec3(.12,.34,.24)*smoothstep(.52,.85,n)*.10;}
  else if(s==17){float e=max(0.,gSt-1.15),g=1.-exp(-e*.85);float pre=1.-.62*smoothstep(.35,1.1,gSt);c=stars(q)*.9;float rr=.27*pre;float f0=1.-smoothstep(0.,.06,g);if(f0>0.){float r=l/rr;c+=f0*(vec3(1.,.62,.34)*.03/(l*l+.03)+(r<1.?mix(vec3(1.,.34,.10),vec3(1.,.90,.70),fb(vec3(q*7.,t*.3)))*1.1*sqrt(max(0.,1.-r*r)):vec3(0.)));}
    float R1=1.45*g+.001;vec2 w=q+(N(vec3(q*1.3,t*.02)).xy-.5)*.5;float n=fb(vec3(w*1.3,3.)),n2=fb(vec3(w*2.7,7.));float sh=smoothstep(R1*1.12,R1*.7,l);c+=sh*g*(vec3(.75,.12,.10)*smoothstep(.42,.75,n)*.20+vec3(.08,.42,.40)*smoothstep(.45,.8,n2)*.20+vec3(.10,.14,.36)*.10)*(.55+.9*smoothstep(.2,1.,l/R1));c+=vec3(.75,.88,1.)*g*(.0010/(l*l+.0006))*(.8+.2*sin(t*9.));c+=vec3(1.,.90,.80)*exp(-e*2.6)*step(.001,e)*exp(-pow((l-e*1.5)*4.,2.))*.8;}
  else if(s==18){float y=q.y/uVw.y*.5+.5;float cl_=smoothstep(.5,9.,gSt);vec3 lo=mix(vec3(.060,.026,.010),vec3(.006,.030,.026),cl_),hi=mix(vec3(.17,.11,.040),vec3(.050,.170,.120),cl_);c=mix(lo,hi,smoothstep(-.1,1.15,y));float a=(q.x*.52+(q.y-2.5)*.10)/(1.+.33*(2.5-q.y));float ry=N(vec3(a*4.6,t*.11,1.)).x*N(vec3(a*10.,t*.16,4.)).y;c+=mix(vec3(.50,.34,.12),vec3(.30,.60,.38),cl_)*smoothstep(.17,.52,ry)*pow(clamp(y,0.,1.2),1.6)*.55;float su=fb(vec3(q.x*.7,q.y*1.4-t*.03,t*.04));c+=vec3(.26,.10,.03)*smoothstep(.45,.8,su)*(1.-cl_)*.35;vec2 d=q-m;c+=vec3(.75,.85,.35)*exp(-dot(d,d)*2.6)*.07*uE;}
  else if(s==19){vec2 dir=vec2(cos(.62),sin(.62));vec2 w=vec2(q.x,q.y/.80);float sh=dot(w,dir)+.42+.10*sin(t*.5)+.12*(N(vec3(w*.7,t*.05)).x-.5);vec2 w2=w+uGs;float n=fb(vec3(w2*1.6,1.)),n2=N(vec3(w2*13.,2.)).x*.6+N(vec3(w2*31.,3.)).y*.4;vec3 sa=mix(vec3(.085,.052,.034),vec3(.20,.125,.075),smoothstep(.3,.7,n))*(.62+.7*n2);sa*=mix(.42,1.,smoothstep(0.,.45,sh));vec3 wa=mix(vec3(.006,.036,.050),vec3(.020,.095,.115),fb(vec3(w*1.1+vec2(t*.03,0.),t*.05)));float ca=N(vec3(w2*2.3,t*.14)).x;wa+=vec3(.12,.34,.34)*exp(-abs(ca-.5)*22.)*.28;c=mix(wa,sa,smoothstep(-.015,.015,sh));c+=vec3(.50,.52,.48)*exp(-pow((sh+.01)*13.,2.))*.20*(.4+n2);vec2 lg=q-vec2(1.6,1.5);c*=.55+.75*exp(-dot(lg,lg)*.16);vec2 d=q-m;c+=vec3(1.,.68,.38)*exp(-dot(d,d)*2.2)*uE*c*2.4;c*=.60+.40*exp(-l*l*.30);
    vec2 g=R(-.62)*w;float s0=.46-g.x/2.15;float by=.085*sin(s0*6.6-t*1.5)*(.30+s0*1.15);c*=1.-.62*exp(-pow((g.y-by+.03)*5.5,2.))*smoothstep(1.05,.85,s0)*smoothstep(-.06,.05,s0);}
  else if(s==20){float R0=1.;vec3 I=normalize(vec3(.40,.34,.85));float e=gSt-1.62,hit=step(0.,e),th=max(0.,e)*.30;c=stars(q)*step(R0,l);vec3 sd=normalize(vec3(-.80,.40,.10));if(l<R0){vec3 n=vec3(q,sqrt(max(0.,1.-l*l)));float dl=max(0.,dot(n,sd));n.xz=R(-uGs.x)*n.xz;float f=pow(1.-sqrt(max(0.,1.-l*l)),3.);float cd=fb(vec3(n*vec3(1.6,2.6,1.6)+5.));float an=acos(clamp(dot(n,I),-1.,1.));float bh=hit*smoothstep(th+.05,th-.35,an);c=vec3(.006,.022,.048)*(1.+dl*3.4)+vec3(.20,.25,.30)*smoothstep(.45,.72,cd)*(.06+dl*.75)+vec3(.06,.18,.42)*f*(.3+dl);c=mix(c,vec3(.050,.022,.012)+vec3(.55,.15,.03)*smoothstep(.48,.72,fb(n*4.+vec3(0.,t*.05,0.)))*exp(-an*1.3)*.9,bh*.85);c+=hit*(vec3(1.,.46,.14)*exp(-an*an*9.)*.75+vec3(1.,.86,.62)*exp(-an*an*70.)*1.6)*(.55+.45*exp(-e*.12))+hit*vec3(1.,.55,.22)*exp(-pow((an-th)*10.,2.))*.42*exp(-th*.6);}
    else{float a=l-R0;c+=mix(vec3(.10,.30,.80),vec3(.85,.34,.12),hit*smoothstep(1.,8.,e)*.7)*exp(-a*13.)*(.28+.6*smoothstep(-.6,.9,dot(q/l,normalize(sd.xy))));}}
  else if(s==21){float hz=q.y-.40;float ri=.10*N(vec3(q.x*.6,1.,3.)).x+.45*exp(-pow((q.x-.85)*2.1,2.))*step(-.5,hz)-.05;vec3 sk=mix(vec3(.42,.20,.15),vec3(.050,.045,.095),smoothstep(-.02,.95,hz));sk+=vec3(1.,.42,.16)*exp(-dot(q-vec2(.85,.92),q-vec2(.85,.92))*3.2)*.42;float pl=fb(vec3((q-vec2(.85,.8))*vec2(1.5,.9)+vec2(-t*.02,-t*.015),2.));sk*=1.-.45*smoothstep(.45,.7,pl);vec3 mt=vec3(.026,.018,.034);float n=fb(vec3(q.x*1.6/(.55-hz),1.4/(.30-min(hz,-.001))*1.2+uGs.y+t*.25,1.)),n2=N(vec3(q.x*9./(.5-hz),7./(.30-min(hz,-.001))+uGs.y*4.+t*1.04,2.)).y;vec3 gr=mix(vec3(.040,.034,.052),vec3(.115,.088,.108),smoothstep(.3,.7,n*.7+n2*.3))*(.75+.8*exp(hz*1.3));c=hz>0.?(hz<ri?mt:sk):gr;c=mix(c,sk*.8,exp(-abs(hz)*16.)*.35);vec2 d=q-m;c+=vec3(1.,.70,.48)*exp(-dot(d,d)*2.6)*uE*c*1.9;}
  return c;}
void main(){vec2 q=(R(-uBk)*((uv*2.-1.)*uVw))/uVp.z+uVp.xy;q*=1.+uBt*.35*length(q);float x=uX;float L=2.7;vec3 c=vec3(0.);float a=1.-smoothstep(.06,.40,x),b=smoothstep(.60,.94,x);float r=length(q);vec2 s=R(4.*x*(1.-x)*1.2*exp(-r*.35)*-uDir)*q;
  float mk=1.-smoothstep(.0,.55,uMap);a*=mk;b*=mk;for(int j=0;j<2;j++){bool fl=uFb.y>=0.;int id=j==0||fl&&uMk.x<=0.?uSA:uSB;vec2 qq=fl?(j==0?s*uFb.x-uFq.xy:s*uFb.z-uFq.zw):j==0?s*exp(uDir*L*x):s*exp(-uDir*L*(1.-x));float w=fl?a*(j==0?uFb.y:uFb.w):j==0?a:b;gSt=id==uSA?uSt.x:uSt.y;if(uMk.x>0.){float R_=j==0?uMk.x:uMk.y,sf=j==0?uMk.z:uMk.w,l_=length(qq);w*=smoothstep(R_,R_*(1.-sf),l_);if(sf<.2&&R_<2.)c+=vec3(.55,.68,1.)*exp(-pow((l_-R_*.985)*26.,2.))*.13*(j==0?uFb.y:uFb.w);}if(w>.003)c+=bg(id,qq)*w;}{float gm=16.*x*x*(1.-x)*(1.-x)*mk;c+=gm*(vec3(1.,.80,.58)*exp(-r*9.)*1.1+vec3(.34,.24,.20)*exp(-r*2.6)*.5);}c*=mk*.0+1.;if(uMap>.01){float mm=smoothstep(.15,.9,uMap);vec2 e=(q-uCt.xy)*uCt.z;c+=mm*hole(e,uTilt,.95,1.)*.85;c+=mm*vec3(.40,.24,.16)*exp(-dot(q-uCt.xy,q-uCt.xy)*1.6)*.10;}if(uEl.y>.002){vec2 e=q-vec2(1.5*cos(uT*.23+1.),.75*sin(uT*.31)+.25);c=mix(c,uEt*dot(c,vec3(.36,.46,.18))*2.,uEl.y*.72)+uEt*exp(-dot(e,e)*.8)*.07*uEl.y;}if(uBt>.001)c=mix(c,c*.30+(vec3(.40,.58,1.)*.10*exp(-r*r*1.2)+vec3(.30,.09,.03)*.10*smoothstep(.6,2.6,r)),uBt*.85);O=vec4(c*smoothstep(.0,.9,uIn),1.);}`;
  const DOWN =
    HD +
    `in vec2 uv;out vec4 O;uniform sampler2D uS;uniform vec2 uD;uniform float uF;void main(){vec3 c=texture(uS,uv).rgb*4.;c+=texture(uS,uv+uD).rgb+texture(uS,uv+uD*vec2(-1.,1.)).rgb+texture(uS,uv+uD*vec2(1.,-1.)).rgb+texture(uS,uv-uD).rgb;c/=8.;if(uF>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.12,1.1,l);c=min(c,vec3(10.));}O=vec4(c,1.);}`;
  const UPS =
    HD +
    `in vec2 uv;out vec4 O;uniform sampler2D uS;uniform vec2 uD;uniform float uF;void main(){vec3 c=vec3(0.);c+=texture(uS,uv+uD*vec2(-1.,0.)).rgb+texture(uS,uv+uD*vec2(1.,0.)).rgb+texture(uS,uv+uD*vec2(0.,1.)).rgb+texture(uS,uv+uD*vec2(0.,-1.)).rgb;c=c*2.+texture(uS,uv+uD).rgb+texture(uS,uv-uD).rgb+texture(uS,uv+uD*vec2(-1.,1.)).rgb+texture(uS,uv+uD*vec2(1.,-1.)).rgb;O=vec4(c/12.*uF,1.);}`;
  const WIN =
    HD +
    `in vec2 uv;out vec4 O;uniform sampler2D uS;uniform vec2 uVw,uHp;uniform vec4 uC;uniform vec3 uLC;uniform float uHv,uG,uFr;uniform int uKd;
#define SS smoothstep
vec3 soap(float x){return .5+.5*cos(TAU*(x*vec3(1.,1.13,1.31)+vec3(.02,.36,.66)));}
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ridge(vec2 p,float z){vec4 n=N(vec3(p,z)),m=N(vec3(p*2.1+n.xy*1.3,z*1.4+3.));return exp(-(abs(n.x-.5)*1.4+abs(m.y-.5)*.6)*16.);}
vec3 see(vec2 q,vec2 e){vec3 c;c.r=texture(uS,((q-e*1.14)/uVw)*.5+.5).r;c.g=texture(uS,((q-e)/uVw)*.5+.5).g;c.b=texture(uS,((q-e*.86)/uVw)*.5+.5).b;return c;}
vec3 halo(int k,float a,float l,vec2 d,out float solid){solid=0.;float o=l-1.,t=uT;vec3 c=vec3(0.);vec2 u=vec2(cos(a),sin(a));float hv=.75+.75*uHv;
  if(k==0){ 
    float n=N(vec3(u*1.7,o*1.5-t*.55)).x*.6+N(vec3(u*4.6,o*3.4-t*1.1)).y*.4;float f=SS(.30+o*.95,.72+o*.6,n);c=mix(vec3(1.,.16,.02),vec3(1.,.80,.46),SS(.25,.9,f))*f*exp(-o*3.0)*2.3;}
  else if(k==1){ 
    float sp=t*.10;vec2 w=mat2(cos(sp),sin(sp),-sin(sp),cos(sp))*u;float r=ridge(w*1.5+o*.5,t*.05+o*.55)+.8*ridge(w*2.8-o*.4,t*.04+4.);float pu=pow(.5+.5*sin(o*13.-t*2.6+a*2.),6.);c=(uLC*.9+vec3(.10,.08,.22))*r*(.35+1.3*pu)*exp(-o*2.7)*1.15;}
  else if(k==2){ 
    float r=0.;for(int i=0;i<3;i++){float f=fract(t*.16+float(i)/3.);r+=exp(-pow((o-f*.75-.01)*30./(1.+f*2.),2.))*(1.-f)*(1.-f)*SS(0.,.08,f);}c=mix(uLC,soap(sin(a)*.3+o*1.6+t*.04),.55)*r*.42;}
  else if(k==3){ 
    for(int i=0;i<16;i++){float f=float(i),h=h1(f*3.1+.4),ph=fract(h+t*(.05+.05*h1(f+9.)));float A=f*2.4+t*(.16+.1*h)+ph*1.3;vec2 p=(1.02+ph*.72)*vec2(cos(A),sin(A));vec2 e=d-p;float an=A+t*(1.+h);e=mat2(cos(an),sin(an),-sin(an),cos(an))*e;float s=.050+.045*h;float b=length(e*vec2(1.,2.6+1.4*sin(t*2.+f)))/s;c+=mix(uLC,vec3(1.,.95,.7),h)*SS(1.,.35,b)*SS(0.,.12,ph)*SS(1.,.5,ph)*.62;}c+=uLC*exp(-o*7.)*.10;}
  else if(k==4){ 
    vec2 e=mat2(cos(.42),sin(.42),-sin(.42),cos(.42))*d;float r=length(e*vec2(1.,3.4)),an=atan(e.y*3.4,e.x);float bd=SS(1.12,1.24,r)*SS(1.86,1.36,r);float st=.35+.95*pow(N(vec3(r*3.4,cos(an+t*.42-r*2.)*1.4,sin(an+t*.42-r*2.)*1.4)).x*1.35,3.);float bh=e.y>0.&&l<1.?0.:1.;float dp=1.+.65*cos(an);c=mix(uLC,vec3(1.,.93,.84),.45)*bd*st*dp*bh*.85;solid=l<1.?bh*bd*.35:0.;c+=uLC*exp(-abs(o)*8.)*.08*step(0.,o);}
  else if(k==5){ 
    float n=9.,ph=a*n+t*.7,A=.105,r0=1.17;float s1=r0+A*sin(ph),s2=r0-A*sin(ph);float w1=.012*(1.2+cos(ph)*.7),w2=.012*(1.2-cos(ph)*.7);float g1=exp(-pow((l-s1)/w1,2.)),g2=exp(-pow((l-s2)/w2,2.));c=vec3(1.,.93,.84)*(g1*(.75+.35*cos(ph))+g2*(.75-.35*cos(ph)))*.85;
    float m=a*n*3./3.14159*1.5,i=floor(m),f=abs(fract(m)-.5);float hh=h1(i*1.7);float in_=SS(0.,.01,min(l-min(s1,s2),max(s1,s2)-l));c+=(hh<.25?vec3(1.,.42,.26):hh<.5?vec3(.32,.62,1.2):hh<.75?vec3(1.,.78,.36):vec3(.34,1.,.74))*SS(.30,.12,f)*in_*.55;}
  else if(k==6){ 
    float dn=0.;for(int i=0;i<2;i++){float s=i==0?26.:44.;vec2 g=vec2(d.x*s-t*(4.+float(i)*3.),d.y*s+sin(d.x*3.+t)*1.2);vec2 id=floor(g),f=fract(g)-.5;float h=h2(id+float(i)*7.);dn+=step(.66,h)*SS(.32,.05,length(f-(vec2(h1(h*91.),h1(h*57.))-.5)*.5))*(.4+h);}float lee=SS(-.7,1.,u.x);c=mix(uLC,vec3(1.,.86,.66),.4)*dn*exp(-o*(6.-4.3*lee))*(.12+.9*lee)*.62;}
  else{ 
    for(int j=0;j<3;j++){float r=1.09+.11*float(j),m=floor(30.+9.*float(j));float A=a+t*(.05+.03*float(j))*(j==1?-1.:1.);float i=floor(A/TAU*m),f=fract(A/TAU*m)-.5;float h=h1(mod(i,m)*1.31+float(j)*17.);float b=.35+.65*SS(-.2,.6,sin(t*(.25+.3*h)+h*50.));vec2 e=vec2(f*TAU*r/m,l-r-.05*(h1(h*77.)-.5));c+=mix(vec3(1.,.72,.36),vec3(.75,.88,1.2),step(.82,h))*step(.38,h)*exp(-dot(e,e)*5200.)*b*1.1;}c+=uLC*exp(-o*9.)*.07;}
  return c*hv;}
vec2 u_(float a){return vec2(cos(a),sin(a));}
float open(int k,vec2 d,float P,out float w){float L=length(d),a=atan(d.y,d.x),g=uG,A=4.*g*(1.-g),b=P-L;w=.05;vec2 q=d*1.1;
  if(k==0){float n=N(vec3(q*1.5,uT*.35)).x*.55+N(vec3(q*4.2,uT*.6)).y*.30+N(vec3(q*11.,uT)).z*.15;w=.035;return b+A*(n-.5)*2.6;}
  if(k==1){float wb=(N(vec3(u_(a)*1.1,L*.55+uT*.05)).x-.5)*3.2,f1_=abs(fract((a+wb)*11./TAU)-.5)/11.*TAU*max(L,.25),wb2=(N(vec3(u_(a)*1.7,L*.8+4.-uT*.05)).y-.5)*3.,f2_=abs(fract((a-wb2)*17./TAU)-.5)/17.*TAU*max(L,.25);float r=exp(-f1_*f1_*90.)*1.55+exp(-f2_*f2_*160.)*.95;w=.035;return b+A*(r*1.15-.62);}
  if(k==2){w=.07;return b+A*.10*sin(L*17.-uT*9.)*exp(-abs(b)*1.6);}
  if(k==3){float F=-9.,S_=3.2;vec2 G=mat2(.8,.6,-.6,.8)*d*S_,I0=floor(G);for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){vec2 id=I0+vec2(x,y);float h=h2(id+3.);vec2 ce=id+.5+(vec2(h1(h*91.),h1(h*57.))-.5)*.7;float gr=P-length(ce)/S_-.1+(h-.5)*A*1.1;if(gr<0.)continue;float an=h*6.283+gr*1.2;vec2 f=mat2(cos(an),sin(an),-sin(an),cos(an))*(G-ce);float R_=.10+gr*1.5,le=.52*R_;float leaf=max(length(f-vec2(0.,le)),length(f+vec2(0.,le)))-R_;F=max(F,-leaf/S_);}w=.016;return max(F,b-A*1.2);}
  if(k==4){float s=cos(2.*(a-2.4*log(L+.12))+uG*7.);w=.08;return b+A*(.75*s+.25*(N(vec3(q*3.,uT*.2)).x-.5));}
  if(k==5){float y=d.y,x=d.x,ph=y*4.2+uT*2.2;float W=P*(1.+.35*sin(y*1.3+1.))-.10*A;float hx=W*(.55+.45*g)-abs(x-.10*A*sin(ph))+.09*A*cos(ph*2.);float top=P*1.9-abs(y);w=.022;return mix(b,min(hx,top),SS(0.,.22,g)*(1.-SS(.8,1.,g)));}
  if(k==6){float n=N(vec3(q*1.1,uT*.2)).x*.5+N(vec3(q*9.,1.)).y*.22+h2(floor(d*150.))*.28;w=.02;return b+A*((n-.5)*1.7-d.x*.45);}
  {float F=-9.,S_=10.;vec2 G=d*S_,I0=floor(G);for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){vec2 id=I0+vec2(x,y);float h=h2(id);vec2 ce=id+.5+(vec2(h1(h*91.),h1(h*57.))-.5)*.8;float gr=P-length(ce)/S_+(h-.5)*A*1.7;if(gr<0.)continue;F=max(F,(min(gr*1.5,1.6)*(.5+.5*h)-length(G-ce))/S_);}w=.014;return max(F,b-A*1.35);}}
void main(){vec2 q=(uv*2.-1.)*uVw,d=q-uC.xy;float L=length(d),a=atan(d.y,d.x);vec2 u=d/max(L,1e-4);
  if(uG>.0005){float w;float F=open(uKd,d,uC.z,w);float m=SS(-.006,.012,F);float e=exp(-abs(F)/w),e2=exp(-max(0.,-F)*5.)*step(F,0.);float A=4.*uG*(1.-uG);
    vec3 c=see(q,u*e*.05*A);vec3 k=uLC;if(uKd==0)k=mix(vec3(1.,.22,.03),vec3(1.,.86,.55),e);else if(uKd==2)k=mix(uLC,soap(F*7.+sin(a)*.4),.7);else if(uKd==5)k=mix(vec3(1.,.93,.84),uLC,.3);else if(uKd==7)k=vec3(1.,.74,.40);
    float gw=min(1.,A*2.2);vec3 g=k*(e*(uKd==0?1.5:uKd==3||uKd==6||uKd==7?.45:.85)+(uKd==3||uKd==7?0.:e2*.16))*gw;
    if(uKd==5){float y=d.y*13.,i=floor(y);float hh=h1(i*1.7);float rg=SS(.36,.16,abs(fract(y)-.5))*SS(0.,.02,F)*SS(.30*A+.03,.0,F);g+=(hh<.25?vec3(1.,.42,.26):hh<.5?vec3(.32,.62,1.2):hh<.75?vec3(1.,.78,.36):vec3(.34,1.,.74))*rg*.8*gw;}
    if(uKd==7)g+=mix(vec3(1.,.70,.34),vec3(.72,.86,1.2),step(.8,h2(floor(d*10.))))*exp(-max(F,0.)*34.)*m*1.15*gw;
    if(uKd==0){float r=uC.z*1.16+.10;g+=vec3(1.,.72,.42)*exp(-pow((L-r)*14.,2.))*.35*gw;}
    O=vec4(c*m+g,m);return;}
  float r=uC.z,l=L/r;if(l>2.05)discard;
  vec2 h=uHp-uC.xy;float hd=length(h);float le=max(0.,dot(u,h/max(hd,1e-3)))*exp(-max(0.,hd-r)*2.2);float wob=(N(vec3(u*.9,uT*.16)).x-.5)*.11+(N(vec3(u*2.3,uT*.26)).y-.5)*.035;float R_=1.+wob+.10*le*le;l/=R_;float px=(l-1.)*r;float al=SS(.0045,-.0045,px)*uC.w;
  float so;vec3 ha=halo(uKd,a,l,d/r,so)*uC.w;vec3 c=vec3(0.);
  if(px<.01){float ll=min(l,1.),z=sqrt(max(0.,1.-ll*ll));vec3 n=vec3(u*ll,z);
    float k=pow(ll,5.);vec2 e=u*r*(k*.30+ll*.05);e+=h*.03*exp(-hd*1.2);e+=(vec2(N(vec3(u*1.3,uT*.2)).x,N(vec3(u*1.3,uT*.2+4.)).y)-.5)*k*.10*r;c=see(q,e)*(1.12+.5*uHv);c*=1.-.55*pow(ll,7.);c+=uLC*.030*(.4+z);
    float a1=uT*.47+uC.x*3.,a2=-uT*.31+2.2;vec3 l1=normalize(vec3(cos(a1),sin(a1)*.75+.35,.62)),l2=normalize(vec3(cos(a2),sin(a2),.30)),lh=normalize(vec3(h/max(r,.05),1.2));float fr=pow(1.-z,2.6);
    c+=vec3(1.,.97,.92)*(pow(max(0.,dot(n,l1)),70.)*.85+pow(max(0.,dot(n,l1)),9.)*.05)+uLC*pow(max(0.,dot(n,l2)),16.)*.40+vec3(1.,.9,.75)*pow(max(0.,dot(n,lh)),40.)*.5*exp(-max(0.,hd-r)*3.);
    c+=mix(uLC,soap(fr*.8+sin(a)*.35+uT*.05),uKd==2?.75:.38)*fr*(.55+.65*pow(max(0.,dot(u,vec2(cos(a1),sin(a1)))),2.)+.35*uHv);}
  float ed=exp(-px*px*70000.)*(.55+.9*pow(max(0.,cos(a-uT*.47-uC.x*3.)),3.))+exp(-abs(px)*40.)*.11+exp(-max(0.,l-1.)*5.)*step(1.,l)*.055;
  vec3 ec=mix(uLC,vec3(1.,.96,.9),.35)*ed*(1.+.8*uHv)*uC.w;
  float A_=l<1.?al:0.;O=vec4(c*al*(1.-so)+ec+ha*(l>1.?SS(1.,1.02,l):so>0.?1.:0.),max(al,0.));}`;
  const FINS =
    HD +
    `in vec2 uv;out vec4 O;uniform sampler2D uS,uB;uniform vec2 uVw;uniform float uSp,uBl,uMx,uFl,uTx;uniform vec3 uTr[24],uLC;uniform vec4 uVp;uniform float uBe,uTv;uniform vec2 uPal,uNc;uniform vec4 uNp;
float grd(vec2 g,float s){vec2 a=g*s,w=fwidth(a)*1.1;vec2 l=smoothstep(w,vec2(0.),abs(fract(a-.5)-.5));return max(l.x,l.y);}
void main(){vec2 q=(uv*2.-1.)*uVw;vec2 d=uv-.5;vec2 lm=q-uM.xy;float ll=dot(lm,lm);vec2 ww=-lm*.10*exp(-ll*26.)/uVw*.5*uE;vec2 u=uv+ww;u-=lm*.34*exp(-ll*5.)/uVw*.5*uBe;vec2 nd=q-uNc;float nr=length(nd),nk=1.;if(uNp.x>0.){u+=nd/uVw*.5*uNp.x*(.25+exp(-nr*1.1));vec2 o=abs(u-.5);nk=1.-smoothstep(.46,.5,max(o.x,o.y))*min(1.,uNp.x*4.);}if(uNp.z>.001){float w=nr-uNp.y;u-=nd/(nr+.05)/uVw*.5*uNp.z*exp(-w*w*9.);}
  float ca=(.0008+.0026*uSp+.010*uNp.z)*(1.+2.*dot(d,d));int pm=int(uPal.y+.5);float pk=min(1.,uPal.x);
  vec3 c;c.r=texture(uS,u+d*ca*2.).r;c.g=texture(uS,u).g;c.b=texture(uS,u-d*ca*2.).b;c+=texture(uB,u).rgb*uBl;c*=nk;if(uNp.w>0.)c+=vec3(1.,.80,.55)*uNp.w*(.0030/(nr*nr+.0016)+.30*exp(-nr*5.));
  if(pk>.002){vec3 o=vec3(0.);
    if(pm==3){vec3 ws=vec3(0.);for(int i=0;i<12;i++){float f=(float(i)+.5)/12.;vec3 w=max(vec3(0.),1.-abs(f-vec3(.16,.50,.84))*vec3(3.4,3.0,3.4))+vec3(.10*step(.86,f),0.,0.);o+=texture(uS,u-(d+uM.xy/uVw*-.12)*(f-.5)*.30*uPal.x).rgb*w;ws+=w;}c=mix(c,o/ws*1.25,min(1.,pk*4.));}
    else{float L=1.-exp(-dot(c,vec3(.40,.46,.24))*1.5);if(pm==1){vec3 a=mix(vec3(.015,.0,.07),vec3(.34,.02,.55),smoothstep(.0,.22,L));a=mix(a,vec3(1.1,.12,.30),smoothstep(.18,.42,L));a=mix(a,vec3(1.6,.62,.06),smoothstep(.38,.68,L));o=mix(a,vec3(2.4,2.2,1.7),smoothstep(.68,1.,L));}
      else{vec2 px=2.2/vec2(textureSize(uS,0));vec3 W_=vec3(.4,.46,.24);float a1=dot(texture(uS,u+vec2(px.x,0.)).rgb,W_),a2=dot(texture(uS,u-vec2(px.x,0.)).rgb,W_),a3=dot(texture(uS,u+vec2(0.,px.y)).rgb,W_),a4=dot(texture(uS,u-vec2(0.,px.y)).rgb,W_);float ed=length(vec2(a1-a2,a3-a4))/(.18+a1+a2+a3+a4);
        if(pm==2)o=vec3(.42,.80,1.25)*(ed*2.6*smoothstep(.0,.10,L)+pow(L,1.7)*.30)+vec3(.9,1.,1.1)*pow(ed,2.)*2.4;
        else{float L2=1.-exp(-dot(texture(uB,u).rgb*.55+c*.18,W_)*2.2),v=L2*11.-uT*.35,w=fwidth(v)*1.2+1e-4;float ln=1.-smoothstep(0.,w,abs(fract(v)-.5)-.0)*1.;ln=(1.-smoothstep(w*.4,w*1.6,abs(fract(v)-.5)))*smoothstep(.02,.08,L2)*min(1.,.5/w);o=mix(uLC,vec3(1.),.35)*ln*(.35+1.3*L2)+uLC*L2*.10+c*.10;}}
      c=mix(c,o,pk);}}
  float r2=ll;c+=vec3(1.,.80,.55)*(.00030/(r2+.00022))*.9*uMx+uLC*uLC*exp(-sqrt(r2)*7.)*.10*uMx;for(int i=0;i<24;i++){vec2 e=q-uTr[i].xy;c+=mix(vec3(1.,.8,.6),uLC,.7)*uTr[i].z*.00013/(dot(e,e)+.00022);}
  if(uBe>.01){vec2 g=(q/uVp.z+uVp.xy);vec2 dm=g-(uM.xy/uVp.z+uVp.xy);float r3=dot(dm,dm)*uVp.z*uVp.z;g-=dm*.46*exp(-r3*3.2);g.x+=uTv*.03*sin(g.y*3.+uT);float o=log2(uVp.z)+2.,f=fract(o),s0=exp2(floor(o));float li=grd(g,s0)*(1.-f*.45)+grd(g,s0*2.)*f*.55;c+=mix(vec3(.75,.80,1.),uLC,.45)*li*uBe*(.05+.50*exp(-r3*1.5));}
  c=mix(c,vec3(5.,4.4,3.7),uFl*uFl)+vec3(1.,.8,.6)*uFl;c*=1.-.42*smoothstep(.25,.95,length(d*vec2(1.,.9))*1.25);{vec2 a=abs(q)/uVw;float mk=uVw.x>uVw.y?smoothstep(.36,.80,a.x)*smoothstep(-.52,-.86,q.y/uVw.y):smoothstep(-.50,-.72,q.y/uVw.y);c*=1.-.55*mk*uTx;}c=1.-exp(-c*1.25);c=pow(c,vec3(.94));float g=h1(dot(gl_FragCoord.xy,vec2(.0123,.0457))+fract(uT*7.3));c+=(g-.5)*.030;O=vec4(c,1.);}`;
  const PW = 512,
    PH = Math.ceil(NP / PW),
    TX = {};
  const b64 = (s) => {
    const b = atob(s),
      u = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    return u;
  };
  function texNear(t, w = gl.CLAMP_TO_EDGE, k = gl.TEXTURE_2D) {
    for (const [a, v] of [
      [gl.TEXTURE_MIN_FILTER, gl.NEAREST],
      [gl.TEXTURE_MAG_FILTER, gl.NEAREST],
      [gl.TEXTURE_WRAP_S, w],
      [gl.TEXTURE_WRAP_T, w],
    ])
      gl.texParameteri(k, a, v);
    return t;
  }
  const NXT = { on: 0, got: 0, all: 13, q: [], T: {}, ph: null };
  function build(s) {
    if (TX[s]) return TX[s];
    if (NXT.on && TX[4]) return TX[4];
    const P = new Float32Array(PW * PH * 4),
      C = new Uint8Array(PW * PH * 4);
    const put = (i, x, y, z, w, r, g, b, a = 0) => {
      const o = i * 4;
      P[o] = x;
      P[o + 1] = y;
      P[o + 2] = z;
      P[o + 3] = w;
      C[o] = cl(r) * 255;
      C[o + 1] = cl(g) * 255;
      C[o + 2] = cl(b) * 255;
      C[o + 3] = cl(a) * 255;
    };
    SHAPE[s](put, NP);
    const p = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, p);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, PW, PH, 0, gl.RGBA, gl.FLOAT, P);
    texNear(p);
    const c = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, c);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, PW, PH, 0, gl.RGBA, gl.UNSIGNED_BYTE, C);
    texNear(c);
    return (TX[s] = { p, c });
  }
  const ball = (r = 1) => {
    const a = rnd() * TAU,
      c = 2 * rnd() - 1,
      s = Math.sqrt(1 - c * c);
    return [s * Math.cos(a) * r, c * r, s * Math.sin(a) * r];
  };
  const D = {};
  const lerp3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
  const handSD = (x, y) => {
    const cap = (ax, ay, bx, by, ra, rb) => {
      const dx = bx - ax,
        dy = by - ay,
        h = cl(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy));
      return Math.hypot(x - ax - dx * h, y - ay - dy * h) - mix(ra, rb, h);
    };
    const sm = (a, b, k) => {
      const h = cl(0.5 + (0.5 * (b - a)) / k);
      return mix(b, a, h) - k * h * (1 - h);
    };
    let d = cap(-0.01, -0.19, 0.0, 0.02, 0.15, 0.172);
    d = sm(d, cap(0.02, -0.62, 0.02, -0.16, 0.112, 0.135), 0.1);
    d = sm(d, cap(-0.125, 0.06, -0.205, 0.36, 0.058, 0.042), 0.05);
    d = sm(d, cap(-0.035, 0.1, -0.065, 0.485, 0.061, 0.043), 0.04);
    d = sm(d, cap(0.06, 0.09, 0.085, 0.455, 0.059, 0.041), 0.04);
    d = sm(d, cap(0.135, 0.03, 0.225, 0.315, 0.052, 0.035), 0.05);
    return sm(d, cap(-0.1, -0.16, -0.355, 0.085, 0.074, 0.048), 0.07);
  };
  const HANDS = [
    [0.1, -0.05, 1.12, 0.06, 1, 0],
    [-0.92, 0.3, 0.98, -0.22, -1, 1],
    [1.1, 0.42, 0.92, 0.25, 1, 2],
    [-0.72, -0.78, 0.56, 0.12, 1, 0],
    [-1.92, -0.25, 0.95, 0.15, 1, 1],
    [1.98, -0.32, 1.0, -0.18, -1, 0],
    [0.93, -0.72, 0.8, -0.35, -1, 1],
    [-1.55, 1.1, 0.78, -0.5, 1, 2],
    [0.05, 1.18, 0.8, 0.4, -1, 1],
    [1.95, 1.12, 0.82, 0.1, 1, 0],
    [-2.75, 0.6, 0.95, -0.1, -1, 0],
    [2.85, 0.55, 0.95, 0.3, 1, 1],
    [-0.1, -1.95, 1.0, 0.2, 1, 2],
    [0.7, 2.15, 1.0, -0.2, -1, 0],
    [-0.7, 2.35, 0.95, 0.15, 1, 1],
    [0.55, -2.45, 0.8, -0.2, -1, 1],
  ];
  const ARTS = [
    {
      c: [0.86, 0.26, 0.09],
      z: 1.15,
      f: [],
      l: [
        [[-0.72, 0.3], [-0.3, 0.36], [0.2, 0.3], [0.74, 0.2], 0.03],
        [[-0.78, 0.1], [-0.2, 0.17], [0.3, 0.1], [0.8, 0.02], 0.034],
        [[-0.74, -0.12], [-0.1, -0.04], [0.4, -0.1], [0.78, -0.18], 0.03],
        [[-0.62, 0.62], [-0.3, 0.1], [-0.12, -0.55], 0.026],
        [[-0.36, 0.66], [-0.06, 0.12], [0.1, -0.52], 0.034],
        [[-0.1, 0.64], [0.16, 0.12], [0.3, -0.5], 0.028],
        [[0.18, 0.6], [0.36, 0.1], [0.5, -0.46], 0.03],
        [[0.46, 0.52], [0.58, 0.1], [0.68, -0.4], 0.026],
        [[-0.56, -0.3], [-0.05, -0.26], [0.44, -0.34], 0.022],
      ],
    },
    {
      c: [0.8, 0.22, 0.09],
      z: 1.05,
      f: [
        [
          [1.17, 0.0],
          [1.15, 0.13],
          [0.98, 0.22],
          [0.86, 0.33],
          [0.82, 0.5],
          [0.7, 0.42],
          [0.48, 0.47],
          [0.12, 0.52],
          [-0.35, 0.47],
          [-0.74, 0.35],
          [-0.95, 0.12],
          [-0.97, -0.12],
          [-0.9, -0.34],
          [-0.95, -0.6],
          [-0.82, -0.62],
          [-0.72, -0.4],
          [-0.56, -0.24],
          [-0.2, -0.31],
          [0.22, -0.29],
          [0.4, -0.36],
          [0.44, -0.62],
          [0.56, -0.62],
          [0.6, -0.38],
          [0.7, -0.2],
          [0.88, -0.12],
          [1.05, -0.09],
        ],
        [
          [-0.62, -0.2],
          [-0.62, -0.42],
          [-0.68, -0.58],
          [-0.58, -0.59],
          [-0.5, -0.4],
          [-0.44, -0.22],
        ],
        [
          [0.24, -0.24],
          [0.22, -0.42],
          [0.24, -0.58],
          [0.33, -0.58],
          [0.35, -0.4],
          [0.4, -0.24],
        ],
      ],
      l: [
        [[-0.96, 0.14], [-1.1, 0.04], [-1.12, -0.18], 0.018],
        [[1.52, 0.42], [1.5, 0.18], 0.04],
        [[1.5, 0.18], [1.42, -0.06], 0.026],
        [[1.5, 0.18], [1.6, -0.05], 0.026],
        [[1.5, 0.34], [1.3, 0.24], 0.02],
        [[1.5, 0.34], [1.68, 0.42], 0.02],
        [[-1.42, 0.74], [-1.4, 0.52], 0.038],
        [[-1.4, 0.52], [-1.5, 0.3], 0.024],
        [[-1.4, 0.52], [-1.3, 0.31], 0.024],
        [[-1.41, 0.66], [-1.16, 0.6], 0.019],
        [[-1.41, 0.66], [-1.58, 0.52], 0.019],
        [[-1.14, 0.86], [-1.1, 0.38], 0.012],
      ],
    },
    {
      c: [0.72, 0.17, 0.12],
      z: 1.12,
      f: [
        [
          [0.86, 0.6],
          [0.76, 0.72],
          [0.62, 0.77],
          [0.6, 0.98],
          [0.52, 1.0],
          [0.47, 0.76],
          [0.34, 0.58],
          [0.14, 0.4],
          [-0.14, 0.22],
          [-0.38, -0.02],
          [-0.66, -0.32],
          [-1.0, -0.55],
          [-1.36, -0.64],
          [-1.36, -0.7],
          [-0.98, -0.7],
          [-0.58, -0.56],
          [-0.32, -0.46],
          [-0.3, -0.66],
          [-0.05, -0.72],
          [0.36, -0.72],
          [0.38, -0.65],
          [0.04, -0.6],
          [-0.08, -0.47],
          [0.14, -0.3],
          [0.24, -0.06],
          [0.36, 0.1],
          [0.5, 0.0],
          [0.62, -0.06],
          [0.65, 0.01],
          [0.54, 0.1],
          [0.44, 0.27],
          [0.53, 0.46],
          [0.68, 0.53],
        ],
      ],
      l: [
        [[0.4, 0.14], [0.58, 0.16], [0.7, 0.1], 0.022],
        [[-1.0, -0.6], [-1.36, -0.67], 0.028],
      ],
    },
    {
      c: [0.84, 0.27, 0.11],
      z: 1.18,
      f: [
        [
          [1.03, 0.19],
          [1.0, 0.29],
          [0.88, 0.41],
          [0.8, 0.49],
          [0.7, 0.45],
          [0.58, 0.44],
          [0.44, 0.5],
          [0.28, 0.59],
          [0.06, 0.49],
          [-0.35, 0.45],
          [-0.72, 0.46],
          [-0.87, 0.34],
          [-0.91, 0.1],
          [-0.86, -0.08],
          [-0.6, -0.13],
          [-0.2, -0.17],
          [0.2, -0.18],
          [0.42, -0.12],
          [0.56, -0.02],
          [0.62, -0.05],
          [0.68, 0.14],
          [0.78, 0.21],
          [0.92, 0.17],
        ],
      ],
      l: [
        [[-0.82, -0.02], [-0.86, -0.36], [-0.83, -0.74], 0.042],
        [[-0.66, -0.06], [-0.62, -0.38], [-0.66, -0.74], 0.038],
        [[0.3, -0.08], [0.28, -0.42], [0.31, -0.74], 0.04],
        [[0.42, -0.08], [0.45, -0.4], [0.42, -0.74], 0.036],
        [[0.8, 0.47], [0.7, 0.72], [0.56, 0.94], 0.02],
        [[0.76, 0.47], [0.62, 0.7], [0.46, 0.88], 0.018],
        [[0.7, 0.46], [0.58, 0.54], 0.024],
        [[-0.9, 0.32], [-1.02, 0.08], [-1.0, -0.26], 0.015],
      ],
      w: (p) =>
        p[1] < -0.09 || (p[0] > 0.56 && p[1] < 0.62 && p[1] < 0.3 + (1 - p[0]) * 0.45) || (p[1] < 0.0 && p[0] < 0.4),
    },
  ];
  let ARTX = null;
  const blank = () => {
    if (!NXT.ph) {
      NXT.ph = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, NXT.ph);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      texNear(NXT.ph);
    }
    return NXT.ph;
  };
  const wallT = () => {
    if (ARTX) return ARTX;
    if (NXT.on) return blank();
    const Z = 512,
      c = env.canvas(),
      K = Z / 3.6;
    c.width = Z * 4;
    c.height = Z;
    const x = c.getContext("2d", { willReadFrequently: true });
    x.fillStyle = "#000";
    x.fillRect(0, 0, Z * 4, Z);
    ARTS.forEach((A, k) => {
      const P = (p) => [Z * (k + 0.5) + p[0] * A.z * K, Z * 0.5 - (p[1] * A.z - 0.04) * K],
        go = (L, shut) => {
          x.beginPath();
          L.forEach((p, i) => x[i ? "lineTo" : "moveTo"](...P(p)));
          shut && x.closePath();
        };
      x.save();
      x.beginPath();
      x.rect(Z * k, 0, Z, Z);
      x.clip();
      x.fillStyle = x.strokeStyle = "#f00";
      x.lineCap = x.lineJoin = "round";
      x.filter = "blur(1.1px)";
      for (const f of A.f) {
        go(smoothP(f, 1), 1);
        x.fill();
      }
      for (const l of A.l) {
        go(smoothP(l.slice(0, -1), 0));
        x.lineWidth = l[l.length - 1] * 2 * A.z * K;
        x.stroke();
      }
      x.restore();
    });
    const oo = [0, 0, 0, 0],
      d = x.getImageData(0, 0, Z * 4, Z);
    ARTS.forEach((A, k) => {
      if (A.w)
        for (let j = 0; j < Z; j++)
          for (let i = 0; i < Z; i++) {
            const nn = nz(i * 0.011, j * 0.011, k * 3, oo),
              p = [(i - Z / 2) / K / A.z + (nn[1] - 0.5) * 0.1, ((Z / 2 - j) / K + 0.04) / A.z + (nn[0] - 0.5) * 0.16];
            if (A.w(p)) {
              const o = (j * Z * 4 + Z * k + i) * 4;
              d.data[o + 1] = d.data[o];
              d.data[o] = 0;
            }
          }
    });
    ARTX = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, ARTX);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, Z * 4, Z, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(d.data.buffer));
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return ARTX;
  };
  const smoothP = (P, shut) => {
    const n = P.length,
      o = [],
      k = 8,
      at = (i) => (shut ? P[(i + n) % n] : P[cl(i, 0, n - 1)]);
    for (let i = 0; i < (shut ? n : n - 1); i++)
      for (let j = 0; j < k; j++) {
        const t = j / k,
          a = at(i - 1),
          b = at(i),
          c = at(i + 1),
          d = at(i + 2);
        o.push(
          [0, 1].map((e) => {
            const m0 = (c[e] - a[e]) * 0.42,
              m1 = (d[e] - b[e]) * 0.42,
              t2 = t * t,
              t3 = t2 * t;
            return (2 * t3 - 3 * t2 + 1) * b[e] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c[e] + (t3 - t2) * m1;
          }),
        );
      }
    if (!shut) o.push(P[n - 1]);
    return o;
  };
  const paint = (A) => {
    const cr = smoothP;
    const pool = [],
      bx = (P) =>
        P.reduce(
          (b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])],
          [9, 9, -9, -9],
        ),
      far = (x, y, b) => x < b[0] - 0.08 || y < b[1] - 0.08 || x > b[2] + 0.08 || y > b[3] + 0.08,
      F = A.f.map((p) => cr(p, 1)),
      L = A.l.map((p) => ({ w: p[p.length - 1], p: cr(p.slice(0, -1), 0) })),
      FB = F.map(bx),
      LB = L.map((l) => bx(l.p)),
      o = [0, 0, 0, 0],
      sd = (x, y, P, shut) => {
        let d = 9,
          inn = false;
        for (let i = 0, n = P.length, e = shut ? n : n - 1; i < e; i++) {
          const a = P[i],
            b = P[(i + 1) % n],
            dx = b[0] - a[0],
            dy = b[1] - a[1],
            h = cl(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy + 1e-9));
          d = Math.min(d, Math.hypot(x - a[0] - dx * h, y - a[1] - dy * h));
          if (shut && a[1] > y !== b[1] > y && x < (dx * (y - a[1])) / dy + a[0]) inn = !inn;
        }
        return shut ? (inn ? -d : d) : d;
      };
    return {
      c: A.c,
      pt() {
        if (pool.length > 2600) {
          const b = pool[(rnd() * pool.length) | 0];
          return [b[0] + gs() * 0.012, b[1] + gs() * 0.012, b[2]];
        }
        const p = this.pt1();
        pool.push(p);
        return p;
      },
      pt1() {
        for (;;) {
          const x = (rnd() - 0.5) * 3.5,
            y = (rnd() - 0.5) * 2.1;
          let d = 9;
          L.forEach((l, i) => {
            if (!far(x, y, LB[i])) d = Math.min(d, sd(x, y, l.p, 0) - l.w);
          });
          if (d > -0.004)
            F.forEach((f, i) => {
              if (!far(x, y, FB[i])) d = Math.min(d, sd(x, y, f, 1));
            });
          if (d > 0.08) continue;
          nz(x * 2.6 + A.z * 9, y * 2.6 + 3, 1, o);
          const e = o[0],
            q =
              d < 0
                ? (0.16 + 0.84 * Math.exp(d * 34)) * ss(0.24, 0.5, e + 0.1 * o[1])
                : Math.exp(-d * 70) * 0.45 * o[2];
          if (rnd() > q) continue;
          const W = A.w && A.w([x, y]) ? [0.86, 0.74, 0.56] : 0;
          return [x * A.z, y * A.z - 0.04, W];
        }
      },
    };
  };
  const PIG = [
    [0.62, 0.17, 0.07],
    [0.8, 0.66, 0.46],
    [0.42, 0.1, 0.05],
  ];
  const EL = {
    H: [[0.86, 0.9, 1], 0.24],
    C: [[0.62, 0.58, 0.6], 0.36],
    N: [[0.34, 0.52, 1], 0.36],
    O: [[1, 0.36, 0.26], 0.35],
    P: [[1, 0.72, 0.24], 0.46],
    X: [[0.8, 0.75, 0.8], 0],
  };
  const LETC = [
    [1, 0.62, 0.26],
    [0.36, 0.8, 1],
    [0.55, 1, 0.56],
    [1, 0.42, 0.62],
  ];
  const mol = (A, B) => {
    let t = 0;
    const cum = [];
    A.forEach((a) => {
      t += EL[a[0]][1] ** 2 * 3.2;
      cum.push(t);
    });
    B.forEach((b) => {
      t += 0.17 * (b[2] || 1);
      cum.push(t);
    });
    return { A, B, cum, t };
  };
  const atomPt = (m, sc) => {
    const g = rnd() * m.t;
    let k = 0;
    while (m.cum[k] < g) k++;
    if (k < m.A.length) {
      const a = m.A[k],
        e = EL[a[0]],
        p = ball(e[1]);
      return [(a[1] + p[0]) * sc, (a[2] + p[1]) * sc, ((a[3] || 0) + p[2]) * sc, e[0], 0.9];
    }
    const b = m.B[k - m.A.length],
      a = m.A[b[0]],
      c = m.A[b[1]],
      t = 0.22 + 0.56 * rnd(),
      o = b[2] > 1 ? (rnd() < 0.5 ? -0.12 : 0.12) : 0,
      dx = c[1] - a[1],
      dy = c[2] - a[2],
      l = Math.hypot(dx, dy) || 1,
      w = rnd() * TAU;
    return [
      (mix(a[1], c[1], t) - (dy / l) * o + Math.cos(w) * 0.05) * sc,
      (mix(a[2], c[2], t) + (dx / l) * o + Math.sin(w) * 0.05) * sc,
      (mix(a[3] || 0, c[3] || 0, t) + Math.sin(w * 3) * 0.05) * sc,
      lerp3(EL[a[0]][0], EL[c[0]][0], t),
      0.4,
    ];
  };
  const MOL = {
    hcn: mol(
      [
        ["H", -1.05, 0],
        ["C", 0, 0],
        ["N", 1.1, 0],
      ],
      [
        [0, 1],
        [1, 2, 3],
      ],
    ),
    water: mol(
      [
        ["O", 0, 0],
        ["H", -0.76, -0.58],
        ["H", 0.76, -0.58],
      ],
      [
        [0, 1],
        [0, 2],
      ],
    ),
    form: mol(
      [
        ["C", 0, 0],
        ["O", 0, 1.15],
        ["H", -0.88, -0.55],
        ["H", 0.88, -0.55],
      ],
      [
        [0, 1, 2],
        [0, 2],
        [0, 3],
      ],
    ),
    ammo: mol(
      [
        ["N", 0, 0, 0.2],
        ["H", 0.9, 0, -0.15],
        ["H", -0.45, 0.78, -0.15],
        ["H", -0.45, -0.78, -0.15],
      ],
      [
        [0, 1],
        [0, 2],
        [0, 3],
      ],
    ),
    cyan: mol(
      [
        ["N", -1.15, 0],
        ["C", 0, 0],
        ["N", 1.2, 0],
        ["H", 1.75, 0.72],
        ["H", 1.75, -0.72],
      ],
      [
        [0, 1, 3],
        [1, 2],
        [2, 3],
        [2, 4],
      ],
    ),
    phos: mol(
      [
        ["P", 0, 0, 0],
        ["O", 0.85, 0.85, 0.5],
        ["O", -0.85, -0.85, 0.5],
        ["O", -0.85, 0.85, -0.5],
        ["O", 0.85, -0.85, -0.5],
      ],
      [
        [0, 1],
        [0, 2],
        [0, 3, 2],
        [0, 4],
      ],
    ),
    cyac: mol(
      [
        ["H", -3, 0],
        ["C", -1.95, 0],
        ["C", -0.75, 0],
        ["C", 0.55, 0],
        ["N", 1.7, 0],
      ],
      [
        [0, 1],
        [1, 2, 3],
        [2, 3],
        [3, 4, 3],
      ],
    ),
  };
  const pv = (a, r = 1, x = 0, y = 0) => [x + r * Math.cos((a * Math.PI) / 180), y + r * Math.sin((a * Math.PI) / 180)];
  const NUC = (L) => {
    const A = [],
      B = [];
    const at = (e, p, z = 0) => A.push([e, p[0], p[1], z]) - 1;
    if (L === "A" || L === "G") {
      const X = 1.554,
        r = 0.8507,
        C4 = at("C", pv(-30)),
        C5 = at("C", pv(30)),
        C6 = at("C", pv(90)),
        N1 = at("N", pv(150)),
        C2 = at("C", pv(210)),
        N3 = at("N", pv(270)),
        N9 = at("N", pv(288, r, X)),
        C8 = at("C", pv(0, r, X)),
        N7 = at("N", pv(72, r, X));
      B.push(
        [C4, C5, 2],
        [C5, C6],
        [C6, N1, 2],
        [N1, C2],
        [C2, N3, 2],
        [N3, C4],
        [C4, N9],
        [N9, C8],
        [C8, N7, 2],
        [N7, C5],
      );
      const h8 = at("H", pv(0, r + 0.95, X));
      B.push([C8, h8]);
      if (L === "A") {
        const n = at("N", pv(90, 2)),
          h = at("H", pv(210, 1.9));
        const a = at("H", [-0.8, 2.45]),
          b = at("H", [0.8, 2.45]);
        B.push([C6, n], [C2, h], [n, a], [n, b]);
      } else {
        const o = at("O", pv(90, 2)),
          n = at("N", pv(210, 2)),
          a = at("H", [-1.8, -1.9]),
          b = at("H", [-2.6, -0.7]),
          h = at("H", pv(150, 1.9));
        B.push([C6, o, 2], [C2, n], [n, a], [n, b], [N1, h]);
      }
      const q = pv(288, r, X),
        c = Math.cos((-18 * Math.PI) / 180),
        s = Math.sin((-18 * Math.PI) / 180);
      A.forEach((a) => {
        const x = a[1] - q[0],
          y = a[2] - q[1];
        a[1] = x * c - y * s;
        a[2] = x * s + y * c;
      });
    } else {
      const N1 = at("N", pv(270)),
        C2 = at("C", pv(210)),
        N3 = at("N", pv(150)),
        C4 = at("C", pv(90)),
        C5 = at("C", pv(30)),
        C6 = at("C", pv(330)),
        o = at("O", pv(210, 2)),
        h5 = at("H", pv(30, 1.9)),
        h6 = at("H", pv(330, 1.9));
      B.push(
        [N1, C2],
        [C2, N3],
        [N3, C4, L === "C" ? 2 : 1],
        [C4, C5, L === "C" ? 1 : 2],
        [C5, C6, 2],
        [C6, N1],
        [C2, o, 2],
        [C5, h5],
        [C6, h6],
      );
      if (L === "U") {
        const q = at("O", pv(90, 2)),
          h = at("H", pv(150, 1.9));
        B.push([C4, q, 2], [N3, h]);
      } else {
        const q = at("N", pv(90, 2)),
          a = at("H", [-0.8, 2.45]),
          b = at("H", [0.8, 2.45]);
        B.push([C4, q], [q, a], [q, b]);
      }
      A.forEach((a) => (a[2] += 1));
    }
    const y = -1.95,
      r = 0.8507,
      S = [
        ["C", 0, -1.1, 0],
        ["C", ...pv(18, r, 0, y), 0.12],
        ["C", ...pv(306, r, 0, y), -0.1],
        ["C", ...pv(234, r, 0, y), 0.1],
        ["O", ...pv(162, r, 0, y), -0.1],
        ["O", 1.72, -1.55, 0.3],
        ["O", 1.15, -3.25, -0.25],
        ["C", -1.2, -3.35, 0.2],
        ["X", 0, 0],
        ["X", -1.95, -3.55, 0.1],
      ];
    return [
      mol(
        [
          ["P", -2.75, -2.85, 0.1],
          ["O", -1.95, -3.55, 0.1],
          ["O", -3.65, -3.5, 0.4],
          ["O", -3.3, -2.0, 0.5],
          ["O", -2.3, -2.3, -0.8],
        ],
        [
          [0, 1],
          [0, 2],
          [0, 3, 2],
          [0, 4],
        ],
      ),
      mol(S, [
        [0, 1],
        [1, 2],
        [2, 3],
        [3, 4],
        [4, 0],
        [1, 5],
        [2, 6],
        [3, 7],
        [0, 8],
        [7, 9],
      ]),
      mol(A, B),
    ];
  };
  const SHAPE = [
    (put, n) => {
      const d = D.face,
        o = [0, 0, 0, 0];
      for (let i = 0; i < n; i++) {
        const k = i % d.n,
          e = i >= d.n ? 0.006 : 0,
          x = d.p[k * 3] / 8000,
          y = d.p[k * 3 + 1] / 8000,
          z = d.p[k * 3 + 2] / 8000,
          b = d.b[k] / 255,
          h = d.h[k] / 255;
        const w = cl(h * 1.35);
        const hair = Math.max(0, Math.hypot(x * 0.95, (y - 0.1) * 0.8) - 1.05);
        nz(x * 2, y * 2, z * 2, o);
        let c = lerp3([0.36, 0.5, 1.0], [1.0, 0.56, 0.28], w);
        if (w < 0.05) c = lerp3(c, [0.8, 0.62, 0.72], cl(0.55 - Math.abs(x + 0.15) * 0.7) * 0.8);
        const L =
          (hair > 0.02 ? 0.6 : 0.5) *
          Math.pow(b, hair > 0.02 ? 1 : 2.1) *
          (0.72 + 0.6 * o[1]) *
          (NP < 100000 ? 1.5 : 1);
        put(
          i,
          (x + gs() * e) * 0.72,
          (y + gs() * e) * 0.72 - 0.1,
          z * 0.72 - 0.32,
          0.9 + 0.5 * rnd() ** 4,
          c[0] * L,
          c[1] * L,
          c[2] * L,
          b,
        );
      }
    },
    (put, n) => {
      const S = [];
      while (S.length < 130) {
        const p = ball(Math.cbrt(rnd()));
        S.push([p[0] * 2.7, p[1] * 1.25, p[2] * 1.5]);
      }
      const E = [];
      S.forEach((a, i) =>
        S.map((b, j) => [Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), j])
          .sort((p, q) => p[0] - q[0])
          .slice(1, 4)
          .forEach((q) => {
            if (i < q[1] || rnd() < 0.4) E.push([a, S[q[1]], rnd()]);
          }),
      );
      for (let i = 0; i < n; i++) {
        if (rnd() < 0.15) {
          const k = (rnd() * S.length) | 0,
            s = S[k],
            r = Math.abs(gs()) * 0.035 * (k % 7 ? 1 : 2.4),
            p = ball(r),
            w = ((k * 37) % 10) / 10;
          const c = lerp3([1, 0.78, 0.5], [0.55, 0.72, 1], w);
          put(i, s[0] + p[0], s[1] + p[1], s[2] + p[2], 1.4, c[0] * 0.6, c[1] * 0.6, c[2] * 0.6, 0);
        } else if (rnd() < 0.06) {
          const p = ball(1.2 + rnd() * 2.4);
          put(i, p[0] * 1.4, p[1], p[2], 0.7, 0.22, 0.26, 0.4, 0);
        } else {
          const e = E[(rnd() * E.length) | 0],
            t = rnd(),
            b = Math.sin(t * Math.PI),
            p = lerp3(e[0], e[1], t),
            q = 0.005 + 0.012 * b;
          const w = e[2];
          const c = lerp3([1, 0.62, 0.32], [0.38, 0.62, 1], w);
          put(
            i,
            p[0] + gs() * q,
            p[1] + b * 0.1 * (w - 0.5) + gs() * q,
            p[2] + b * 0.16 * (w - 0.3) + gs() * q,
            t,
            c[0] * 0.8,
            c[1] * 0.8,
            c[2] * 0.8,
            1,
          );
        }
      }
    },
    (put, n) => {
      const w = [0, 0, 0, 0],
        q = [0, 0, 0, 0],
        f = (x, y, z) => {
          nz(x, y, z, w);
          nz(x + 0.9 * (w[2] - 0.5), y + 0.9 * (w[3] - 0.5), z + 0.9 * (w[0] - 0.5), q);
          return q;
        };
      const keep = [];
      for (let i = 0; i < n; i++) {
        let x, y, z, hot;
        if (i % 5 && keep.length > 200) {
          const k = keep[(rnd() * keep.length) | 0];
          const j = k[3] > 0.5 ? 0.07 : 0.035;
          x = k[0] + gs() * j;
          y = k[1] + gs() * j;
          z = k[2] + gs() * j;
          hot = k[3];
        } else {
          x = rnd() * 16;
          y = rnd() * 16;
          z = rnd() * 16;
          const e = 0.05;
          for (let k = 0; k < 6; k++) {
            f(x, y, z);
            const a = q[0] - 0.5,
              b = q[1] - 0.5;
            if (a * a + b * b < 0.0006) break;
            const g = [];
            for (const d of [
              [e, 0, 0],
              [0, e, 0],
              [0, 0, e],
            ]) {
              f(x + d[0], y + d[1], z + d[2]);
              g.push([(q[0] - 0.5 - a) / e, (q[1] - 0.5 - b) / e]);
            }
            const A = g.map((h) => 2 * (a * h[0] + b * h[1])),
              s = A[0] ** 2 + A[1] ** 2 + A[2] ** 2 + 1e-4,
              m = cl(((a * a + b * b) / s) * 1.6, 0, 3);
            x -= cl(A[0] * m, -0.4, 0.4);
            y -= cl(A[1] * m, -0.4, 0.4);
            z -= cl(A[2] * m, -0.4, 0.4);
          }
          f(x, y, z);
          hot = ss(0.5, 0.72, q[2]);
          keep.push([x, y, z, hot]);
        }
        const c = lerp3([0.5, 0.36, 1], [1, 0.72, 0.44], hot);
        const X = (x - 8) * 0.4,
          Y = (y - 8) * 0.4,
          Z = (z - 8) * 0.24,
          v = Math.max(0.25, 1 - Math.hypot(X, Y, Z) / 4.4) * (1.0 + 0.6 * hot);
        put(i, X, Y, Z, 0.8 + hot * 0.7, c[0] * v, c[1] * v, c[2] * v, rnd());
      }
    },
    (put, n) => {
      for (let i = 0; i < n; i++) {
        if (rnd() < 0.24) {
          if (rnd() < 0.6) {
            const p = ball(0.115 * Math.cbrt(rnd()));
            put(i, 1.08 + p[0], 0.1 + p[1], p[2], 0, 0.5, 0.1, 0.035, 1);
          } else {
            const t = rnd() ** 1.3,
              a = -t * 3.4,
              r = mix(1.03, 0.62, t),
              w = 0.02 + 0.05 * t;
            put(
              i,
              Math.cos(a) * r + gs() * w,
              0.1 * (1 - t) + gs() * w * 0.4,
              Math.sin(a) * r + gs() * w,
              t,
              0.42,
              0.13,
              0.05,
              1,
            );
          }
        } else {
          const a = rnd() * TAU,
            r = 0.34 + 2.6 * rnd() ** 1.5;
          put(i, Math.cos(a) * r, gs() * 0.02, Math.sin(a) * r, 0.8, 0.16, 0.055, 0.035, 0);
        }
      }
    },
    (put, n) => {
      for (let i = 0; i < n; i++) {
        const a = rnd() * TAU,
          r = 0.34 + 2.6 * rnd();
        const q = rnd();
        const c = q < 0.62 ? [1, 0.52, 0.24] : q < 0.86 ? [0.95, 0.85, 0.75] : [0.42, 0.5, 1];
        const v = 0.3;
        put(
          i,
          Math.cos(a) * r,
          gs() * 0.045 * (q > 0.86 ? 3 : 1),
          Math.sin(a) * r,
          0.9 + rnd() * 0.5,
          c[0] * v,
          c[1] * v,
          c[2] * v,
          0,
        );
      }
    },
    (put, n) => {
      const o = [0, 0, 0, 0];
      for (let i = 0; i < n; i++) {
        const p = ball(2.7 * Math.cbrt(rnd()));
        const l = Math.hypot(...p);
        nz((p[0] / l) * 3.2 + 4, (p[1] / l) * 3.2 + 4, (p[2] / l) * 3.2 + 4 + l * 0.5, o);
        const c =
          o[0] > 0.5
            ? lerp3([1, 0.72, 0.4], [1, 0.95, 0.85], cl((o[0] - 0.5) * 4))
            : lerp3([1, 0.45, 0.18], [0.45, 0.5, 1], cl((0.5 - o[0]) * 3));
        const v = 0.2;
        put(i, p[0], p[1], p[2], 0.8 + 0.8 * rnd() ** 3, c[0] * v, c[1] * v, c[2] * v, 0);
      }
    },
    (put, n) => {
      for (let i = 0; i < n; i++) {
        const q = rnd();
        let r,
          a,
          y,
          c,
          v,
          z = 0.9;
        if (q < 0.18) {
          r = Math.abs(gs()) * 0.26;
          a = rnd() * TAU;
          y = gs() * 0.1 * Math.exp(-r * 3);
          c = [1, 0.8, 0.52];
          v = 0.26;
        } else if (q < 0.9) {
          r = 0.14 + 1.75 * rnd() ** 0.85;
          const arm = (rnd() * 2) | 0,
            sp = (q < 0.46 ? 0.13 : 0.52) * (0.6 + r * 0.55);
          a = arm * Math.PI + Math.log(r / 0.14) * 2.35 + ((gs() * sp) / (0.35 + r)) * 0.8;
          if (rnd() < 0.28) a += Math.PI / 2 + 0.2;
          y = gs() * 0.028;
          const w = rnd();
          c = w < 0.13 ? [1, 0.34, 0.46] : w < 0.62 ? [0.5, 0.68, 1] : [1, 0.86, 0.7];
          v = (w < 0.13 ? 0.6 : 0.5) * (1.15 - r * 0.42) * (0.35 + 1.3 * rnd() ** 3);
          z = w < 0.13 ? 1.6 : 0.8 + 1.1 * rnd() ** 8;
        } else {
          const p = ball(2.6 * Math.cbrt(rnd()));
          r = Math.hypot(p[0], p[2]);
          a = Math.atan2(p[2], p[0]);
          y = p[1];
          c = [0.6, 0.7, 1];
          v = 0.14;
        }
        put(i, Math.cos(a) * r, y, Math.sin(a) * r, z, c[0] * v, c[1] * v, c[2] * v, rnd());
      }
    },
    (put, n) => {
      const PL = [
        [0.46, 0.022, [0.95, 0.62, 0.4]],
        [0.66, 0.036, [1, 0.8, 0.52]],
        [0.9, 0.04, [0.34, 0.62, 1]],
        [1.14, 0.028, [1, 0.42, 0.24]],
        [1.56, 0.085, [0.95, 0.74, 0.52]],
      ];
      for (let i = 0; i < n; i++) {
        if (rnd() < 0.1) {
          const q = PL[(rnd() * 5) | 0],
            p = ball(q[1] * Math.cbrt(rnd()));
          const v = 0.05 * (1.1 + (p[1] / q[1]) * 0.8) * (0.05 / q[1]);
          put(i, p[0], p[1], p[2], q[0], q[2][0] * v, q[2][1] * v, q[2][2] * v, 1);
          continue;
        }
        let r;
        for (;;) {
          r = 0.34 + 1.75 * rnd() ** 0.8;
          let g = 1;
          for (const q of PL) g *= 1 - 0.92 * Math.exp(-(((r - q[0]) / (0.035 + q[1] * 0.6)) ** 2));
          if (rnd() < g * (0.55 + 0.45 * Math.sin(r * 46))) break;
        }
        const a = rnd() * TAU,
          c = lerp3([1, 0.58, 0.28], [0.5, 0.46, 0.62], cl((r - 0.4) / 1.4)),
          v = 0.4 * (1.2 - r * 0.35);
        put(
          i,
          Math.cos(a) * r,
          gs() * 0.022 * (0.4 + r),
          Math.sin(a) * r,
          0.8 + 0.6 * rnd() ** 4,
          c[0] * v,
          c[1] * v,
          c[2] * v,
          0,
        );
      }
    },
    (put, n) => {
      const O = [];
      for (let i = 0; i < 46; i++) {
        const p = ball(0.26 + 0.44 * Math.cbrt(rnd()));
        O.push([p, 0.025 + 0.055 * rnd(), rnd(), ball(1)]);
      }
      for (let i = 0; i < n; i++) {
        const q = rnd();
        if (q < 0.36) {
          const p = ball(0.86);
          const v = 0.105;
          put(i, p[0], p[1], p[2], 0.75, 0.35 * v * 2, 0.95 * v * 2, 0.88 * v * 2, 0);
        } else if (q < 0.66) {
          const o = O[(rnd() * O.length) | 0],
            p = ball(o[1] * (rnd() < 0.7 ? 1 : Math.cbrt(rnd()))),
            t = (rnd() - 0.5) * o[1] * 3;
          const c = o[2] < 0.4 ? [1, 0.55, 0.3] : o[2] < 0.75 ? [0.45, 0.95, 0.72] : [0.95, 0.45, 0.75],
            v = 0.21;
          put(
            i,
            o[0][0] + p[0] + o[3][0] * t,
            o[0][1] + p[1] + o[3][1] * t,
            o[0][2] + p[2] + o[3][2] * t,
            0.8,
            c[0] * v,
            c[1] * v,
            c[2] * v,
            0.5,
          );
        } else {
          let y = rnd() * 2 - 1;
          let s;
          if (rnd() < 0.72) s = rnd() < 0.5 ? 1 : -1;
          else {
            y = Math.round(y * 13) / 13;
            s = rnd() * 2 - 1;
          }
          const c = Math.abs(s) === 1 ? [1, 0.74, 0.42] : s > 0 ? [0.55, 0.8, 1] : [1, 0.55, 0.62],
            v = 0.4;
          put(i, y * 7.5 + gs() * 0.03, y + gs() * 0.008, s, 1, c[0] * v, c[1] * v, c[2] * v, 1);
        }
      }
    },
    (put, n) => {
      const PAL = [
        [1, 0.66, 0.52],
        [0.45, 0.75, 1],
        [0.85, 0.5, 0.9],
        [0.5, 0.95, 0.9],
        [0.6, 0.7, 1],
      ];
      const bw = (s) => 0.17 * Math.pow(Math.max(0, Math.sin(Math.PI * (0.1 + 0.78 * s))), 0.8);
      for (let i = 0; i < n; i++) {
        const w = rnd();
        if (w < 0.58) {
          const id = w < 0.47 ? 0 : 1 + ((rnd() * 4) | 0),
            big = id === 0,
            v0 = big ? 1.18 : 0.74,
            c = PAL[id],
            q = rnd(),
            nt = big ? 44 : 16;
          if (q < 0.4) {
            const v = rnd() ** 0.75,
              L = (0.14 + 0.1 * v) * v0,
              rib = rnd() < 0.2 ? (Math.round(rnd() * 32) / 32) * TAU + gs() * 0.006 : rnd() * TAU;
            put(i, rib, v, 0, id, c[0] * L, c[1] * L, c[2] * L, 0);
          } else if (q < 0.45) {
            const k = (rnd() * 4) | 0,
              a = (rnd() - 0.5) * 4.8,
              L = 0.17 * v0;
            put(i, (k / 4) * TAU + 0.5, a, gs() * 0.05, id, L, c[1] * L * 1.1, c[2] * L * 0.95, 0.25);
          } else if (q < 0.49) {
            const L = 0.15 * v0;
            put(i, rnd() * TAU, 1, gs() * 0.007, id, c[0] * L, c[1] * L, c[2] * L, 0);
          } else if (q < 0.79) {
            const k = (rnd() * nt) | 0,
              L = 0.21 * v0;
            put(
              i,
              ((k + 0.5) / nt) * TAU,
              rnd() ** 1.25,
              (k * 0.618) % 1,
              id,
              c[0] * L,
              c[1] * L * 0.95,
              c[2] * L * 1.1,
              1,
            );
          } else {
            const k = (rnd() * 4) | 0,
              e = rnd() < 0.45 ? (rnd() < 0.5 ? -1 : 1) : rnd() * 2 - 1,
              L = (Math.abs(e) === 1 ? 0.24 : 0.13) * v0;
            put(i, (k / 4) * TAU + 0.3, rnd() ** 0.9, e, id, c[0] * L, c[1] * L * 0.82, c[2] * L * 0.84, 0.75);
          }
        } else if (w < 0.65) {
          const id = 5 + ((rnd() * 2) | 0),
            row = rnd() < 0.5;
          put(
            i,
            row ? (((rnd() * 8) | 0) / 8) * TAU + (rnd() - 0.5) * 0.2 : rnd() * TAU,
            row ? ((Math.floor(rnd() * 38) + 0.5) / 38) * 0.8 + 0.07 + gs() * 0.0012 : rnd(),
            row ? 1 : 0,
            id,
            0.135,
            0.19,
            0.235,
            1,
          );
        } else if (w < 0.72) {
          const u = Math.sqrt(rnd()),
            st = rnd() < 0.34;
          put(i, u, st ? 0 : rnd() ** 1.3, rnd() * 2 - 1, 7, 0.18, 0.215, 0.39, 1);
        } else if (w < 0.81) {
          const q = rnd(),
            sd = rnd() < 0.5 ? -1 : 1;
          let x,
            y,
            L = 0.1;
          if (q < 0.24) {
            x = rnd();
            y = (rnd() * 2 - 1) * bw(x);
            if (rnd() < 0.4) x = (Math.floor(x * 14) + 0.5) / 14 + gs() * 0.003;
          } else if (q < 0.74) {
            const k = (rnd() * 13) | 0,
              s = 0.05 + (k / 13) * 0.8,
              l = rnd(),
              ln = 0.3 * Math.pow(Math.sin(Math.PI * (0.16 + (0.72 * (k + 0.5)) / 13)), 0.8),
              e = rnd() < 0.6 ? (rnd() < 0.5 ? -1 : 1) : rnd() * 2 - 1;
            x = s - 0.1 * l * l + e * 0.036 * Math.pow(1 - l, 0.45) * (1 + 0.3 * l);
            y = sd * (bw(s) * 0.9 + l * ln);
            L = Math.abs(e) === 1 ? 0.15 : 0.07;
          } else if (q < 0.88) {
            const l = rnd(),
              a = l * 3.3,
              r = 0.15 * (1 - 0.42 * l);
            x = 0.97 + Math.sin(a) * r;
            y = sd * (0.055 + (1 - Math.cos(a)) * r * 0.62);
            if (rnd() < 0.45) {
              const k = Math.round(l * 11) / 11,
                b = k * 3.3,
                g = rnd() * 0.055 * (1 - 0.5 * k);
              x = 0.97 + Math.sin(b) * (0.15 * (1 - 0.42 * k) - g);
              y = sd * (0.055 + (1 - Math.cos(b)) * 0.15 * (1 - 0.42 * k) * 0.62 - g * 0.25);
            }
            L = 0.17;
          } else if (q < 0.95) {
            const a = rnd() * TAU,
              r = 0.04 * Math.sqrt(rnd() < 0.5 ? 1 : rnd());
            x = 0.9 + Math.cos(a) * r;
            y = sd * (0.165 + Math.sin(a) * r * 0.8);
            L = 0.3;
          } else {
            const k = (rnd() * 3) | 0,
              l = rnd();
            x = 0.03 - l * (0.2 - 0.03 * k);
            y = sd * (0.02 + l * (0.07 + 0.075 * k));
            L = 0.13;
          }
          put(i, x, y, gs() * 0.006, 8, L * 1.0, L * 1.6, L * 1.9, 1);
        } else if (w < 0.872) {
          const q = rnd(),
            sd = rnd() < 0.5 ? -1 : 1,
            bo = (u) => 0.088 * Math.pow(Math.max(0, Math.sin(Math.PI * (0.12 + 0.78 * u))), 0.6);
          let x,
            y,
            z = 0,
            c = [0.1, 0.3, 0.24],
            L = 0.62;
          if (q < 0.24) {
            x = rnd();
            if (rnd() < 0.5) x = (Math.floor(x * 15) + 0.5) / 15 + gs() * 0.003;
            y = (rnd() * 2 - 1) * bo(x);
            z = 0.035 * (1 - (y / bo(x)) ** 2);
          } else if (q < 0.6) {
            const k = (rnd() * 15) | 0,
              u = 0.05 + (k / 15) * 0.86,
              l = rnd(),
              ln = 0.125 * Math.pow(Math.sin(Math.PI * (0.15 + (0.72 * (k + 0.5)) / 15)), 0.8),
              e = rnd() < 0.62 ? (rnd() < 0.5 ? -1 : 1) : rnd() * 2 - 1;
            x = u - 0.06 * l * l + e * 0.029 * Math.pow(1 - l, 0.45);
            y = sd * (bo(u) * 0.9 + l * ln);
            L = Math.abs(e) === 1 ? 1 : 0.42;
          } else if (q < 0.69) {
            const k = (rnd() * 3) | 0,
              l = rnd();
            x = 0.03 - l * (0.1 + 0.02 * k);
            y = sd * (0.02 + l * (0.03 + 0.035 * k));
            z = l * (0.15 - 0.03 * k);
            L = 0.9;
          } else if (q < 0.81) {
            const k = (rnd() * 5) | 0,
              g = [
                [0.965, -0.072],
                [0.965, 0.072],
                [0.93, -0.04],
                [0.93, 0.04],
                [0.985, 0],
              ][k],
              a = rnd() * TAU,
              R = 0.0215 * Math.sqrt(rnd() < 0.55 ? 1 : rnd());
            x = g[0] + Math.cos(a) * R;
            y = g[1] + Math.sin(a) * R;
            z = 0.075 + (k === 4 ? 0.02 : 0);
            c = [1, 0.72, 0.36];
            L = 0.55;
          } else {
            const l = Math.pow(rnd(), 0.8),
              a = rnd() * TAU,
              R = 0.017 * (1 - 0.35 * l),
              jw = l > 0.86 ? (l - 0.86) / 0.14 : 0;
            x = 1 + l;
            y = Math.cos(a) * R + (jw ? sd * 0.045 * Math.sin(jw * 2.4) : 0);
            z = Math.sin(a) * R;
            if (rnd() < 0.55) x = 1 + Math.round(l * 26) / 26;
            c = [0.55, 0.4, 0.24];
            L = jw ? 0.85 : 0.5;
          }
          put(i, x, y, z, 10, c[0] * L, c[1] * L, c[2] * L, 1);
        } else if (w < 0.916) {
          const q = rnd(),
            sd = rnd() < 0.5 ? -1 : 1,
            k = (rnd() * 7) | 0,
            l = rnd();
          if (q < 0.3)
            put(i, rnd() < 0.4 ? (Math.floor(rnd() * 26) + 0.5) / 26 : rnd(), rnd() * TAU, 0, 11, 0.26, 0.2, 0.36, 0.1);
          else if (q < 0.64) put(i, ((k + 0.6) / 7) * 0.8, l, sd, 11, 0.4, 0.34, 0.56, 0.4);
          else put(i, ((k + 0.5) / 7) * 0.84, l, sd, 11, 0.22, 0.17, 0.32, 0.7);
        } else if (w < 0.931) put(i, rnd() * 2 - 1, rnd() ** 2, rnd(), 12, 0.05, 0.09, 0.13, 1);
        else if (w < 0.98) {
          const q = rnd();
          if (q < 0.2)
            put(i, rnd() < 0.5 ? Math.round(rnd() * 34) / 34 : rnd(), rnd() * TAU, 0, 13, 0.22, 0.13, 0.12, 0.1);
          else {
            const k = (rnd() * 10) | 0,
              l = Math.pow(rnd(), 0.8),
              e = q < 0.45 ? 0 : (rnd() < 0.5 ? -1 : 1) * rnd();
            put(i, e ? Math.round(l * 22) / 22 : l, ((k + 0.5) / 10) * TAU, e, 13, 0.4, 0.2, 0.17, 0.9);
          }
        } else put(i, (rnd() - 0.5) * 6.4, (rnd() - 0.5) * 4.6, -rnd() * 2.4 + 0.5, 9, 0.1, 0.34, 0.36, 1);
      }
    },
    (put, n) => {
      const G = [],
        LF = [],
        BR = [];
      let tot = 0,
        tk = 0;
      const seg = (a, b, r0, r1, d) => {
        const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        tot += l * (r0 + r1 + 0.012);
        G.push([a, b, r0, r1, tot, d]);
      };
      const br = (p, d, l, r, dep) => {
        let q = p;
        const S = 5;
        for (let i = 0; i < S; i++) {
          d = v3.nor(v3.add(d, [(rnd() - 0.5) * 0.35, 0.1 - 0.05 * dep, (rnd() - 0.5) * 0.35]));
          const e = v3.add(q, v3.mul(d, l / S));
          seg(q, e, r * (1 - i / S), r * (1 - (i + 1) / S), 1);
          if (dep < 2 && i > 0) {
            for (let s = 0; s < 2; s++)
              if (rnd() < 0.62) br(e, v3.nor(v3.add(d, ball(0.95))), l * 0.46, r * 0.5, dep + 1);
          }
          q = e;
          if (dep >= 1) LF.push([q, l * 0.3]);
        }
        LF.push([q, l * 0.34]);
      };
      const tree = (x, z, h, k) => {
        const gy = (-1.3 * (4.2 - z)) / 4.2 - 0.12,
          base = [x, gy, z];
        h += Math.abs(gy) - 1.42;
        let p = base,
          dir = [(rnd() - 0.5) * 0.1, 1, 0];
        const N = 16;
        const pts = [p];
        for (let i = 0; i < N; i++) {
          dir = v3.nor(v3.add(dir, [(rnd() - 0.5) * 0.12, 0.1, (rnd() - 0.5) * 0.12]));
          const q = v3.add(p, v3.mul(dir, h / N));
          seg(p, q, 0.072 * k * (1 - (i / N) * 0.82), 0.072 * k * (1 - ((i + 1) / N) * 0.82), 0);
          p = q;
          pts.push(p);
        }
        for (let i = 5; i <= N; i++) {
          const t = i / N,
            m = 3;
          for (let j = 0; j < m; j++) {
            const a = rnd() * TAU;
            BR.push([
              pts[i],
              v3.nor([Math.cos(a), 0.3 + 0.3 * t, Math.sin(a) * 0.8]),
              h * 0.3 * (1.15 - t * 0.75),
              0.016 * k * (1.1 - t * 0.6),
              0,
            ]);
          }
        }
      };
      tree(-1.05, 0.15, 2.5, 1.25);
      tree(1.42, -0.1, 2.8, 1.35);
      tree(-2.35, -0.7, 2.6, 1.2);
      tree(2.75, -0.9, 2.6, 1.2);
      tree(0.25, -1.5, 2.4, 1.0);
      tree(-0.75, -2.4, 2.6, 1.0);
      tree(1.0, -2.8, 2.7, 1.0);
      tk = tot;
      BR.forEach((b) => br(...b));
      for (let i = 0; i < n; i++) {
        const q = rnd();
        if (q < 0.42) {
          const g = rnd() < 0.42 ? rnd() * tk : rnd() * tot;
          let lo = 0,
            hi = G.length - 1;
          while (lo < hi) {
            const m = (lo + hi) >> 1;
            if (G[m][4] < g) lo = m + 1;
            else hi = m;
          }
          const s = G[lo],
            t = rnd(),
            p = lerp3(s[0], s[1], t),
            r = mix(s[2], s[3], t),
            b = ball(r),
            lit = cl(((b[0] * 0.7 + b[1] * 0.4) / (r + 0.001)) * 0.6 + 0.35);
          const f = Math.exp(p[2] * 0.45);
          const v = 0.46 * f;
          put(
            i,
            p[0] + b[0],
            p[1] + b[1] * 0.4,
            p[2] + b[2],
            0.8,
            (0.2 + 0.85 * lit) * v,
            (0.18 + 0.62 * lit) * v,
            (0.14 + 0.3 * lit) * v,
            0,
          );
        } else if (q < 0.86) {
          const L = LF[(rnd() * LF.length) | 0],
            b = ball(L[1] * Math.cbrt(rnd()));
          const p = v3.add(L[0], [b[0], b[1] * 0.7, b[2]]);
          const lit = cl(0.35 + 0.35 * p[0] * 0.4 + 0.35 * (p[1] + 0.4) + b[1] * 3),
            f = Math.exp(p[2] * 0.42),
            v = 0.95 * f * (0.22 + 1.1 * rnd() ** 2);
          const c = lerp3([0.1, 0.42, 0.26], [0.95, 0.86, 0.34], lit * 0.85);
          put(i, p[0], p[1], p[2], 1 + 0.4 * rnd(), c[0] * v, c[1] * v, c[2] * v, 1);
        } else {
          const x = (rnd() - 0.5) * 9,
            z = 1.1 - rnd() * 4.4,
            fr = rnd() ** 2;
          const a = [0, 0, 0, 0];
          nz(x * 0.8, 1, z * 0.8, a);
          const v = 0.17 * Math.exp(z * 0.4);
          put(
            i,
            x + gs() * 0.05 * fr,
            (-1.3 * (4.2 - z)) / 4.2 - 0.1 + a[0] * 0.16 + fr * 0.24 * a[1],
            z,
            1,
            (0.45 + 0.7 * fr) * v * 2.4,
            (0.62 + 0.5 * fr) * v * 2.4,
            0.24 * v * 2.4,
            0.9,
          );
        }
      }
    },
    (put, n) => {
      const BL_ = Array.from({ length: 1500 }, () => {
        const z = 1.35 - rnd() ** 1.3 * 2.6;
        return [(rnd() - 0.5) * 8, z, (-1.0 * (4.2 - z)) / 4.2 - 0.1, 0.23 + 0.19 * rnd()];
      });
      const W = D.walk.w,
        per = D.walk.m,
        m = Math.min((n * 0.7) | 0, W * per);
      for (let i = 0; i < n; i++) {
        if (i < m) {
          const k = i % W,
            j = (i / W) | 0,
            b = k;
          const id = b * D.walk.m + j;
          const h = D.walk.hc[id],
            c =
              h < 255
                ? [
                    [1, 0.72, 0.38],
                    [1, 0.5, 0.2],
                    [1, 0.84, 0.62],
                    [0.95, 0.42, 0.22],
                    [0.7, 0.52, 1],
                    [0.45, 0.72, 1],
                  ][h]
                : [0.26, 0.146, 0.083];
          put(i, k, id % PW, Math.floor(id / PW), D.walk.step[b], ...c, h < 255 ? 1 : 0.98);
        } else if (rnd() < 0.8) {
          const g = BL_[(rnd() * BL_.length) | 0];
          const b = rnd();
          const v = 0.62 * Math.exp(-(1.3 - g[1]) * 0.3);
          put(i, g[0], g[2], g[1], b, 1 * v, 0.5 * v, 0.19 * v, g[3]);
        } else {
          const p = ball(1);
          put(i, p[0] * 3.4, p[1] * 1.4 + 0.2, p[2] * 1.8, 0.6, 0.26, 0.13, 0.07, 0);
        }
      }
    },
    (put, n) => {
      const o = [0, 0, 0, 0],
        AR = ARTS.map(paint);
      for (let i = 0; i < n; i++) {
        const q = rnd();
        if (q < 0.08) {
          put(i, (rnd() - 0.5) * 7, (rnd() - 0.5) * 6.4, 0, 0.8, 0.2, 0.12, 0.07, 0.3);
          continue;
        }
        if (q < 0.3) {
          const k = i & 7;
          for (;;) {
            const x = gs() * 0.4,
              y = gs() * 0.46 + 0.02,
              d = handSD(x, y);
            if (d < 0) continue;
            nz(x * 3 + (k & 3) * 7, y * 3, 1, o);
            if (rnd() > Math.exp(-d * (9.5 - 4 * o[0])) * (0.55 + 0.6 * o[1])) continue;
            const v = 0.46 * (0.6 + 0.6 * rnd());
            put(i, x, y, k, 1 + 0.6 * rnd() ** 5, 0.95 * v, 0.42 * v, 0.16 * v, 0.9);
            break;
          }
          continue;
        }
        if (q < 0.67) {
          const k = (((q - 0.3) / 0.37) * 4) | 0,
            a = AR[k],
            p = a.pt(),
            v = 0.5 * (0.55 + 0.65 * rnd()) * (NP < 1e5 ? 1.35 : 1);
          const c = p[2] ? p[2] : a.c;
          put(i, p[0] + [-1, 1, 2, 3][k] * 5.4, p[1], 0, 0.95 + 0.5 * rnd() ** 5, c[0] * v, c[1] * v, c[2] * v, 0.6);
          continue;
        }
        const H = HANDS[(rnd() ** 1.25 * HANDS.length) | 0],
          [hx, hy, s, ro, fl, pi] = H;
        for (;;) {
          const x = gs() * 0.44,
            y = gs() * 0.5 + 0.02,
            d = handSD(x, y);
          if (d < 0) continue;
          nz(x * 3 + hx, y * 3 + hy, 1, o);
          if (rnd() > Math.exp(-d * (8.5 - 4 * o[0])) * (0.55 + 0.6 * o[1])) continue;
          const c = Math.cos(ro),
            q = Math.sin(ro),
            X = x * fl * s,
            Y = y * s;
          const p = PIG[pi],
            v = 0.5 * (0.6 + 0.6 * rnd());
          put(i, hx + X * c - Y * q, hy + X * q + Y * c, 0, 1 + 0.6 * rnd() ** 5, p[0] * v, p[1] * v, p[2] * v, 0);
          break;
        }
      }
    },
    (put, n) => {
      const e = D.earth,
        R0 = 1.02,
        cum = new Float32Array(e.n);
      let t = 0;
      for (let i = 0; i < e.n; i++) {
        t += 0.35 + Math.pow(e.pop[i] / 255, 3) * 22;
        cum[i] = t;
      }
      const at = (lo, la, r, i, z, c, v, a) =>
        put(
          i,
          Math.cos(la) * Math.sin(lo) * r,
          Math.sin(la) * r,
          Math.cos(la) * Math.cos(lo) * r,
          z,
          c[0] * v,
          c[1] * v,
          c[2] * v,
          a,
        );
      for (let i = 0; i < n; i++) {
        if (rnd() < 0.66) {
          const g = rnd() * t;
          let lo = 0,
            hi = e.n - 1;
          while (lo < hi) {
            const m = (lo + hi) >> 1;
            if (cum[m] < g) lo = m + 1;
            else hi = m;
          }
          const p = e.pop[lo] / 255,
            j = 0.0015 + 0.01 * p * p;
          const c = lerp3([1, 0.56, 0.22], [1, 0.88, 0.68], rnd() * p);
          at(e.lo[lo] + gs() * j * 1.2, e.la[lo] + gs() * j, R0, i, 0.75 + 0.5 * p * p, c, 0.34 + 0.42 * p * rnd(), 1);
        } else {
          for (;;) {
            const u = rnd(),
              la = Math.asin(2 * rnd() - 1),
              lo = (u - 0.5) * TAU;
            if (e.is(lo, la)) {
              at(lo, la, R0, i, 0.7, [0.2, 0.34, 0.62], 0.22, 0);
              break;
            }
            if (rnd() < 0.03) {
              at(lo, la, R0, i, 0.6, [0.1, 0.2, 0.5], 0.16, 0);
              break;
            }
          }
        }
      }
    },
    (put, n) => {
      const K = [MOL.hcn, MOL.water, MOL.form, MOL.ammo, MOL.cyan, MOL.phos, MOL.cyac, MOL.hcn, MOL.water, MOL.phos],
        M = 64;
      for (let i = 0; i < n; i++) {
        const k = i % M,
          m = K[k % K.length],
          a = atomPt(m, 0.098);
        const v = 0.21;
        put(i, a[0], a[1], a[2], k, a[3][0] * v, a[3][1] * v, a[3][2] * v, a[4]);
      }
    },
    (put, n) => {
      const W = [NUC("A"), NUC("U"), NUC("G"), NUC("C")];
      const C = LETC;
      for (let i = 0; i < n; i++) {
        const L = i & 3,
          q = rnd(),
          P = q < 0.18 ? 0 : q < 0.44 ? 1 : 2,
          a = atomPt(W[L][P], 0.128);
        const c =
            P === 2
              ? lerp3(a[3], C[L], 0.72)
              : P === 1
                ? lerp3(a[3], [0.82, 0.8, 0.92], 0.5)
                : lerp3(a[3], [1, 0.74, 0.3], 0.6),
          v = P === 2 ? 0.25 : 0.21;
        put(i, a[0] + 0.1, a[1] + 0.02, a[2], L * 3 + P, c[0] * v, c[1] * v, c[2] * v, a[4]);
      }
    },
    (put, n) => {
      const sq = Array.from({ length: 45 }, () => (rnd() * 4) | 0),
        pr = [1, 0, 3, 2];
      for (let i = 0; i < n; i++) {
        const u = i % 90,
          k = u % 45,
          cp = u >= 45,
          L = cp ? pr[sq[k]] : sq[k],
          big = L === 0 || L === 2,
          q = rnd(),
          v = 0.2;
        let c;
        if (q < 0.4) {
          const f = rnd(),
            halo = q < 0.07,
            w = halo ? 1.0 : 2.1 + 0.7 * rnd();
          c = cp ? [0.62, 1, 0.9] : [1, 0.86, 0.62];
          put(
            i,
            (((rnd() * 4) | 0) * TAU) / 4,
            halo ? 0.03 + 0.045 * rnd() : 0.021 + gs() * 0.0022,
            rnd(),
            k + f * 0.999,
            c[0] * v * w,
            c[1] * v * w,
            c[2] * v * w,
            cp ? 0.75 : 0.25,
          );
        } else {
          const len = big ? 0.64 : 0.44,
            e = rnd(),
            t = Math.pow(rnd(), 0.85),
            edge = 0,
            vein = e < 0.34,
            hw = 0.06 * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.72)) * (vein ? 0.1 : 1),
            w = (vein ? 2.2 : 1.25) * (0.35 + 1.15 * t * t);
          c = LETC[L];
          put(
            i,
            t * len,
            gs() * 0.0022,
            edge ? (rnd() < 0.5 ? -1 : 1) * hw : (rnd() * 2 - 1) * hw,
            k,
            (c[0] * 0.86 + 0.14) * v * w,
            (c[1] * 0.86 + 0.14) * v * w,
            (c[2] * 0.86 + 0.14) * v * w,
            cp ? 1 : 0,
          );
        }
      }
    },
    (put, n) => {
      const o = [0, 0, 0, 0],
        o2 = [0, 0, 0, 0];
      for (let i = 0; i < n; i++) {
        let d, r, b;
        for (;;) {
          d = ball(1);
          nz(d[0] * 2.1 + 3, d[1] * 2.1 + 3, d[2] * 2.1 + 3, o);
          nz(d[0] * 4.7 + 9, d[1] * 4.7 + 9, d[2] * 4.7 + 9, o2);
          b = Math.min(Math.abs(o[0] - 0.5), Math.abs(o2[1] - 0.5) * 1.3, Math.abs(o[3] - 0.5) * 1.1);
          if (rnd() < Math.exp(-b * 46) + 0.05) break;
        }
        const q = rnd();
        r = (q < 0.5 ? 1.12 + 0.42 * o[2] : q < 0.8 ? 0.78 + 0.5 * o2[2] : 0.25 + 0.75 * rnd()) * (1 + gs() * 0.018);
        const c =
          q < 0.42
            ? [1, 0.3, 0.28]
            : q < 0.62
              ? [0.35, 0.92, 0.86]
              : q < 0.8
                ? [0.42, 0.62, 1]
                : q < 0.93
                  ? [1, 0.78, 0.36]
                  : [0.86, 0.52, 1];
        const v = (0.14 + 0.6 * Math.exp(-b * 60)) * (0.5 + rnd());
        put(i, d[0] * r, d[1] * r, d[2] * r, 0.8 + 1.0 * rnd() ** 6, c[0] * v, c[1] * v, c[2] * v, q);
      }
    },
    (put, n) => {
      const F = Array.from({ length: 300 }, () => [
        (rnd() - 0.5) * 6.4,
        1.1 - rnd() * 3.4,
        0.35 + 0.95 * rnd() ** 1.4,
        rnd(),
      ]);
      const o = [0, 0, 0, 0];
      for (let i = 0; i < n; i++) {
        const q = rnd();
        if (q < 0.62) {
          const k = (rnd() * F.length) | 0,
            f = F[k],
            m = 22,
            u = (Math.floor(rnd() * m) + 0.5) / m,
            p = ball(0.011 + 0.004 * f[3]),
            L = 0.42 * (0.35 + 0.9 * u) * Math.exp(f[1] * 0.35);
          const c = lerp3([0.12, 0.62, 0.42], [0.72, 1, 0.42], u * f[3]);
          put(i, u, p[0], p[2] + p[1] * 0.6, k + 0.5, c[0] * L, c[1] * L, c[2] * L, 1);
        } else if (q < 0.8) {
          const v = 0.34 * (0.5 + rnd());
          put(i, rnd() * TAU, rnd(), 0, rnd() * 300, 0.75 * v, 0.95 * v, 1 * v, 0.4);
        } else {
          const x = (rnd() - 0.5) * 8,
            z = 1.3 - rnd() * 4.6;
          nz(x * 0.9 + 3, 2, z * 0.9, o);
          const y = Math.max(0, o[0] - 0.42) * 1.25;
          const v = 0.24 * Math.exp(z * 0.3) * (0.4 + y * 2.2) * (0.5 + rnd());
          put(i, x, y, z, 0, 0.8 * v, 0.52 * v, 0.24 * v, 0);
        }
      }
    },
    (put, n) => {
      const W = (s) =>
          s < 0.2
            ? 0.155 * Math.pow(Math.sin((Math.min(1, s / 0.13) * Math.PI) / 2), 0.62)
            : s < 0.3
              ? mix(0.155, 0.15, Math.sin((s - 0.2) * 31.4) * 0.5 + 0.5) - 0.02 * Math.sin((s - 0.2) * 31.4)
              : 0.15 * Math.pow(1 - (s - 0.3) / 0.72, 0.72) + 0.03 * Math.sin((s - 0.3) * 4.4),
        Hh = (s) => (s < 0.2 ? 0.42 : 0.42 + 0.38 * ss(0.2, 0.45, s));
      for (let i = 0; i < n; i++) {
        const q = rnd();
        if (q < 0.5) {
          const s = rnd() ** 0.92,
            w = Math.max(0.004, W(s)),
            a = rnd() * Math.PI,
            cy = Math.cos(a),
            sy = Math.sin(a);
          const row = Math.floor(s * 78),
            sc =
              Math.abs(Math.sin((s * 78 + (row & 1 ? 0.0 : 0.0)) * Math.PI)) *
              Math.abs(Math.sin(cy * w * 62 + (row & 1) * 1.57));
          const spot = nz(s * 5, cy * 1.2 + 3, 2, [0, 0, 0, 0])[0];
          const rim = 0.1 + 0.9 * Math.pow(Math.abs(cy), 3.2);
          const v = 0.5 * (rim + 0.34 * sc * sy) * (0.55 + 0.9 * spot);
          put(i, s, cy * w, sy * w * Hh(s), 1, 0.95 * v, 0.72 * v, 0.42 * v, 1);
        } else if (q < 0.512) {
          const sd = rnd() < 0.5 ? -1 : 1,
            p = ball(0.012 * Math.cbrt(rnd()));
          put(i, 0.088, sd * 0.05 + p[0], 0.072 + p[1], 1, 1, 0.86, 0.55, 0.95);
        } else if (q < 0.66) {
          const f = (rnd() * 4) | 0,
            sd = f & 1 ? 1 : -1,
            back = f > 1,
            at = back ? 0.6 : 0.29,
            L = back ? 0.72 : 1;
          const t = rnd();
          let x,
            y,
            z = 0.02,
            v;
          if (t < 0.42) {
            const u = rnd(),
              r = 0.034 * (1 - u * 0.35);
            const a = rnd() * TAU;
            x = -0.05 * u + Math.cos(a) * r;
            y = u * 0.17;
            z = 0.03 + Math.sin(a) * r;
            v = 0.2 + 0.35 * Math.abs(Math.cos(a));
          } else {
            const ry = ((rnd() * 9) | 0) / 8,
              u = Math.pow(rnd(), 0.8);
            const an = mix(-0.95, 0.75, ry);
            x = -0.05 + Math.sin(-an) * u * 0.15 + gs() * 0.0022;
            y = 0.165 + Math.cos(an) * u * 0.13 + gs() * 0.0022;
            v = 0.42 * (1 - 0.3 * u);
          }
          put(i, x * L, y * L * sd, z, at * sd, 0.95 * v, 0.66 * v, 0.36 * v, 0.75);
        } else if (q < 0.84) {
          put(i, (rnd() - 0.5) * 7, (rnd() - 0.5) * 7, 0, rnd(), 0.3, 0.52, 0.62, 0.4);
        } else {
          const v = 0.1 + 0.34 * rnd() ** 4;
          put(i, (rnd() - 0.5) * 7, (rnd() - 0.5) * 7, 0, rnd(), 0.95 * v, 0.72 * v, 0.48 * v, 0.1);
        }
      }
    },
    (put, n) => {
      const o = [0, 0, 0, 0];
      for (let i = 0; i < n; i++) {
        const q = rnd();
        if (q < 0.6) {
          const d = ball(1);
          nz(d[0] * 1.6 + 5, d[1] * 2.6 + 5, d[2] * 1.6 + 5, o);
          const cl_ = ss(0.46, 0.72, o[0] * 0.7 + o[1] * 0.4);
          const v = 0.06 + 0.34 * cl_;
          put(i, d[0], d[1], d[2], 0.7, 0.5 * v, 0.66 * v, 0.95 * v, 1);
        } else if (q < 0.92) {
          put(i, rnd() * TAU, 0.25 + 2.2 * rnd() ** 1.3, 0.12 + 0.42 * rnd() ** 2, rnd(), 0.52, 0.22, 0.08, 0.5);
        } else {
          const p = ball(0.03 * Math.cbrt(rnd())),
            t = rnd() < 0.35 ? 0 : rnd() ** 1.6;
          put(
            i,
            p[0] * (1 + t * 0.6),
            p[1] * (1 + t * 0.6),
            p[2],
            t,
            1 * (0.5 - 0.3 * t),
            0.55 * (0.5 - 0.35 * t),
            0.22 * (0.5 - 0.4 * t),
            0.1,
          );
        }
      }
    },
    (put, n) => {
      const FT = (x, y) => {
        const e = (cx, cy, a, b) => (Math.hypot((x - cx) / a, (y - cy) / b) - 1) * Math.min(a, b);
        const sm = (a, b, k) => {
          const h = cl(0.5 + (0.5 * (b - a)) / k);
          return mix(b, a, h) - k * h * (1 - h);
        };
        let d = e(0.0, -0.36, 0.125, 0.155);
        d = sm(d, e(0.035, -0.1, 0.092, 0.26), 0.1);
        d = sm(d, e(-0.005, 0.2, 0.165, 0.165), 0.1);
        [
          [-0.115, 0.44, 0.058, 0.066],
          [-0.015, 0.455, 0.04, 0.048],
          [0.06, 0.43, 0.036, 0.043],
          [0.122, 0.392, 0.033, 0.039],
          [0.172, 0.338, 0.03, 0.035],
        ].forEach((t) => (d = Math.min(d, e(...t))));
        return d;
      };
      const P = [];
      for (let k = 0; k < 11; k++)
        for (let t = 0; t < 2; t++) {
          const sd = (k + t) & 1 ? 1 : -1,
            sc = t ? 0.4 : 0.5,
            st = t ? 0.52 : 0.56;
          P.push([
            (t ? 0.4 : -0.36) + sd * 0.085 + 0.05 * Math.sin(k * 0.9 + t),
            0.95 - k * st - (t ? 0.18 : 0),
            sc,
            sd,
            k * 2 + t,
            0.05 * Math.sin(k * 2.1 + t) - sd * 0.09,
          ]);
        }
      const o = [0, 0, 0, 0];
      for (let i = 0; i < n; i++) {
        const q = rnd();
        if (q < 0.6) {
          const f = P[Math.min(P.length - 1, (rnd() ** 0.85 * P.length) | 0)];
          for (;;) {
            const x = (rnd() - 0.5) * 0.62,
              y = (rnd() - 0.5) * 1.3,
              d = FT(x, y);
            if (Math.abs(d) > 0.07 || (d < -0.03 && rnd() < 0.8)) continue;
            if (rnd() > Math.exp(-Math.abs(d) * 34) + 0.05) continue;
            const e = 0.01,
              gx = FT(x + e, y) - FT(x - e, y),
              gy = FT(x, y + e) - FT(x, y - e),
              l = Math.hypot(gx, gy) || 1;
            const li = ((gy / l) * 0.8 - (gx / l) * f[3] * 0.35) * (d < 0 ? 1 : -0.4);
            const v = 0.09 + 0.62 * Math.max(0, li) ** 1.3;
            const c = Math.cos(f[5]),
              s = Math.sin(f[5]),
              X = x * f[3] * f[2],
              Y = y * f[2];
            put(
              i,
              f[0] + X * c - Y * s,
              d < 0 ? -0.03 : 0.006,
              f[1] - (X * s + Y * c),
              f[4],
              1 * v,
              0.74 * v,
              0.6 * v,
              1,
            );
            break;
          }
        } else if (q < 0.93) {
          const x = (rnd() - 0.5) * 9,
            z = 1.25 - rnd() ** 0.9 * 6.6;
          nz(x * 1.6, 1, z * 1.6, o);
          const v = (0.05 + 0.2 * Math.max(0, o[0] - 0.35)) * (0.5 + rnd());
          put(i, x, 0.008 * o[1], z, rnd(), 0.78 * v, 0.7 * v, 0.86 * v, 0.5);
        } else put(i, (rnd() - 0.5) * 6, rnd() * 3.4, (rnd() - 0.6) * 4, rnd(), 0.24, 0.2, 0.25, 0.1);
      }
    },
  ];
  const q4 = {
    mul: (a, b) => [
      a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
      a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
      a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
      a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
    ],
    x: (a) => [Math.sin(a / 2), 0, 0, Math.cos(a / 2)],
    arc: (a, b) => {
      a = v3.nor(a);
      b = v3.nor(b);
      const c = v3.cross(a, b),
        w = 1 + v3.dot(a, b),
        l = Math.hypot(...c, w) || 1;
      return [c[0] / l, c[1] / l, c[2] / l, w / l];
    },
    rot: (q, v) => {
      const u = [q[0], q[1], q[2]],
        t = v3.mul(v3.cross(u, v), 2);
      return v3.add(v3.add(v, v3.mul(t, q[3])), v3.cross(u, t));
    },
  };
  const KIN = [
    {
      by: "dad",
      ape: 1,
      H: 1.22,
      ua: 1.36,
      la: 1.42,
      ha: 0.95,
      ul: 0.62,
      ll: 0.6,
      ft: 1.12,
      tr: 1,
      gt: 1.34,
      ga: 1.42,
      gl: 1.22,
      nk: 0.55,
      hd: [1.25, 1, 1.1, 1.02],
      hair: 0.05,
      sh: 0.9,
    },
    {
      by: "dad",
      H: 1.2,
      ua: 1.24,
      la: 1.3,
      ha: 1.15,
      ul: 0.74,
      ll: 0.74,
      ft: 1.12,
      tr: 1,
      gt: 1.2,
      ga: 1.25,
      gl: 1.12,
      nk: 0.62,
      hd: [0.95, 0.95, 1.35, 0.98],
      hair: 0.036,
      fl: 0.44,
      le: 0.34,
    },
    {
      by: "young",
      H: 1.22,
      ua: 1.2,
      la: 1.26,
      ha: 1.18,
      ul: 0.78,
      ll: 0.78,
      ft: 1.12,
      tr: 1,
      gt: 1.16,
      ga: 1.16,
      gl: 1.1,
      nk: 0.72,
      hd: [0.78, 0.92, 0.7, 0.94],
      hair: 0.026,
      fl: 0.3,
      le: 0.2,
    },
    {
      by: "dad",
      H: 1.42,
      ua: 1.12,
      la: 1.18,
      ha: 1.05,
      ul: 0.82,
      ll: 0.82,
      ft: 1.06,
      tr: 1,
      gt: 1.14,
      ga: 1.14,
      gl: 1.1,
      nk: 0.8,
      hd: [0.7, 0.85, 0.85, 0.95],
      hair: 0.015,
      fl: 0.13,
      le: 0.08,
    },
    {
      by: "young",
      H: 1.36,
      ua: 1.1,
      la: 1.14,
      ha: 1.03,
      ul: 0.87,
      ll: 0.87,
      ft: 1.02,
      tr: 1,
      gt: 1.06,
      ga: 1.06,
      gl: 1.04,
      nk: 0.88,
      hd: [0.38, 0.55, 0.7, 0.98],
      hair: 0.007,
      scalp: 0.018,
      fl: 0.07,
      le: 0.04,
    },
    {
      by: "dad",
      H: 1.76,
      ua: 1,
      la: 1,
      ha: 1,
      ul: 1.02,
      ll: 1.03,
      ft: 1,
      tr: 1,
      gt: 1.08,
      ga: 1.05,
      gl: 1.04,
      nk: 0.95,
      hd: [0.2, 0.36, 1, 1],
      hair: 0,
      scalp: 0.026,
      cloth: 1,
    },
  ];
  function woven(j, x, bi, bw, t, nt, ok, BN) {
    const J = (n) => {
        const b = BN.indexOf(n) * 3;
        return [j.J[b], j.J[b + 1], j.J[b + 2]];
      },
      pt = (v) => [x[v * 3] / 16000, x[v * 3 + 1] / 16000, x[v * 3 + 2] / 16000],
      TAU_ = Math.PI * 2,
      G = {};
    const part = (o, e, k, tw) => {
      const a = v3.nor(v3.sub(e, o)),
        r = Math.abs(a[1]) > 0.8 ? [0, 0, 1] : [0, 1, 0],
        u = v3.nor(v3.cross(a, r));
      return { o, a, u, v: v3.cross(a, u), k, tw };
    };
    G.b = part(J("spine05"), J("neck01"), 7, 9);
    G.h = part(J("neck01"), v3.add(J("head"), [0, 0.05, 0.02]), 7, 16);
    for (const s of [".L", ".R"]) {
      const m = s === ".L" ? 1 : -1;
      G["a" + s] = part(J("upperarm01" + s), J("lowerarm01" + s), 4, 11 * m);
      G["f" + s] = part(J("lowerarm01" + s), J("wrist" + s), 4, 11 * m);
      G["w" + s] = part(J("wrist" + s), J("finger3-1" + s), 3, 16 * m);
      G["u" + s] = part(J("upperleg01" + s), J("lowerleg01" + s), 5, 9 * m);
      G["l" + s] = part(J("lowerleg01" + s), J("foot" + s), 4, 9 * m);
      G["t" + s] = part(J("foot" + s), v3.add(J("foot" + s), [0, -0.02, 0.1]), 3, 14 * m);
    }
    const of = (n) => {
        const s = n.slice(-2);
        return /^(upperarm|shoulder)/.test(n)
          ? "a" + s
          : /^lowerarm/.test(n)
            ? "f" + s
            : /^(wrist|finger)/.test(n)
              ? "w" + s
              : /^upperleg/.test(n)
                ? "u" + s
                : /^lowerleg/.test(n)
                  ? "l" + s
                  : /^foot/.test(n)
                    ? "t" + s
                    : /^(neck|head|eye|jaw|orb|lev|tem|ris|orbi|tongue|special)/.test(n)
                      ? "h"
                      : "b";
      },
      O = BN.map(of),
      top = (v) => {
        let b = 0;
        for (let c = 1; c < 4; c++) if (bw[v * 4 + c] > bw[v * 4 + b]) b = c;
        return bi[v * 4 + b];
      };
    const s = [],
      c = [];
    let L = 0;
    for (let i = 0; i < nt; i++) {
      if (!ok(t[i * 3])) continue;
      const V = [t[i * 3], t[i * 3 + 1], t[i * 3 + 2]],
        X = V.map(pt),
        g = G[O[top(V[0])]],
        F = X.map((p) => {
          const d = v3.sub(p, g.o);
          return [Math.atan2(v3.dot(d, g.v), v3.dot(d, g.u)) / TAU_, v3.dot(d, g.a)];
        });
      for (const q of [1, 2]) F[q][0] -= Math.round(F[q][0] - F[0][0]);
      const f = F.map((q) => q[0] * g.k + q[1] * g.tw),
        lo = Math.ceil(Math.min(...f)),
        hi = Math.floor(Math.max(...f));
      if (hi - lo > 4) continue;
      for (let l = lo; l <= hi; l++) {
        const e = [];
        for (const [a, b] of [
          [0, 1],
          [1, 2],
          [2, 0],
        ]) {
          if ((f[a] - l) * (f[b] - l) < 0) {
            const k = (l - f[a]) / (f[b] - f[a]),
              w = [0, 0, 0];
            w[a] = 1 - k;
            w[b] = k;
            e.push(w);
          }
        }
        if (e.length < 2) continue;
        const P = e.map((w) => [0, 1, 2].map((d) => X[0][d] * w[0] + X[1][d] * w[1] + X[2][d] * w[2])),
          n = v3.len(v3.sub(P[0], P[1]));
        L += n;
        s.push([i, e[0], e[1], (((l % g.k) + g.k) % g.k) % 6]);
        c.push(L);
      }
    }
    return { s, c, L };
  }
  function walkers(d, KN = KIN, M = Math.ceil(Math.min(22000, (NP * 0.7) / KN.length) / 128) * 128, full = 0) {
    const FR = 30,
      W = KN.length,
      BN = d.bones,
      nb = d.par.length,
      ix = (n) => BN.indexOf(n),
      HI = ix("head");
    const rows = Math.ceil((M * W) / PW),
      A = new Float32Array(PW * rows * 4 * FR),
      AN = full && new Int8Array(PW * rows * 4 * FR),
      PT = full && new Uint8Array(PW * rows * 4);
    const cp = d.clips.walk,
      cq = new Int16Array(b64(cp.q).buffer);
    const HC = new Uint8Array(M * W).fill(255);
    const kids = BN.map(() => []);
    d.par.forEach((a, b) => a >= 0 && kids[a].push(b));
    const inH = (b) => {
      while (b >= 0) {
        if (b === HI) return true;
        b = d.par[b];
      }
      return false;
    };
    const ya = 1.3,
      Vw = [-Math.sin(ya), 0, Math.cos(ya)];
    const ST = KN.map((K, kk) => {
      const j = d.people[K.by],
        x = new Int16Array(b64(j.x).buffer),
        nn = new Int8Array(b64(j.nn).buffer),
        bi = b64(j.bi),
        bw = b64(j.bw),
        t = new Uint16Array(b64(j.t).buffer),
        nt = j.nt,
        cum = new Float32Array(nt);
      let tot = 0;
      const ok = (v) => v < 13524 || (K.cloth && v < 13974);
      for (let i = 0; i < nt; i++) {
        if (ok(t[i * 3])) {
          const a = t[i * 3] * 3,
            b = t[i * 3 + 1] * 3,
            c = t[i * 3 + 2] * 3,
            u = [x[b] - x[a], x[b + 1] - x[a + 1], x[b + 2] - x[a + 2]],
            v = [x[c] - x[a], x[c + 1] - x[a + 1], x[c + 2] - x[a + 2]];
          tot += v3.len(v3.cross(u, v));
        }
        cum[i] = tot;
      }
      const TH = full ? null : woven(j, x, bi, bw, t, nt, ok, BN);
      const P = new Float32Array(M * 6),
        B = new Uint8Array(M * 4),
        Wt = new Float32Array(M * 4);
      for (let h = 0; h < M; h++) {
        let V, w;
        const on = TH && h % 10 < 5;
        if (on) {
          const g = rnd() * TH.L;
          let lo = 0,
            hi = TH.c.length - 1;
          while (lo < hi) {
            const m = (lo + hi) >> 1;
            if (TH.c[m] < g) lo = m + 1;
            else hi = m;
          }
          const e = TH.s[lo],
            k = rnd();
          V = [t[e[0] * 3], t[e[0] * 3 + 1], t[e[0] * 3 + 2]];
          w = [0, 1, 2].map((c) => e[1][c] + (e[2][c] - e[1][c]) * k);
          HC[kk * M + h] = e[3];
        } else {
          const g = rnd() * tot;
          let lo = 0,
            hi = nt - 1;
          while (lo < hi) {
            const m = (lo + hi) >> 1;
            if (cum[m] < g) lo = m + 1;
            else hi = m;
          }
          V = [t[lo * 3], t[lo * 3 + 1], t[lo * 3 + 2]];
          let a = rnd(),
            b = rnd();
          if (a + b > 1) {
            a = 1 - a;
            b = 1 - b;
          }
          w = [1 - a - b, a, b];
        }
        for (let c = 0; c < 3; c++) {
          P[h * 6 + c] = (x[V[0] * 3 + c] * w[0] + x[V[1] * 3 + c] * w[1] + x[V[2] * 3 + c] * w[2]) / 16000;
          P[h * 6 + 3 + c] = (nn[V[0] * 3 + c] * w[0] + nn[V[1] * 3 + c] * w[1] + nn[V[2] * 3 + c] * w[2]) / 127;
        }
        const v = V[w.indexOf(Math.max(...w))];
        let s = 0;
        for (let c = 0; c < 4; c++) s += bw[v * 4 + c];
        for (let c = 0; c < 4; c++) {
          B[h * 4 + c] = bi[v * 4 + c];
          Wt[h * 4 + c] = bw[v * 4 + c] / (s || 1);
        }
      }
      const J = (b) => [j.J[b * 3], j.J[b * 3 + 1], j.J[b * 3 + 2]],
        hj = J(HI);
      let top = 0;
      for (let h = 0; h < M; h++) if (B[h * 4] === HI) top = Math.max(top, P[h * 6 + 1]);
      const s = (top - hj[1]) / 0.157,
        [mz, va, br, hs] = K.hd;
      const L = [],
        Gr = [],
        Ax = [],
        J2 = [];
      for (let b = 0; b < nb; b++) {
        const n = BN[b],
          g = n.startsWith("upperarm")
            ? [K.ua, K.ga]
            : n.startsWith("lowerarm")
              ? [K.la, K.ga]
              : n.startsWith("wrist") || n.startsWith("finger")
                ? [K.ha, 1.1]
                : n.startsWith("upperleg")
                  ? [K.ul, K.gl]
                  : n.startsWith("lowerleg")
                    ? [K.ll, K.gl]
                    : n.startsWith("foot")
                      ? [K.ft, K.ft]
                      : n.startsWith("neck")
                        ? [K.nk, 1 + (K.gt - 1) * 1.3]
                        : n.startsWith("spine") || n === "root"
                          ? [K.tr, K.gt]
                          : inH(b)
                            ? [hs, hs]
                            : [K.sh || 1, 1.05];
        L[b] = g[0];
        Gr[b] = g[1];
        const c =
          kids[b].find((c) => !/pelvis|clavicle|finger/.test(BN[c]) || BN[b].startsWith("finger")) ?? kids[b][0];
        Ax[b] =
          n.startsWith("spine") || n === "root" || n.startsWith("neck")
            ? [0, 1, 0]
            : n.startsWith("foot")
              ? [0, 0, 1]
              : c === undefined
                ? d.par[b] >= 0
                  ? Ax[d.par[b]]
                  : [0, 1, 0]
                : v3.nor(v3.sub(J(c), J(b)));
      }
      const str = (b, v) => {
        const a = Ax[b],
          k = v3.dot(v, a);
        return [0, 1, 2].map((c) => a[c] * k * L[b] + (v[c] - a[c] * k) * Gr[b]);
      };
      for (let b = 0; b < nb; b++) {
        const a = d.par[b];
        J2[b] = a < 0 ? J(b) : v3.add(J2[a], /pelvis/.test(BN[b]) ? v3.sub(J(b), J(a)) : str(a, v3.sub(J(b), J(a))));
      }
      const fo = [ix("foot.L"), ix("foot.R")],
        g = (v, c, w) => Math.exp(-Math.pow((v - c) / w, 2));
      let mn = 9,
        mx = -9;
      for (let h = 0; h < M; h++) {
        const q = h * 6;
        let p = [P[q], P[q + 1], P[q + 2]];
        const n = [P[q + 3], P[q + 4], P[q + 5]];
        if (p[1] > hj[1] - 0.075 * s && Math.abs(p[0]) < 0.12) {
          let X = p[0] / s,
            Y = (p[1] - hj[1]) / s,
            Z = (p[2] - hj[2]) / s;
          const f = ss(0.02, 0.09, Z);
          Z += f * (mz * 0.062 * g(Y, -0.022, 0.042) + br * 0.019 * g(Y, 0.06, 0.017) - 0.026 * ss(-0.04, -0.066, Y));
          Y -= f * mz * 0.012 * g(Y, -0.02, 0.05);
          if (Y > 0.055) {
            const r = ss(0.065, 0.14, Y);
            Z -= va * 0.05 * r * ss(-0.02, 0.08, Z);
            Y = 0.055 + (Y - 0.055) * (1 - 0.62 * va);
          }
          Z = Z < 0.0 ? Z * (1 - 0.1 * va) : Z;
          X *= 1 + 0.1 * br * g(Y, 0.06, 0.03) * f + 0.1 * mz * g(Y, -0.02, 0.04) * f;
          p = [hj[0] + X * s, hj[1] + Y * s, hj[2] + Z * s];
        }
        const o = [0, 0, 0];
        for (let c = 0; c < 4; c++) {
          const w = Wt[h * 4 + c];
          if (!w) continue;
          const b = B[h * 4 + c],
            v = str(b, v3.sub(p, J(b)));
          for (let e = 0; e < 3; e++) o[e] += w * (J2[b][e] + v[e]);
        }
        const b0 = BN[B[h * 4]],
          hr =
            HC[kk * M + h] < 255 || /foot|finger|wrist/.test(b0)
              ? 0
              : K.hair *
                (B[h * 4] === HI
                  ? p[2] - hj[2] > 0.05 * s
                    ? 0.05
                    : 0.55
                  : /arm|lowerleg/.test(b0)
                    ? 0.45
                    : /spine/.test(b0)
                      ? 0.75
                      : 1),
          u = hr * Math.pow(rnd(), 1.7);
        for (let e = 0; e < 3; e++) P[q + e] = o[e] + n[e] * u;
        P[q + 1] -= u * 0.55;
        {
          const hb = B[h * 4] === HI,
            Y = (p[1] - hj[1]) / s,
            Z = (p[2] - hj[2]) / s,
            sc_ = K.scalp && HC[kk * M + h] === 255 && hb && Y > 0.045 + 1.05 * Math.max(0, Z);
          if (sc_) {
            const l = K.scalp * (0.35 + 0.65 * rnd());
            for (let e = 0; e < 3; e++) P[q + e] += n[e] * l;
            if (K.long && rnd() < 0.62) {
              const a = rnd() * Math.PI * 1.35 - Math.PI * 0.675,
                t = rnd(),
                r = 0.088 + 0.016 * t + 0.012 * rnd();
              P[q] = J2[HI][0] + Math.sin(a) * r * s * 1.02;
              P[q + 2] = J2[HI][2] - Math.cos(a) * r * s - 0.004;
              P[q + 1] = J2[HI][1] + (0.1 - K.long * t) * s;
              P[q + 3] = Math.sin(a);
              P[q + 4] = 0.1;
              P[q + 5] = -Math.cos(a);
            }
          }
          if (full) {
            const w0 = /^(wrist|finger)/.test(b0),
              lg = /^(upperleg|lowerleg)/.test(b0),
              ar = /^(upperarm|lowerarm|shoulder|clavicle)/.test(b0),
              tr = /^(spine|root|pelvis)/.test(b0),
              ft = /^foot/.test(b0);
            let g_ = 0,
              u_ = 0;
            if (sc_) g_ = 1;
            else if (tr || (ar && (K.sl || /upper|shoulder|clav/.test(b0)))) {
              g_ = 2;
              u_ = (tr ? 0.02 + 0.03 * (K.coat || 0) : 0.016) * (1 + 0.6 * rnd());
              if (p[1] > j.J[ix("neck01") * 3 + 1] - 0.01) g_ = u_ = 0;
            } else if (lg) {
              g_ = 3;
              u_ = /lower/.test(b0) ? 0.02 + 0.012 * rnd() : 0.012;
              if (K.coat && /upperleg/.test(b0) && p[1] > 0.62) {
                g_ = 2;
                u_ = 0.045;
              }
              if (K.bare && p[1] < 0.56) g_ = u_ = 0;
            } else if (ft) {
              g_ = 4;
              u_ = 0.01;
            }
            for (let e = 0; e < 3; e++) P[q + e] += n[e] * u_;
            const o4 = (kk * M + h) * 4;
            PT[o4] = g_ * 50;
            PT[o4 + 1] = w0 ? 255 : 0;
            PT[o4 + 2] = rnd() * 255;
            PT[o4 + 3] = hb && !sc_ ? 255 : 0;
          }
        }
        mn = Math.min(mn, P[q + 1]);
        mx = Math.max(mx, P[q + 1]);
      }
      const leg =
          v3.len(v3.sub(J2[ix("lowerleg01.L")], J2[ix("upperleg01.L")])) +
          v3.len(v3.sub(J2[fo[0]], J2[ix("lowerleg01.L")])),
        leg0 =
          v3.len(v3.sub(J(ix("lowerleg01.L")), J(ix("upperleg01.L")))) +
          v3.len(v3.sub(J(fo[0]), J(ix("lowerleg01.L"))));
      const sc = K.H / (mx - mn);
      return { K, P, B, W: Wt, J: J2, sc, leg, step: (K.ape ? 0.54 / 0.62 : (cp.v[2] * leg) / leg0) * sc };
    });
    const sway = BN.map((n) =>
      /^spine0[12345]$/.test(n)
        ? "t"
        : /^neck01$/.test(n)
          ? "n"
          : /^head$/.test(n)
            ? "h"
            : /^upperleg01/.test(n)
              ? "u"
              : /^lowerleg01/.test(n)
                ? "l"
                : /^foot/.test(n)
                  ? "f"
                  : /^(clavicle)/.test(n)
                    ? "c"
                    : "",
    );
    const m12 = new Float32Array(nb * 12);
    for (let f = 0; f < FR; f++) {
      const ff = (f / FR) * cp.n,
        i0 = ff | 0,
        i1 = (i0 + 1) % cp.n,
        k1 = ff - i0,
        ph = f / FR;
      ST.forEach((s, si) => {
        const G = [],
          T = [],
          K = s.K,
          Jn = s.J,
          JO = (b) => Jn[b];
        const gait = (o, A) => {
          const u = (((ph + o) % 1) + 1) % 1,
            D = 0.62;
          if (u < D) return [A * (1 - (2 * u) / D), 0];
          const w = (u - D) / (1 - D),
            e = w * w * (3 - 2 * w);
          return [A * (2 * e - 1), Math.sin(w * Math.PI)];
        };
        const reach = (b, c, e, t, bend) => {
          const o = T[b],
            l1 = v3.len(v3.sub(JO(c), JO(b))),
            l2 = v3.len(v3.sub(JO(e), JO(c)));
          let v = v3.sub(t, o);
          const D = Math.min(v3.len(v), (l1 + l2) * 0.995);
          v = v3.nor(v);
          const ca = (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D),
            sa = Math.sqrt(Math.max(0, 1 - ca * ca));
          let n = v3.sub(bend, v3.mul(v, v3.dot(bend, v)));
          n = v3.nor(n);
          const d1 = v3.add(v3.mul(v, ca), v3.mul(n, sa)),
            kn = v3.add(o, v3.mul(d1, l1)),
            d2 = v3.sub(v3.add(o, v3.mul(v, D)), kn);
          return [q4.arc(v3.sub(JO(c), JO(b)), d1), q4.arc(v3.sub(JO(e), JO(c)), d2)];
        };
        const IK = {};
        for (let b = 0; b < nb; b++) {
          const a = d.par[b],
            n = BN[b];
          if (a < 0) {
            const p0 = [0, 1, 2].map((c) => cp.p[i0 * 3 + c]),
              p1 = [0, 1, 2].map((c) => (i1 ? cp.p[i1 * 3 + c] : cp.p[c] + cp.v[c]));
            T[b] = K.ape
              ? [0, s.leg * 0.9 + 0.012 * Math.sin(ph * TAU * 2 + 0.6), -0.22]
              : [0, 1, 2].map((c) => mix(p0[c], p1[c], k1) - (cp.v[c] * ff) / cp.n - (c === 1 ? 0 : cp.p[c]));
          } else T[b] = v3.add(T[a], q4.rot(G[a], v3.sub(JO(b), JO(a))));
          if (K.ape) {
            const sd = n.endsWith(".L") ? 1 : -1,
              off = sd > 0 ? 0 : 0.5;
            if (a < 0) G[b] = q4.x(0.8 + 0.02 * Math.sin(ph * TAU * 2));
            else if (/^spine/.test(n)) G[b] = q4.x(0.98 + 0.02 * Math.sin(ph * TAU * 2));
            else if (/^neck/.test(n)) G[b] = q4.x(0.95);
            else if (n === "head") G[b] = q4.x(0.16 + 0.03 * Math.sin(ph * TAU * 2 + 1));
            else if (/^upperleg01/.test(n)) {
              const [z, l] = gait(off, 0.27);
              IK[sd + "l"] = reach(
                b,
                ix("lowerleg01" + n.slice(-2)),
                ix("foot" + n.slice(-2)),
                [sd * 0.1, 0.075 + 0.075 * l, T[b][2] + 0.03 + z],
                [sd * 0.25, 0, 1],
              );
              IK[sd + "z"] = l * 0.55;
              G[b] = IK[sd + "l"][0];
            } else if (/^lowerleg01/.test(n)) G[b] = IK[sd + "l"][1];
            else if (/^foot/.test(n)) G[b] = q4.x(IK[sd + "z"]);
            else if (/^upperarm01/.test(n)) {
              const [z, l] = gait(off + 0.4, 0.27);
              IK[sd + "a"] = reach(
                b,
                ix("lowerarm01" + n.slice(-2)),
                ix("wrist" + n.slice(-2)),
                [sd * 0.13, 0.155 + 0.07 * l, T[b][2] + 0.05 + z],
                [sd * 0.35, 0, -1],
              );
              G[b] = IK[sd + "a"][0];
            } else if (/^lowerarm01/.test(n)) G[b] = IK[sd + "a"][1];
            else if (/^wrist/.test(n)) G[b] = q4.arc(v3.sub(JO(ix("finger3-1" + n.slice(-2))), JO(b)), [0, -1, 0.12]);
            else G[b] = G[a];
            continue;
          }
          const o = (i0 * nb + b) * 4,
            o2 = (i1 * nb + b) * 4;
          let q = [0, 1, 2, 3].map((c) => cq[o + c]),
            r = [0, 1, 2, 3].map((c) => cq[o2 + c]);
          const sg = q[0] * r[0] + q[1] * r[1] + q[2] * r[2] + q[3] * r[3] < 0 ? -1 : 1;
          q = q.map((v, c) => v + (r[c] * sg - v) * k1);
          const l = Math.hypot(...q);
          q = q.map((v) => v / l);
          const y = sway[b],
            fl = K.fl || 0,
            le = K.le || 0,
            ex =
              y === "t"
                ? le / 5
                : y === "n"
                  ? le * 0.55
                  : y === "h"
                    ? -le * 1.35
                    : y === "u"
                      ? -fl
                      : y === "l"
                        ? fl * 1.75
                        : y === "f"
                          ? -fl * 0.72
                          : y === "c"
                            ? -le * 0.7
                            : 0;
          if (ex) q = q4.mul(q4.x(ex), q);
          G[b] = a < 0 ? q : q4.mul(G[a], q);
        }
        for (let b = 0; b < nb; b++) {
          const [x, y, z, w] = G[b],
            R = [
              1 - 2 * (y * y + z * z),
              2 * (x * y - z * w),
              2 * (x * z + y * w),
              2 * (x * y + z * w),
              1 - 2 * (x * x + z * z),
              2 * (y * z - x * w),
              2 * (x * z - y * w),
              2 * (y * z + x * w),
              1 - 2 * (x * x + y * y),
            ],
            j = JO(b);
          for (let r = 0; r < 3; r++) {
            m12[b * 12 + r * 4] = R[r * 3];
            m12[b * 12 + r * 4 + 1] = R[r * 3 + 1];
            m12[b * 12 + r * 4 + 2] = R[r * 3 + 2];
            m12[b * 12 + r * 4 + 3] = T[b][r] - (R[r * 3] * j[0] + R[r * 3 + 1] * j[1] + R[r * 3 + 2] * j[2]);
          }
        }
        const SP = s.P,
          o0 = (f * PW * rows + si * M) * 4;
        let o = o0,
          lo = 9;
        for (let h = 0; h < M; h++, o += 4) {
          let X = 0,
            Y = 0,
            Z = 0,
            NX = 0,
            NY = 0,
            NZ_ = 0;
          const x = SP[h * 6],
            y = SP[h * 6 + 1],
            z = SP[h * 6 + 2],
            nx = SP[h * 6 + 3],
            ny = SP[h * 6 + 4],
            n3 = SP[h * 6 + 5];
          for (let c = 0; c < 4; c++) {
            const w = s.W[h * 4 + c];
            if (!w) continue;
            const b = s.B[h * 4 + c] * 12;
            X += w * (m12[b] * x + m12[b + 1] * y + m12[b + 2] * z + m12[b + 3]);
            Y += w * (m12[b + 4] * x + m12[b + 5] * y + m12[b + 6] * z + m12[b + 7]);
            Z += w * (m12[b + 8] * x + m12[b + 9] * y + m12[b + 10] * z + m12[b + 11]);
            NX += w * (m12[b] * nx + m12[b + 1] * ny + m12[b + 2] * n3);
            NY += w * (m12[b + 4] * nx + m12[b + 5] * ny + m12[b + 6] * n3);
            NZ_ += w * (m12[b + 8] * nx + m12[b + 9] * ny + m12[b + 10] * n3);
          }
          const nv = NX * Vw[0] + NZ_ * Vw[2],
            l = Math.hypot(NX, NY, NZ_) || 1;
          if (Y < lo) lo = Y;
          A[o] = X * s.sc;
          A[o + 1] = Y;
          if (full) {
            AN[o] = (NX / l) * 127;
            AN[o + 1] = (NY / l) * 127;
            AN[o + 2] = (NZ_ / l) * 127;
          }
          A[o + 2] = Z * s.sc;
          A[o + 3] = cl(Math.pow(1 - Math.abs(nv / l), 1.6) * (nv > -0.45 ? 1 : 0) * (0.75 + (0.35 * NY) / l));
          if (!full && HC[si * M + h] < 255) A[o + 3] = cl(0.5 + (nv / l) * 1.6);
        }
        for (let h = 0, o = o0 + 1; h < M; h++, o += 4) A[o] = (A[o] - lo) * s.sc;
      });
    }
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
    gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA16F, PW, rows, FR, 0, gl.RGBA, gl.FLOAT, A);
    texNear(t, gl.CLAMP_TO_EDGE, gl.TEXTURE_2D_ARRAY);
    const r = { t, m: M, hc: HC, step: ST.map((s) => s.step), w: W };
    if (!full) return (D.walk = r);
    r.n = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, r.n);
    gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8_SNORM, PW, rows, FR, 0, gl.RGBA, gl.BYTE, AN);
    texNear(r.n, gl.CLAMP_TO_EDGE, gl.TEXTURE_2D_ARRAY);
    r.c = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, r.c);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, PW, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, PT);
    texNear(r.c);
    return r;
  }
  const FTX = {};
  let FP = null;
  function faceT(i) {
    if (FTX[i]) return FTX[i];
    if (NXT.on) return null;
    let d = D.face;
    if (i !== 1) {
      const B = D.folk && D.folk[[0, 2, 3, 4, 5].indexOf(i)];
      if (!B) return null;
      d = B;
    }
    if (!FP) {
      FP = new Uint32Array(NP);
      for (let k = 0; k < NP; k++) FP[k] = k;
      for (let k = NP - 1; k > 0; k--) {
        const j = (rnd() * (k + 1)) | 0,
          t = FP[k];
        FP[k] = FP[j];
        FP[j] = t;
      }
    }
    const V = new Float32Array(NP * 3),
      W = new Float32Array(NP),
      HH = new Float32Array(NP),
      dup = NP > d.n;
    for (let k = 0; k < NP; k++) {
      const j = k < d.n && !(d.n > NP) ? k : (rnd() * d.n) | 0,
        e = k < d.n ? 0 : 0.007;
      V[k * 3] = d.p[j * 3] / 8000 + gs() * e;
      V[k * 3 + 1] = d.p[j * 3 + 1] / 8000 + gs() * e;
      V[k * 3 + 2] = d.p[j * 3 + 2] / 8000;
      W[k] = d.b[j] / 255;
      HH[k] = d.h[j] / 255;
    }
    const id = new Uint32Array(NP);
    for (let k = 0; k < NP; k++) id[k] = k;
    const by = Array.from(id).sort((a, b) => V[a * 3 + 1] - V[b * 3 + 1]),
      rows = Math.sqrt(NP * 1.25) | 0,
      per = Math.ceil(NP / rows);
    const P = new Float32Array(PW * PH * 4),
      C = new Uint8Array(PW * PH * 4),
      o = [0, 0, 0, 0];
    let r = 0;
    const dens = i === 1 ? 1 : Math.min(1.25, 0.72 + (0.28 * NP) / d.n / 2.6);
    for (let q = 0; q < NP; q += per) {
      const row = by.slice(q, q + per).sort((a, b) => V[a * 3] - V[b * 3]);
      for (const k of row) {
        const O = FP[r++] * 4,
          x = V[k * 3],
          y = V[k * 3 + 1],
          z = V[k * 3 + 2],
          b = W[k],
          w = cl(HH[k] * 1.35);
        nz(x * 2, y * 2, z * 2, o);
        let c = lerp3([0.36, 0.5, 1], [1, 0.56, 0.28], w);
        if (w < 0.05) c = lerp3(c, [0.8, 0.62, 0.72], cl(0.55 - Math.abs(x + 0.15) * 0.7) * 0.8);
        const L = 0.52 * Math.pow(b, 1.9) * (0.72 + 0.6 * o[1]) * (NP < 100000 ? 1.5 : 1) * dens;
        P[O] = x * 0.72;
        P[O + 1] = y * 0.72 - 0.1;
        P[O + 2] = z * 0.72 - 0.32;
        P[O + 3] = 0.9 + 0.5 * rnd() ** 4;
        C[O] = cl(c[0] * L) * 255;
        C[O + 1] = cl(c[1] * L) * 255;
        C[O + 2] = cl(c[2] * L) * 255;
        C[O + 3] = cl(b) * 255;
      }
    }
    const mk = (f, a, t, data) => {
      const x = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, x);
      gl.texImage2D(gl.TEXTURE_2D, 0, f, PW, PH, 0, a, t, data);
      texNear(x);
      return x;
    };
    return (FTX[i] = { p: mk(gl.RGBA32F, gl.RGBA, gl.FLOAT, P), c: mk(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, C) });
  }
  function folk(j) {
    const u = b64(j.b64);
    D.folk = [];
    let o = 0;
    for (let k = 0; k < 5; k++) {
      const n = new DataView(u.buffer).getUint32(o, true);
      o += 4;
      const s = u.slice(o, o + n * 8);
      o += n * 8;
      D.folk.push({
        n,
        p: new Int16Array(s.buffer, 0, n * 3),
        b: s.subarray(n * 6, n * 7),
        h: s.subarray(n * 7, n * 8),
      });
    }
  }
  const CREW = [
    { by: "dad", H: 1.8, scalp: 0.022, sl: 1, coat: 1 },
    { by: "her", H: 1.67, scalp: 0.02, long: 0.34, sl: 1 },
    { by: "young", H: 1.76, scalp: 0.045, sl: 0 },
    { by: "girl", H: 1.24, scalp: 0.018, long: 0.26, sl: 0, bare: 1 },
    { by: "her", H: 1.72, scalp: 0.06, sl: 1, coat: 1 },
  ].map((k) => ({
    ua: 1,
    la: 1,
    ha: 1,
    ul: 1,
    ll: 1,
    ft: 1.04,
    tr: 1,
    gt: 1.02,
    ga: 1.02,
    gl: 1.02,
    nk: 1,
    hd: [0, 0, 0, 1],
    hair: 0,
    ...k,
  }));
  const CB = [];
  function cityBake(d, i) {
    return (CB[i] = walkers(d, [CREW[i]], PHONE ? 5120 : 7168, 1));
  }
  const faceD = (f) => {
      const u = b64(f.b64),
        n = f.n;
      D.face = { n, p: new Int16Array(u.buffer, 0, n * 3), b: u.subarray(n * 6, n * 7), h: u.subarray(n * 7, n * 8) };
    },
    earthD = (e) => {
      const u = b64(e.c),
        n = e.n,
        v = new DataView(u.buffer),
        L = b64(e.land),
        lo = new Float32Array(n),
        la = new Float32Array(n),
        pop = new Uint8Array(n);
      for (let i = 0; i < n; i++) {
        lo[i] = (v.getInt16(i * 5, true) / 32767) * Math.PI;
        la[i] = ((v.getInt16(i * 5 + 2, true) / 32767) * Math.PI) / 2;
        pop[i] = u[i * 5 + 4];
      }
      D.earth = {
        n,
        lo,
        la,
        pop,
        is: (a, b) => {
          const x = (((a / TAU + 0.5) * e.w) | 0) % e.w,
            y = Math.min(e.h - 1, ((0.5 - b / Math.PI) * e.h) | 0);
          return (L[y * (e.w >> 3) + (x >> 3)] >> (7 - (x & 7))) & 1;
        },
      };
    };

  return {
    get U() {
      return U;
    },
    set U(v) {
      U = v;
    },
    get NT() {
      return NT;
    },
    set NT(v) {
      NT = v;
    },
    get ARTX() {
      return ARTX;
    },
    set ARTX(v) {
      ARTX = v;
    },
    TAU,
    cl,
    mix,
    ss,
    ez,
    v3,
    QS,
    CAP,
    gl,
    HF,
    PAR,
    PHONE,
    CALM,
    SOFT,
    NP,
    COLD,
    MK,
    prog,
    use,
    f1,
    f2,
    f3,
    f4,
    m3,
    tex,
    NS,
    rnd,
    nz,
    gs,
    HD,
    FSV,
    PVS,
    SIM,
    PFS,
    BGSRC,
    DOWN,
    UPS,
    WIN,
    FINS,
    PW,
    PH,
    TX,
    texNear,
    NXT,
    build,
    D,
    handSD,
    wallT,
    LETC,
    walkers,
    FTX,
    faceT,
    folk,
    CB,
    cityBake,
    faceD,
    earthD,
    CREW,
  };
}
