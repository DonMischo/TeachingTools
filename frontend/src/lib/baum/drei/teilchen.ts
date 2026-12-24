/** Alles, was sich in der Luft bewegt: Laub, Schnee, Regen, Staub im Licht, Glühwürmchen, Vögel. Dazu die Stoffströme im Baum. */
import * as THREE from "three";
import type { Baum3D } from "./baum3d";
import { KNOTEN, LICHT, stoff, WIND, type Guete, type Uniforms } from "./kit";
import { dicken, STUFEN, wuerfel, type Geruest } from "./wuchs";

/** 1 = zu sehen, 0 = im Boden oder vor der offenen Schnittwand: Dort regnet und schneit es sonst unter die Erde */
const UEBER_GRUND = /* glsl */ `uniform vec2 uSchnittN; uniform float uSchnittD;
float ueberGrund( vec3 p ) {
  float z = dot( p.xz, uSchnittN ) - uSchnittD, k = dot( cameraPosition.xz, uSchnittN ) - uSchnittD, y = p.y;
  if ( z > 0. && k > z ) y = cameraPosition.y + ( p.y - cameraPosition.y ) * k / ( k - z );
  return step( 0., min( y, p.y ) );
}
`;
const FLOCKEN_VS = /* glsl */ `
${UEBER_GRUND}
attribute vec4 aZ; uniform vec3 uZiel; uniform float uSicht, uMenge, uArt, uHochPx; varying float vA, vZ;
${WIND}
void main() {
  float s = uSicht * 1.9, tempo = uArt < .5 ? min( 1.1, s * .16 ) : uArt < 1.5 ? -min( .02, s * .02 ) : 0.;
  vec3 q = aZ.xyz + vec3( uWind.x, 0., uWind.y ) * uWind.z * uZeit * ( uArt < .5 ? .05 : .012 ) - vec3( 0., tempo * uZeit * ( .7 + .6 * aZ.w ) / s, 0. );
  vec3 p = ( fract( q ) - .5 ) * s; float w = uZeit * ( .6 + aZ.w ) + aZ.x * 40.;
  p += vec3( sin( w ), .4 * sin( w * 1.3 ), cos( w * .8 ) ) * s * ( uArt > 1.5 ? .03 : .008 ); p += uZiel;
  if ( uArt > 1.5 ) p.y = abs( p.y - uZiel.y ) * .35 + uHoehe * .03;
  vZ = aZ.w; vA = step( fract( aZ.w * 71. ), uMenge ) * ueberGrund( p );
  if ( uArt > 1.5 ) vA *= smoothstep( .2, .9, sin( uZeit * ( .8 + aZ.w ) + aZ.y * 60. ) );
  vec4 v = viewMatrix * vec4( p, 1. ); gl_Position = vA < .01 ? vec4( 2., 2., 2., 1. ) : projectionMatrix * v;
  gl_PointSize = clamp( uHochPx * ( uArt < .5 ? .0052 : uArt < 1.5 ? .0034 : .009 ) * ( .5 + aZ.w ) * uSicht * 1.6 / -v.z, 1., uHochPx * .03 );
}`;
const FLOCKEN_FS = /* glsl */ `
varying float vA, vZ; uniform float uArt;
${LICHT}
void main() {
  float l = length( gl_PointCoord - .5 ) * 2.; if ( l > 1. ) discard; float a = smoothstep( 1., .2, l ); vec3 c;
  if ( uArt < .5 ) c = umgebung( vec3( 0., 1., 0. ) ) * 1.1 + uSonnenfarbe * .16;
  else if ( uArt < 1.5 ) { c = uSonnenfarbe * .3 + umgebung( vec3( 0., 1., 0. ) ) * .3; a *= .5; }
  else { c = vec3( 1.6, 2.4, .5 ) * 2.4 * a; }
  gl_FragColor = vec4( c, a * vA * ( uArt < .5 ? .85 : 1. ) );
}`;

