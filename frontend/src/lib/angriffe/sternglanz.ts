/**
 * »Sternglanz«: ein kleiner Lichtzauber in vier Takten, gebraucht vom Elementar-Angriff »Glanz« (Elemon, Bosskampf im
 * TaskCrawler, Klikk; effekte.ts).
 *
 * 1. Aufbau: Dünne weiße Lichtfäden winden sich in schiefen Ebenen um einen warmweißen Kern, immer enger und schneller;
 *    ein blasser lavendelfarbener Schleier steht darüber, am Boden glimmt es blau, Lichtstäubchen werden hineingezogen.
 * 2. Verdichten: Die Fäden ziehen sich in den Kern, der zu einem heißen Punkt schrumpft; ein, zwei Sicheln kreisen noch.
 * 3. Funkeln: Kurz davor springen große vierzackige Sterne um den Kern auf.
 * 4. Ausbruch: Eine weiche blaue Lichtkugel, voller Sterne, weiße Splitter fliegen nach außen und oben, ein Ring läuft
 *    über den Boden; dann verglimmt alles mit einzelnen Sternchen.
 *
 * Reine three.js-Objekte (WebGL, GLSL) in `gruppe`; die Gruppe steht am Boden, alle Maße in Vorlage-Einheiten
 * (Kern 0,6 über dem Boden), `groesse` skaliert. Mit Bloom leuchtet es am schönsten. Erst im Browser bauen (Konstruktor).
 */
import * as THREE from "three";

export type SternglanzPhase = "aufbau" | "verdichten" | "ausbruch" | "fertig";

export interface SternglanzOptionen {
  /** Höhe des Kerns über dem Boden in Welteinheiten (Vorlage 0,6); alles andere wächst mit */
  groesse?: number;
  /** Sekunden bis zum Ausbruch (Vorlage 2,6; mindestens 0,9) */
  aufbau?: number;
  /** Sterne, Splitter und Stäubchen dichter oder sparsamer (0,3 … 1,5) */
  dichte?: number;
  /** Helligkeit aller Teile (1 = wie die Vorlage); auf Bühnen mit starkem Bloom und ACES weniger */
  helligkeit?: number;
  /**
   * Farben jedes Teils weich unter 1 halten. Für Bühnen ohne Tonemapping: dort schneidet alles über 1 hart ab, und der
   * Bloom macht aus dem hellen Kern einen großen weißen Fleck.
   */
  begrenzen?: boolean;
  /** wird beim Ausbruch einmal gerufen */
  beiAusbruch?: () => void;
  /** wird gerufen, wenn alles verklungen ist */
  beiEnde?: () => void;
  /** Dieses Punktlicht führt der Zauber (Ort, Farbe, Stärke). Es gehört der Szene und bleibt dort, damit keine Shader neu gebaut werden. */
  licht?: THREE.PointLight;
  /** Lichtstärke beim Ausbruch */
  lichtStaerke?: number;
}

// ---------- kleine Helfer ----------
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const ss = (a: number, b: number, x: number) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Integral von ss(a, b, ·) bis x: Phase einer Drehung, deren Tempo mit ss steigt */
const iss = (a: number, b: number, x: number) => { const u = sat((x - a) / (b - a)); return (b - a) * (u ** 3 - u ** 4 / 2) + Math.max(0, x - b); };
const env = (x: number, a: number, b: number, c: number, d: number) => ss(a, b, x) * (1 - ss(c, d, x));
const outExpo = (x: number) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));
const outCubic = (x: number) => 1 - (1 - x) ** 3;
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
const wahl = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
const C = (h: string | number) => new THREE.Color(h);

/** Kernhöhe der Vorlage */
const H = 0.6;
/** Sekunden vom Ausbruch bis alles verklungen ist */
const NACH = 2.0;

// ---------- GLSL ----------
const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.0-2.0*f);
 return mix(mix(h21(i),h21(i+vec2(1,0)),u.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),u.x),u.y);}
