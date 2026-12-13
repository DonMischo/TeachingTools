/**
 * »Riss«: ein Bodenzauber in drei Takten, geteilt vom Elementar-Angriff »Riss« (Elemon, Bosskampf im TaskCrawler,
 * effekte.ts) und vom Auftritt des Bosses am Tor der freien Welt (TaskCrawler und Bestiarium-Verlies, FreiWelt.tsx).
 *
 * 1. Aufladen: Ein violetter Wirbel dreht sich am Boden, Blütenblätter aus Licht stehen auf, Lichtstriche und Funken
 *    werden nach innen gezogen, in der dunklen Mitte glimmt ein heller Punkt. Kurz vor der Zündung zieht sich alles zusammen.
 * 2. Zündung: Blitz, eine weiß-rosa Kugel bricht auf, grüne Flammenzungen und violette Blätter schlagen hoch,
 *    Bögen kreisen, eine Druckwelle läuft über den Boden, Funken fliegen.
 * 3. Nachhall: Ein Kreis violett-blauer Lichtsäulen steht, dunkler Rauch zieht ab, die Mitte glimmt türkis, rosa Glut steigt auf.
 *
 * Reine three.js-Objekte (WebGL, GLSL) in `gruppe`; alle Maße in Vorlage-Einheiten (Wirbelradius 3,2), `groesse` skaliert.
 * Mit Bloom leuchtet es am schönsten, ohne geht es auch. Erst im Browser bauen (Konstruktor), nicht beim Import.
 */
import * as THREE from "three";

export type RissPhase = "aufladen" | "zuendung" | "nachhall" | "fertig";

export interface RissOptionen {
  /** Radius des Wirbels in Welteinheiten (Vorlage 3,2) */
  groesse?: number;
  /** Sekunden bis zur Zündung */
  aufladen?: number;
  /** Sekunden, die die Lichtsäulen stehen (Vorlage 5,4); 0 = kein Nachhall */
  nachhall?: number;
  /** Funken, Säulen und Rauch dichter oder sparsamer (0,3 … 1,5) */
  dichte?: number;
  /** Helligkeit aller Teile (1 = wie die Vorlage); auf Bühnen mit starkem Bloom und ACES weniger, sonst überstrahlt die Zündung */
  helligkeit?: number;
  /** wird bei der Zündung einmal gerufen */
  beiZuendung?: () => void;
  /** wird gerufen, wenn alles verklungen ist */
  beiEnde?: () => void;
  /** Dieses Punktlicht führt der Riss (Ort, Farbe, Stärke). Es gehört der Szene und bleibt dort, damit keine Shader neu gebaut werden. */
  licht?: THREE.PointLight;
  /** Lichtstärke bei der Zündung */
  lichtStaerke?: number;
}

// ---------- kleine Helfer ----------
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const ss = (a: number, b: number, x: number) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Integral von ss(a, b, ·) bis x: Phase einer Drehung, deren Tempo mit ss steigt */
const iss = (a: number, b: number, x: number) => { const u = sat((x - a) / (b - a)); return (b - a) * (u ** 3 - u ** 4 / 2) + Math.max(0, x - b); };
const env = (x: number, a: number, b: number, c: number, d: number) => ss(a, b, x) * (1 - ss(c, d, x));
const outExpo = (x: number) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));
const outBack = (x: number) => { const c = 1.9; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
const outCubic = (x: number) => 1 - (1 - x) ** 3;
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
const wahl = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
const C = (h: string | number) => new THREE.Color(h);

// ---------- GLSL ----------
const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vnoiseP(vec2 p,float per){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.0-2.0*f);float x0=mod(i.x,per),x1=mod(i.x+1.0,per);
 return mix(mix(h21(vec2(x0,i.y)),h21(vec2(x1,i.y)),u.x),mix(h21(vec2(x0,i.y+1.0)),h21(vec2(x1,i.y+1.0)),u.x),u.y);}