const REGEN_VS = /* glsl */ `
${UEBER_GRUND}
attribute vec4 aZ; uniform vec3 uZiel; uniform float uSicht, uMenge; varying float vA;
${WIND}
void main() {
  float s = uSicht * 1.7; vec3 v = vec3( uWind.x * uWind.z * .22, -1., uWind.y * uWind.z * .22 ); vec3 q = aZ.xyz + v * uZeit * ( 1. + .3 * aZ.w );
  vec3 oben = ( fract( q ) - .5 ) * s + uZiel, unten = oben + v * s * .035, p = mix( oben, unten, position.y ); vA = step( fract( aZ.w * 71. ), uMenge ) * ueberGrund( unten ) * ( .3 + .7 * position.y );
  gl_Position = vA < .01 ? vec4( 2., 2., 2., 1. ) : projectionMatrix * viewMatrix * vec4( p, 1. );
}`;
const REGEN_FS = `varying float vA; ${LICHT} void main() { gl_FragColor = vec4( umgebung( vec3( 0., 1., 0. ) ) * 1.2 + uSonnenfarbe * .1, vA * .32 ); }`;

/** Fallendes Laub löst sich an echten Triebspitzen und trudelt zu Boden */
const FALL_VS = /* glsl */ `
attribute vec4 aZ; attribute float aKnoten; uniform float uMenge, uGross, uSicht; varying vec2 vUv; varying vec3 vP, vN; varying float vZ, vFrisch;
${WIND}
${KNOTEN}
void main() {
  int i = int( aKnoten + .5 ); vec4 a = K( i, 0 ), b = K( i, 1 ); if ( aZ.x > uMenge || a.w > uG || b.z < uG ) { gl_Position = vec4( 2., 2., 2., 1. ); return; }
  vec3 o = ortVon( a, b ); float g = uGross * max( 1., uSicht * .052 ), tempo = max( .5, uHoehe * .11 ) * ( .8 + .5 * aZ.y ), dauer = o.y / tempo + 1.2, x = uZeit + aZ.z * dauer, t = mod( x, dauer ), f = min( t * tempo, o.y );
  float w = x * ( 1.6 + aZ.w * 1.6 ) + aZ.y * 40.;
  vec3 p = o - vec3( 0., f, 0. ) + vec3( uWind.x, 0., uWind.y ) * uWind.z * f * .5 + vec3( sin( w ), .25 * sin( w * 2. ), cos( w * .9 ) ) * g * 3.5 * smoothstep( 0., 1., t ); p.y = max( p.y, g * .06 );
  float d = step( o.y - f, .001 ), r = w * 1.7 * ( 1. - d ); vec3 q = position; q.y -= .5; q.z += q.y * q.y * .4;
  mat3 m = mat3( cos( r ), sin( r ), 0., -sin( r ), cos( r ), 0., 0., 0., 1. ) * mat3( 1., 0., 0., 0., cos( w ), sin( w ), 0., -sin( w ), cos( w ) );
  vP = p + m * q * g * smoothstep( 0., .25, t ) * smoothstep( dauer, dauer - .4, t ); vN = m * normal; vUv = uv; vZ = aZ.w; vFrisch = 1.;
  gl_Position = projectionMatrix * viewMatrix * vec4( vP, 1. );
}`;
const FALL_FS = /* glsl */ `
varying vec2 vUv; varying vec3 vP, vN; varying float vZ, vFrisch; uniform sampler2D uLaubA, uLaubB; uniform vec3 uFalb[3];
${LICHT}
void main() {
  vec4 A = texture2D( uLaubA, vUv ), B = texture2D( uLaubB, vUv ); if ( max( A.a, B.b ) < .4 ) discard;
  vec3 c = ( vZ < .4 ? uFalb[0] : vZ < .75 ? uFalb[1] : uFalb[2] ) * ( .55 + A.b * .7 ), v = normalize( cameraPosition - vP ), n = normalize( vN ); if ( dot( n, v ) < 0. ) n = -n;
  gl_FragColor = vec4( beleuchte( c, .5, .04, c * 1.3, 1., n, v, vP, 3. ), 1. );
}`;

