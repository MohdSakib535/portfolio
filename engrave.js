/* ------------------------------------------------------------------
   engrave.js: prints small 3D models as two-plate stamp engravings.

   One hidden WebGL2 canvas ray-marches a signed-distance model, then
   renders it the way a stamp printer would: a flat tint plate, a dark
   key plate whose line thickness follows the shading, and white lines
   knocked out of the highlights. Each result is copied to an ordinary
   2D canvas, so the page needs a single GL context for every stamp.

   window.Engraver.draw(scene, canvas, { yaw, pitch, t, k, period })
   returns false when WebGL2 is missing; the <img> underneath stays.
   ------------------------------------------------------------------ */
(() => {
  "use strict";

  /* ---------- shared shader code ---------- */

  const HEAD = `#version 300 es
precision highp float;
out vec4 outColor;
uniform vec2  R;   // canvas size, device px
uniform vec2  V;   // yaw, pitch (radians)
uniform float T;   // seconds
uniform float K;   // per-scene progress, 0..1
uniform float P;   // distance between engraved lines, device px
uniform float CUT; // 1: no backdrop, transparent around the object
uniform vec3  INK, PAPER, BG, C1, C2, C3;
#ifndef REACH
#define REACH 9.
#endif
uniform sampler2D D; // lettering drawn by the page, white on black
float px;            // one device pixel in world units
float L0=-1.;        // a scene may pin the light on a flat plate

#define PI 3.14159265
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
float hash(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float smax(float a,float b,float k){ return -smin(-a,-b,k); }
float box(vec3 p,vec3 b){ vec3 q=abs(p)-b; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.); }
float box2(vec2 p,vec2 b){ vec2 q=abs(p)-b; return length(max(q,0.))+min(max(q.x,q.y),0.); }
float cyl(vec3 p,float r,float h){ vec2 q=vec2(length(p.xy)-r,abs(p.z)-h); return min(max(q.x,q.y),0.)+length(max(q,0.)); }
float caps(vec3 p,vec3 a,vec3 b,float r){ vec3 pa=p-a,ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-r; }
float ell(vec3 p,vec3 r){ float k0=length(p/r),k1=length(p/(r*r)); return k0*(k0-1.)/k1; }
float torus(vec3 p,float R0,float r){ return length(vec2(length(p.xy)-R0,p.z))-r; }
`;

  /* every scene defines:
       vec2 map(vec3 p)            distance, material id
       void frame(out vec3 target, out float dist, out float viewH)
       void ink(vec3 p, vec3 n, float m, out vec3 tint, out float s, out float s2, out float tone, out float mark)
     s / s2 are the engraving directions in world units, tone shifts the
     shading, mark is paper-coloured lettering (1) or key lines (-1).     */

  const MAIN = `
vec3 normalAt(vec3 p,float e){ vec2 k=vec2(1,-1);
  return normalize(k.xyy*map(p+k.xyy*e).x+k.yyx*map(p+k.yyx*e).x+k.yxy*map(p+k.yxy*e).x+k.xxx*map(p+k.xxx*e).x); }
float shadowAt(vec3 p,vec3 l){ float r=1.,t=.04; for(int i=0;i<22;i++){ float h=map(p+l*t).x; r=min(r,9.*h/t); t+=clamp(h,.03,.25); if(r<.02||t>3.) break; } return clamp(r,0.,1.); }
float aoAt(vec3 p,vec3 n){ float o=0.,w=1.; for(int i=1;i<=4;i++){ float h=.055*float(i); o+=(h-map(p+n*h).x)*w; w*=.62; } return clamp(1.-2.6*o,0.,1.); }

// one family of engraved lines: s in line units, c = share of the surface that is inked.
// Where lines would crowd below the pixel grid, every second one is dropped.
float line(float s,float w,float c){
  float f=fwidth(s), o=exp2(-max(0.,ceil(log2(max(f,1e-4)/.27))));
  s=s*o+w; f*=o;
  float d=abs(fract(s)-.5)*2., a=clamp(f*1.6,.02,1.);
  return smoothstep(c+a*.5,c-a*.5,d)*smoothstep(0.,.05,c);
}

void main(){
  vec3 ta; float dist, vh; frame(ta,dist,vh);
  vec2 uv=(gl_FragCoord.xy-.5*R)/R.y*vh; px=vh/R.y;

  // turn the object under a fixed light: move camera and light together
  mat2 ry=rot(V.x), rx=rot(V.y);
  vec3 ro=vec3(0,0,dist), rd=normalize(vec3(uv,-dist)), l=normalize(vec3(-.62,.68,.72));
  ro.yz*=rx; rd.yz*=rx; l.yz*=rx; ro.xz*=ry; rd.xz*=ry; l.xz*=ry; ro+=ta;

  float t=dist-2.6, near=1e3, m=-1.; vec2 h=vec2(0);
  float side=length(cross(rd,ta-ro)), steps=side<REACH?110.:0.;
  for(float i=0.;i<steps;i++){ h=map(ro+rd*t); near=min(near,h.x); if(h.x<.0006){ m=h.y; break; } t+=h.x*.86; if(t>dist+3.2) break; }
  bool hit=m>-.5;

  vec3 p=ro+rd*t, n=vec3(0,0,1), tint=BG; float s=0.,s2=0.,tone=0.,mark=0.,L=.6,crease=0.,calm=1.,edgeLit=1.;
  if(hit){
    n=normalAt(p,.0012);
    vec3 nb=normalAt(p,px*1.7);
    crease=smoothstep(.02,.11,1.-dot(n,nb)); calm=smoothstep(.05,.0,1.-dot(n,nb));
    ink(p,n,m,tint,s,s2,tone,mark);
    float df=max(dot(n,l),0.); if(df>0.) df*=mix(.28,1.,shadowAt(p+n*.012,l));
    L=.16+.72*df+.12*max(dot(n,normalize(rd*-1.)),0.);
    L*=mix(.42,1.,aoAt(p,n)); L=L0>=0.?L0:L+tone;
  } else backdrop(uv,vh,tint,s,s2,L);

  float wob=(noise(gl_FragCoord.xy/P*.22)-.5)*.34;          // a burin never cuts perfectly straight
  float k=1./(P*px); s*=k; s2*=k;
  float dark=clamp((.60-L)/.60,0.,1.), lite=clamp((L-.70)/.30,0.,1.);
  float key=max(line(s,wob,dark*1.02), line(s2,-wob,clamp((dark-.46)*1.5,0.,.8)))*max(calm,step(.5,1.-edgeLit));
  float gap=line(s,wob+.5,lite*.62)*calm;

  vec3 c=tint;
  c=mix(c,PAPER,gap);
  c=mix(c,INK,key);
  if(mark>0.) c=mix(c,PAPER,mark); else c=mix(c,INK,-mark);
  float edge = hit ? crease : smoothstep(1.9,.7,near/px);
  c=mix(c,INK,edge);
  overlay(uv,dist,ry,rx,c);
  float solid=max(edge,step(.5,float(hit)));
  if(CUT>.5){ solid=max(solid,key*step(L,.45)); c=mix(INK,c,step(.5,max(edge,float(hit)))); }
  else solid=1.;
  outColor=vec4(c*solid,solid);
}`;

  /* ---------- the models ---------- */

  const SCENES = {
    /* A hexagonal cast-iron letterbox of the kind still standing in Kolkata. */
    letterbox: {
      reach: 1.75,
      inks: { INK: "#16205a", PAPER: "#fffdf6", BG: "#f7c843", C1: "#d8232a", C2: "#2b3a86", C3: "#fffdf6" },
      glsl: `
void frame(out vec3 ta,out float d,out float vh){ ta=vec3(0,1.56,0); d=9.; vh=3.72; }
vec3 facet(vec2 q){ float a=floor(atan(q.x,q.y)/1.0471976+.5)*1.0471976, c=cos(a), n=sin(a); return vec3(q.x*c-q.y*n, q.x*n+q.y*c, a); }
vec2 map(vec3 p){
  vec3 f=facet(p.xz); float u=f.x, r=f.y, y=p.y;
  float body=box2(vec2(r,y-1.2),vec2(.5,1.1));
  float slot=box(vec3(u,y-2.03,r-.5),vec3(.2,.05,.16));
  if(abs(f.z)<.1) body=max(body,-slot);
  body=min(body, box2(vec2(r,y-1.60),vec2(.515,.012))-.018);
  body=min(body, box2(vec2(r,y-1.84),vec2(.515,.012))-.018);
  if(abs(f.z)<.1){
    body=min(body, box(vec3(u,y-2.105,r-.52),vec3(.235,.014,.055))-.008);
    body=min(body, box(vec3(u,y-1.16,r-.5),vec3(.205,.215,.012))-.008);
  }
  float trim=box2(vec2(r,y-.10),vec2(.62,.10));
  trim=min(trim, max((r-mix(.60,.525,clamp((y-.2)/.12,0.,1.)))*.8, abs(y-.24)-.08));
  trim=min(trim, box2(vec2(r,y-2.31),vec2(.565,.045)));
  trim=min(trim, box2(vec2(r,y-2.405),vec2(.665,.05))-.012);
  float g=.1, bu=u-g*clamp(floor(u/g+.5),-3.,3.);
  trim=min(trim, length(vec3(bu,y-2.505,r-.60))-.05);
  float yy=clamp((y-2.46)/.3,0.,1.);
  trim=min(trim, max((r-mix(.56,.10,sqrt(yy)))*.62, abs(y-2.61)-.15));
  float rr=length(p.xz);
  trim=min(trim, box2(vec2(rr,y-2.8),vec2(.055,.07))-.012);
  trim=smin(trim, ell(p-vec3(0,2.93,0),vec3(.145,.085,.145)),.02);
  trim=min(trim, ell(p-vec3(0,3.055,0),vec3(.118,.185,.118)));
  return body<trim?vec2(body,1.):vec2(trim,2.);
}
void ink(vec3 p,vec3 n,float m,out vec3 tint,out float s,out float s2,out float tone,out float mark){
  vec3 f=facet(p.xz); s=p.y; s2=f.x+p.y*.35; mark=0.; tone=0.;
  if(abs(n.y)>.8) s=p.z;
  if(m<1.5){
    tint=C1; tone=.02;
    if(abs(f.z)<.1 && f.y>.485){
      vec2 q=vec2(f.x/.58+.5, p.y/2.3); vec4 d=texture(D,vec2(q.x,1.-q.y));
      if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){ mark=d.r-d.b; if(d.g>.5){ tint=INK; tone=.02; L0=.65; } }
    } else if(f.y>.485 && p.y>.36 && p.y<1.56) mark=-smoothstep(px*1.6,px*.6,abs(f.x));
    if(p.y>1.97&&p.y<2.09&&abs(f.z)<.1&&f.y<.48) { tint=INK; tone=-.5; }
  } else { tint=C2; tone=.04; }
}
void backdrop(vec2 uv,float vh,out vec3 tint,out float s,out float s2,out float L){
  tint=BG; s=uv.y; s2=0.; L=.62;
  float floorY=-1.555; vec2 q=uv-vec2(.5,floorY+.02);
  float sh=smoothstep(1.05,.2,length(q*vec2(1.,4.6)));
  if(uv.y<floorY+.12){ L=.52; }
  L=mix(L,.10,sh*step(uv.y,floorY+.19));
  float ray=length((uv-vec2(0.,.35))*vec2(1.,.8)); L=max(L,mix(1.02,.62,smoothstep(.5,1.75,ray))*step(floorY+.12,uv.y));
}`,
      decal(c) {
        const W = (c.canvas.width = 512), H = (c.canvas.height = 2048);
        const X = (u) => (u / 0.58 + 0.5) * W, Y = (y) => (1 - y / 2.3) * H;
        const text = (str, y, size, width, weight = 800) => {
          c.font = `${weight} ${size}px Anek, "Noto Sans Devanagari", sans-serif`;
          const m = c.measureText(str), mid = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
          c.save(); c.translate(X(0), Y(y) + mid);
          c.scale(Math.min(1, ((width / 0.58) * W) / m.width), 1);
          c.fillText(str, 0, 0); c.restore();
        };
        const rect = (u, y0, y1) => c.fillRect(X(-u), Y(y1), X(u) - X(-u), Y(y0) - Y(y1));
        c.fillStyle = "#000"; c.fillRect(0, 0, W, H);
        c.textAlign = "center";
        c.fillStyle = "#0f0"; rect(0.2, 0.95, 1.37);          // green: the dark clearance plate
        c.fillStyle = "#f00";                                 // red: paper-coloured lettering
        text("LETTERS / पत्र", 1.915, 62, 0.4, 700);
        text("POST", 1.712, 168, 0.36);
        c.fillStyle = "#ff0";
        text("NEXT CLEARANCE", 1.305, 50, 0.32, 700);
        text("17:30", 1.165, 150, 0.31);
        text("NEW DELHI", 1.015, 50, 0.24, 700);
        c.strokeStyle = "#00f"; c.lineWidth = 7;              // blue: key lines
        c.strokeRect(X(-0.235), Y(1.5), X(0.235) - X(-0.235), Y(0.42) - Y(1.5));
        c.beginPath(); c.arc(X(0.17), Y(0.78), 12, 0, 7); c.stroke();
        for (const y of [1.44, 0.48]) for (const u of [-0.21, 0.21]) { c.beginPath(); c.arc(X(u), Y(y), 5, 0, 7); c.stroke(); }
      },
    },

    /* Retrieval: a library card catalogue with the matching card pulled up. */
    catalogue: {
      reach: 1.95,
      inks: { INK: "#16205a", PAPER: "#fffdf6", BG: "#d8232a", C1: "#f7c843", C2: "#2b3a86", C3: "#fffdf6" },
      glsl: `
const vec2 CELL=vec2(.66,.47); const float OUT=1.0;
void frame(out vec3 ta,out float d,out float vh){ ta=vec3(.02,.12,.38); d=9.; vh=3.72; }
vec3 pulled(vec3 q){ float u=smoothstep(0.,1.,K); vec3 c=q-vec3(0,-.12+.62*u,.60); c.yz*=rot(-.10-.06*u); c.xy*=rot(.05*u); return c; }
vec2 map(vec3 p){
  // carcass with one empty bay
  float wood=box(p,vec3(1.03,.98,.52))-.012;
  wood=max(wood,-box(p-vec3(0,CELL.y*.5,.3),vec3(.285,.19,.6)));
  wood=min(wood, box(p-vec3(0,1.02,0),vec3(1.10,.035,.58))-.012);
  wood=min(wood, box(p-vec3(0,-1.02,0),vec3(1.10,.06,.58))-.012);
  // drawer fronts
  vec2 id=vec2(clamp(floor(p.x/CELL.x+.5),-1.,1.), clamp(floor(p.y/CELL.y),-2.,1.)+.5), l=p.xy-id*CELL;
  float open=step(abs(id.x),.1)*step(abs(id.y-.5),.1);
  float fr=box(vec3(l,p.z-.53),vec3(.302,.206,.03))-.008, kn=length(vec3(l-vec2(0,-.085),p.z-.60))-.036;
  if(open>.5){ fr=1e3; kn=1e3; }
  // the open drawer
  vec3 q=p-vec3(0,CELL.y*.5,.53);
  fr=min(fr, box(q-vec3(0,0,OUT),vec3(.302,.206,.03))-.008);
  kn=min(kn, length(q-vec3(0,-.085,OUT+.07))-.036);
  wood=min(wood, box(vec3(abs(q.x)-.262,q.y+.045,q.z-OUT*.5),vec3(.014,.13,OUT*.5)));
  wood=min(wood, box(q-vec3(0,-.165,OUT*.5),vec3(.262,.012,OUT*.5)));
  wood=min(wood,fr);
  // index cards: a ribbed block, three tabs, and one card on its way up
  float card=box(q-vec3(0,-.02-.028*fract(q.z/.055),OUT*.46),vec3(.236,.135,OUT*.44))*.7;
  card=min(card, box(q-vec3(-.13,.125,.20),vec3(.075,.045,.010))-.004);
  card=min(card, box(q-vec3(.12,.125,.36),vec3(.075,.045,.010))-.004);
  card=min(card, box(q-vec3(-.06,.125,.86),vec3(.075,.045,.010))-.004);
  vec3 c=pulled(q);
  card=min(card, box(c,vec3(.232,.30,.007))-.004);
  vec2 r=vec2(wood,1.); if(card<r.x) r=vec2(card,2.); if(kn<r.x) r=vec2(kn,3.);
  return r;
}
void ink(vec3 p,vec3 n,float m,out vec3 tint,out float s,out float s2,out float tone,out float mark){
  s=p.y; s2=p.x+p.y*.5; mark=0.; tone=0.; if(abs(n.y)>.75) s=p.z; else if(abs(n.x)>.75) s2=s;
  if(m<1.5){
    tint=C1; tone=.03;
    vec2 id=vec2(clamp(floor(p.x/CELL.x+.5),-1.,1.), clamp(floor(p.y/CELL.y),-2.,1.)+.5), l=p.xy-id*CELL;
    if(p.z>.5&&p.z<.545&&abs(p.x)<.975&&abs(p.y)<.925) tint=INK;
    if(n.z>.9 && p.z>.545){
      float lab=box2(l-vec2(0,.065),vec2(.125,.052));
      mark=smoothstep(px,-px,lab);
      float txt=max(abs(l.x)-.09+.05*hash(id+floor(l.y*30.)), abs(abs(l.y-.065)-.018)-.005);
      if(mark>.5){ mark=1.-smoothstep(px,-px,txt)*2.; }
      mark-=smoothstep(px*2.2,px,abs(lab)); 
    }
    if(p.z<.5&&abs(p.x)<.29&&p.y>.02&&p.y<.45&&n.z>-.5&&abs(p.x)<.284&&p.z>-.4&&p.z<.49){ tint=INK; }
  } else if(m<2.5){
    tint=PAPER; tone=.12;
    vec3 q=p-vec3(0,CELL.y*.5,.53), c=pulled(q);
    if(box(c,vec3(.232,.30,.007))<.012){
      if(abs(c.z)>.006){
        L0=.66;
        float w=c.x+.232, row=floor((c.y+.27)/.046), ly=fract((c.y+.27)/.046)-.5;
        float txt=step(row,8.5)*step(0.,row)*step(abs(ly),.15)*step(.04,w)*step(w,.27+.15*hash(vec2(row,7.)));
        float ttl=step(abs(c.y-.238),.015)*step(.04,w)*step(w,.26);
        mark=-max(txt,ttl)*.95; if(abs(c.y-.187)<.006) tint=BG;
        if(row>3.5&&row<5.5&&w>.03&&w<.44){ tint=C1; }              // the passage that answers the question
      }
    } else if(q.y>.105&&n.z>-.5){ tint=q.z<.3?C2:(q.z<.6?BG:C2); tone=.05; }
    else { mark=-.9*smoothstep(.016,.008,abs(fract(q.z/.055)-.02)*.055)*step(.5,n.y); s2=s; }
  } else { tint=C2; tone=.05; }
}
void backdrop(vec2 uv,float vh,out vec3 tint,out float s,out float s2,out float L){
  tint=BG; s=uv.y; s2=uv.y; L=.62;
  float ray=length((uv-vec2(.0,.45))*vec2(1.,.85)); L=mix(.98,.60,smoothstep(.35,1.8,ray));
  float g=-.62; if(uv.y<g){ L=mix(.46,.08,smoothstep(1.7,.55,length((uv-vec2(.42,g-.34))*vec2(.95,1.9)))); }
}`,
    },

    /* Tenant isolation: a bank vault, door ajar, deposit boxes behind it. */
    vault: {
      inks: { INK: "#141c50", PAPER: "#fffdf6", BG: "#2b3a86", C1: "#93d2d8", C2: "#f7c843", C3: "#d8232a" },
      glsl: `
void frame(out vec3 ta,out float d,out float vh){ ta=vec3(-.14,-.02,.1); d=9.; vh=3.62; }
float ajar(){ return .30+.62*smoothstep(0.,1.,K); }
vec3 door(vec3 p){ vec3 q=p-vec3(-1.16,0,.12); q.xz*=rot(-ajar()); return q-vec3(1.16,0,.0); }
vec2 polar(vec2 p,float n){ float a=atan(p.y,p.x), w=6.2831853/n; a=mod(a+w*.5,w)-w*.5; return vec2(cos(a),sin(a))*length(p); }
vec2 map(vec3 p){
  // wall and its stepped portal
  float r=length(p.xy);
  float wall=max(box(p-vec3(0,0,-.62),vec3(4.,4.,.5)), -(r-1.06));
  float ring=max(box2(vec2(r-1.16,p.z+.10),vec2(.10,.10))-.012, -(r-1.05));
  ring=min(ring, box2(vec2(r-1.33,p.z+.12),vec2(.055,.04))-.01);
  vec2 rv=polar(p.xy,20.); ring=min(ring, length(vec3(rv-vec2(1.16,0),p.z-.015))-.032);
  float back=-(p.z+1.35);  back=p.z+1.35;
  // the door
  vec3 q=door(p); float qr=length(q.xy);
  float d=box2(vec2(qr,q.z),vec2(1.0,.10))-.012;
  d=min(d, box2(vec2(qr,q.z+.24),vec2(.90,.16))-.01);
  d=min(d, box2(vec2(qr,q.z-.13),vec2(.84,.03))-.01);
  d=min(d, box2(vec2(qr,q.z-.18),vec2(.50,.03))-.01);
  d=min(d, length(vec2(qr-.93,q.z-.115))-.026);
  vec2 b=polar(q.xy,12.);
  float br=length(vec3(b-vec2(.67,0),q.z-.165))-.045;
  br=min(br, caps(vec3(b,q.z),vec3(.86,0,-.26),vec3(1.035,0,-.26),.045));
  // spoked wheel
  vec3 w=q-vec3(0,0,.40); w.xy*=rot(T*.35+K*1.4);
  float wh=torus(w,.35,.030); wh=min(wh, cyl(w+vec3(0,0,.08),.095,.14)-.01);
  vec2 sp=polar(w.xy,5.); wh=min(wh, caps(vec3(sp,w.z),vec3(0),vec3(.46,0,0),.021)); wh=min(wh, length(vec3(sp-vec2(.49,0),w.z))-.045);
  // hinges
  float hg=box2(vec2(length(p.xz-vec2(-1.22,.14))-.0,abs(abs(p.y)-.46)-.0),vec2(.062,.17))-.008;
  hg=min(hg, box(vec3(q.x+.98,abs(q.y)-.46,q.z-.10),vec3(.20,.085,.035))-.01);
  vec2 o=vec2(wall,0.); if(ring<o.x) o=vec2(ring,1.); if(back<o.x) o=vec2(back,4.);
  if(d<o.x) o=vec2(d,2.); br=min(br,min(wh,hg)); if(br<o.x) o=vec2(br,3.);
  return o;
}
void ink(vec3 p,vec3 n,float m,out vec3 tint,out float s,out float s2,out float tone,out float mark){
  mark=0.; tone=0.; s=p.y; s2=p.x+p.y;
  if(m<.5){ tint=BG; tone=-.06+.10*smoothstep(2.2,1.2,length(p.xy)); if(length(p.xy)<1.08){ s=p.z; } 
    vec2 bk=vec2(p.x,p.y); float row=floor(bk.y/.42); vec2 f=vec2(fract(bk.x/.84+.5*mod(row,2.)),fract(bk.y/.42));
    if(p.z>-.13) mark=-.9*max(smoothstep(px*1.5,px*.5,min(f.x,1.-f.x)*.84),smoothstep(px*1.5,px*.5,min(f.y,1.-f.y)*.42)); }
  else if(m<1.5){ tint=C1; s=length(p.xy); s2=atan(p.y,p.x)*1.2; }
  else if(m<2.5){ vec3 q=door(p); tint=C1; s=length(q.xy); s2=q.y+q.x*.6; if(abs(length(q.xy)-1.01)<.03||q.z<-.11&&length(q.xy)>.86) s=q.z; tone=.02;
    float a=atan(q.y,q.x); }
  else if(m<3.5){ tint=C2; tone=.04; }
  else { tint=C3; s=p.y; vec2 c=vec2(.30,.21), g=abs(fract(p.xy/c)-.5)*c; float e=min(c.x*.5-g.x,c.y*.5-g.y); mark=-smoothstep(px*2.6,px*1.4,e);
    vec2 k=(fract(p.xy/c)-vec2(.78,.5))*c; mark=max(mark,0.)+min(mark,0.); if(length(k)<.022) mark=1.; tone=.18; }
}
void backdrop(vec2 uv,float vh,out vec3 tint,out float s,out float s2,out float L){ tint=BG; s=uv.y; s2=0.; L=.5; }`,
    },

    /* Face recognition: the classic stamp subject, a portrait, with its landmarks found. */
    portrait: {
      reach: 2.2,
      inks: { INK: "#16205a", PAPER: "#fffdf6", BG: "#7fc8d0", C1: "#fffdf6", C2: "#2b3a86", C3: "#d8232a" },
      glsl: `
void frame(out vec3 ta,out float d,out float vh){ ta=vec3(0.,-.30,.05); d=9.; vh=3.05; }
float skin(vec3 p){
  vec3 q=vec3(abs(p.x),p.yz);
  float d=ell(p-vec3(0,.27,-.12),vec3(.655,.71,.79));
  d=smin(d,ell(p-vec3(0,-.16,.12),vec3(.505,.70,.56)),.25);
  d=smin(d,ell(p-vec3(0,-.55,.19),vec3(.425,.33,.44)),.20);
  d=smin(d,length(p-vec3(0,-.83,.47))-.115,.20);
  d=smin(d,length(q-vec3(.31,-.12,.44))-.15,.20);
  d=smin(d,caps(q,vec3(.07,.215,.655),vec3(.36,.225,.50),.062),.10);
  d=smax(d,-(length((q-vec3(.225,.055,.815))*vec3(.92,1.2,1.))-.155),.13);
  float n=caps(p,vec3(0,.17,.655),vec3(0,-.15,.835),.050);
  n=smin(n,length(p-vec3(0,-.185,.845))-.080,.07);
  n=smin(n,length(q-vec3(.080,-.205,.755))-.058,.05);
  d=smin(d,n,.065);
  d=smax(d,-(length((q-vec3(.043,-.265,.815))*vec3(1.,1.2,1.))-.026),.02);
  d=smin(d,ell(p-vec3(0,-.45,.555),vec3(.215,.17,.15)),.13);
  float bow=.018*cos(min(q.x,.12)*26.);
  d=smin(d,ell(vec3(p.x,p.y+.412-bow+q.x*.10,p.z-.685),vec3(.172,.036,.055)),.028);
  d=smin(d,ell(vec3(p.x,p.y+.492-q.x*.12,p.z-.675),vec3(.138,.045,.058)),.030);
  vec3 e=q-vec3(.225,.052,.560); float ball=length(e)-.128, open=abs(e.y-.004)-.044*(1.-pow(abs(e.x+.004)/.128,2.2));
  d=smin(d,max(length(e)-.143,-open*.8),.05);
  d=min(d,ball);
  vec3 a=q-vec3(.640,-.03,-.10); a.xz*=rot(-.38); a.yz*=rot(.12);
  float ear=ell(a,vec3(.050,.185,.115)); ear=smax(ear,-ell(a-vec3(.045,.015,.012),vec3(.034,.128,.070)),.03);
  d=smin(d,ear,.04);
  d=smin(d,caps(p,vec3(0,-.50,-.14),vec3(0,-1.7,-.24),.325),.14);
  d=smin(d,caps(q,vec3(.46,-.30,-.18),vec3(.07,-1.42,.12),.055),.16);
  return d;
}
vec2 map(vec3 p){
  float d=skin(p); vec2 r=vec2(d,1.);
  vec3 q=vec3(abs(p.x),p.yz);
  // hair: a cap over the skull, cut along the hairline
  float wave=.012*sin(p.x*34.+p.z*7.)+.010*sin(p.z*23.+p.x*11.);
  float hair=ell(p-vec3(.02,.345,-.16),vec3(.715,.755,.845))-wave;
  float line1=dot(p-vec3(0,.635,.50),normalize(vec3(.10,-.74,.67)))-.05*cos(q.x*7.);
  hair=smax(hair,line1,.045);
  hair=smin(hair,ell(p-vec3(.10,.86,.30),vec3(.46,.20,.34))-wave,.10);
  if(hair<r.x) r=vec2(hair,2.);
  // shirt
  float sh=ell(p-vec3(0,-2.02,-.26),vec3(1.42,.68,.60));
  sh=smin(sh,ell(p-vec3(0,-1.52,-.20),vec3(.62,.34,.42)),.22);
  sh=smax(sh,-ell(p-vec3(0,-1.10,.08),vec3(.345,.40,.44)),.04);
  float co=max(abs(length((p.xz-vec2(0,-.17))*vec2(1.,.92))-.40+.10*(p.y+1.3))-.022,abs(p.y+1.27+.18*p.z)-.12);
  co=max(co,-max(abs(p.x)-.05-.45*max(-p.y-1.20,0.)*step(0.,p.z),-p.z));
  sh=min(sh,co*.8);
  if(sh<r.x) r=vec2(sh,3.);
  return r;
}
void ink(vec3 p,vec3 n,float m,out vec3 tint,out float s,out float s2,out float tone,out float mark){
  vec3 q=vec3(abs(p.x),p.yz); mark=0.; tone=0.;
  s=p.y-.22*p.z; s2=p.x*.8+p.y*.55;
  if(m<1.5){
    tint=C1; tone=-.03;
    vec3 e=q-vec3(.225,.052,.560);
    float open=abs(e.y-.004)-.044*(1.-pow(abs(e.x+.004)/.128,2.2));
    if(length(e)<.137&&open<.012&&p.z>.6){ vec2 g=vec2(p.x-sign(p.x)*.222,p.y-.058); float i=length(g);
      tone=.3; mark=-smoothstep(.052+px,.052-px,i)*(.72+.28*step(i,.024)); if(length(g-vec2(-.016,.018))<.011) mark=1.; mark=min(mark,1.)-smoothstep(.004,-.004,-open-.006)*.0; }
    // mouth
    float my=p.y+.452-.006*cos(p.x*30.)-.75*q.x*q.x; float mo=abs(my)-.0085*(1.-pow(q.x/.172,2.)); if(p.z>.5&&q.x<.17) mark=min(mark,-.95*smoothstep(px,-px,mo));
    // eyebrows
    vec2 b=vec2(q.x-.235,p.y-.232+.55*pow(q.x-.20,2.)*2.2); float br=max(abs(b.x)-.150,abs(b.y)-.024*(1.-.55*smoothstep(-.12,.16,b.x)));
    if(p.z>.3) mark=min(mark,-.88*smoothstep(px,-px,br));
  } else if(m<2.5){ tint=C2; tone=.05; s=atan(p.x-.06,p.y-.02)*.74+.030*sin(p.z*8.+p.y*3.); s2=s; }
  else { tint=vec3(.969,.784,.263); tone=.02; s=p.y+abs(p.x)*.35; }
}
void backdrop(vec2 uv,float vh,out vec3 tint,out float s,out float s2,out float L){
  tint=BG; s=uv.y; s2=0.;
  L=mix(1.0,.60,smoothstep(.55,1.75,length((uv-vec2(0.,.22))*vec2(1.,.9))));
}
const int N=17;
vec3 LM(int i){
  if(i==0) return vec3(0,.215,.70);  if(i==1) return vec3(-.36,.26,.52); if(i==2) return vec3(.36,.26,.52);
  if(i==3) return vec3(-.35,.045,.60); if(i==4) return vec3(-.105,.040,.67); if(i==5) return vec3(.105,.040,.67); if(i==6) return vec3(.35,.045,.60);
  if(i==7) return vec3(0,-.185,.93); if(i==8) return vec3(-.13,-.225,.77); if(i==9) return vec3(.13,-.225,.77);
  if(i==10) return vec3(-.172,-.447,.68); if(i==11) return vec3(.172,-.447,.68); if(i==12) return vec3(0,-.545,.74);
  if(i==13) return vec3(0,-.92,.54); if(i==14) return vec3(-.40,-.58,.33); if(i==15) return vec3(.40,-.58,.33); return vec3(0,.62,.60);
}
const ivec2 E[30]=ivec2[30](ivec2(16,1),ivec2(16,2),ivec2(16,0),ivec2(1,0),ivec2(0,2),ivec2(1,3),ivec2(2,6),ivec2(3,4),ivec2(5,6),ivec2(4,0),ivec2(5,0),ivec2(4,7),ivec2(5,7),ivec2(4,5),
  ivec2(7,8),ivec2(7,9),ivec2(3,8),ivec2(6,9),ivec2(8,10),ivec2(9,11),ivec2(7,12),ivec2(10,12),ivec2(11,12),ivec2(3,14),ivec2(6,15),ivec2(10,14),ivec2(11,15),ivec2(14,13),ivec2(15,13),ivec2(12,13));
void overlay(vec2 uv,float dist,mat2 ry,mat2 rx,inout vec3 c){
  vec3 ta; float d0,vh; frame(ta,d0,vh);
  float scan=mix(1.0,-1.45,K); vec2 P2[17];
  for(int i=0;i<N;i++){ vec3 w=LM(i)-ta; w.xz=ry*w.xz; w.yz=rx*w.yz; P2[i]=w.xy*dist/(dist-w.z); }
  float e=1e3, v=1e3;
  for(int i=0;i<30;i++){ vec2 a=P2[E[i].x], b=P2[E[i].y]; if(min(a.y,b.y)<scan) continue; vec2 pa=uv-a, ba=b-a; e=min(e,length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.))); }
  for(int i=0;i<N;i++) if(P2[i].y>scan) v=min(v,length(uv-P2[i]));
  float u=vh/600.;
  c=mix(c,C3,smoothstep(1.35*u,.55*u,e));
  c=mix(c,PAPER,smoothstep(7.4*u,6.4*u,v)); c=mix(c,C3,smoothstep(5.2*u,4.2*u,v));
  // viewfinder corners and the scan line
  vec2 b=abs(uv-vec2(0.,.22))-vec2(.86,1.08); float fr=max(b.x,b.y);
  float corner=abs(fr)-1.7*u; corner=max(corner,-max(b.x+.24,b.y+.24)); if(max(b.x+.24,b.y+.24)>0.&&min(b.x+.24,b.y+.24)>-9.) corner=max(corner,-(min(b.x,b.y)+.24));
  c=mix(c,C3,smoothstep(u,-u,corner));
  if(K>.001&&K<.999&&b.x<-.03) c=mix(c,C3,smoothstep(2.2*u,1.2*u,abs(uv.y-scan)));
}`,
    },
  };

  /* ---------- plumbing ---------- */

  const NO_OVERLAY = "void overlay(vec2 uv,float dist,mat2 ry,mat2 rx,inout vec3 c){}\n";
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const UNIFORMS = ["R", "V", "T", "K", "P", "CUT", "INK", "PAPER", "BG", "C1", "C2", "C3", "D"];
  let gl, canvas, quad, broken = false;
  const programs = {};

  function context() {
    if (gl || broken) return gl;
    canvas = document.createElement("canvas");
    gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) { broken = true; return null; }
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); broken = true; gl = null; });
    quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    return gl;
  }

  function shader(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    return s;
  }

  /* Starts compiling without waiting for it; ready() reports when it is done. */
  function prepare(name) {
    if (programs[name] || !context()) return programs[name];
    const scene = SCENES[name], p = gl.createProgram();
    const vs = shader(gl.VERTEX_SHADER, "#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0,1);}");
    const fs = shader(gl.FRAGMENT_SHADER, HEAD.replace("precision highp float;", `precision highp float;\n#define REACH ${(scene.reach || 9).toFixed(2)}`) + scene.glsl + (scene.glsl.includes("void overlay(") ? "" : NO_OVERLAY) + MAIN);
    gl.attachShader(p, vs); gl.attachShader(p, fs); gl.bindAttribLocation(p, 0, "a"); gl.linkProgram(p);
    return (programs[name] = { p, fs, scene, u: null, tex: null, state: "compiling" });
  }

  function ready(name) {
    const e = prepare(name);
    if (!e || !gl) return false;
    if (e.state === "ready") return true;
    if (e.state === "failed") return false;
    const ext = gl.getExtension("KHR_parallel_shader_compile");
    if (ext && !gl.getProgramParameter(e.p, ext.COMPLETION_STATUS_KHR)) return false;
    if (!gl.getProgramParameter(e.p, gl.LINK_STATUS)) {
      console.warn("engrave: " + name + " did not compile", gl.getShaderInfoLog(e.fs) || gl.getProgramInfoLog(e.p));
      e.state = "failed";
      return false;
    }
    e.u = Object.fromEntries(UNIFORMS.map((n) => [n, gl.getUniformLocation(e.p, n)]));
    e.tex = gl.createTexture();
    const c = document.createElement("canvas").getContext("2d");
    c.canvas.width = c.canvas.height = 2;
    if (e.scene.decal) e.scene.decal(c); else c.fillRect(0, 0, 2, 2);
    gl.bindTexture(gl.TEXTURE_2D, e.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c.canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    e.state = "ready";
    return true;
  }

  function draw(name, target, { yaw = 0, pitch = 0, t = 0, k = 0, period = 6, cut = false } = {}) {
    if (!ready(name)) return false;
    const { p, u, tex, scene } = programs[name], w = target.width, h = target.height;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.useProgram(p);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(u.D, 0); gl.uniform2f(u.R, w, h); gl.uniform2f(u.V, yaw, pitch);
    gl.uniform1f(u.T, t); gl.uniform1f(u.K, k); gl.uniform1f(u.P, period); gl.uniform1f(u.CUT, cut ? 1 : 0);
    for (const n in scene.inks) gl.uniform3fv(u[n], hex(scene.inks[n]));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const c = target.getContext("2d");
    if (cut) c.clearRect(0, 0, w, h);
    c.drawImage(canvas, 0, 0);
    return true;
  }

  window.Engraver = {
    draw, prepare, ready,
    scenes: Object.keys(SCENES),
    failed: (name) => broken || programs[name]?.state === "failed",
  };
})();