float fbm(vec2 p){float s=0.0,a=0.5;for(int k=0;k<4;k++){s+=a*vnoise(p);p*=2.0;a*=0.5;}return s/0.9375;}
float h31(vec3 p){p=fract(p*0.3183099+0.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.0-2.0*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float sq(float x){return x*x;}
uniform float uT;
uniform float uHell;
uniform float uWeich;
`;
/** Schluss jedes Fragment-Shaders: Helligkeit, auf Wunsch weich begrenzt, dann linear → Ausgabefarbraum (Bildschirm sRGB, Zwischenbild bleibt linear) */
const ENDE = `
  gl_FragColor.rgb *= uHell;
  if(uWeich>0.5) gl_FragColor.rgb=1.0-exp(-gl_FragColor.rgb);
  #include <colorspace_fragment>
}`;
const VS = `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`;

/** Blaues Glimmen am Boden, beim Ausbruch läuft ein Ring hinaus */
const BODEN_FS = `uniform float uA,uRing,uRingA;uniform vec3 uC,uC2;varying vec2 vUv;
void main(){vec2 p=(vUv-0.5)*2.0;float r=length(p);
 float n=fbm(p*3.0+vec2(uT*0.3,-uT*0.2));
 float g=exp(-r*r*4.0)*(0.75+0.5*n);
 float h=exp(-r*r*22.0);
 float ring=exp(-sq((r-uRing)/0.05))*uRingA*(0.6+0.8*n);
 gl_FragColor=vec4((uC*g+uC2*h*0.6+uC2*ring)*uA*(1.0-smoothstep(0.85,1.0,r)),1.0);${ENDE}`;

/** Rechteck, das immer zur Kamera schaut (uS: Breite und Höhe in Welteinheiten) */
const SCHILD_VS = `uniform vec2 uS;varying vec2 vUv;
void main(){vUv=uv;vec4 mv=modelViewMatrix*vec4(0.0,0.0,0.0,1.0);mv.xy+=position.xy*uS;gl_Position=projectionMatrix*mv;}`;
const SCHLEIER_FS = `uniform float uA;uniform vec3 uC,uC2;varying vec2 vUv;
void main(){vec2 c=vUv*2.0-1.0;float d=length(c);
 float n=fbm(c*2.0+vec2(0.0,-uT*0.6))*0.6+fbm(c*5.0-uT*0.4)*0.4;
 float g=exp(-d*d*5.0)*(0.6+0.7*n);
 vec3 col=mix(uC,uC2,exp(-d*d*10.0));
 gl_FragColor=vec4(col*g*(1.0-smoothstep(0.8,1.0,d))*uA,1.0);${ENDE}`;
const KERN_FS = `uniform float uA,uK,uFl;uniform vec3 uC,uC2;varying vec2 vUv;
void main(){vec2 c=vUv*2.0-1.0;float d=length(c);
 float g=exp(-d*d*uK)*3.0+exp(-d*5.0)*0.5;
 float fl=(exp(-abs(c.y)*70.0)*exp(-abs(c.x)*2.8)+exp(-abs(c.x)*70.0)*exp(-abs(c.y)*2.8))*uFl;
 vec3 col=mix(uC2,uC,exp(-d*d*uK*0.5));
 gl_FragColor=vec4((col*g+uC2*fl)*(1.0-smoothstep(0.8,1.0,d))*uA,1.0);${ENDE}`;

/**
 * Lichtfäden: Bänder entlang von Kurven in schiefen Ebenen durch den Kern, immer zur Kamera gedreht.
 * uMode 0: Spiralarme vom Kern nach außen; uMode 1: Sicheln auf einem Kreis um ihn. sin() wird vor pow() auf ≥ 0
 * begrenzt: knapp unter null gäbe NaN, und der Bloom verschmiert ein einziges NaN über das ganze Bild.
 */
const FADEN_VS = `attribute float aS;attribute float aSide;attribute vec3 iE1;attribute vec3 iE2;attribute vec4 iP;
uniform float uRot,uCurl,uR0,uR1,uW,uMode;uniform vec3 uCtr;
varying float vS;varying float vSide;varying float vSeed;
vec3 at(float s){
 float th=iP.x+uRot*(0.8+0.4*iP.w)+uCurl*(uMode>0.5?(s-0.5):s*iP.y);
 float r=uMode>0.5?uR0*(0.8+0.4*iP.y):mix(uR0,uR1*iP.y,s);
 return uCtr+r*(cos(th)*iE1+sin(th)*iE2);
}
void main(){
 float s=aS;
 vec3 p=(modelMatrix*vec4(at(s),1.0)).xyz;
 vec3 t=normalize(mat3(modelMatrix)*(at(min(s+0.01,1.0))-at(max(s-0.01,0.0)))+1e-6);
 vec3 v=normalize(cameraPosition-p);
 vec3 sd=normalize(cross(t,v)+1e-6);
 float sn=max(sin(3.14159*s),0.0);
 float prof=uMode>0.5?pow(sn,0.8):pow(sn,0.6)*(0.55+0.9*(1.0-s));
 p+=sd*aSide*uW*iP.z*prof;
 vS=s;vSide=aSide;vSeed=iP.w;
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0);
}`;
const FADEN_FS = `uniform float uA,uMode;uniform vec3 uCol,uEdge;varying float vS;varying float vSide;varying float vSeed;
void main(){
 float x=abs(vSide);
 float soft=exp(-x*x*5.0),hot=exp(-x*x*30.0);
 float along=uMode>0.5?pow(max(sin(3.14159*vS),0.0),0.6):smoothstep(0.0,0.08,vS)*pow(max(1.0-vS,0.0),0.7);
 float fl=0.8+0.2*sin(uT*28.0+vSeed*50.0);
 gl_FragColor=vec4((uEdge*soft*0.6+uCol*hot*1.2)*along*fl*uA,1.0);${ENDE}`;

/** Lichtkugel des Ausbruchs: hell zur Mitte, wolkig zum Rand */
const KUGEL_VS = `varying vec3 vN;varying vec3 vV;varying vec3 vP;
void main(){vP=position;vec4 w=modelMatrix*vec4(position,1.0);vN=normalize(mat3(modelMatrix)*normal);vV=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const KUGEL_FS = `uniform float uA;uniform vec3 uC1,uC2;varying vec3 vN;varying vec3 vV;varying vec3 vP;
void main(){float f=clamp(dot(normalize(vN),normalize(vV)),0.0,1.0);
 vec3 q=normalize(vP);
 float w=noise3(q*3.0+vec3(0.0,-uT*1.2,uT*0.4))*0.6+noise3(q*8.0+uT*0.9)*0.4;
 float body=pow(f,1.4)*(0.45+0.9*w);
 vec3 col=mix(uC2,uC1,pow(f,2.5));
 gl_FragColor=vec4(col*body*smoothstep(0.0,0.6,f)*uA,1.0);${ENDE}`;

/**
 * Teilchen: Rechteck je Teilchen in Blickebene. uAspect > 0: zeigt in Flugrichtung und ist so viel länger als breit
 * (plus uStretch je Einheit Tempo), sonst um iSz.y gedreht.
 */
const TEIL_VS = `attribute vec3 iPos;attribute vec3 iVel;attribute vec4 iCol;attribute vec3 iSz;
uniform float uStretch,uAspect;varying vec2 vUv;varying vec4 vCol;
void main(){vUv=uv;vCol=iCol;
 vec4 mv=modelViewMatrix*vec4(iPos,1.0);
 vec2 q=position.xy;
 vec2 vd=(modelViewMatrix*vec4(iVel,0.0)).xy;float vl=length(vd);
 vec2 ax,ay;float sy=1.0;
 if(uAspect>0.0&&vl>0.001){ay=vd/vl;ax=vec2(ay.y,-ay.x);sy=uAspect+vl*uStretch;}
 else{float c=cos(iSz.y),s=sin(iSz.y);ax=vec2(c,s);ay=vec2(-s,c);}
 mv.xy+=(ax*q.x+ay*q.y*sy)*iSz.x;
 gl_Position=projectionMatrix*mv;}`;
/** vierzackiger Stern: lange dünne Strahlen, die spitz zulaufen, kurze blasse Diagonalen, heller Punkt */
const STERN_FS = `varying vec2 vUv;varying vec4 vCol;
float ray(vec2 c,float len,float w){float t=max(1.0-abs(c.x)/len,0.0);return exp(-sq(c.y/(w*t+1e-3)))*sqrt(t);}
void main(){vec2 c=vUv*2.0-1.0;
 float s=ray(c,1.0,0.05)+ray(c.yx,1.0,0.05);
 vec2 d=vec2(c.x+c.y,c.x-c.y)*0.7071;
 s+=(ray(d,0.38,0.035)+ray(d.yx,0.38,0.035))*0.4;
 s+=exp(-dot(c,c)*70.0)*1.3+exp(-dot(c,c)*10.0)*0.12;
 gl_FragColor=vec4(vCol.rgb*s*vCol.a,1.0);${ENDE}`;
/** Splitter: schmale Linse, vorn heller */
const SPLITTER_FS = `varying vec2 vUv;varying vec4 vCol;
void main(){vec2 c=vUv*2.0-1.0;
 float w=max(1.0-c.y*c.y,0.0);
 float d=abs(c.x)/max(w,1e-3);
 float shape=(1.0-smoothstep(0.35,1.0,d))*w;
 gl_FragColor=vec4(vCol.rgb*shape*(0.5+0.5*smoothstep(-1.0,1.0,c.y))*vCol.a,1.0);${ENDE}`;
const STAUB_FS = `varying vec2 vUv;varying vec4 vCol;
void main(){vec2 c=vUv*2.0-1.0;float d=dot(c,c);gl_FragColor=vec4(vCol.rgb*(exp(-d*6.0)+exp(-d*1.5)*0.2)*vCol.a,1.0);${ENDE}`;

// ---------- Farben ----------
const WEISS = ["#ffffff", "#f4f6ff", "#e2e8ff"].map(C);
const LICHT_FARBE = C("#8ea0ff");

type Teil = {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  age: number; life: number; s0: number; s1: number; c: THREE.Color; k: number; a: number;
  drag: number; grav: number; rot: number; seed: number;
  /** Stern: springt auf, funkelt, schrumpft weg */
  stern: boolean;
  /** > 0: wird auf einer Spirale in den Kern gezogen (Tempo), swirl: Seitwärtstempo */
  zieht: number; swirl: number;
};

const _d = new THREE.Vector3(), _t = new THREE.Vector3(), OBEN = new THREE.Vector3(0, 1, 0);

/** Teilchen auf der CPU, gezeichnet als instanzierte Rechtecke (Lage in Vorlage-Einheiten) */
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
  neu(p: Partial<Teil> & Pick<Teil, "x" | "y" | "z" | "life" | "s0" | "c">) {
    if (this.L.length >= this.max) return;
    this.L.push({ vx: 0, vy: 0, vz: 0, age: 0, s1: 0, k: 1, a: 1, drag: 0, grav: 0, rot: 0, seed: Math.random(), stern: false, zieht: 0, swirl: 0, ...p });
  }
  update(dt: number) {
    const L = this.L, P = this.P.array as Float32Array, V = this.V.array as Float32Array, Co = this.Co.array as Float32Array, S = this.S.array as Float32Array;
    let j = 0;
    for (let i = 0; i < L.length; i++) {
      const p = L[i];
      if (dt > 0) {
        p.age += dt;
        if (p.age >= p.life) continue;
        if (p.zieht) {
          _d.set(-p.x, H - p.y, -p.z);
          const dist = _d.length();
          if (dist < 0.06) continue;
          _d.divideScalar(dist);
          _t.crossVectors(_d, OBEN).normalize();
          const sp = p.zieht * (1 + 0.7 / (dist + 0.15));
          p.vx = _d.x * sp + _t.x * p.swirl; p.vy = _d.y * sp; p.vz = _d.z * sp + _t.z * p.swirl;
        } else {
          const k = Math.exp(-p.drag * dt);
          p.vx *= k; p.vy *= k; p.vz *= k; p.vy += p.grav * dt;
        }
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.y < 0.03) { p.y = 0.03; p.vy = Math.abs(p.vy) * 0.2; p.vx *= 0.5; p.vz *= 0.5; }
      }
      L[j] = p;
      const f = p.age / p.life;
      let al: number, sz: number;
      if (p.stern) {
        al = ss(0, 0.06, f) * (1 - ss(0.55, 1, f)) * (0.72 + 0.28 * Math.sin(p.age * 38 + p.seed * 50));
        sz = p.s0 * ss(0, 0.1, f) * (1 - 0.8 * ss(0.3, 1, f));
      } else {
        al = Math.pow(1 - f, 1.2) * Math.min(1, p.age * 14 + 0.05);
        sz = p.s0 + (p.s1 - p.s0) * f;
      }
      P[j * 3] = p.x; P[j * 3 + 1] = p.y; P[j * 3 + 2] = p.z;
      V[j * 3] = p.vx; V[j * 3 + 1] = p.vy; V[j * 3 + 2] = p.vz;
      Co[j * 4] = p.c.r * p.k; Co[j * 4 + 1] = p.c.g * p.k; Co[j * 4 + 2] = p.c.b * p.k; Co[j * 4 + 3] = al * p.a;
      S[j * 3] = sz; S[j * 3 + 1] = p.rot; S[j * 3 + 2] = p.seed;
      j++;
    }
    L.length = j;
    this.g.instanceCount = j;
    this.P.needsUpdate = this.V.needsUpdate = this.Co.needsUpdate = this.S.needsUpdate = true;
  }
  leeren() { this.L.length = 0; }
  dispose() { this.g.dispose(); }
}

type Masche = THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

export class Sternglanz {
  /** alles Sichtbare; in die Szene hängen und an den Fußpunkt des Zaubers stellen */
  readonly gruppe = new THREE.Group();
  /** Kamerawackeln 0 … 1: springt beim Ausbruch kurz hoch */
  wackel = 0;

  private T = 0;
  private vorher = 0;
  private beendet = false;
  private readonly k: number;
  private readonly BU: number;
  private readonly K0: number;
  private readonly SP: number;
  private readonly ENDE_T: number;
  private readonly dichte: number;
  private readonly uT = { value: 0 };
  private readonly uHell: { value: number };
  private readonly uWeich: { value: number };
  private readonly weg: { dispose(): void }[] = [];
  private readonly rate = { staub: 0, nah: 0, nach: 0 };

  private boden!: Masche;
  private schleier!: Masche;
  private kern!: Masche;
  private arme!: Masche;
  private sicheln!: Masche;
  private kugel!: Masche;
  private kugelInnen!: Masche;
  private staub: Teilchen;
  private splitter: Teilchen;
  private sterne: Teilchen;

  constructor(private o: SternglanzOptionen = {}) {
    this.k = (o.groesse ?? H) / H;
    this.BU = Math.max(0.9, o.aufbau ?? 2.6);
    this.K0 = this.BU - Math.min(0.8, this.BU * 0.35);
    this.SP = this.BU - Math.min(0.35, this.BU * 0.15);
    this.ENDE_T = this.BU + NACH;
    this.dichte = o.dichte ?? 1;
    this.uHell = { value: o.helligkeit ?? 1 };
    this.uWeich = { value: o.begrenzen ? 1 : 0 };
    this.gruppe.scale.setScalar(this.k);
    this.baue();
    const d = this.dichte;
    this.staub = new Teilchen(Math.round(300 * d) + 10, this.stoff({ uStretch: { value: 0.12 }, uAspect: { value: 1 } }, STAUB_FS, { vs: TEIL_VS }), 5);
    this.splitter = new Teilchen(Math.round(200 * d) + 10, this.stoff({ uStretch: { value: 0.04 }, uAspect: { value: 9 } }, SPLITTER_FS, { vs: TEIL_VS }), 7);
    this.sterne = new Teilchen(Math.round(200 * d) + 10, this.stoff({ uStretch: { value: 0 }, uAspect: { value: 0 } }, STERN_FS, { vs: TEIL_VS }), 8);
    this.gruppe.add(this.staub.mesh, this.splitter.mesh, this.sterne.mesh);
    this.weg.push(this.staub, this.splitter, this.sterne);
    this.stelle(0);
  }

  /** Sekunden seit dem Start */
  get zeit() { return this.T; }
  /** Sekunden vom Start bis zum Ausbruch */
  get ausbruch() { return this.BU; }
  /** Gesamtdauer in Sekunden */
  get dauer() { return this.ENDE_T; }
  get phase(): SternglanzPhase {
    const T = this.T;
    return T < this.K0 ? "aufbau" : T < this.BU ? "verdichten" : T < this.ENDE_T ? "ausbruch" : "fertig";
  }
  /** führt dieser Zauber gerade ein Licht? (dann soll ein zweiter es nicht auch stellen) */
  get fuehrtLicht() { return !!this.o.licht && !this.beendet; }

  /** dt in Sekunden; gibt false zurück, sobald alles verklungen ist */
  update(dt: number): boolean {
    if (this.beendet) return false;
    this.T += Math.max(0, dt);
    const T = this.T;
    this.uT.value = T;
    if (this.vorher < this.SP && T >= this.SP) this.funkeln();
    if (this.vorher < this.BU && T >= this.BU) this.brichAus();
    this.vorher = T;
    this.stelle(T);
    this.ausstossen(T, dt);
    this.staub.update(dt); this.splitter.update(dt); this.sterne.update(dt);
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
    this.staub.leeren(); this.splitter.leeren(); this.sterne.leeren();
    for (const w of this.weg) w.dispose();
    this.weg.length = 0;
    if (this.o.licht) this.o.licht.intensity = 0;
  }

  // ---------- Bau ----------
  private stoff(u: Record<string, THREE.IUniform>, fs: string, o: { vs?: string; side?: THREE.Side; boden?: boolean } = {}) {
    const m = new THREE.ShaderMaterial({
      uniforms: { uT: this.uT, uHell: this.uHell, uWeich: this.uWeich, ...u }, vertexShader: NOISE + (o.vs ?? VS), fragmentShader: NOISE + fs,
      transparent: true, depthWrite: false, depthTest: true,
      blending: THREE.AdditiveBlending, side: o.side ?? THREE.FrontSide,
    });
    if (o.boden) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -4; }
    this.weg.push(m);
    return m;
  }
  private masche(geo: THREE.BufferGeometry, mat: THREE.ShaderMaterial, reihenfolge: number, y = 0): Masche {
    const m = new THREE.Mesh(geo, mat);
    m.renderOrder = reihenfolge; m.frustumCulled = false; m.position.y = y;
    this.gruppe.add(m);
    this.weg.push(geo);
    return m;
  }
  private faeden(n: number, mode: number, neigung: number) {
    const M = 48, V = (M + 1) * 2;
    const g = new THREE.InstancedBufferGeometry();
    const aS = new Float32Array(V), aSide = new Float32Array(V), idx: number[] = [];
    for (let i = 0; i <= M; i++) { aS[i * 2] = aS[i * 2 + 1] = i / M; aSide[i * 2] = -1; aSide[i * 2 + 1] = 1; }
    for (let i = 0; i < M; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx);
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(V * 3), 3));
    g.setAttribute("aS", new THREE.BufferAttribute(aS, 1));
    g.setAttribute("aSide", new THREE.BufferAttribute(aSide, 1));
    const E1 = new Float32Array(n * 3), E2 = new Float32Array(n * 3), Pa = new Float32Array(n * 4);
    const nv = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      nv.set(rnd(-1, 1), rnd(-neigung, neigung), rnd(-1, 1)).normalize();
      e1.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).cross(nv).normalize();
      e2.crossVectors(nv, e1);
      E1.set(e1.toArray(), i * 3); E2.set(e2.toArray(), i * 3);
      Pa.set([i / n * Math.PI * 2 + rnd(-0.4, 0.4), rnd(0.7, 1.2), rnd(0.7, 1.3), Math.random()], i * 4);
    }
    g.setAttribute("iE1", new THREE.InstancedBufferAttribute(E1, 3));
    g.setAttribute("iE2", new THREE.InstancedBufferAttribute(E2, 3));
    g.setAttribute("iP", new THREE.InstancedBufferAttribute(Pa, 4));
    g.instanceCount = n;
    return this.masche(g, this.stoff({
      uA: { value: 0 }, uRot: { value: 0 }, uCurl: { value: 1.5 }, uR0: { value: 0.04 }, uR1: { value: 0.8 }, uW: { value: 0.016 },
      uMode: { value: mode }, uCtr: { value: new THREE.Vector3(0, H, 0) }, uCol: { value: C("#ffffff") }, uEdge: { value: C("#9fb2ff") },
    }, FADEN_FS, { vs: FADEN_VS, side: THREE.DoubleSide }), 5);
  }

  private baue() {
    this.boden = this.masche(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.stoff({
      uA: { value: 0 }, uRing: { value: 0 }, uRingA: { value: 0 }, uC: { value: C("#4d60ff") }, uC2: { value: C("#d5dcff") },
    }, BODEN_FS, { boden: true }), 1, 0.012);
    this.schleier = this.masche(new THREE.PlaneGeometry(1, 1), this.stoff({ uA: { value: 0 }, uS: { value: new THREE.Vector2(1, 1) }, uC: { value: C("#8590ff") }, uC2: { value: C("#eceeff") } }, SCHLEIER_FS, { vs: SCHILD_VS }), 3, H + 0.12);
    this.kern = this.masche(new THREE.PlaneGeometry(1, 1), this.stoff({
      uA: { value: 0 }, uS: { value: new THREE.Vector2(1, 1) }, uK: { value: 20 }, uFl: { value: 0.2 }, uC: { value: C("#fff0c4") }, uC2: { value: C("#a9b8ff") },
    }, KERN_FS, { vs: SCHILD_VS }), 6, H);
    this.arme = this.faeden(7, 0, 0.7);
    this.sicheln = this.faeden(2, 1, 0.9);
    this.kugel = this.masche(new THREE.SphereGeometry(1, 48, 32), this.stoff({ uA: { value: 0 }, uC1: { value: C("#7f8fff") }, uC2: { value: C("#3348ff") } }, KUGEL_FS, { vs: KUGEL_VS }), 4, H);
    this.kugelInnen = this.masche(new THREE.SphereGeometry(1, 32, 24), this.stoff({ uA: { value: 0 }, uC1: { value: C("#eef0ff") }, uC2: { value: C("#8d9cff") } }, KUGEL_FS, { vs: KUGEL_VS }), 4, H);
  }

  // ---------- Ablauf ----------
  /** stellt alle Teile auf den Zeitpunkt T (rein aus T berechnet, ohne Zustand) */
  private stelle(T: number) {
    const { BU, K0, SP, k } = this;
    const an = ss(0, 0.35, T);
    const bu = ss(0.1, K0, T);                      // Aufbau
    const cp = ss(K0, BU - 0.15, T);                // Verdichten
    const zit = ss(SP - 0.05, BU, T);               // Zittern kurz vor dem Ausbruch
    const tb = T - BU, b = tb >= 0;
    const vorAus = 1 - ss(BU - 0.02, BU + 0.06, T); // was vor dem Ausbruch leuchtet, verlischt mit ihm

    // Spiralarme winden sich enger und schneller, dann ziehen sie sich in den Kern
    let u = this.arme.material.uniforms;
    u.uA.value = an * (0.55 + 0.7 * bu) * (1 - ss(K0 - 0.05, K0 + 0.4, T));
    u.uRot.value = 1.6 * T + 5.0 * iss(0.3, BU, T);
    u.uCurl.value = 1.2 + 1.5 * bu + 2.5 * cp;
    u.uR1.value = (0.55 + 0.35 * bu) * (1 - 0.85 * ss(K0 - 0.1, K0 + 0.4, T));
    u.uW.value = 0.016 * (1 + 0.5 * bu) * k;
    this.arme.visible = u.uA.value > 0.002;
    // Sicheln kreisen um den verdichteten Kern
    u = this.sicheln.material.uniforms;
    u.uA.value = env(T, K0 - 0.1, K0 + 0.25, BU - 0.1, BU);
    u.uRot.value = 7 * T;
    u.uR0.value = 0.32 - 0.1 * cp;
    u.uCurl.value = 1.9;
    u.uW.value = 0.02 * k;
    this.sicheln.visible = u.uA.value > 0.002;

    // Kern: wächst, schrumpft zum heißen Punkt, blitzt beim Ausbruch
    u = this.kern.material.uniforms;
    u.uA.value = vorAus * an * (0.7 + 1.0 * bu + 1.2 * cp) + (b ? 1.6 * Math.exp(-tb * 9) : 0);
    u.uK.value = 18 + 30 * cp;
    u.uFl.value = 0.2 + 0.8 * cp + (b ? 1.0 * Math.exp(-tb * 8) : 0);
    const ks = (b ? 0.25 + 1.1 * Math.exp(-tb * 8) : 0.32 + 0.24 * bu - 0.26 * cp + 0.05 * zit * Math.sin(T * 90)) * k;
    (u.uS.value as THREE.Vector2).set(ks, ks);
    this.kern.visible = u.uA.value > 0.002;
    u = this.schleier.material.uniforms;
    u.uA.value = vorAus * an * (0.1 + 0.1 * bu) * (1 - 0.4 * cp);
    const hs = (1.3 + 0.3 * bu - 0.5 * cp) * k;
    (u.uS.value as THREE.Vector2).set(hs, hs * 1.7);
    this.schleier.visible = u.uA.value > 0.002;

    // Glimmen am Boden folgt dem Kern und breitet sich mit dem Ausbruch aus
    u = this.boden.material.uniforms;
    const vor = vorAus * an * (0.35 + 0.35 * bu) * (1 + 0.6 * cp), nach = b ? 0.45 * env(tb, -0.01, 0.05, 0.3, 1.2) : 0;
    u.uA.value = Math.max(vor, nach);
    this.boden.scale.setScalar(b ? 1.0 + 1.8 * outExpo(sat(tb / 0.5)) : (1.6 + 0.4 * bu) * (1 - 0.4 * cp));
    u.uRing.value = 0.2 + 0.6 * outCubic(sat(tb / 0.6));
    u.uRingA.value = b ? 0.55 * env(tb, -0.01, 0.03, 0.2, 0.5) : 0;
    this.boden.visible = u.uA.value > 0.002;

    // Lichtkugel
    const s = 0.1 + 0.45 * outExpo(sat(tb / 0.3)) + 0.1 * Math.max(tb, 0);
    this.kugel.scale.setScalar(s);
    this.kugel.material.uniforms.uA.value = b ? 0.5 * env(tb, -0.01, 0.03, 0.2, 0.95) : 0;
    this.kugel.visible = b && tb < 1.0;
    this.kugelInnen.scale.setScalar(s * 0.6);
    this.kugelInnen.material.uniforms.uA.value = b ? 0.3 * env(tb, -0.01, 0.02, 0.06, 0.35) : 0;
    this.kugelInnen.visible = b && tb < 0.4;

    this.wackel = b && tb < 0.5 ? 0.4 * Math.exp(-tb * 8) : 0;

    // Licht: kühles Blau, steigt mit dem Aufbau, springt beim Ausbruch
    const L = this.o.licht;
    if (L) {
      const m = (vorAus * an * (0.6 + 1.6 * bu + 1.4 * cp) + (b ? 5 * Math.exp(-tb * 6) + 1.2 * env(tb, 0, 0.1, 0.4, 1.2) : 0)) / 6;
      L.color.copy(LICHT_FARBE);
      L.intensity = m * (this.o.lichtStaerke ?? 30);
      this.gruppe.getWorldPosition(L.position);
      L.position.y += H * k;
    }
  }

  private stern(x: number, y: number, z: number, o: Partial<Teil> = {}) {
    this.sterne.neu({ x, y, z, stern: true, life: rnd(0.35, 0.7), s0: rnd(0.12, 0.26) * this.k, c: wahl(WEISS), k: rnd(1.6, 2.6), rot: rnd(-0.15, 0.15), ...o });
  }
  /** der Takt vor dem Ausbruch: ein paar große Sterne springen um den Kern auf */
  private funkeln() {
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2 + rnd(-0.4, 0.4), r = rnd(0.16, 0.42);
      this.stern(Math.cos(a) * r, H + Math.sin(a) * r * 0.9 + rnd(-0.05, 0.05), rnd(-0.2, 0.2), { s0: rnd(0.28, 0.42) * this.k, life: this.BU - this.SP + rnd(0.05, 0.25) });
    }
  }
  private brichAus() {
    const d = this.dichte, k = this.k;
    for (let i = 0; i < Math.round(46 * d); i++) { // weiße Splitter, meist nach außen und oben
      const th = rnd(0, Math.PI * 2), el = rnd(-0.15, 1.3), sp = rnd(3.5, 8);
      const dx = Math.cos(th) * Math.cos(el), dy = Math.sin(el), dz = Math.sin(th) * Math.cos(el);
      this.splitter.neu({ x: dx * 0.12, y: H + dy * 0.12, z: dz * 0.12, vx: dx * sp, vy: dy * sp, vz: dz * sp, drag: 3.2, grav: -3, life: rnd(0.3, 0.75), s0: rnd(0.022, 0.04) * k, s1: 0.008 * k, c: wahl(WEISS), k: rnd(1.6, 2.4) });
    }
    for (let i = 0; i < Math.round(34 * d); i++) { // Sterne, in die Kugel und ein Stück darüber hinaus geworfen
      _d.set(rnd(-1, 1), rnd(-0.7, 1), rnd(-1, 1)).normalize();
      const sp = rnd(0.6, 2.6), r0 = rnd(0, 0.15);
      this.stern(_d.x * r0, H + _d.y * r0, _d.z * r0, { vx: _d.x * sp, vy: _d.y * sp, vz: _d.z * sp, drag: 3, life: rnd(0.5, 1.3), s0: rnd(0.14, 0.34) * k });
    }
    for (let i = 0; i < Math.round(40 * d); i++) { // feiner Staub
      _d.set(rnd(-1, 1), rnd(-0.4, 1), rnd(-1, 1)).normalize();
      const sp = rnd(1, 4.5);
      this.staub.neu({ x: 0, y: H, z: 0, vx: _d.x * sp, vy: _d.y * sp, vz: _d.z * sp, drag: 3.5, grav: -1, life: rnd(0.4, 1.0), s0: rnd(0.015, 0.03) * k, s1: 0.008 * k, c: wahl(WEISS), k: rnd(1.5, 2.5) });
    }
    this.o.beiAusbruch?.();
  }
  private ausstossen(T: number, dt: number) {
    if (dt <= 0) return;
    const { BU, K0, SP, k, dichte: d, rate } = this;
    const tb = T - BU;
    const strom = (art: keyof typeof rate, proSek: number, fn: () => void) => { rate[art] += proSek * dt; while (rate[art] >= 1) { rate[art] -= 1; fn(); } };
    strom("staub", T < BU ? 26 * d * ss(0, 0.35, T) * (1 - ss(K0, BU - 0.1, T)) : 0, () => { // Stäubchen werden in den Kern gezogen
      _d.set(rnd(-1, 1), rnd(-0.6, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(0.5, 1.3));
      this.staub.neu({ x: _d.x, y: Math.max(0.05, H + _d.y), z: _d.z, zieht: rnd(0.35, 0.8), swirl: rnd(0.6, 1.4) * (Math.random() < 0.5 ? -1 : 1), life: rnd(0.9, 1.8), s0: rnd(0.018, 0.034) * k, s1: 0.012 * k, c: wahl(WEISS), k: rnd(1.4, 2.4) });
    });
    strom("nah", T < BU ? 9 * d * ss(K0, SP, T) : 0, () => // kleine Sterne blitzen dicht am Kern
      this.stern(rnd(-0.2, 0.2), H + rnd(-0.18, 0.2), rnd(-0.2, 0.2), { s0: rnd(0.1, 0.18) * k, life: rnd(0.2, 0.4) }));
    strom("nach", 10 * d * env(tb, 0.15, 0.35, 0.9, 1.5), () => { // einzelne Sternchen verglimmen
      _d.set(rnd(-1, 1), rnd(-0.8, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(0.1, 0.75));
      this.stern(_d.x, Math.max(0.08, H + _d.y), _d.z, { s0: rnd(0.07, 0.16) * k, life: rnd(0.3, 0.6) });
    });
  }
}