const VOGEL_VS = /* glsl */ `
attribute vec4 aZ; uniform float uMenge, uSicht; varying float vH;
${WIND}
void main() {
  float w = uZeit * ( .22 + .1 * aZ.y ) * ( aZ.z > .5 ? 1. : -1. ) + aZ.x * 6.283, r = uHoehe * ( .55 + .9 * aZ.y ), s = max( .28, uSicht * .013 );
  vec3 m = vec3( cos( w ) * r, uHoehe * ( .75 + .45 * aZ.w ) + sin( uZeit * .5 + aZ.x * 9. ) * uHoehe * .05, sin( w ) * r * .8 ), v = normalize( vec3( -sin( w ), 0., cos( w ) * .8 ) ) * ( aZ.z > .5 ? 1. : -1. ), q = vec3( -v.z, 0., v.x );
  float schlag = sin( uZeit * ( 9. + 4. * aZ.y ) + aZ.x * 30. ) * smoothstep( -.3, .5, sin( uZeit * .9 + aZ.w * 12. ) ), f = abs( position.x );
  vec3 p = m + ( v * position.z + q * position.x * ( 1. - .2 * abs( schlag ) * f ) + vec3( 0., f * schlag * .55 + .12 * f, 0. ) ) * s; vH = f;
  gl_Position = aZ.x > uMenge ? vec4( 2., 2., 2., 1. ) : projectionMatrix * viewMatrix * vec4( p, 1. );
}`;
const VOGEL_FS = `varying float vH; ${LICHT} void main() { gl_FragColor = vec4( vec3( .03, .03, .035 ) * ( umgebung( vec3( 0., 1., 0. ) ) * 2. + uSonnenfarbe * .5 ), 1. ); }`;

export class Luft {
  readonly gruppe = new THREE.Group();
  readonly ziel = { value: new THREE.Vector3() }; readonly hochPx = { value: 600 };
  readonly menge = { schnee: { value: 0 }, staub: { value: 0 }, glueh: { value: 0 }, regen: { value: 0 }, laub: { value: 0 }, vogel: { value: 0 } };
  private netze: [THREE.Object3D, THREE.IUniform][] = []; private weg: { dispose(): void }[] = []; private laub: THREE.Mesh | null = null; private laubWeg: { dispose(): void }[] = [];

  constructor(private u: Uniforms, private guete: Guete) {
    const r = wuerfel(31), zufall = (n: number) => Float32Array.from({ length: n * 4 }, () => r()), f = [.4, .8, 1][guete];
    const punkte = (n: number, art: number, menge: THREE.IUniform, dazu: boolean) => {
      const g = new THREE.BufferGeometry(); n = Math.round(n * f); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute("aZ", new THREE.BufferAttribute(zufall(n), 4));
      const m = stoff(u, { uZiel: this.ziel, uHochPx: this.hochPx, uMenge: menge, uArt: { value: art } }, FLOCKEN_VS, FLOCKEN_FS, { transparent: true, depthWrite: false, blending: dazu ? THREE.AdditiveBlending : THREE.NormalBlending });
      this.dazu(new THREE.Points(g, m), menge); this.weg.push(g, m);
    };
    punkte(2600, 0, this.menge.schnee, false); punkte(220, 1, this.menge.staub, true); punkte(70, 2, this.menge.glueh, true);
    const n = Math.round(1700 * f), rg = new THREE.InstancedBufferGeometry(); rg.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 0, 1, 0], 3)); rg.setAttribute("aZ", new THREE.InstancedBufferAttribute(zufall(n), 4)); rg.instanceCount = n;
    const rm = stoff(u, { uZiel: this.ziel, uMenge: this.menge.regen }, REGEN_VS, REGEN_FS, { transparent: true, depthWrite: false }); this.dazu(new THREE.LineSegments(rg, rm), this.menge.regen); this.weg.push(rg, rm);
    const vg = new THREE.InstancedBufferGeometry(); vg.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, .5, -.5, 0, .12, 0, 0, -.2, 0, 0, .5, 0, 0, -.2, .5, 0, .12, -.5, 0, .12, -1, 0, -.18, 0, 0, -.2, .5, 0, .12, 0, 0, -.2, 1, 0, -.18, 0, 0, -.1, -.13, 0, -.62, .13, 0, -.62], 3));
    vg.setAttribute("aZ", new THREE.InstancedBufferAttribute(zufall(11), 4)); vg.instanceCount = 11; const vm = stoff(u, { uMenge: this.menge.vogel }, VOGEL_VS, VOGEL_FS, { side: THREE.DoubleSide }); this.dazu(new THREE.Mesh(vg, vm), this.menge.vogel); this.weg.push(vg, vm);
  }
  private dazu(o: THREE.Object3D, m: THREE.IUniform) { o.frustumCulled = false; this.gruppe.add(o); this.netze.push([o, m]); }

  /** Falllaub hängt am Gerüst des neuen Baums */
  baum(b: Baum3D, falb: THREE.IUniform) {
    for (const w of this.laubWeg) w.dispose(); this.laubWeg = []; if (this.laub) { this.gruppe.remove(this.laub); this.netze = this.netze.filter(n => n[0] !== this.laub); }
    const g0 = new THREE.PlaneGeometry(1, 1, 2, 4); g0.translate(0, .5, 0); const p = g0.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.abs(p.getX(i)) * .3); g0.computeVertexNormals();
    const n = [160, 380, 620][this.guete], g = new THREE.InstancedBufferGeometry(), r = wuerfel(8), k: number[] = [], enden: number[] = [];
    for (let i = 1; i < b.krone.n; i++) if (!b.krone.schaft[i]) enden.push(i);
    // Junge und alte Knoten gleich oft, damit in jedem Alter Laub fällt
    enden.sort((x, y) => b.krone.geburt[x] - b.krone.geburt[y]); for (let i = 0; i < n; i++) k.push(enden[Math.floor(Math.pow(r(), 1.5) * enden.length)]);
    g.index = g0.index; for (const a of ["position", "normal", "uv"]) g.setAttribute(a, g0.attributes[a]);
    g.setAttribute("aKnoten", new THREE.InstancedBufferAttribute(Float32Array.from(k), 1)); g.setAttribute("aZ", new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, () => r()), 4)); g.instanceCount = n;
    const m = stoff(this.u, { uMenge: this.menge.laub, uGross: { value: b.blattmass }, uKnoten: { value: b.knotenKrone }, uLaubA: { value: b.bilder.blatt[0] }, uLaubB: { value: b.bilder.blatt[1] }, uFalb: falb }, FALL_VS, FALL_FS, { side: THREE.DoubleSide });
    this.laub = new THREE.Mesh(g, m); this.dazu(this.laub, this.menge.laub); this.laubWeg.push(g0, g, m);
  }
  schritt() { for (const [o, m] of this.netze) o.visible = m.value > .01; }
  entsorge() { for (const w of [...this.weg, ...this.laubWeg]) w.dispose(); }
}

