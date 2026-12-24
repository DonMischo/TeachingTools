/**
 * Rauch, Asche, Dampf und Glutwolken: weiche Ballen, die der Rechner bewegt und die Grafikkarte wie Kugeln beleuchtet.
 * Eine Kacheltextur frisst Beulen hinein, so entsteht das Blumenkohl-Muster echter Aschesäulen.
 * Dazu Funken (Lavafetzen, Bomben) auf Wurfbahnen und feiner Ascheregen.
 */
import * as THREE from "three";
import { LICHT, stoff, type Guete, type Uniforms } from "./kit";

export interface Ballen {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  alter: number; dauer: number; gross: number; wuchs: number;
  /** 0 schwarze Asche … 1 weißer Dampf */ hell: number;
  /** Glut von innen 0…1, kühlt mit dem Alter ab */ glut: number;
  dicht: number; keim: number; dreh: number;
  /** Höhe, in der sich die Säule ausbreitet (Schirm); 0 = steigt einfach auf und verweht */ schirm: number;
  /** Glutwolke: kriecht am Hang hinab */ hang: boolean;
}
export interface Luftlage { wx: number; wz: number; /** Geländehöhe; unter −8 = kein Gelände, Glutwolken enden dort */ boden: (x: number, z: number) => number }

const VS = /* glsl */ `
attribute vec4 aOrt; attribute vec4 aArt; attribute vec2 aDreh; varying vec2 vQ; varying vec4 vArt; varying float vZ, vGross, vKeim; varying vec3 vM;
void main() {
  vQ = position.xy * 2.; vArt = aArt; vKeim = aDreh.x; vGross = aOrt.w; vM = aOrt.xyz;
  vec4 m = viewMatrix * vec4( aOrt.xyz, 1. ); m.xy += position.xy * 2. * aOrt.w; vZ = -m.z; gl_Position = projectionMatrix * m;
}`;
const FS = /* glsl */ `
varying vec2 vQ; varying vec4 vArt; varying float vZ, vGross, vKeim; varying vec3 vM; uniform highp sampler2D uTiefe; uniform vec2 uPx; uniform float uNah, uFern; uniform vec3 uRechts, uHoch, uBlitz; uniform float uBlitzStark;
${LICHT}
void main() {
  float r2 = dot( vQ, vQ ); if ( r2 > 1. ) discard;
  float tiefe = sqrt( 1. - r2 ); vec2 k = vQ * .19 + vec2( vKeim, fract( vKeim * 7.31 ) );
  vec4 a = texture2D( uRausch, k + uZeit * .006 ), b = texture2D( uRausch, k * 2.3 + .37 - uZeit * .011 );
  float beule = a.r * .62 + b.r * .38, rand = tiefe - ( 1. - beule ) * .95;
  float dichte = smoothstep( .0, .32, rand ) * vArt.x; if ( dichte < .01 ) discard;
  // Beulen kippen die Fläche: helle Buckel zur Sonne, dunkle Furchen dazwischen
  vec2 kipp = vec2( texture2D( uRausch, k + vec2( .012, 0. ) ).r - texture2D( uRausch, k - vec2( .012, 0. ) ).r, texture2D( uRausch, k + vec2( 0., .012 ) ).r - texture2D( uRausch, k - vec2( 0., .012 ) ).r );
  vec3 vor = cross( uRechts, uHoch ), n = normalize( uRechts * ( vQ.x - kipp.x * 5. ) + uHoch * ( vQ.y - kipp.y * 5. ) + vor * tiefe );
  // Weicher Übergang zum Gelände
  float d = texture2D( uTiefe, gl_FragCoord.xy * uPx ).r * 2. - 1., z = 2. * uNah * uFern / ( uFern + uNah - d * ( uFern - uNah ) );
  dichte *= clamp( ( z - vZ + vGross * .35 ) / ( vGross * .6 ), 0., 1. ); if ( dichte < .01 ) discard;
  vec3 farbe = mix( vec3( .058, .053, .050 ), vec3( .86, .87, .88 ), vArt.y ) * ( .55 + .75 * beule );
  float nl = dot( n, uSonne );
  vec3 c = farbe * ( uSonnenfarbe * ( .25 + .75 * smoothstep( -.35, 1., nl ) ) * .85 + umgebung( n ) * 1.05 );
  c += glut( vArt.z * ( .55 + .8 * ( 1. - beule ) ) ) * vArt.z;
  vec3 zb = uBlitz - vM; c += vec3( .75, .8, 1.3 ) * uBlitzStark * exp( -dot( zb, zb ) * .55 ) * ( .4 + .6 * max( 0., dot( n, normalize( zb + 1e-3 ) ) ) );
  gl_FragColor = vec4( c * dichte, dichte );
}`;