float fbmP(vec2 p,float per){float s=0.0,a=0.5;for(int k=0;k<4;k++){s+=a*vnoiseP(p,per);p*=2.0;per*=2.0;a*=0.5;}return s/0.9375;}
float vnoise(vec2 p){return vnoiseP(p,4096.0);}
float fbm(vec2 p){return fbmP(p,4096.0);}
float h31(vec3 p){p=fract(p*0.3183099+0.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.0-2.0*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float sq(float x){return x*x;}
uniform float uT;
uniform float uHell;
`;
/** Schluss jedes Fragment-Shaders: linear → Ausgabefarbraum (Bildschirm sRGB, Zwischenbild bleibt linear) */
const ENDE = `
  gl_FragColor.rgb *= uHell;
  #include <colorspace_fragment>
}`;
const VS = `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`;

const LOCH_FS = `uniform float uA;uniform vec3 uC;varying vec2 vUv;
void main(){float r=length(vUv-0.5)*2.0;gl_FragColor=vec4(uC,pow(max(1.0-smoothstep(0.0,1.0,r),0.0),1.2)*uA);${ENDE}`;

const WIRBEL_FS = `uniform float uA,uPh,uTw;uniform vec3 uC1,uC2,uC3;varying vec2 vUv;
void main(){
 vec2 p=(vUv-0.5)*2.0;float r=length(p);
 if(r>1.0)discard;
 float a=atan(p.y,p.x)/6.2831853+0.5;
 float lr=log(max(r,0.001));
 float n1=fbmP(vec2(a*14.0+uTw*lr*3.0+uT*0.2,lr*2.2+uPh),14.0);
 float n2=fbmP(vec2(a*8.0-uTw*lr*2.0-uT*0.15,lr*1.4+uPh*0.6+3.1),8.0);
 float n3=vnoiseP(vec2(a*72.0+uTw*lr*9.0,lr*0.7+uPh*1.5),72.0);
 float body=smoothstep(0.1,0.3,r)*(1.0-smoothstep(0.55,0.92,r));
 float s=pow(n1,3.0)*3.2+pow(n3,7.0)*2.4;
 vec3 col=mix(uC2,uC1,smoothstep(0.1,0.5,r))*s*body;
 col+=uC1*0.08*body*n2;
 col+=uC3*exp(-sq((r-0.8)/0.09))*smoothstep(0.55,0.85,n2)*0.7;
 col+=mix(uC1,uC3,n2)*exp(-sq((r-0.95)/0.014))*0.25;
 col*=1.0-smoothstep(0.93,1.0,r);
 gl_FragColor=vec4(col*uA,1.0);${ENDE}`;

/** Flammenkrone: offener Trichter, dessen Fläche in einzelne, spitz zulaufende Zungen zerfällt */
const KRONE_FS = `uniform float uA,uN,uSp,uCurl,uLen,uSeed;uniform vec3 uLo,uHi,uTip;varying vec2 vUv;
void main(){
 float y=vUv.y;
 float n=fbmP(vec2(vUv.x*uN+y*uCurl+uSeed,y*2.4-uT*uSp),uN);
 float x=vUv.x*uN+y*uCurl+(n-0.5)*0.7;
 float id=mod(floor(x),uN),cx=fract(x);
 float h=h21(vec2(id,uSeed));
 float len=uLen*(0.45+0.6*h)*(0.85+0.3*sin(uT*7.0+h*30.0));
 float k=y/max(len,0.05);
 float prof=1.0-abs(cx-0.5)*2.0;
 float shape=smoothstep(0.0,0.3,prof-k*0.9+0.15*(n-0.5));
 float base=smoothstep(0.0,0.2,y);
 float st=0.45+1.1*n;
 vec3 col=mix(uLo,uHi,smoothstep(0.0,0.35,k));
 col=mix(col,uTip,smoothstep(0.6,1.0,k));
 gl_FragColor=vec4(col*shape*base*st*(1.0-smoothstep(0.75,1.0,k))*uA,1.0);${ENDE}`;

/** Striche am Boden: fließen nach innen (Aufladen) oder fliegen einmal nach außen (uB ≥ 0: Sekunden seit der Zündung) */
const STRICH_VS = `attribute vec4 aP;attribute vec2 aQ;uniform float uDir,uR0,uR1,uTw,uB;varying float vAl;varying float vF;
void main(){
 float burst=step(0.0,uB);
 float p=mix(fract(aP.y+uT*aP.z),clamp(uB*aP.z*(0.6+aP.y*0.8),0.0,1.0),burst);
 float pr=uDir<0.0?1.0-p:p;
 float r=mix(uR0,uR1,pr);
 float al=position.y;
 float rr=max(r+al*aP.w*(uDir<0.0?1.0:-1.0),0.02);
 float an=aP.x+uTw*(uR1-rr)/uR1;
 vec3 d=vec3(cos(an),0.0,sin(an)),q=vec3(-d.z,0.0,d.x);
 vec3 pos=d*rr+q*position.x*aQ.y+vec3(0.0,aQ.x*(0.4+0.6*pr),0.0);
 vAl=mix(sin(p*3.14159),(1.0-p)*step(0.001,p),burst);
 vF=1.0-al;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.0);
}`;
const STRICH_FS = `uniform float uA;uniform vec3 uC;varying float vAl;varying float vF;
void main(){gl_FragColor=vec4(uC*vAl*(0.08+0.92*vF*vF)*uA,1.0);${ENDE}`;

/** Leuchtpunkt, der immer zur Kamera schaut (uS: Größe in Welteinheiten) */
const GLANZ_VS = `uniform float uS;varying vec2 vUv;
void main(){vUv=uv;vec4 mv=modelViewMatrix*vec4(0.0,0.0,0.0,1.0);mv.xy+=position.xy*uS;gl_Position=projectionMatrix*mv;}`;
const GLANZ_FS = `uniform float uA,uK;uniform vec3 uC,uC2;varying vec2 vUv;
void main(){vec2 c=vUv*2.0-1.0;float d=length(c);
 float g=exp(-d*d*uK)*2.5+exp(-d*4.5)*0.35;
 float r=exp(-abs(c.y)*55.0)*exp(-abs(c.x)*3.5)+exp(-abs(c.x)*55.0)*exp(-abs(c.y)*3.5);
 gl_FragColor=vec4((uC*g+uC2*r*0.7)*(1.0-smoothstep(0.75,1.0,d))*uA,1.0);${ENDE}`;

const KUGEL_VS = `uniform float uSpike;varying vec3 vN;varying vec3 vV;varying float vD;
void main(){vec3 n=normalize(position);
 float a=noise3(n*4.5+uT*1.4),b=noise3(n*11.0-uT*2.2);
 float d=pow(a,3.0)*uSpike+b*0.06;vD=d;
 vec4 w=modelMatrix*vec4(position*(1.0+d),1.0);
 vN=normalize(mat3(modelMatrix)*n);vV=normalize(cameraPosition-w.xyz);
 gl_Position=projectionMatrix*viewMatrix*w;}`;
const KUGEL_FS = `uniform float uA,uDis;uniform vec3 uC1,uC2;varying vec3 vN;varying vec3 vV;varying float vD;
void main(){float f=clamp(dot(vN,vV),0.0,1.0);
 vec3 col=mix(uC1,uC2,pow(1.0-f,1.6));
 float dn=noise3(vN*5.0+uT*0.8)*0.7+noise3(vN*13.0)*0.3;
 float a=uA*smoothstep(uDis,uDis+0.12,dn)*(0.25+0.6*f+vD);
 gl_FragColor=vec4(col*a,1.0);${ENDE}`;

const BOEGEN_FS = `uniform float uA,uSeed,uSp;uniform vec3 uC;varying vec2 vUv;
void main(){float x=vUv.x,y=vUv.y,acc=0.0;
 for(int i=0;i<3;i++){float fi=float(i);
  float yc=0.25+0.22*fi+0.1*sin(6.2831853*(x*2.0+fi*0.37+uSeed)+uT*4.0);
  float sg=smoothstep(0.58,0.85,vnoiseP(vec2(x*7.0-uT*uSp*(1.0+0.3*fi)+uSeed*5.0,fi*7.0+uSeed),7.0));
  acc+=exp(-sq((y-yc)/0.03))*sg;}
 gl_FragColor=vec4(uC*acc*smoothstep(0.0,0.12,y)*(1.0-smoothstep(0.85,1.0,y))*uA,1.0);${ENDE}`;

const WELLE_FS = `uniform float uA,uR,uFill;uniform vec3 uC1,uC2;varying vec2 vUv;
void main(){vec2 p=(vUv-0.5)*2.0;float r=length(p);if(r>1.0)discard;
 float a=atan(p.y,p.x)/6.2831853+0.5;
 float n=fbmP(vec2(a*24.0,r*6.0-uT*3.0),24.0);
 float ring=exp(-sq((r-uR)/max(0.035*(0.5+n),1e-3)));
 float inside=(1.0-smoothstep(uR*0.5,uR,r))*uFill*(0.3+n);
 gl_FragColor=vec4((uC1*ring+uC2*inside)*(1.0-smoothstep(0.9,1.0,r))*uA,1.0);${ENDE}`;

const GLUT_FS = `uniform float uA;uniform vec3 uC;varying vec2 vUv;
void main(){vec2 p=(vUv-0.5)*2.0;float r=length(p);
 float n=fbm(p*2.2+vec2(uT*0.05,-uT*0.07));float d=1.0-smoothstep(0.0,1.0,r);
 gl_FragColor=vec4(uC*d*d*(0.35+0.9*n)*uA,1.0);${ENDE}`;

/** Lebenslauf einer Säule: steigt auf, steht, verlischt (uLeben streckt den Nachhall) */
const SAEULE_LEBEN = `float s=aH.z,lt=(uTa-s*0.5)/uLeben;float grow=smoothstep(0.0,0.35,uTa-s*0.5);float life=1.0-smoothstep(2.4+s*1.2,3.6+s*1.2,lt);`;
const SAEULE_VS = `attribute vec3 aC;attribute vec3 aH;uniform float uTa,uLeben;varying vec2 vUv;varying float vS;varying float vL;varying vec3 vN;varying vec3 vV;
void main(){${SAEULE_LEBEN}
 vL=grow*life;
 float r=aH.y*(0.6+0.4*grow);
 vec4 w=modelMatrix*vec4(aC+vec3(position.x*r,position.y*aH.x*grow,position.z*r),1.0);
 vN=normalize(mat3(modelMatrix)*vec3(position.x,0.0,position.z));vV=cameraPosition-w.xyz;
 vUv=uv;vS=s;
 gl_Position=projectionMatrix*viewMatrix*w;}`;
/** hell entlang der Mittellinie, weich zum Rand: so wirkt der Zylinder wie ein runder Lichtstrahl */
const SAEULE_FS = `uniform float uA;uniform vec3 uC1,uC2,uC3;varying vec2 vUv;varying float vS;varying float vL;varying vec3 vN;varying vec3 vV;
void main(){
 vec3 v=normalize(vV);vec3 vh=normalize(vec3(v.x,0.0,v.z)+1e-5);
 float f=clamp(dot(normalize(vN),vh),0.0,1.0);
 float body=pow(f,1.6),core=pow(f,10.0);
 float y=vUv.y;
 float st=0.55+0.8*pow(vnoiseP(vec2(vUv.x*6.0+vS*5.0,y*1.6-uT*1.1-vS*9.0),6.0),1.4);
 float pulse=exp(-sq((y-fract(uT*0.45+vS))/0.07))*0.9;
 float vert=smoothstep(0.0,0.04,y)*pow(max(1.0-y,0.0),1.6);
 float fl=0.85+0.15*sin(uT*9.0+vS*50.0);
 vec3 col=mix(uC1,uC2,smoothstep(0.25,0.85,vnoise(vec2(vS*20.0,y*1.5+uT*0.25))));
 col=col*body*(st+pulse)+uC3*core*(0.8+pulse)*0.9+uC3*pow(max(1.0-y,0.0),10.0)*body*0.8;
 gl_FragColor=vec4(col*vert*fl*vL*uA,1.0);${ENDE}`;
const FUSS_VS = `attribute vec3 aC;attribute vec3 aH;uniform float uTa,uLeben;varying vec2 vUv;varying float vL;
void main(){${SAEULE_LEBEN}
 vL=smoothstep(0.0,0.2,uTa-s*0.5)*life;
 vec3 pos=aC+vec3(position.x,0.0,-position.y)*aH.y*8.0+vec3(0.0,0.02,0.0);
 vUv=uv;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.0);}`;
const FUSS_FS = `uniform float uA;uniform vec3 uC,uC2;varying vec2 vUv;varying float vL;
void main(){float r=length(vUv-0.5)*2.0;
 gl_FragColor=vec4((uC*exp(-r*r*5.0)+uC2*exp(-r*r*40.0))*(1.0-smoothstep(0.85,1.0,r))*vL*uA,1.0);${ENDE}`;

/** Funken und Rauch: Rechteck je Teilchen, in Blickebene ausgerichtet; Funken strecken sich in Flugrichtung */
const TEIL_VS = `attribute vec3 iPos;attribute vec3 iVel;attribute vec4 iCol;attribute vec3 iSz;
uniform float uStretch;varying vec2 vUv;varying vec4 vCol;varying float vSeed;
void main(){vUv=uv;vCol=iCol;vSeed=iSz.z;
 vec4 mv=modelViewMatrix*vec4(iPos,1.0);
 vec2 q=position.xy;
 vec2 vd=(modelViewMatrix*vec4(iVel,0.0)).xy;float vl=length(vd);
 vec2 ax,ay;float sy=1.0;
 if(uStretch>0.0&&vl>0.001){ay=vd/vl;ax=vec2(ay.y,-ay.x);sy=1.0+vl*uStretch;}
 else{float c=cos(iSz.y),s=sin(iSz.y);ax=vec2(c,s);ay=vec2(-s,c);}
 mv.xy+=(ax*q.x+ay*q.y*sy)*iSz.x;
 gl_Position=projectionMatrix*mv;}`;
const FUNKE_FS = `varying vec2 vUv;varying vec4 vCol;
void main(){vec2 c=vUv*2.0-1.0;float d=length(c);
 float core=exp(-d*d*10.0);
 float cr=(exp(-abs(c.x)*16.0)*exp(-abs(c.y)*2.5)+exp(-abs(c.y)*16.0)*exp(-abs(c.x)*2.5))*0.5;
 gl_FragColor=vec4(vCol.rgb*(core+cr)*vCol.a*(1.0-smoothstep(0.85,1.0,d)),1.0);${ENDE}`;
const RAUCH_FS = `varying vec2 vUv;varying vec4 vCol;varying float vSeed;
void main(){vec2 c=vUv*2.0-1.0;float d=length(c);
 float n=fbm(vUv*2.5+vSeed*17.0+vec2(0.0,-uT*0.15));
 gl_FragColor=vec4(vCol.rgb*(0.7+0.5*n),(1.0-smoothstep(0.25,1.0,d+(n-0.5)*0.7))*vCol.a);${ENDE}`;

// ---------- Farben ----------
const VIOLETT = C("#7a3cff"), GRUEN = C("#2ee68a"), TUERKIS = C("#17b39a");
const LADE_FUNKEN = ["#ffffff", "#ffffff", "#d7c2ff", "#9ef7c8"].map(C);
const ZUEND_FUNKEN = ["#c9ffe0", "#4dea93", "#ffffff", "#b58cff"].map(C);
const GLUT = ["#ff5fd2", "#ff5fd2", "#ffffff", "#b49bff", "#6ff2d2"].map(C);
const QUALM = ["#1d1d24", "#2a2a33", "#34343e"].map(C);

type Teil = {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  age: number; life: number; s0: number; s1: number; c: THREE.Color; k: number; a: number;
  drag: number; grav: number; wob: number; rot: number; vr: number; seed: number; rauch: boolean;
  /** spiralt in die Mitte (Aufladen) */
  zieht: boolean; rad: number; ang: number; pull: number; swirl: number;
};

/** Teilchen auf der CPU, gezeichnet als instanzierte Rechtecke */
class Teilchen {
  private L: Teil[] = [];
  private g = new THREE.InstancedBufferGeometry();
  private P: THREE.InstancedBufferAttribute; private V: THREE.InstancedBufferAttribute;
  private Co: THREE.InstancedBufferAttribute; private S: THREE.InstancedBufferAttribute;
  readonly mesh: THREE.Mesh;
  constructor(private max: number, mat: THREE.ShaderMaterial, reihenfolge: number) {
    const b = new THREE.PlaneGeometry(1, 1);
    this.g.setIndex(b.index); this.g.setAttribute("position", b.attributes.position); this.g.setAttribute("uv", b.attributes.uv);
    const mk = (n: number) => new THREE.InstancedBufferAttribute(new Float32Array(max * n), n).setUsage(THREE.DynamicDrawUsage);
    this.P = mk(3); this.V = mk(3); this.Co = mk(4); this.S = mk(3);
    this.g.setAttribute("iPos", this.P); this.g.setAttribute("iVel", this.V); this.g.setAttribute("iCol", this.Co); this.g.setAttribute("iSz", this.S);
    this.g.instanceCount = 0;
    this.mesh = new THREE.Mesh(this.g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = reihenfolge;
  }
  neu(p: Partial<Teil> & Pick<Teil, "x" | "y" | "z" | "life" | "s0" | "s1" | "c">) {
    if (this.L.length >= this.max) return;
    this.L.push({ vx: 0, vy: 0, vz: 0, age: 0, k: 1, a: 1, drag: 0, grav: 0, wob: 0, rot: 0, vr: 0, seed: Math.random(), rauch: false, zieht: false, rad: 0, ang: 0, pull: 0, swirl: 0, ...p });
  }
  leeren() { this.L.length = 0; }
  update(dt: number) {
    const L = this.L, P = this.P.array as Float32Array, V = this.V.array as Float32Array, Co = this.Co.array as Float32Array, S = this.S.array as Float32Array;
    let j = 0;
    for (let i = 0; i < L.length; i++) {
      const p = L[i];
      if (dt > 0) {
        p.age += dt;
        if (p.age >= p.life) continue;
        if (p.zieht) {
          p.rad = Math.max(0.05, p.rad - p.pull * dt * (1 + 1.2 / (p.rad + 0.25)));
          p.ang += p.swirl * dt / (p.rad + 0.35);
          const nx = Math.cos(p.ang) * p.rad, nz = Math.sin(p.ang) * p.rad, ny = p.y + (0.15 - p.y) * Math.min(1, dt * 0.9);
          p.vx = (nx - p.x) / dt; p.vy = (ny - p.y) / dt; p.vz = (nz - p.z) / dt;
          p.x = nx; p.y = ny; p.z = nz;
          if (p.rad < 0.15) continue;
        } else {
          const k = Math.exp(-p.drag * dt);
          p.vx *= k; p.vy *= k; p.vz *= k; p.vy += p.grav * dt;
          if (p.wob) { p.vx += Math.sin(p.age * 3.1 + p.seed * 40) * p.wob * dt; p.vz += Math.cos(p.age * 2.7 + p.seed * 23) * p.wob * dt; }
          p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
          if (p.y < 0.03) { p.y = 0.03; p.vy = Math.abs(p.vy) * 0.25; p.vx *= 0.5; p.vz *= 0.5; }
          p.rot += p.vr * dt;
        }
      }
      L[j] = p;
      const f = p.age / p.life;
      const al = p.rauch ? ss(0, 0.15, f) * (1 - ss(0.45, 1, f))
        : Math.pow(1 - f, 1.3) * Math.min(1, p.age * 10 + 0.05) * (0.7 + 0.3 * Math.sin(p.age * 25 + p.seed * 60));
      P[j * 3] = p.x; P[j * 3 + 1] = p.y; P[j * 3 + 2] = p.z;
      V[j * 3] = p.vx; V[j * 3 + 1] = p.vy; V[j * 3 + 2] = p.vz;
      Co[j * 4] = p.c.r * p.k; Co[j * 4 + 1] = p.c.g * p.k; Co[j * 4 + 2] = p.c.b * p.k; Co[j * 4 + 3] = al * p.a;
      S[j * 3] = p.s0 + (p.s1 - p.s0) * f; S[j * 3 + 1] = p.rot; S[j * 3 + 2] = p.seed;
      j++;
    }
    L.length = j;
    this.g.instanceCount = j;
    this.P.needsUpdate = this.V.needsUpdate = this.Co.needsUpdate = this.S.needsUpdate = true;
  }
  dispose() { this.g.dispose(); }
}

type Krone = THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

export class Riss {
  /** alles Sichtbare; in die Szene hängen und an den Ort des Zaubers stellen */
  readonly gruppe = new THREE.Group();
  /** Kamerawackeln 0 … 1: springt bei der Zündung hoch und klingt ab */
  wackel = 0;

  private T = 0;
  private vorher = 0;
  private beendet = false;
  private readonly k: number;
  private readonly C1: number;
  private readonly NA: number;
  private readonly A1: number;
  private readonly ENDE_T: number;
  private readonly dichte: number;
  private readonly uT = { value: 0 };
  private readonly uHell: { value: number };
  private readonly weg: { dispose(): void }[] = [];
  private readonly rate = { lade: 0, glanz: 0, glut: 0 };

  private loch!: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private wirbel!: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private kroneV!: Krone; private kroneV2!: Krone; private kroneG!: Krone; private kroneG2!: Krone; private kroneD!: Krone;
  private striche!: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private strahlen!: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private kern!: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private blitz!: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private kugel!: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private boegen: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[] = [];
  private welle!: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private glut!: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private saeulen!: THREE.ShaderMaterial;
  private funken: Teilchen;
  private rauch: Teilchen;

  constructor(private o: RissOptionen = {}) {
    this.k = (o.groesse ?? 3.2) / 3.2;
    this.C1 = Math.max(0.3, o.aufladen ?? 2.8);
    this.NA = Math.max(0, o.nachhall ?? 5.4);
    this.A1 = this.C1 + 0.4 + this.NA;
    this.ENDE_T = this.A1 + 0.8;
    this.dichte = o.dichte ?? 1;
    this.uHell = { value: o.helligkeit ?? 1 };
    this.gruppe.scale.setScalar(this.k);
    this.baue();
    this.rauch = new Teilchen(Math.round(80 * this.dichte) + 4, this.stoff({ uStretch: { value: 0 } }, RAUCH_FS, { vs: TEIL_VS, blend: THREE.NormalBlending }), 1);
    this.funken = new Teilchen(Math.round(1000 * this.dichte) + 20, this.stoff({ uStretch: { value: 0.1 } }, FUNKE_FS, { vs: TEIL_VS }), 6);
    this.gruppe.add(this.rauch.mesh, this.funken.mesh);
    this.weg.push(this.rauch, this.funken);
    this.stelle(0);
  }

  /** Sekunden seit dem Start */
  get zeit() { return this.T; }
  /** Sekunden vom Start bis zur Zündung */
  get zuendung() { return this.C1; }
  /** Gesamtdauer in Sekunden */
  get dauer() { return this.ENDE_T; }
  get phase(): RissPhase {
    const T = this.T;
    return T < this.C1 ? "aufladen" : T < this.C1 + 1.3 ? "zuendung" : T < this.ENDE_T ? "nachhall" : "fertig";
  }

  /** führt dieser Riss gerade ein Licht? (dann soll ein zweiter es nicht auch stellen) */
  get fuehrtLicht() { return !!this.o.licht && !this.beendet; }

  /** dt in Sekunden; gibt false zurück, sobald alles verklungen ist */
  update(dt: number): boolean {
    if (this.beendet) return false;
    this.T += Math.max(0, dt);
    const T = this.T;
    this.uT.value = T;
    if (this.vorher < this.C1 && T >= this.C1) { this.zuende(); }
    if (this.vorher < this.C1 + 0.45 && T >= this.C1 + 0.45 && this.NA > 0) this.qualmRing();
    this.vorher = T;
    this.stelle(T);
    this.ausstossen(T, dt);
    this.rauch.update(dt); this.funken.update(dt);
    if (T >= this.ENDE_T) {
      this.beendet = true;
      if (this.o.licht) this.o.licht.intensity = 0;
      this.o.beiEnde?.();
      return false;
    }
    return true;
  }

  /** nimmt alles aus der Szene und gibt Geometrien und Shader frei (das Licht bleibt) */
  dispose() {
    this.gruppe.removeFromParent();
    this.funken.leeren(); this.rauch.leeren();
    for (const w of this.weg) w.dispose();
    this.weg.length = 0;
    if (this.o.licht) this.o.licht.intensity = 0;
  }

  // ---------- Bau ----------
  private stoff(u: Record<string, THREE.IUniform>, fs: string, o: { vs?: string; blend?: THREE.Blending; side?: THREE.Side; boden?: boolean } = {}) {
    const m = new THREE.ShaderMaterial({
      uniforms: { uT: this.uT, uHell: this.uHell, ...u }, vertexShader: NOISE + (o.vs ?? VS), fragmentShader: NOISE + fs,
      transparent: true, depthWrite: false, depthTest: true,
      blending: o.blend ?? THREE.AdditiveBlending, side: o.side ?? THREE.FrontSide,
    });
    if (o.boden) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -4; }
    this.weg.push(m);
    return m;
  }
  private mesh<G extends THREE.BufferGeometry>(geo: G, mat: THREE.ShaderMaterial, reihenfolge: number, y = 0) {
    const m = new THREE.Mesh(geo, mat);
    m.renderOrder = reihenfolge; m.frustumCulled = false; m.position.y = y;
    this.gruppe.add(m);
    this.weg.push(geo);
    return m;
  }
  private boden(s: number) { return new THREE.PlaneGeometry(s, s).rotateX(-Math.PI / 2); }
  private trichter(rb: number) { return new THREE.CylinderGeometry(1, rb, 1, 128, 16, true).translate(0, 0.5, 0); }
  private krone(o: { N: number; lo: string; hi: string; tip: string; sp: number; curl: number; seed: number; rb?: number }): Krone {
    return this.mesh(this.trichter(o.rb ?? 0.08), this.stoff({
      uA: { value: 0 }, uN: { value: o.N }, uSp: { value: o.sp }, uCurl: { value: o.curl }, uLen: { value: 1 }, uSeed: { value: o.seed },
      uLo: { value: C(o.lo) }, uHi: { value: C(o.hi) }, uTip: { value: C(o.tip) },
    }, KRONE_FS, { side: THREE.DoubleSide }), 3);
  }
  private strichFeld(n: number, o: { dir: number; r: [number, number]; sp: [number, number]; len: [number, number]; y: [number, number]; tw: number; c: string; k: number }) {
    const b = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    const g = new THREE.InstancedBufferGeometry();
    g.setIndex(b.index); g.setAttribute("position", b.attributes.position);
    const P = new Float32Array(n * 4), Q = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      P.set([rnd(0, Math.PI * 2), rnd(), rnd(o.sp[0], o.sp[1]), rnd(o.len[0], o.len[1])], i * 4);
      Q.set([rnd(o.y[0], o.y[1]), rnd(0.008, 0.022)], i * 2);
    }
    g.setAttribute("aP", new THREE.InstancedBufferAttribute(P, 4));
    g.setAttribute("aQ", new THREE.InstancedBufferAttribute(Q, 2));
    g.instanceCount = n;
    this.weg.push(b);
    return this.mesh(g, this.stoff({
      uA: { value: 0 }, uDir: { value: o.dir }, uR0: { value: o.r[0] }, uR1: { value: o.r[1] }, uTw: { value: o.tw }, uB: { value: -1 },
      uC: { value: C(o.c).multiplyScalar(o.k) },
    }, STRICH_FS, { vs: STRICH_VS, side: THREE.DoubleSide }), 4);
  }

  private baue() {
    const d = this.dichte;
    // Aufladen
    this.loch = this.mesh(this.boden(3.0), this.stoff({ uA: { value: 0 }, uC: { value: C("#0d0716") } }, LOCH_FS, { blend: THREE.NormalBlending, boden: true }), 1, 0.01);
    this.wirbel = this.mesh(this.boden(6.4), this.stoff({
      uA: { value: 0 }, uPh: { value: 0 }, uTw: { value: 0.3 }, uC1: { value: C("#7436ff") }, uC2: { value: C("#d7b8ff") }, uC3: { value: C("#26e39a") },
    }, WIRBEL_FS, { boden: true }), 2, 0.02);
    this.kroneV = this.krone({ N: 26, lo: "#b48cff", hi: "#a46bff", tip: "#3c1a9e", sp: 1.3, curl: 0.3, seed: 1 });
    this.kroneV2 = this.krone({ N: 17, lo: "#c7a8ff", hi: "#d2b2ff", tip: "#5a2bd6", sp: 1.9, curl: -0.5, seed: 7, rb: 0.05 });
    this.striche = this.strichFeld(Math.round(150 * d), { dir: -1, r: [0.25, 3.1], sp: [0.5, 1.1], len: [0.25, 0.7], y: [0.03, 0.35], tw: 0.9, c: "#eef4ff", k: 1.2 });
    this.kern = this.mesh(new THREE.PlaneGeometry(1, 1), this.stoff({ uA: { value: 0 }, uS: { value: 1 }, uK: { value: 60 }, uC: { value: C("#ffffff") }, uC2: { value: C("#d4e6ff") } }, GLANZ_FS, { vs: GLANZ_VS }), 5, 0.14);
    // Zündung
    this.blitz = this.mesh(new THREE.PlaneGeometry(1, 1), this.stoff({ uA: { value: 0 }, uS: { value: 1 }, uK: { value: 10 }, uC: { value: C("#f4fff8") }, uC2: { value: C("#9dffcb") } }, GLANZ_FS, { vs: GLANZ_VS }), 5, 0.55);
    this.kugel = this.mesh(new THREE.SphereGeometry(1, 64, 48), this.stoff({
      uA: { value: 0 }, uDis: { value: -0.2 }, uSpike: { value: 0.15 },
      uC1: { value: C("#fff0fa").multiplyScalar(0.55) }, uC2: { value: C("#ff7ad8").multiplyScalar(0.7) },
    }, KUGEL_FS, { vs: KUGEL_VS }), 4, 0.45);
    this.kroneG = this.krone({ N: 13, lo: "#bfffd9", hi: "#3ddc86", tip: "#128a5c", sp: 2.4, curl: 1.4, seed: 3, rb: 0.6 });
    this.kroneG2 = this.krone({ N: 19, lo: "#ffffff", hi: "#8dffc4", tip: "#1fa86c", sp: 3.0, curl: -1.1, seed: 11, rb: 0.55 });
    this.kroneD = this.krone({ N: 11, lo: "#ffe9ff", hi: "#a35cff", tip: "#2a1080", sp: 2.0, curl: 1.0, seed: 5, rb: 0.1 });
    this.boegen = ([["#c8ffe0", 0.2, 3.0], ["#5cf0a0", 0.55, -2.4]] as const).map(([c, seed, sp], i) => {
      const m = this.mesh(this.trichter(1), this.stoff({ uA: { value: 0 }, uSeed: { value: seed }, uSp: { value: sp }, uC: { value: C(c).multiplyScalar(1.2) } }, BOEGEN_FS, { side: THREE.DoubleSide }), 3, 0.05);
      m.rotation.x = i ? -0.06 : 0.08;
      return m;
    });
    this.welle = this.mesh(this.boden(7.4), this.stoff({
      uA: { value: 0 }, uR: { value: 0 }, uFill: { value: 0 }, uC1: { value: C("#e8fff2").multiplyScalar(0.45) }, uC2: { value: C("#2bd47c").multiplyScalar(0.4) },
    }, WELLE_FS, { boden: true }), 2, 0.03);
    this.strahlen = this.strichFeld(Math.round(130 * d), { dir: 1, r: [0.3, 4.4], sp: [1.6, 2.6], len: [0.4, 1.2], y: [0.05, 0.9], tw: -0.4, c: "#dfffee", k: 2.2 });
    // Nachhall
    this.glut = this.mesh(this.boden(4.6), this.stoff({ uA: { value: 0 }, uC: { value: C("#0f9a84") } }, GLUT_FS, { boden: true }), 2, 0.015);
    this.baueSaeulen(Math.max(6, Math.round(20 * d)));
  }

  private baueSaeulen(N: number) {
    const Cn = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3), H = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3);
    for (let i = 0; i < N; i++) {
      const a = (i + rnd(-0.35, 0.35)) / N * Math.PI * 2, r = rnd(1.6, 2.9);
      (Cn.array as Float32Array).set([Math.cos(a) * r, 0, Math.sin(a) * r], i * 3);
      (H.array as Float32Array).set([rnd(1.0, 2.6), rnd(0.08, 0.22), Math.random()], i * 3);
    }
    const inst = (b: THREE.BufferGeometry) => {
      const g = new THREE.InstancedBufferGeometry();
      g.setIndex(b.index); g.setAttribute("position", b.attributes.position); g.setAttribute("uv", b.attributes.uv);
      g.setAttribute("aC", Cn); g.setAttribute("aH", H); g.instanceCount = N;
      this.weg.push(b);
      return g;
    };
    const U = { uA: { value: 0 }, uTa: { value: -1 }, uLeben: { value: Math.max(0.2, this.NA / 5.4) } };
    this.mesh(inst(new THREE.PlaneGeometry(1, 1)), this.stoff({ ...U, uC: { value: C("#7a4dff").multiplyScalar(0.55) }, uC2: { value: C("#ffc4f3").multiplyScalar(0.5) } }, FUSS_FS, { vs: FUSS_VS, boden: true }), 2);
    this.saeulen = this.mesh(inst(new THREE.CylinderGeometry(1, 1, 1, 32, 1, true).translate(0, 0.5, 0)), this.stoff({
      ...U, uC1: { value: C("#9058ff").multiplyScalar(1.3) }, uC2: { value: C("#4a68ff").multiplyScalar(1.3) }, uC3: { value: C("#ffd2f6").multiplyScalar(1.2) },
    }, SAEULE_FS, { vs: SAEULE_VS }), 3).material;
  }

  // ---------- Ablauf ----------
  private setzeKrone(m: Krone, a: number, r: number, h: number, len: number) {
    const u = m.material.uniforms;
    u.uA.value = a; u.uLen.value = len;
    m.scale.set(r, Math.max(h, 0.001), r);
    m.visible = a > 0.002;
  }

  /** stellt alle Teile auf den Zeitpunkt T (rein aus T berechnet, ohne Zustand) */
  private stelle(T: number) {
    const { C1, A1, NA, k } = this;
    // Aufladen
    const ch = ss(0, 0.7, T) * (1 - ss(C1 - 0.05, C1 + 0.1, T));
    const bu = ss(Math.min(0.5, C1 * 0.2), C1, T), im = ss(C1 - Math.min(0.45, C1 * 0.3), C1, T);
    let u = this.wirbel.material.uniforms;
    u.uA.value = ch * (0.55 + 0.7 * bu);
    u.uPh.value = 0.7 * T + 2.4 * iss(Math.min(0.5, C1 * 0.2), C1, T);
    u.uTw.value = 0.2 + 0.35 * bu;
    const vs = (0.85 + 0.15 * ss(0, 0.7, T)) * (1 - 0.25 * im);
    this.wirbel.scale.set(vs, 1, vs);
    this.wirbel.visible = ch > 0.002;
    this.loch.material.uniforms.uA.value = ch * 0.95;
    const hs = 0.9 + 0.25 * bu - 0.3 * im;
    this.loch.scale.set(hs, 1, hs);
    this.loch.visible = ch > 0.002;
    this.setzeKrone(this.kroneV, ch * (0.5 + 0.7 * bu), 1.5 * (1 - 0.35 * im), 0.7 + 0.45 * bu, 1);
    this.setzeKrone(this.kroneV2, ch * (0.35 + 0.7 * bu), 0.8 * (1 - 0.3 * im), 0.9 + 0.7 * bu, 1);
    this.striche.material.uniforms.uA.value = ch * ss(0.2, Math.max(0.4, C1 * 0.45), T) * (0.5 + 1.0 * bu);
    this.striche.visible = ch > 0.002;
    u = this.kern.material.uniforms;
    u.uA.value = ch * (0.5 + 2.0 * bu) * (0.9 + 0.1 * Math.sin(T * 40));
    u.uS.value = (0.5 + 0.7 * bu + 0.4 * im) * k;
    this.kern.visible = ch > 0.002;

    // Zündung
    const td = T - C1, an = td >= 0;
    const fl = an ? Math.exp(-td * 5.5) : 0;
    u = this.blitz.material.uniforms;
    u.uA.value = fl * 0.3;
    u.uS.value = (1.2 + 2.5 * (1 - Math.exp(-Math.max(td, 0) * 9))) * k;
    this.blitz.visible = fl > 0.003;
    const gr = an ? outExpo(sat(td / 0.28)) : 0;
    this.kugel.visible = an && td < 1.4;
    this.kugel.scale.setScalar(0.05 + 0.8 * gr);
    u = this.kugel.material.uniforms;
    u.uA.value = an ? env(td, -0.01, 0.03, 0.5, 1.15) : 0;
    u.uDis.value = -0.2 + 1.3 * ss(0.35, 1.15, td);
    u.uSpike.value = 0.15 + 0.25 * ss(0, 0.5, td);
    const gb = an ? outBack(sat(td / 0.32)) : 0, gf = an ? env(td, -0.01, 0.05, 0.75, 1.4) : 0;
    this.setzeKrone(this.kroneG, gf * 1.1, 0.5 + 1.35 * gb, 1.9 * gb, 1 - 0.55 * ss(0.6, 1.4, td));
    this.setzeKrone(this.kroneG2, gf * 0.9, 0.4 + 1.0 * gb, 1.4 * gb, 1 - 0.55 * ss(0.5, 1.3, td));
    this.setzeKrone(this.kroneD, gf * 0.8, 0.3 + 0.8 * gb, 1.2 * gb, 1 - 0.6 * ss(0.4, 1.2, td));
    const af = an ? env(td, 0.02, 0.15, 0.8, 1.35) : 0;
    this.boegen.forEach((m, i) => {
      m.material.uniforms.uA.value = af * (1.2 - 0.3 * i);
      m.visible = af > 0.002;
      const s = 1.3 + 0.25 * i + 0.6 * gb;
      m.scale.set(s, 0.7 + 0.25 * i, s);
      m.rotation.y = -T * (2 + i);
    });
    u = this.welle.material.uniforms;
    u.uR.value = 0.06 + 0.94 * outCubic(sat(td / 0.85));
    u.uA.value = an ? env(td, -0.01, 0.03, 0.35, 0.9) : 0;
    u.uFill.value = 1 - ss(0, 0.5, td);
    this.welle.visible = u.uA.value > 0.002;
    u = this.strahlen.material.uniforms;
    u.uB.value = an ? td : -1;
    u.uA.value = an ? 1 - ss(0.25, 0.6, td) : 0;
    this.strahlen.visible = u.uA.value > 0.002;
    this.wackel = an && td < 0.9 ? Math.exp(-td * 6) : 0;

    // Nachhall
    const ta = T - (C1 + 0.4), pa = NA > 0 && ta > -0.05 ? 1 - ss(C1 + 0.4 + NA * 0.78, A1, T) : 0;
    u = this.saeulen.uniforms;
    u.uTa.value = ta; u.uA.value = pa;
    const tl = NA > 0 ? env(T, C1 + 0.3, C1 + 1.3, C1 + 0.4 + NA * 0.48, A1) : 0;
    this.glut.material.uniforms.uA.value = tl;
    this.glut.visible = tl > 0.002;

    // Licht: violett beim Aufladen, grün-weiß bei der Zündung, türkis im Nachhall
    const L = this.o.licht;
    if (L) {
      const st = this.o.lichtStaerke ?? 40;
      const r = VIOLETT.r * ch * (0.2 + bu) * 0.25 + GRUEN.r * (fl + 0.15 * gf) + TUERKIS.r * 0.12 * tl + VIOLETT.r * 0.1 * pa;
      const g = VIOLETT.g * ch * (0.2 + bu) * 0.25 + GRUEN.g * (fl + 0.15 * gf) + TUERKIS.g * 0.12 * tl + VIOLETT.g * 0.1 * pa;
      const b = VIOLETT.b * ch * (0.2 + bu) * 0.25 + GRUEN.b * (fl + 0.15 * gf) + TUERKIS.b * 0.12 * tl + VIOLETT.b * 0.1 * pa;
      const m = Math.max(r, g, b);
      L.color.setRGB(m > 0 ? r / m : 0, m > 0 ? g / m : 0, m > 0 ? b / m : 0);
      L.intensity = m * st;
      this.gruppe.getWorldPosition(L.position);
      L.position.y += 0.8 * k;
    }
  }

  private zuende() {
    const d = this.dichte, k = this.k;
    for (let i = 0; i < Math.round(170 * d); i++) {
      const th = rnd(0, Math.PI * 2), el = rnd(0.05, 0.95), sp = rnd(2.5, 9);
      this.funken.neu({ x: Math.cos(th) * 0.3, y: 0.35, z: Math.sin(th) * 0.3, vx: Math.cos(th) * Math.cos(el) * sp, vy: Math.sin(el) * sp * 0.8 + 0.8, vz: Math.sin(th) * Math.cos(el) * sp, drag: 2.4, grav: -5, life: rnd(0.5, 1.4), s0: rnd(0.07, 0.13) * k, s1: 0.02 * k, c: wahl(ZUEND_FUNKEN), k: rnd(1.2, 2.2) });
    }
    for (let i = 0; i < Math.round(40 * d); i++) {
      const th = rnd(0, Math.PI * 2), r = rnd(0.5, 2.2);
      this.funken.neu({ x: Math.cos(th) * r, y: rnd(0.1, 1.0), z: Math.sin(th) * r, vx: Math.cos(th) * rnd(0.3, 1), vy: rnd(0.2, 0.9), vz: Math.sin(th) * rnd(0.3, 1), drag: 1, grav: -0.3, wob: 0.8, life: rnd(0.8, 1.6), s0: rnd(0.1, 0.18) * k, s1: 0.03 * k, c: ZUEND_FUNKEN[1], k: 1.4 });
    }
    this.o.beiZuendung?.();
  }
  private qualmRing() {
    const n = Math.round(40 * this.dichte), k = this.k;
    for (let i = 0; i < n; i++) {
      const th = i / n * Math.PI * 2 + rnd(-0.1, 0.1), r = rnd(1.8, 3.0), sp = rnd(0.12, 0.35);
      this.rauch.neu({ x: Math.cos(th) * r, y: rnd(0.2, 0.55), z: Math.sin(th) * r, vx: Math.cos(th) * sp, vy: rnd(0.03, 0.1), vz: Math.sin(th) * sp, drag: 0.35, life: rnd(3.4, 5) * Math.max(0.5, this.NA / 5.4), s0: rnd(0.7, 1.1) * k, s1: rnd(1.3, 1.9) * k, c: wahl(QUALM), a: rnd(0.35, 0.55), rauch: true, rot: rnd(0, 6.28), vr: rnd(-0.3, 0.3) });
    }
  }
  private ausstossen(T: number, dt: number) {
    if (dt <= 0) return;
    const { C1, NA, k, dichte: d, rate } = this;
    const ch = ss(0, 0.7, T) * (1 - ss(C1 - 0.2, C1, T));
    const strom = (art: keyof typeof rate, proSek: number, fn: () => void) => { rate[art] += proSek * dt; while (rate[art] >= 1) { rate[art] -= 1; fn(); } };
    strom("lade", 60 * d * ch, () => {
      const th = rnd(0, Math.PI * 2), r = rnd(1.6, 3.3);
      this.funken.neu({ zieht: true, rad: r, ang: th, x: Math.cos(th) * r, y: rnd(0.05, 0.8), z: Math.sin(th) * r, pull: rnd(0.5, 1.2), swirl: rnd(1.0, 2.2), life: rnd(1.2, 2.4), s0: rnd(0.05, 0.1) * k, s1: 0.025 * k, c: wahl(LADE_FUNKEN), k: rnd(1, 1.8) });
    });
    strom("glanz", 14 * d * ch, () => {
      const th = rnd(0, Math.PI * 2), r = rnd(1.8, 4.2);
      this.funken.neu({ x: Math.cos(th) * r, y: rnd(0.05, 1.3), z: Math.sin(th) * r, life: rnd(0.5, 1.1), s0: 0.07 * k, s1: 0.05 * k, c: LADE_FUNKEN[0], k: 1.5 });
    });
    if (NA > 0) strom("glut", 38 * d * env(T, C1 + 0.5, C1 + 1.0, C1 + 0.4 + NA * 0.7, C1 + 0.4 + NA * 0.9), () => {
      const th = rnd(0, Math.PI * 2), r = rnd(0.8, 3.0), liegt = Math.random() < 0.3;
      this.funken.neu({ x: Math.cos(th) * r, y: liegt ? 0.03 : rnd(0.05, 0.5), z: Math.sin(th) * r, vy: liegt ? 0 : rnd(0.15, 0.55), drag: 0.5, grav: liegt ? 0 : 0.08, wob: liegt ? 0 : 0.7, life: rnd(1.2, 2.8), s0: rnd(0.045, 0.09) * k, s1: 0.02 * k, c: wahl(GLUT), k: rnd(1.2, 2.2) });
    });
  }
}