const STROM_VS = `attribute vec3 aFarbe; attribute float aGross; varying vec3 vF; uniform float uHochPx, uDa; void main() { vF = aFarbe * uDa; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1. ); gl_PointSize = aGross * uHochPx * .0115; }`;
const STROM_FS = `varying vec3 vF; void main() { float l = length( gl_PointCoord - .5 ) * 2.; if ( l > 1. ) discard; gl_FragColor = vec4( vF * ( exp( -l * l * 5. ) * 1.4 + smoothstep( .5, .3, l ) * 1.2 ), 1. ); }`;

/** Wasser (blau, Xylem) läuft von der Wurzelspitze zum Blatt, Zucker (gelb, Phloem) zurück. Jeder Punkt folgt echten Ästen. */
export class Stroeme {
  readonly netz: THREE.Points;
  private n: number; private wurzel: Uint8Array; private knoten: Int32Array; private weg: Float32Array; private tempo: Float32Array; private ab: Uint8Array; private r = wuerfel(3);
  private pos: THREE.BufferAttribute; private farbe: THREE.BufferAttribute; private stoff: THREE.ShaderMaterial; readonly da = { value: 0 };
  private dk: Float32Array; private dw: Float32Array; private a = new THREE.Vector3(); private b = new THREE.Vector3();
  private enden: { s: number; krone: number[]; wurzel: number[] } = { s: -1, krone: [], wurzel: [] };
  constructor(u: Uniforms, private baum: Baum3D, hochPx: THREE.IUniform, guete: Guete) {
    const n = this.n = [220, 420, 640][guete], g = new THREE.BufferGeometry();
    this.wurzel = new Uint8Array(n); this.knoten = new Int32Array(n).fill(-1); this.weg = new Float32Array(n); this.tempo = Float32Array.from({ length: n }, () => .7 + this.r() * .6); this.ab = Uint8Array.from({ length: n }, (_, i) => i % 2);
    this.pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.farbe = new THREE.BufferAttribute(new Float32Array(n * 3), 3); g.setAttribute("position", this.pos); g.setAttribute("aFarbe", this.farbe); g.setAttribute("aGross", new THREE.BufferAttribute(Float32Array.from({ length: n }, () => .7 + this.r() * .7), 1));
    for (let i = 0; i < n; i++) { if (this.ab[i]) this.farbe.setXYZ(i, 2.2, 1.25, .16); else this.farbe.setXYZ(i, .22, .95, 2.6); }
    this.stoff = stoff(u, { uHochPx: hochPx, uDa: this.da }, STROM_VS, STROM_FS, { transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending });
    this.netz = new THREE.Points(g, this.stoff); this.netz.frustumCulled = false; this.netz.renderOrder = 20; this.netz.visible = false;
    this.dk = dicken(baum.krone); this.dw = dicken(baum.wurzeln);
  }
  private lebt(g: Geruest, i: number, s: number) { return g.geburt[i] <= s && g.tod[i] > s; }
  private kind(g: Geruest, d: Float32Array, i: number, s: number): number {
    const k = g.kinder[i].filter(c => this.lebt(g, c, s)); if (!k.length) return -1;
    let sum = 0; for (const c of k) sum += Math.sqrt(d[c * STUFEN + STUFEN - 1]) + 1e-4; let x = this.r() * sum;
    for (const c of k) { x -= Math.sqrt(d[c * STUFEN + STUFEN - 1]) + 1e-4; if (x <= 0) return c; }
    return k[k.length - 1];
  }
  /** s: Wachstumsanteil, hoehe in m, schnitt: Lage der Bodenwand oder null */
  schritt(dt: number, s: number, hoehe: number, schnitt: { nx: number; nz: number; d: number } | null) {
    const K = this.baum.krone, W = this.baum.wurzeln;
    if (Math.abs(s - this.enden.s) > s * .02) {
      const e = (g: Geruest) => { const a: number[] = []; for (let i = 1; i < g.n; i++) if (this.lebt(g, i, s) && !g.kinder[i].some(c => this.lebt(g, c, s))) a.push(i); return a; };
      this.enden = { s, krone: e(K), wurzel: e(W) };
    }
    if (!this.enden.krone.length) return;
    const v = hoehe * .16 * dt, { a, b } = this;
    for (let i = 0; i < this.n; i++) {
      const ab = this.ab[i];
      if (this.knoten[i] < 0 || this.knoten[i] >= (this.wurzel[i] ? W.n : K.n) || !this.lebt(this.wurzel[i] ? W : K, this.knoten[i], s)) {
        // Start: Wasser an der Wurzelspitze, Zucker am Blatt
        this.wurzel[i] = ab || !this.enden.wurzel.length ? 0 : 1; const e = this.wurzel[i] ? this.enden.wurzel : this.enden.krone; this.knoten[i] = e[Math.floor(this.r() * e.length)]; this.weg[i] = this.r() * .9;
        if (!ab && !this.wurzel[i]) this.knoten[i] = 0;
      }
      const g = this.wurzel[i] ? W : K, zumFuss = ab ? !this.wurzel[i] : !!this.wurzel[i], k = this.knoten[i], p = Math.max(0, g.eltern[k]);
      a.fromArray(g.ort, k * 3); b.fromArray(g.ort, p * 3); const l = Math.max(a.distanceTo(b), hoehe * .0015); this.weg[i] += v * this.tempo[i] / l * (this.wurzel[i] ? .5 : 1);
      const f = Math.min(1, this.weg[i]); if (zumFuss) a.lerp(b, f); else { b.lerp(a, f); a.copy(b); }
      if (this.wurzel[i]) { if (schnitt) { const q = a.x * schnitt.nx + a.z * schnitt.nz, z = schnitt.d + .01 - q; a.x += schnitt.nx * z; a.z += schnitt.nz * z; } a.y = Math.min(a.y, 0); }
      this.pos.setXYZ(i, a.x, schnitt || a.y >= 0 ? a.y : -1e4, a.z);
      if (this.weg[i] >= 1) {
        this.weg[i] = 0;
        if (zumFuss) { if (k === 0 || p === 0) { this.wurzel[i] = this.wurzel[i] ? 0 : 1; const c = this.kind(this.wurzel[i] ? W : K, this.wurzel[i] ? this.dw : this.dk, 0, s); this.knoten[i] = c; } else this.knoten[i] = p; }
        else this.knoten[i] = this.kind(g, this.wurzel[i] ? this.dw : this.dk, k, s);
      }
    }
    this.pos.needsUpdate = true;
  }
  entsorge() { this.netz.geometry.dispose(); this.stoff.dispose(); }
}
