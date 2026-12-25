/* creatures.js
   The animals. Each one is a formula for the distance to its skin; the graphics card walks along every
   ray until that distance is nothing and then colours what it met. Which animal lives beside which
   project is written in index.html: data-creature="octopus". The colours come from there too, or from
   the list at the bottom. */
const Creatures = (() => {
  "use strict";
  if (!GL || !Sea) return null;
  const { gl, HEAD, TOOLS } = GL, { view, hand, clamp, mix } = Sea, { min, max, abs, sin, cos, exp, hypot, round, random } = Math;

  /* ---------- what they are made of ---------- */

  const PARTS = `
    #define T view.w
    uniform float beat;  // the animal's own clock. It runs faster when the animal is excited, so nothing it moves ever jumps
    uniform vec4 mood;   // how excited, where it looks (x, y), a number of its own
    uniform vec4 tint[3]; // skin, second colour, light
    const float PI=3.14159265, TAU=6.2831853; int M=0;
    mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }
    float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
    float smax(float a,float b,float k){ return -smin(-a,-b,k); }
    float egg(vec3 p,vec3 r){ float a=length(p/r), b=length(p/(r*r)); return a<.001?-min(r.x,min(r.y,r.z)):a*(a-1.)/b; }
    float rod(vec3 p,vec3 a,vec3 b,float ra,float rb){ vec3 u=p-a, v=b-a; float h=clamp(dot(u,v)/dot(v,v),0.,1.); return length(u-v*h)-mix(ra,rb,h); }
    void join(inout float d,float e,int m){ if(e<d){ d=e; M=m; } }
    // an eye: white, a coloured ring, a black pupil that follows the pointer, a spark. n is the way out
    vec3 eye(vec3 n,vec3 ring,float big,float flat_){ vec3 to=normalize(vec3(mood.y*.55,mood.z*.45,1.)); float a=acos(clamp(dot(n,to),-1.,1.)); vec3 u=n-to*dot(n,to); float slit=length(u*vec3(1.,flat_,1.)); vec3 c=mix(vec3(.93,.97,.98),ring,smoothstep(big*1.75,big*1.62,a)); c=mix(c,vec3(.010,.014,.030),smoothstep(big*1.08,big*.96,mix(a,slit,step(1.01,flat_)))); return c+vec3(1.)*smoothstep(.16,.10,length(n-normalize(to+vec3(-.30,.36,.1))))*.95; }`;

  const KINDS = {
    octopus: { haste: 1, tint: ["#ff5d6c", "#ffd7c2", "#ff8f6b"], turn: [0.35, -0.16], code: `
      const float SECT=TAU/8.;
      vec4 arm(vec3 q){ float r=length(q.xz), a=atan(q.x,q.z), n=floor(a/SECT+.5); a-=n*SECT; vec3 w=vec3(r*sin(a),q.y,r*cos(a)); float s=clamp(w.z,.05,1.36), f=n*1.93+mood.w, go=smoothstep(.15,1.1,s);
        float y=-.17-.60*sin(s*1.72)+(.10+.07*mood.x)*sin(s*5.2-beat*1.9+f)*go, x=.19*s*sin(s*4.4-T*1.5+f*1.3); return vec4(w.x-x,w.y-y,w.z-s,s); }
      float map(vec3 p){ p*=1.14; p.y-=.36; vec3 h=p-vec3(0.,.40,-.10); h.yz=rot(-.22)*h.yz; float d=egg(h,vec3(.45,.50+.02*sin(T*1.7),.47)); d=smin(d,length(p-vec3(0.,-.02,.10))-.315,.30); vec3 e=vec3(abs(p.x)-.215,p.y-.055,p.z-.315); d=smin(d,length(e)-.13,.08);
        vec4 a=arm(p); d=smin(d,(length(a.xyz)-mix(.150,.020,smoothstep(0.,1.36,a.w)))*.70,.15); M=1; join(d,length(e-vec3(.0,.012,.072))-.104,2); return d*.88; }
      vec3 skin(vec3 p,vec3 n,out vec3 lit,out float gloss){ p*=1.14; p.y-=.36; lit=vec3(0.); gloss=.55; if(M==2) return eye(normalize(vec3(p.x-sign(p.x)*.215,p.y-.067,p.z-.387)),tint[1].rgb*vec3(1.,.72,.30),.46,2.1);
        vec4 a=arm(p); float under=smoothstep(.0,-.05,a.y)*smoothstep(.30,.55,a.w), cup=smoothstep(.36,.22,length(vec2(fract(a.w*10.)-.5,(abs(a.x)-.035)*9.))); float spots=smoothstep(.62,.70,grain(p.xy*9.+p.z*5.+3.))*.55; vec3 c=mix(tint[0].rgb,tint[0].rgb*tint[0].rgb*.8,spots*(1.-under)); c=mix(c,tint[1].rgb,under*.85); c=mix(c,c*.62,cup*under); lit=tint[2].rgb*mood.x*.25*cup*under; return c; }` },

    puffer: { haste: 0.9, tint: ["#ffb52e", "#fff1d0", "#ffd84d"], turn: [0.30, 0.02], step: 0.46, code: `
      // the nearest of n points spread evenly over a ball (Keinert and others, 2015)
      float near(vec3 p,float n){ const float PHI=1.61803399; float ph=min(atan(p.y,p.x),PI), c=p.z, k=max(2.,floor(log(n*PI*2.2360680*(1.-c*c))/log(PHI*PHI))), f=pow(PHI,k)/2.2360680; vec2 F=vec2(floor(f+.5),floor(f*PHI+.5)), a=2.*F/n, b=TAU*(fract((F+1.)*PHI)-(PHI-1.)); mat2 B=mat2(a.y,-a.x,b.y,-b.x)/(a.y*b.x-a.x*b.y); vec2 g=floor(B*vec2(ph,c-(1.-1./n))); float d=8.;
        for(int s=0;s<4;s++){ vec2 u=vec2(float(s&1),float(s>>1)); float i=dot(F,u+g), q=TAU*fract(i*PHI), z=1.-1./n-2.*i/n, r=sqrt(max(0.,1.-z*z)); vec3 v=vec3(cos(q)*r,sin(q)*r,z)-p; d=min(d,dot(v,v)); } return sqrt(d); }
      float R(){ return mix(.60,.80,mood.x)+.008*sin(T*2.1); }
      float map(vec3 p){ float r=R(); vec3 q=p/vec3(1.05,.96,1.); float l=length(q), h=0.; vec3 n=q/max(l,.001); if(l<r+.35){ float k=max(0.,1.-near(n.xzy,150.)/.135); h=k*k*mix(.050,.19,mood.x)*smoothstep(.95,.72,n.z); } float d=l-r-h; M=1;
        vec3 m=p-vec3(0.,-.10,r*.985); d=smin(d,length(vec2(length(m.xy*vec2(1.,1.15))-.075,m.z))-.042,.05);
        vec3 f=vec3(abs(p.x)-r*1.02,p.y+.04,p.z-.05); f.xz=rot(.5*sin(beat*9.)+.25)*f.xz; join(d,egg(f-vec3(.15,0.,0.),vec3(.22,.17,.028)),3); join(d,egg(p-vec3(0.,r+.05,-.26),vec3(.028,.17,.22)),3); vec3 t=p-vec3(0.,0.,-r-.16); t.xz=rot(.35*sin(T*5.))*t.xz; join(d,egg(t,vec3(.035,.20,.24)),3);
        vec3 e=vec3(abs(p.x),p.yz)-normalize(vec3(.60,.27,.80))*r*.93; join(d,length(e)-.185,2); return d; }
      vec3 skin(vec3 p,vec3 n,out vec3 lit,out float gloss){ lit=vec3(0.); gloss=.7; float r=R(); if(M==2) return eye(normalize(vec3(abs(p.x),p.yz)-normalize(vec3(.60,.27,.80))*r*.93)*vec3(sign(p.x),1.,1.),tint[0].rgb*vec3(.55,.8,1.),.50,1.);
        if(M==3) return mix(tint[0].rgb,tint[1].rgb,.45)*(.72+.28*sin(p.y*70.)); float belly=smoothstep(.10,-.26,p.y+.05*grain(p.xz*9.)); vec3 c=mix(tint[0].rgb,tint[1].rgb,belly); c=mix(c,tint[0].rgb*vec3(.42,.30,.22),smoothstep(.60,.68,grain(p.xy*7.+p.z*6.+9.))*(1.-belly)*smoothstep(.95,.7,p.z/r)); float tip=smoothstep(r+.02,r+.13,length(p)); c=mix(c,tint[1].rgb,tip); vec3 m=p-vec3(0.,-.10,r); c=mix(c,vec3(.95,.45,.36),smoothstep(.13,.10,length(m.xy))*step(0.,p.z)); return mix(c,vec3(.10,.02,.03),smoothstep(.062,.045,length(m.xy*vec2(1.,1.15)))*step(0.,p.z)); }` },

    turtle: { haste: 1, tint: ["#2fbf8f", "#ffe9b0", "#8dffcf"], turn: [-0.72, 0.62], code: `
      vec2 hex(vec2 p){ const vec2 s=vec2(1.,1.7320508); vec2 a=mod(p,s)-s*.5, b=mod(p-s*.5,s)-s*.5; vec2 g=dot(a,a)<dot(b,b)?a:b; vec2 q=abs(g); return vec2(.5-max(dot(q,s*.5),q.x),0.); }
      float map(vec3 p){ float row=sin(beat*1.7); p.y-=row*.035; p.z+=.16; float d=egg(p-vec3(0.,.02,0.),vec3(.66,.40,.80)); d=smax(d,-(p.y+.05),.12); d=smin(d,egg(p-vec3(0.,-.04,-.01),vec3(.73,.095,.88)),.07); float g=hex(p.xz*3.2).x; d+=.018*smoothstep(.09,.0,g)*smoothstep(.0,.12,p.y); M=1;
        join(d,egg(p-vec3(0.,-.09,0.),vec3(.55,.15,.70)),3); float h=egg(p-vec3(0.,.075,1.12),vec3(.185,.175,.245)); h=smin(h,rod(p,vec3(0.,-.03,.62),vec3(0.,.03,1.02),.15,.125),.08); vec3 a=vec3(abs(p.x),p.yz);
        vec3 f=a-vec3(.50,-.03,.52); f.xy=rot(-row*.62-.05)*f.xy; f.xz=rot(-.62-.16*cos(beat*1.7))*f.xz; f.y+=.10*f.x*f.x*row; h=smin(h,egg(f-vec3(.46,0.,0.),vec3(.54,.050,.175)),.05); vec3 b=a-vec3(.40,-.07,-.70); b.xz=rot(.85+.12*row)*b.xz; b.xy=rot(row*.25)*b.xy; h=smin(h,egg(b-vec3(.22,0.,0.),vec3(.28,.042,.125)),.05); join(d,h,4);
        join(d,length(a-vec3(.128,.115,1.20))-.060,2); return d*.86; }
      vec3 skin(vec3 p,vec3 n,out vec3 lit,out float gloss){ p.y-=sin(beat*1.7)*.035; p.z+=.16; lit=vec3(0.); gloss=.65; if(M==2){ gloss=1.; return vec3(.012,.02,.03); } if(M==3) return tint[1].rgb;
        if(M==1){ float g=hex(p.xz*3.2).x, k=grain(floor(p.xz*2.)+3.); vec3 c=mix(tint[0].rgb*vec3(.62,.50,.42),tint[0].rgb*vec3(.95,.92,.55),smoothstep(.02,.40,g)); c=mix(tint[1].rgb*.95,c,smoothstep(.0,.075,g)); lit=tint[2].rgb*smoothstep(.06,.0,g)*(.10+.55*mood.x); return mix(c,tint[1].rgb*.9,smoothstep(.02,-.05,p.y)); }
        vec2 q=p.xz*5.6+vec2(p.y*6.,0.); float w=smoothstep(.05,.13,hex(q+.35*vec2(grain(q*1.3),grain(q*1.3+7.))).x); return mix(tint[1].rgb,tint[0].rgb*vec3(.62,.80,.78),w*smoothstep(-.10,-.02,p.y+.03)); }` },

    nautilus: { tint: ["#ff7b3d", "#fff3e2", "#ffc18a"], turn: [-0.50, 0.10], step: 0.72, code: `
      const float A=.60, B=.176, END=2.55, K=.455;
      vec3 whorl(vec3 p){ vec2 c=p.xy; float r=max(length(c),1e-3), a=atan(c.y,c.x), n=min(floor((log(r/A)/B-a)/TAU+.5),0.); if(a+TAU*n>END) n-=1.; float all=a+TAU*n; return vec3(r-A*exp(B*all),p.z,all); }
      vec3 place(vec3 p){ p.xy=rot(.10*sin(T*.9)+.05)*p.xy; p.xy+=vec2(-.10,.16); return p; }
      vec3 mouth(vec3 p,out vec2 s){ float r=A*exp(B*END); vec2 o=vec2(cos(END),sin(END)); vec2 q=p.xy-o*r; return vec3(dot(q,vec2(-o.y,o.x)),dot(q,o),p.z); }
      float map(vec3 p){ p=place(p); vec3 w=whorl(p); float rho=A*exp(B*w.z), d=(length(w.xy)-rho*K); d+=.006*sin(w.z*34.); d*=.86; M=1; vec2 u; vec3 q=mouth(p,u); float r=A*exp(B*END)*K; join(d,egg(q-vec3(.01,.0,0.),vec3(r*.72,r*.93,r*.93)),3);
        vec3 t=q-vec3(r*.40,0.,0.); float a=atan(t.z,t.y), S=TAU/9., n=floor(a/S+.5); a-=n*S; float l=length(t.yz), s=clamp(t.x,0.,.66+.12*sin(n*2.3)), out_=.12+.17*s+.05*sin(s*7.-T*2.4+n*1.7)*(1.+mood.x); vec2 v=vec2(l*cos(a)-out_,l*sin(a)-.05*sin(s*6.-T*2.+n)*s*2.); d=smin(d,(length(vec3(v,t.x-s))-mix(.050,.014,s/.7))*.75,.05); if(length(vec3(v,t.x-s))-.06<d+.02) M=3;
        join(d,length(q-vec3(-.02,-.03,r*.88))-.118,2); return d; }
      vec3 skin(vec3 p,vec3 n,out vec3 lit,out float gloss){ p=place(p); lit=vec3(0.); gloss=1.; vec2 u; vec3 q=mouth(p,u); float r=A*exp(B*END)*K; if(M==2) return eye(normalize(q-vec3(-.02,-.03,r*.88)),tint[0].rgb,.42,1.); if(M==3){ gloss=.4; return mix(tint[1].rgb*vec3(.98,.78,.66),tint[0].rgb*.8,smoothstep(.52,.70,grain(q.xy*13.))*.7); }
        vec3 w=whorl(p); float rho=A*exp(B*w.z), side=w.y/(rho*K), bands=sin(w.z*6.4+sin(side*3.1)*.9+grain(vec2(w.z*3.,side*2.))*1.4), fade=smoothstep(END-.15,END-1.9,w.z); return mix(tint[1].rgb,tint[0].rgb*vec3(1.,.72,.62),smoothstep(-.12,.22,bands)*mix(.18,1.,fade)); }` },

    angler: { tint: ["#5b4bd6", "#b9a7ff", "#ffe27a"], turn: [-0.52, 0.06], step: 0.8, code: `
      vec3 lamp(){ return vec3(.10*sin(T*1.3),.93+.05*sin(T*2.1),.80+.08*sin(T*1.7)); }
      float front(vec2 q){ return -.12+.74*sqrt(max(0.,1.-q.x*q.x/.40-q.y*q.y/.36)); }
      float map(vec3 p){ p.y+=.14; float open=.17+.10*mood.x+.02*sin(T*1.6); float d=egg(p-vec3(0.,0.,-.12),vec3(.63,.60,.74)); d=smin(d,egg(p-vec3(0.,.02,-.84),vec3(.20,.25,.36)),.24); d=smin(d,egg(p-vec3(0.,-.34-open*.35,.24),vec3(.50,.17,.40)),.12); d=smax(d,-egg(p-vec3(0.,-.17,.64),vec3(.50,open,.52)),.05); d+=.012*sin(p.x*17.)*sin(p.y*19.+1.)*sin(p.z*16.); M=1;
        vec2 q=vec2(p.x,p.y+.17); float a=atan(q.y/open,q.x/.47), S=TAU/17., n=floor(a/S+.5); vec2 e=vec2(cos(n*S)*.45,sin(n*S)*open*.98); float z=front(e-vec2(0.,.17))-.02, long_=.10+.05*fract(sin(n*7.3)*43.); join(d,rod(p-vec3(0.,-.17,0.),vec3(e,z),vec3(e*vec2(.90,.12)+vec2(0.,sign(e.y)*max(0.,abs(e.y)-long_)*.9),z+.045),.030,.004),4);
        vec3 s=vec3(abs(p.x),p.yz); join(d,length(s-vec3(.33,.235,.40))-.105,2); vec3 f=s-vec3(.58,-.10,-.12); f.xz=rot(.75+.35*sin(T*4.))*f.xz; join(d,egg(f-vec3(.17,0.,0.),vec3(.25,.18,.025)),3); vec3 t=p-vec3(0.,.02,-1.22); t.xz=rot(.30*sin(T*3.2))*t.xz; join(d,egg(t,vec3(.030,.34,.24)),3); join(d,egg(p-vec3(0.,.60,-.42),vec3(.028,.20,.27)),3);
        vec3 l=lamp(), k=vec3(l.x*.35,1.04,.34); d=smin(d,rod(p,vec3(0.,.50,.18),k,.040,.024),.06); d=min(d,rod(p,k,l,.024,.015)); if(length(p-l)-.088<d){ d=length(p-l)-.088; M=5; } return d*.85; }
      #define SHINE
      vec3 shine(vec3 a,vec3 r){ vec3 l=lamp()-vec3(0.,.14,0.)-a; float g=length(cross(r,l)); return tint[2].rgb*(exp(-g*4.6)*.55+exp(-g*2.1)*.13)*(1.+.9*mood.x)*(.86+.14*sin(T*3.1)); }
      vec3 skin(vec3 p,vec3 n,out vec3 lit,out float gloss){ p.y+=.14; lit=vec3(0.); gloss=.6; vec3 l=lamp()-p; float r=length(l); if(M==5){ lit=tint[2].rgb*(3.2+1.6*mood.x); return tint[2].rgb; } vec3 c=mix(tint[0].rgb,tint[0].rgb*.42,smoothstep(.45,.70,grain(p.xy*6.+p.z*4.)));
        if(M==2) c=eye(normalize(vec3(abs(p.x),p.yz)-vec3(.33,.235,.40))*vec3(sign(p.x),1.,1.),tint[2].rgb,.34,1.); else if(M==4){ c=vec3(.96,.98,.90); gloss=1.; } else if(M==3) c=mix(tint[0].rgb,tint[1].rgb,.45)*(.70+.30*sin(p.y*62.+p.x*20.)); else c=mix(c,vec3(.30,.02,.10),smoothstep(.06,-.03,egg(p-vec3(0.,-.17,.50),vec3(.47,.20,.50))));
        lit=c*tint[2].rgb*max(dot(n,l/r),0.)*(1.05+.7*mood.x)/(r*r*1.5+.16); return c; }` },

    squid: { haste: 0.9, tint: ["#ff4f8b", "#ffd1e3", "#ff9fd0"], turn: [0.42, 0.10], code: `
      const float SECT=TAU/9.;
      vec4 arm(vec3 p){ float r=length(p.xz), a=atan(p.x,p.z), n=floor(a/SECT+.5), f=n*2.1+mood.w; a-=n*SECT; float s=clamp(-(p.y+.18),0.,1.06), w=.115+.15*sin(s*2.5)+.045*sin(s*5.-beat*2.2+f)*s; return vec4(r*cos(a)-w,r*sin(a)-.10*s*sin(s*4.6-T*1.7+f),-(p.y+.18)-s,s); }
      float map(vec3 p){ p.y-=.10+.03*sin(T*2.); p.x+=.03*sin(p.y*3.-T*1.6); float puls=1.+.05*sin(T*2.4); float d=egg(p-vec3(0.,.50,0.),vec3(.285*puls,.66,.285*puls)); vec3 f=vec3(abs(p.x),p.y-.86,p.z); f.z+=.055*sin(f.x*9.-T*4.)*f.x*3.; d=smin(d,egg(f-vec3(.20,0.,0.),vec3(.36,.225,.036)),.06); d=smin(d,egg(p-vec3(0.,-.09,.01),vec3(.265,.215,.25)),.06);
        vec4 a=arm(p); d=smin(d,(length(a.xyz)-mix(.078,.012,a.w/1.06))*.72,.09); M=1; join(d,length(p-vec3(0.,-.075,.150))-.178,2); return d; }
      vec3 skin(vec3 p,vec3 n,out vec3 lit,out float gloss){ p.y-=.10+.03*sin(T*2.); p.x+=.03*sin(p.y*3.-T*1.6); lit=vec3(0.); gloss=.7; if(M==2) return eye(normalize(p-vec3(0.,-.075,.150)),mix(tint[2].rgb,vec3(1.,.85,.4),.6),.42,1.); vec4 a=arm(p); float dots=smoothstep(.64,.70,grain(vec2(atan(p.x,p.z)*5.,p.y*11.)+3.)); vec3 c=mix(tint[0].rgb,tint[1].rgb,smoothstep(.25,.95,a.w)*.65); c=mix(c,tint[0].rgb*vec3(.55,.35,.45),dots*.8); lit=tint[2].rgb*dots*(.10+.8*mood.x); return c; }` },

    jelly: { haste: 0.8, tint: ["#7fe7ff", "#ffffff", "#5cc9ff"], turn: [0.2, -0.10], clear: true, code: `
      float map(vec3 p){ p*=1.1; float k=sin(beat*1.9), R=.66*(1.+.07*k); vec3 q=p-vec3(0.,.52+.05*k,0.); float a=atan(q.x,q.z), d=egg(q,vec3(R,.55-.04*k,R)); d=smax(d,-egg(q+vec3(0.,.13,0.),vec3(R*.90,.49,R*.90)),.05); d=smax(d,-(q.y+.15+.035*cos(a*12.)),.05); M=1;
        float S=TAU/14., n=floor(a/S+.5), b=a-n*S, r=length(q.xz), s=clamp(-(q.y+.13),0.,1.35+.3*sin(n*5.)); vec2 v=vec2(r*cos(b)-R*(.86-.22*s)-.05*sin(s*5.-T*1.9+n),r*sin(b)-.07*s*sin(s*4.-T*1.4+n*1.7)); join(d,(length(vec3(v,-(q.y+.13)-s))-mix(.020,.007,s/1.4))*.75,3);
        S=TAU/4.; n=floor(a/S+.5); b=a-n*S; s=clamp(-(q.y-.12),0.,1.05); v=vec2(r*cos(b)-.12-.05*sin(s*4.-T*1.7+n),r*sin(b)-.09*s*sin(s*5.-T*1.5+n*2.)); join(d,(length(vec3(v,-(q.y-.12)-s))-(mix(.095,.02,s)+.018*sin(s*26.)))*.6,4); return d; }
      vec3 skin(vec3 p,vec3 n,out vec3 lit,out float gloss){ p*=1.1; gloss=1.; float k=sin(beat*1.9); vec3 q=p-vec3(0.,.52+.05*k,0.); float a=atan(q.x,q.z); if(M==1){ float veins=pow(abs(cos(a*8.)),18.)*smoothstep(.52,.0,q.y); lit=tint[2].rgb*(.16+.75*veins+.65*smoothstep(-.02,-.17,q.y)+.4*mood.x); return tint[0].rgb; } lit=tint[2].rgb*(M==4?.62:.9)*(1.+.6*mood.x); return tint[1].rgb; }` },

    boat: { haste: 2.6, tame: true, tint: ["#ffc21f", "#ff5b3a", "#fff0b0"], turn: [-0.66, 0.16], step: 0.86, code: `
      float ring(vec3 p,vec3 c,float r,float t){ p-=c; return length(vec2(length(p.xy)-r,p.z))-t; }
      float map(vec3 p){ p*=1.07; p.y+=.10; float hull=egg(p-vec3(0.,0.,-.10),vec3(.50,.48,.92)); hull=smin(hull,rod(p,vec3(0.,.02,-.70),vec3(0.,.04,-1.12),.20,.085),.18); hull=smax(hull,-(length(p-vec3(0.,.02,.80))-.415),.03); float d=hull; M=1;
        float tower=smax(length((p.xz-vec2(0.,-.22))*vec2(1.22,.82))-.205,abs(p.y-.50)-.20,.07); d=smin(d,tower,.09); join(d,smin(rod(p,vec3(.02,.62,-.30),vec3(.02,1.03,-.30),.034,.034),rod(p,vec3(.02,1.03,-.30),vec3(.02,1.03,-.12),.040,.050),.03),3);
        join(d,length(vec2(length(p.xy-vec2(0.,.02))-.405,p.z-.565))-.052,3); join(d,smax(length(p-vec3(0.,.02,.50))-.405,.55-p.z,.01),2); vec3 s=vec3(abs(p.x),p.yz); vec3 w=s-vec3(.455,.06,-.24); float port=length(w.yz)-.105; join(d,smax(abs(w.x+.02)-.055,port,.02),3); join(d,egg(w+vec3(.012,0.,0.),vec3(.075,.088,.088)),5);
        vec3 f=s-vec3(.42,-.16,-.10); f.xy=rot(.28)*f.xy; join(d,smax(egg(f-vec3(.18,0.,0.),vec3(.27,.040,.17)),-1.,.01),4); vec3 v=p-vec3(0.,.10,-1.02); join(d,min(egg(v,vec3(.034,.40,.15)),egg(v-vec3(0.,-.06,0.),vec3(.40,.034,.15))),4);
        vec3 k=p-vec3(0.,.04,-1.23); k.xy=rot(beat*5.)*k.xy; float a=atan(k.y,k.x), n=floor(a/(TAU/3.)+.5)*(TAU/3.); k.xy=rot(-n)*k.xy; join(d,min(egg(k-vec3(.17,0.,0.),vec3(.17,.062,.022)),length(k)-.065),3);
        vec3 l=s-vec3(.235,-.47,.44); join(d,rod(l,vec3(0.,0.,-.14),vec3(0.),.066,.088),3); join(d,egg(l-vec3(0.,0.,.055),vec3(.074,.074,.05)),6); join(d,rod(s,vec3(.27,-.56,-.52),vec3(.27,-.56,.30),.045,.045),3); join(d,min(rod(s,vec3(.27,-.56,-.36),vec3(.20,-.38,-.36),.03,.03),rod(s,vec3(.27,-.56,.12),vec3(.20,-.36,.12),.03,.03)),3); return d; }
      #define SHINE
      vec3 shine(vec3 a,vec3 r){ vec3 sum=vec3(0.); for(int i=0;i<2;i++){ vec3 l=(vec3(float(i)*2.-1.,1.,1.)*vec3(.235,-.57,.50))/1.07-a, u=cross(r,l); float g=length(u); sum+=tint[2].rgb*(exp(-g*15.)*.9+exp(-g*3.4)*.16); } return sum*(.45+.75*mood.x)*max(0.,-r.z*1.2); }
      vec3 skin(vec3 p,vec3 n,out vec3 lit,out float gloss){ p*=1.07; p.y+=.10; lit=vec3(0.); gloss=1.; if(M==6){ lit=tint[2].rgb*(1.1+1.2*mood.x); return tint[2].rgb; } if(M==5){ lit=vec3(1.,.72,.34)*.75; return vec3(.9,.6,.3); } if(M==3) return vec3(.30,.36,.42); if(M==4) return tint[1].rgb;
        if(M==2){ // the pilot behind the glass
          vec3 g=n; vec2 h=p.xy-vec2(0.,.02); vec2 look=vec2(mood.y,mood.z)*.05; vec3 c=mix(vec3(.10,.26,.36),vec3(.30,.55,.62),smoothstep(-.3,.35,h.y)); float body=length((h-vec2(0.,-.36))*vec2(1.,.92))-.235, head=length((h-vec2(0.,-.03)-look*.6)*vec2(1.06,.94))-.125, hair=length((h-vec2(0.,.022)-look*.55)*vec2(1.,1.))-.132; float wave_=sin(T*7.)*.10*mood.x; vec2 hand_=h-vec2(.235,-.10+.10*mood.x+wave_*.2); hand_=rot(wave_*3.)*hand_; float palm=length(hand_*vec2(1.2,.95))-.046;
          c=mix(c,vec3(.95,.97,1.),smoothstep(.008,-.004,body)); c=mix(c,vec3(.95,.97,1.),smoothstep(.006,-.004,length(vec2(max(abs(h.x-.19)-.02,0.),h.y+.25-.06*mood.x))-.055)); c=mix(c,vec3(.035,.025,.03),smoothstep(.006,-.004,hair)); c=mix(c,vec3(.72,.43,.28),smoothstep(.006,-.004,max(head,-(length((h-vec2(0.,.075)-look*.5)*vec2(.8,1.))-.062)*step(0.,h.y-.03)))); c=mix(c,vec3(.72,.43,.28),smoothstep(.006,-.004,palm));
          vec2 e=vec2(abs(h.x-look.x*1.3)-.045,h.y+.018-look.y*1.2); c=mix(c,vec3(.02),smoothstep(.005,-.003,length(e*vec2(1.2,.9))-.0135)); vec2 m=h-look-vec2(0.,-.070); c=mix(c,vec3(.35,.10,.09),smoothstep(.006,-.002,abs(length(m*vec2(.9,1.)-vec2(0.,.030))-.040)-.0065)*step(m.y,.008)); lit=c*.34; gloss=1.; return c*.55; }
        float seam=min(abs(p.z+.52),abs(p.z-.20)), y=p.y+.17+.02*sin(p.z*4.); vec3 c=mix(tint[0].rgb,tint[1].rgb,smoothstep(.012,-.012,y)); c=mix(c,vec3(1.,.98,.93),smoothstep(.030,.020,abs(y-.018))); vec2 rivet=vec2(fract(atan(p.y,p.x)*4.5)-.5,min(abs(p.z+.52+.045),abs(p.z-.20-.045))*8.); c*=mix(.62,1.,smoothstep(.004,.012,seam)); c=mix(c,c*.55,smoothstep(.13,.08,length(rivet))*.8); return c; }` },

    whale: { tame: true, tint: ["#5f7fa6", "#e6eef4", "#7fb4e6"], turn: [-1.28, 0.10], step: 0.86, code: `
      vec3 swim(vec3 p){ float t=clamp((.5-p.z)*.55,0.,1.4); p.y-=.17*t*t*sin(T*.85+p.z*1.5)-.02*sin(T*.85); return p; }
      float map(vec3 p){ p=swim(p*1.10); float d=egg(p-vec3(0.,.03,.58),vec3(.275,.300,.70)); d=smin(d,egg(p-vec3(0.,.10,.98),vec3(.225,.225,.33)),.16); d=smin(d,egg(p-vec3(0.,-.01,-.12),vec3(.295,.300,.82)),.12); d=smin(d,rod(p,vec3(0.,.03,-.62),vec3(0.,.07,-1.34),.175,.045),.16); d=smin(d,egg(p-vec3(0.,.285,-.42),vec3(.05,.085,.20)),.08); d+=.010*sin(p.z*34.+sin(p.y*9.)*2.)*smoothstep(.35,-.2,p.z)*smoothstep(-1.1,-.5,p.z); M=1;
        join(d,rod(p,vec3(0.,-.235,.40),vec3(0.,-.215,1.10),.080,.038),4); vec3 s=vec3(abs(p.x),p.yz); vec3 f=s-vec3(.25,-.17,.22); f.xy=rot(.55+.12*sin(T*.85+1.))*f.xy; f.xz=rot(.55)*f.xz; join(d,egg(f-vec3(.17,0.,0.),vec3(.24,.032,.105)),3); vec3 k=s-vec3(.0,.075,-1.36); k.xz=rot(.52)*k.xz; join(d,egg(k-vec3(.20,0.,0.),vec3(.30,.030,.115)),3); join(d,length(s-vec3(.262,-.075,.52))-.026,2); return d*.9; }
      vec3 skin(vec3 p,vec3 n,out vec3 lit,out float gloss){ p=swim(p*1.10); lit=vec3(0.); gloss=.45; if(M==2){ gloss=1.; return vec3(.01,.012,.02); } if(M==4) return tint[1].rgb*.75; float g=grain(p.zy*vec2(7.,11.)+3.), scar=smoothstep(.012,.0,abs(fract(p.z*2.3+p.y*1.9+g*.5)-.5))*smoothstep(.55,.75,grain(p.zy*3.+8.)); vec3 c=tint[0].rgb*(.62+.45*cloud(p.zy*5.)); c=mix(c,tint[1].rgb*.55,smoothstep(-.10,-.32,p.y)*.45); c=mix(c,tint[1].rgb*.8,smoothstep(.045,.0,abs(p.y+.175))*smoothstep(.45,.7,p.z)*.55); return mix(c,tint[1].rgb*.7,scar*.55); }` },
  };

  /* ---------- the walk along the rays, and the light ---------- */

  const VERTEX = `#version 300 es
    out vec2 at; void main(){ vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.; at=c; gl_Position=vec4(c,0.,1.); }`;
  const fragment = (k) => `${HEAD} ${TOOLS} ${PARTS}
    uniform vec4 turn; uniform vec4 murk; uniform float fine; in vec2 at; out vec4 o; ${k.code}
    vec3 face(vec3 p){ const vec2 e=vec2(.0035,-.0035); return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx)); }
    void main(){
      vec3 eye_=vec3(0.,0.,5.2), d=normalize(vec3(at*1.62,0.)-eye_); mat3 R=mat3(cos(turn.x),0.,-sin(turn.x),0.,1.,0.,sin(turn.x),0.,cos(turn.x))*mat3(1.,0.,0.,0.,cos(turn.y),sin(turn.y),0.,-sin(turn.y),cos(turn.y))*mat3(cos(turn.z),sin(turn.z),0.,-sin(turn.z),cos(turn.z),0.,0.,0.,1.), I=transpose(R);
      vec3 a=I*eye_, r=I*d, p=a; float b=dot(a,r), h=b*b-dot(a,a)+2.72; if(h<0.){ o=vec4(0.); return; } h=sqrt(h); float t=-b-h, end=-b+h, s=1., m=1e4, halo=0.; vec3 q=a+r*t;
      for(int i=0;i<72;i++){ p=a+r*t; s=map(p); halo+=exp(-max(s,0.)*8.)*.028; if(s<m){ m=s; q=p; } if(s<.0016||t>end) break; t+=s*${(k.step || 0.9).toFixed(2)}; }
      vec3 aura=tint[2].rgb*halo*halo*(.10+.55*mood.x)*(1.4-murk.w);
      #ifdef SHINE
      aura+=shine(a,r);
      #endif
      aura*=smoothstep(.02,.80,h/1.65)*smoothstep(1.,.62,length(at)); float cover=1.-smoothstep(.002,fine,m); if(cover<=0.){ o=vec4(aura,0.); return; }
      map(q); int what=M; vec3 n=face(q), N=R*n, V=-d, lit; float gloss; M=what; vec3 c=skin(q,n,lit,gloss);
      vec3 L=normalize(vec3(.28,.88,.38)), l=I*L; float ao=clamp(.35+.65*(map(q+n*.10)/.10*.6+map(q+n*.26)/.26*.4),0.,1.), thin=clamp(map(q+l*.22)/.22,0.,1.), sun=smoothstep(-.25,.95,dot(N,L))*(.45+.55*thin), rim=pow(1.-max(dot(N,V),0.),3.2); vec3 H=normalize(L+V);
      vec3 day=mix(vec3(.80,.94,1.),vec3(1.),.4)*(.62+.75*murk.w), sky=mix(murk.rgb*.9+.03,murk.rgb*2.0+vec3(.16,.22,.26),N.y*.5+.5);
      vec3 x=c*(sun*day*1.12+sky*ao*.95+vec3(.22,.21,.20)*(.6+.4*ao))+c*c*thin*.16+rim*(murk.rgb*1.7+tint[2].rgb*(.20+.55*mood.x))*ao+pow(max(dot(N,H),0.),mix(18.,90.,gloss))*gloss*.75*(.4+.6*sun)+lit;
      ${k.clear ? "float see=clamp(.30+.75*rim+dot(lit,vec3(.33))*.8,0.,1.); o=vec4(x*see+aura,see)*vec4(vec3(1.),1.)*cover+vec4(aura*(1.-cover),0.);" : "o=vec4(x*cover+aura*(1.-cover),cover);"} }`;
  const paste = GL.program(`${HEAD} uniform vec4 box; out vec2 k; void main(){ k=vec2(float(gl_VertexID&1),float(gl_VertexID>>1)); vec2 p=box.xy+(k-.5)*box.zw; gl_Position=vec4(p.x/view.x*2.-1.,1.-p.y/view.y*2.,0.,1.); }`, `${HEAD} ${TOOLS} uniform sampler2D drawn; uniform float shown; uniform vec4 box; in vec2 k; out vec4 o; void main(){ float y=box.y+(k.y-.5)*box.w, x=box.x+(k.x-.5)*box.z; if(y<top(x)) discard; o=texture(drawn,vec2(k.x,1.-k.y))*shown; }`, "paste");

  const made = new Map(), make = (kind) => { if (!made.has(kind)) made.set(kind, GL.program(VERTEX, fragment(KINDS[kind]), kind)); return made.get(kind); };
  const list = [], spare = [], take = (n) => { const i = spare.findIndex((p) => p.w === n), p = spare.splice(i < 0 ? 0 : i, 1)[0] || GL.picture(n, n); p.size(n, n); return p; };   // pictures that are free again

  /* ---------- one animal beside one element of the page ---------- */

  function add(el, kind, colours = null, { size = 1, side = 1 } = {}) {
    const k = KINDS[kind] ? kind : "jelly", t = KINDS[k].tint.map((c, i) => colours?.[i] || c), tint = new Float32Array(12); t.forEach((c, i) => tint.set([...Sea.rgb(c), 1], i * 4));
    const one = { el, kind: k, tint, size, side, x: 0, y: 0, r: 200, mood: 0, vm: 0, dx: 0, dy: 0, vx: 0, vy: 0, lx: 0, ly: 0, beat: list.length * 2.3, seed: list.length * 1.7 + 0.4, shown: 0, poke: 0, want: 0, pic: null }; list.push(one); return one;
  }
  Sea.sizes.push(() => { for (const c of list) { const b = c.el.getBoundingClientRect(); c.x = b.left + b.width / 2; c.y = b.top + scrollY + b.height / 2; c.r = min(b.width, b.height) * 0.5 * c.size; } });
  const seen = (c, room = 0) => c.r > 4 && c.y + c.r * 1.7 > view.cam - room && c.y - c.r * 1.7 < view.cam + view.h + room;
  Sea.step((dt) => {
    for (const c of list) {
      if (!seen(c, view.h * 1.6)) { c.shown = 0; continue; } const p = make(c.kind); if (!p.check() || !seen(c, 60)) continue; c.shown = view.still ? 1 : min(1, c.shown + dt * 1.6);
      // While the page is scrolled they go by, and swim on quietly. They take notice of the reader when it rests. Where there is
      // no mouse, the one in the middle of the screen does
      const x = c.x + c.dx, y = c.y + c.dy - view.cam, gx = hand.x - x, gy = hand.y - y, near = hand.on && hypot(gx, gy) < c.r * 1.05, rest = 1 - view.rush, met = view.light && abs(y - view.top - view.tall * 0.45) < view.tall * 0.2 ? 0.3 : 0;
      const want = max(c.want, near ? 0.58 : 0, met) * rest + c.poke; c.poke *= exp(-dt * 1.5); c.vm += ((want - c.mood) * 26 - c.vm * 7) * dt; c.mood = clamp(c.mood + c.vm * dt, 0, 1.25); if (!view.still) c.beat += dt * (1 + c.mood * (KINDS[c.kind].haste || 0));
      const lx = hand.on ? clamp(gx / (c.r * 2.2), -1, 1) : 0.35 * sin(view.time * 0.7 + c.seed), ly = hand.on ? clamp(-gy / (c.r * 2.2), -1, 1) : 0.2 * sin(view.time * 0.5 + c.seed * 2), k = (1 - exp(-dt * 3.4)) * rest; c.lx += (lx - c.lx) * k; c.ly += (ly - c.ly) * k;
      if (near && hypot(hand.vx, hand.vy) > 6) { c.vx += hand.vx * 7 * rest; c.vy += hand.vy * 7 * rest; } c.vx += (-c.dx * 7 - c.vx * 2.4) * dt; c.vy += (-c.dy * 7 - c.vy * 2.4) * dt; const lim = c.r * 0.35; c.dx = clamp(c.dx + c.vx * dt, -lim, lim); c.dy = clamp(c.dy + c.vy * dt, -lim, lim);
    }
  });
  let round_ = 0; Sea.add("mid", (b) => {
    round_++; for (const [i, c] of list.entries()) {
      if (!c.shown || !seen(c, 40)) { if (c.pic) { spare.push(c.pic); c.pic = null; } continue; } const p = made.get(c.kind); if (!p?.ready || !paste.check()) continue; const y = c.y + c.dy - view.cam + (view.still ? 0 : sin(view.time * 0.8 + c.seed) * c.r * 0.045), x = c.x + c.dx, turn = KINDS[c.kind].turn, m = Sea.tone(y + view.cam), day = exp(-Sea.metres(y + view.cam) / 700);
      const n = max(48, min(view.light ? 480 : 720, round(c.r * 2 * 1.32 * view.dpr * 0.8 / 16) * 16)); let fresh = !c.pic; if (fresh) c.pic = take(n); else if (c.pic.w !== n) { c.pic.size(n, n); fresh = true; }
      // On a phone a new picture of it comes with every second one of the water. Nobody sees that, and it halves the work
      if (fresh || !view.light || view.still || (round_ + i) % 2) { c.pic.into(); GL.blend(null); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      GL.use(p, { ...b, tint: c.tint, mood: [c.mood, c.lx * c.side, c.ly, c.seed], turn: [turn[0] * c.side + c.lx * 0.34 + sin(view.time * 0.4 + c.seed) * 0.10, turn[1] - c.ly * 0.20, clamp(c.vx * 0.0006, -0.35, 0.35), 0], murk: [...m, day], beat: c.beat, fine: 3.6 / n * 1.62 }); GL.quad(); }
      Sea.onto(); GL.blend("over"); GL.use(paste, { ...b, drawn: c.pic, shown: c.shown, box: [x, y, c.r * 2 * 1.32, c.r * 2 * 1.32] }); GL.quad();
    }
  });
  // One animal on a picture of its own, for somebody else to use
  function portrait(kind, colours = null) {
    const one = add(null, kind, colours); list.pop(); let own = null; return { ready: () => make(one.kind).check(), draw(b, n, { turn = [0, 0, 0], mood = 0, look = [0, 0], murk = [0, 0, 0], day = 0, beat = view.time }) {
      if (!own) own = GL.picture(n, n); else own.size(n, n); own.into(); GL.blend(null); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); GL.use(make(one.kind), { ...b, tint: one.tint, mood: [mood, ...look, one.seed], turn: [...turn, 0], murk: [...murk, day], beat, fine: 3.6 / n * 1.62 }); GL.quad(); return own; } };
  }
  // Something very large, far away. It passes behind the part of the page that asks for it: data-passing="whale"
  for (const el of document.querySelectorAll("[data-passing]")) {
    const it = portrait(el.dataset.passing), c = { y: 0, x: 0, r: 0, t: 0, words: 0, pic: null, on: false }; Sea.sizes.push(() => { const r = el.getBoundingClientRect(); const small = view.w < 821; c.y = r.top + scrollY + (small ? -view.w * 0.27 : min(r.height * 0.5, view.tall * 0.42) - view.tall * 0.05); c.r = clamp(view.w * 0.324, 205, 560); c.far = small ? 0.9 : 0.84; c.words = small ? 0 : max(...[...el.children].map((k) => k.getBoundingClientRect().right)); });
    const y = () => view.top + view.tall * 0.46 + (c.y - view.cam - view.top - view.tall * 0.46) * (c.far || 0.55) + (view.still ? 0 : sin(view.time * 0.21) * c.r * 0.05);
    Sea.step((dt) => { c.on = abs(y() - view.h / 2) < view.h / 2 + c.r * 0.8 && c.r > 0; if (!c.on) { if (abs(y() - view.h / 2) > view.h * 1.6) c.t = 0; return; } it.ready(); if (!view.still) c.t += dt; c.x = view.w * 0.92 + c.r * 0.35 - (view.still ? c.r * 0.7 : (c.t * view.w * 0.024 + (1 - exp(-c.t * 0.5)) * c.r * 0.7) % (view.w * 0.92 + c.r * 2.6)); });
    Sea.add("far", (b, behind) => {
      if (!c.on || !it.ready() || !paste.check()) return; const m = Sea.tone(view.cam + y()), n = clamp(round(c.r * 2 * view.dpr * 0.62 / 16) * 16, 128, 640); if (behind || !c.pic) { c.pic = it.draw(b, n, { turn: [KINDS[el.dataset.passing].turn[0] + 0.10 * sin(view.time * 0.17), 0.10, 0.03 * sin(view.time * 0.3)], look: [0, 0], murk: m.map((v) => v * 1.5 + 0.003), day: 0.02 }); Sea.onto(behind); }
      const under = clamp((c.words + 40 - (c.x - c.r * 0.72)) / 220, 0, 1);   // behind the words it is only a shadow
      GL.use(paste, { ...b, drawn: c.pic, shown: 0.62 - 0.30 * under, box: [c.x, y(), c.r * 2, c.r * 2] }); GL.blend("over"); GL.quad();
    });
  }
  // Touch one and it starts
  Sea.tap((e) => { if (view.still) return; for (const c of list) if (seen(c) && hypot(e.clientX - c.x - c.dx, e.clientY + scrollY - c.y - c.dy) < c.r * 0.8 && !e.target.closest?.("a, button, input, textarea, select, label")) { c.poke = 0.9; c.vm += 2.5; c.vy -= 160; Life?.burst(c.x, c.y, 7, c.r * 0.4); } });
  return { add, portrait, list, KINDS, names: Object.keys(KINDS) };
})();