/** Weiche Ballen: `neu` setzt einen aus, `schritt` bewegt alle, `ordne` sortiert für die Kamera */
export class Rauch {
  readonly szene = new THREE.Scene();
  readonly max: number;
  readonly eigen = { uTiefe: { value: null as THREE.Texture | null }, uPx: { value: new THREE.Vector2() }, uNah: { value: .1 }, uFern: { value: 100 }, uRechts: { value: new THREE.Vector3() }, uHoch: { value: new THREE.Vector3() }, uBlitz: { value: new THREE.Vector3() }, uBlitzStark: { value: 0 } };
  private b: Ballen[] = []; private g = new THREE.InstancedBufferGeometry(); private ort: THREE.InstancedBufferAttribute; private art: THREE.InstancedBufferAttribute; private dreh: THREE.InstancedBufferAttribute; private m: THREE.ShaderMaterial;
  private folge: { i: number; z: number }[] = [];
  /** überzählige Ballen fallen weg: So viele aussetzen, wie die Güte erlaubt */
  readonly anteil: number;

  constructor(u: Uniforms, guete: Guete) {
    this.max = [150, 280, 420][guete]; this.anteil = [.42, .72, 1][guete];
    this.g.setAttribute("position", new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); this.g.setIndex([0, 1, 2, 0, 2, 3]);
    const a = (n: number) => { const x = new THREE.InstancedBufferAttribute(new Float32Array(this.max * n), n); x.setUsage(THREE.DynamicDrawUsage); return x; };
    this.g.setAttribute("aOrt", this.ort = a(4)); this.g.setAttribute("aArt", this.art = a(4)); this.g.setAttribute("aDreh", this.dreh = a(2)); this.g.instanceCount = 0;
    this.m = stoff(u, this.eigen, VS, FS, { transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
    const n = new THREE.Mesh(this.g, this.m); n.frustumCulled = false; this.szene.add(n);
  }
  get anzahl() { return this.b.length; }
  leer() { this.b = []; }
  neu(x: Partial<Ballen> & { x: number; y: number; z: number }) {
    if (this.b.length >= this.max) this.b.shift();
    this.b.push({ vx: 0, vy: 0, vz: 0, alter: 0, dauer: 6, gross: .1, wuchs: .1, hell: .4, glut: 0, dicht: .9, keim: Math.random(), dreh: Math.random() - .5, schirm: 0, hang: false, ...x });
  }
  schritt(dt: number, l: Luftlage) {
    for (const p of this.b) {
      p.alter += dt; p.glut *= Math.exp(-dt * (p.hang ? .35 : 1.5));
      if (p.hang) {
        // Schwerer als Luft: folgt dem Gefälle und wirbelt nach oben auf
        const e = .12, h = l.boden(p.x, p.z); if (h < -8) { p.alter = p.dauer; continue; } const gx = (l.boden(p.x + e, p.z) - l.boden(p.x - e, p.z)) / (2 * e), gz = (l.boden(p.x, p.z + e) - l.boden(p.x, p.z - e)) / (2 * e);
        p.vx += (-gx * 5.2 - p.vx * .9) * dt; p.vz += (-gz * 5.2 - p.vz * .9) * dt; p.x += p.vx * dt; p.z += p.vz * dt; p.y += (h + p.gross * .45 - p.y) * Math.min(1, dt * 7);
        p.gross += p.wuchs * dt; continue;
      }
      const f = p.schirm ? Math.min(1, Math.max(0, (p.y - p.schirm * .72) / (p.schirm * .28))) : 0, wind = Math.min(1, .15 + p.alter * .22);
      p.vy *= Math.exp(-dt * (.35 + 3.2 * f)); if (p.schirm && f < 1) p.vy += dt * .55 * (1 - f);
      // Schirm: Wer oben ankommt, wird nach außen gedrückt
      if (f > .2) { const a = p.keim * 6.283; p.vx += Math.cos(a) * dt * 1.15 * f; p.vz += Math.sin(a) * dt * 1.15 * f; }
      p.vx *= Math.exp(-dt * .8); p.vz *= Math.exp(-dt * .8);
      const t = p.alter * 1.7 + p.keim * 40;
      p.x += (p.vx + l.wx * wind + Math.sin(t) * .05) * dt; p.y += p.vy * dt; p.z += (p.vz + l.wz * wind + Math.cos(t * .9) * .05) * dt; p.gross += p.wuchs * dt * (1 + f * .6);
      const h = l.boden(p.x, p.z) + p.gross * .3; if (p.y < h) p.y = h;
    }
    this.b = this.b.filter(p => p.alter < p.dauer);
  }
  /** Von hinten nach vorn ordnen und an die Grafikkarte geben */
  ordne(k: THREE.PerspectiveCamera, tiefe: THREE.Texture, b: number, h: number) {
    const e = this.eigen, m = k.matrixWorldInverse.elements; e.uTiefe.value = tiefe; e.uPx.value.set(1 / b, 1 / h); e.uNah.value = k.near; e.uFern.value = k.far; e.uRechts.value.setFromMatrixColumn(k.matrixWorld, 0); e.uHoch.value.setFromMatrixColumn(k.matrixWorld, 1);
    this.folge = this.b.map((p, i) => ({ i, z: m[2] * p.x + m[6] * p.y + m[10] * p.z })).sort((x, y) => x.z - y.z);
    this.folge.forEach(({ i }, j) => {
      const p = this.b[i], q = p.alter / p.dauer, da = Math.min(1, p.alter * 5) * (q > .45 ? 1 - (q - .45) / .55 : 1);
      this.ort.setXYZW(j, p.x, p.y, p.z, p.gross); this.art.setXYZW(j, p.dicht * da * da * (3 - 2 * da), p.hell, p.glut, 0); this.dreh.setXY(j, p.keim, p.dreh);
    });
    this.g.instanceCount = this.folge.length; for (const a of [this.ort, this.art, this.dreh]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.folge.length * a.itemSize); a.needsUpdate = true; }
  }
  entsorge() { this.g.dispose(); this.m.dispose(); }
}

const FUNKEN_VS = "attribute float aHitze; varying float vH; void main() { vH = aHitze; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1. ); }";
const FUNKEN_FS = `varying float vH; ${LICHT} void main() { gl_FragColor = vec4( glut( vH ) * 1.3 * smoothstep( .02, .3, vH ), 1. ); }`;
interface Funke { x: number; y: number; z: number; vx: number; vy: number; vz: number; hitze: number; kalt: number; liegt: boolean }
/** Lavafetzen und Bomben: leuchtende Striche entlang der Flugbahn */
export class Funken {
  readonly netz: THREE.LineSegments; readonly max: number;
  private f: Funke[] = []; private g = new THREE.BufferGeometry(); private ort: THREE.BufferAttribute; private hitze: THREE.BufferAttribute; private m: THREE.ShaderMaterial;
  constructor(u: Uniforms, guete: Guete, private schwere = 3.4) {
    this.max = [260, 520, 900][guete]; this.g.setAttribute("position", this.ort = new THREE.BufferAttribute(new Float32Array(this.max * 6), 3)); this.g.setAttribute("aHitze", this.hitze = new THREE.BufferAttribute(new Float32Array(this.max * 2), 1));
    this.ort.setUsage(THREE.DynamicDrawUsage); this.hitze.setUsage(THREE.DynamicDrawUsage);
    this.m = stoff(u, {}, FUNKEN_VS, FUNKEN_FS, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); this.netz = new THREE.LineSegments(this.g, this.m); this.netz.frustumCulled = false; this.netz.renderOrder = 8;
  }
  leer() { this.f = []; }
  neu(x: number, y: number, z: number, vx: number, vy: number, vz: number, kalt = .5) { if (this.f.length < this.max) this.f.push({ x, y, z, vx, vy, vz, hitze: 1.1, kalt, liegt: false }); }
  schritt(dt: number, l: Luftlage) {
    for (const p of this.f) {
      p.hitze -= dt * p.kalt * (p.liegt ? 1.2 : .6); if (p.liegt) continue;
      p.vy -= this.schwere * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const h = l.boden(p.x, p.z); if (p.y < h) { p.y = h + .01; p.liegt = true; p.vx = p.vz = 0; p.vy = .15; }
    }
    this.f = this.f.filter(p => p.hitze > .03); this.f.forEach((p, i) => {
      const s = p.liegt ? .07 : .045; this.ort.setXYZ(i * 2, p.x, p.y, p.z); this.ort.setXYZ(i * 2 + 1, p.x - p.vx * s, p.y - p.vy * s, p.z - p.vz * s); this.hitze.setX(i * 2, p.hitze); this.hitze.setX(i * 2 + 1, p.hitze * .55);
    });
    this.g.setDrawRange(0, this.f.length * 2); this.ort.needsUpdate = this.hitze.needsUpdate = true; this.netz.visible = this.f.length > 0;
  }
  entsorge() { this.g.dispose(); this.m.dispose(); }
}
