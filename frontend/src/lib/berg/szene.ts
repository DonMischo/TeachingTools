/**
 * 3D-Bühne »Der Berg«: Papierrelief bei Nacht unter einer warmen Lampe, darin leuchtende Kugeln. In der Seitenansicht
 * fährt die vordere Hälfte weg, und die Schnittkante ist das Energiediagramm. Rechnen: teilchen.ts, Schneiden: relief.ts.
 */
import * as THREE from "three";
import { Buehne, type BuehnenOpt, type Einstellung } from "@/lib/blockbild/buehne";
import { klemm, stoff, VOLL_VS, zieh } from "@/lib/blockbild/kit";
import { PASS, PASS_KAT, X, Z, type Landschaft } from "./landschaft";
import { blatt, LAGE, NX, NZ, Relief } from "./relief";
import { MAX, type Schar } from "./teilchen";

const GX = 64, GZ = 48, R = .052, PUNKTE = 46;

/** Farben der Papierbögen von unten nach oben (linear) */
const PAPIER = /* glsl */ `
vec3 bogen( float t ) {
  vec3 a = vec3( .010, .050, .075 ), b = vec3( .022, .165, .185 ), c = vec3( .20, .36, .25 ), d = vec3( .74, .39, .070 ), e = vec3( .70, .135, .075 ), f = vec3( .86, .72, .52 );
  t = clamp( t, 0., 1. ) * 5.;
  return t < 1. ? mix( a, b, t ) : t < 2. ? mix( b, c, t - 1. ) : t < 3. ? mix( c, d, t - 2. ) : t < 4. ? mix( d, e, t - 3. ) : mix( e, f, t - 4. );
}`;
const RELIEF_VS = /* glsl */ `varying vec3 vOrt, vN; void main() { vOrt = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }`;
const RELIEF_FS = /* glsl */ `
varying vec3 vOrt, vN; uniform sampler2D uFeld, uGlimm, uRausch; uniform vec3 uLampe; uniform float uUnten, uOben, uSchnitt, uWarm, uSeite;
${PAPIER}
const vec2 G = vec2( ${X.toFixed(2)}, ${Z.toFixed(2)} );
float feld( vec2 p ) { return textureLod( uFeld, ( ( p + G ) / ( 2. * G ) * vec2( ${NX}., ${NZ}. ) + .5 ) / vec2( ${NX + 1}., ${NZ + 1}. ), 0. ).r; }
void main() {
  vec3 n = normalize( vN ), p = vOrt; bool oben = n.y > .5; float L = ${LAGE.toFixed(3)}, stufe = oben ? floor( p.y / L + .5 ) : floor( p.y / L + .001 ) + 1.;
  float korn = texture2D( uRausch, oben ? p.xz * .9 : vec2( p.x + p.z, p.y ) * .9 ).a, faser = texture2D( uRausch, ( oben ? p.xz : vec2( p.x + p.z, p.y * 3. ) ) * .35 + stufe * .37 ).r;
  vec3 papier = bogen( ( stufe - uUnten ) / ( uOben - uUnten ) ) * ( .86 + .20 * faser + .10 * korn );
  // Lampe mit weichem Schatten: am Höhenfeld entlang zur Lampe tasten
  vec3 zur = uLampe - p; float weit = length( zur ); zur /= weit; float s = 1.;
  for ( int i = 1; i <= 16; i++ ) {
    float t = .035 + 2.3 * pow( float( i ) / 16., 1.5 ); vec3 q = p + n * .015 + zur * t; if ( abs( q.x ) > G.x || abs( q.z ) > G.y || q.z > uSchnitt ) break;
    s = min( s, .5 + ( q.y - floor( feld( q.xz ) ) * L ) / ( .03 + t * .16 ) ); if ( s < .02 ) break;
  }
  s = smoothstep( 0., 1., clamp( s, 0., 1. ) );
  float ao = 1., kante = 0.;
  if ( oben ) {
    vec2 e = vec2( .03, 0. ); float h = feld( p.xz ), g = length( vec2( feld( p.xz + e ) - feld( p.xz - e ), feld( p.xz + e.yx ) - feld( p.xz - e.yx ) ) ) / .06, f = h - floor( h );
    ao = 1. - .55 * exp( -( 1. - f ) / max( g, .02 ) / .05 ); kante = 1. - smoothstep( .006, .020, f / max( g, .02 ) );
    // schmale Schluchten liegen tiefer im Dunkeln
    float rund = 0.; for ( int i = 0; i < 6; i++ ) { float w = float( i ) * 1.0472; rund += max( 0., feld( p.xz + .42 * vec2( cos( w ), sin( w ) ) ) - h ); } ao *= 1. / ( 1. + rund * .035 );
  } else {
    float f = fract( p.y / L + .001 ); ao = .62 + .38 * smoothstep( 0., .5, f ); ao *= mix( .55, 1., smoothstep( 0., .10, f ) );
    papier = mix( papier, vec3( .80, .74, .62 ) * dot( papier, vec3( .5 ) ) + papier * .75, .45 );
  }
  papier = mix( papier, papier * .55 + vec3( .32, .28, .21 ), kante * .55 );
  float nl = max( dot( n, zur ), 0. );
  vec3 lampe = vec3( 4.3, 3.1, 2.05 ) * mix( 1., 1.12, uWarm ) * 11. / ( 6. + weit * weit ), licht = lampe * nl * s;
  licht += mix( vec3( .10, .16, .30 ), vec3( .30, .16, .16 ), uWarm * .7 ) * ( .45 + .55 * n.y ) * ao + vec3( .05, .09, .17 ) * max( -n.x * .4 + n.z * .7, 0. );
  // Schein der Kugeln auf dem Papier
  vec2 q = ( clamp( p.xz + n.xz * .09, -G, G ) + G ) / ( 2. * G ); vec3 glimm = texture2D( uGlimm, q ).rgb; float tief = p.y / L - ( feld( clamp( p.xz + n.xz * .05, -G, G ) ) - .35 );
  licht += glimm * ( oben ? 1. : .9 * smoothstep( -3., 0., tief ) ) * .55;
  float hinten = uSeite * smoothstep( .01, .05, uSchnitt - p.z );
  gl_FragColor = vec4( papier * licht * mix( 1., ao, .5 ) * mix( 1., .16, hinten ) * ( 1. + .5 * uSeite * ( 1. - hinten ) ), 1. );
}`;

const KUGEL_VS = /* glsl */ `attribute vec3 aFarbe; varying vec3 vN, vSicht, vFarbe; void main() { vec4 p = modelViewMatrix * instanceMatrix * vec4( position, 1. ); vN = normalize( normalMatrix * mat3( instanceMatrix ) * normal ); vSicht = normalize( -p.xyz ); vFarbe = aFarbe; gl_Position = projectionMatrix * p; }`;
const KUGEL_FS = /* glsl */ `varying vec3 vN, vSicht, vFarbe; void main() {
  float m = max( dot( normalize( vN ), normalize( vSicht ) ), 0. ), rand = pow( 1. - m, 2.5 ); vec3 h = normalize( vec3( -.45, .7, .55 ) );
  gl_FragColor = vec4( vFarbe * ( .22 + 1.05 * m * m ) + vFarbe * rand * .5 + vec3( .45 ) * pow( max( dot( normalize( vN ), h ), 0. ), 40. ), 1. );
}`;
const HINTEN_FS = /* glsl */ `varying vec2 vUv; uniform float uWarm, uBreit, uZeit; uniform sampler2D uRausch;
void main() {
  vec2 p = ( vUv - vec2( .5, .34 ) ) * vec2( uBreit, 1. ); float d = length( p * vec2( .75, 1.25 ) ), w = texture2D( uRausch, vUv * vec2( .5, .35 ) + uZeit * .0018 ).r;
  vec3 kalt = mix( vec3( .030, .070, .125 ), vec3( .004, .009, .022 ), smoothstep( .05, .95, d ) ), warm = mix( vec3( .23, .062, .040 ), vec3( .016, .007, .018 ), smoothstep( .05, 1., d ) );
  gl_FragColor = vec4( mix( kalt, warm, uWarm ) * ( .75 + .5 * w ), 1. );
}`;
const TISCH_FS = /* glsl */ `varying vec3 vOrt, vN; uniform float uWarm, uSchnitt; uniform sampler2D uRausch;
void main() {
  vec2 m = vec2( ${X.toFixed(2)}, ( uSchnitt + ${Z.toFixed(2)} ) * .5 ), c = vec2( 0., ( uSchnitt - ${Z.toFixed(2)} ) * .5 ), q = abs( vOrt.xz - c - vec2( .18, -.12 ) ) - m; float d = length( max( q, 0. ) ), r = length( vOrt.xz * vec2( .8, 1. ) );
  float holz = texture2D( uRausch, vOrt.xz * vec2( .05, .42 ) ).r;
  vec3 f = mix( vec3( .030, .045, .070 ), vec3( .080, .036, .030 ), uWarm ) * ( .7 + .6 * holz ) * ( .25 + 2.2 * exp( -r * r * .035 ) ) * ( 1. - .82 * exp( -d * 3.2 ) );
  gl_FragColor = vec4( f, smoothstep( 9., 4.5, r ) );
}`;

export type Seite = "oben" | "seite";

export class BergSzene extends Buehne {
  schar: Schar | null = null;
  /** Seitenansicht: Schnitt durch den üblichen Pass */
  seitlich = false;
  /** Beschriftung: Eₐ und ΔH mit Zahlen */
  zahlen = true;
  private land: Landschaft | null = null; private relief: Relief | null = null; private stand = "";
  private netz: THREE.Mesh; private kugeln: THREE.InstancedMesh; private farben = new Float32Array(MAX * 3); private aFarbe: THREE.InstancedBufferAttribute;
  private glimm = new Float32Array(GX * GZ * 4); private glimmT: THREE.DataTexture; private feldT: THREE.DataTexture; private wahr = new Uint16Array((NX + 1) * (NZ + 1));
  private eigen: Record<string, THREE.IUniform>; private schnitt = Z; private warm = .2; private unten = -1; private oben = 14;
  private linien = new THREE.Group(); private punkte: THREE.InstancedMesh; private zug: THREE.InstancedMesh; private balken: THREE.Mesh[] = []; private strich = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.45, 1.3), transparent: true });
  private m = new THREE.Matrix4(); private p = new THREE.Vector3(); private q = new THREE.Quaternion(); private s = new THREE.Vector3(); private weich = new Float32Array(MAX);

  constructor(box: HTMLElement, opt: Omit<BuehnenOpt, "name">) {
    super(box, { ...opt, name: "Energieberg einer Reaktion" });
    this.himmel.wand.visible = false; this.himmel.sonne(-.3, 0); this.grenzen = { winkel: 9, unten: .02, oben: 1.35 };
    const film = this.bild.film; film.uBelichtung.value = 1.5; film.uGlanzM.value = .10; film.uVignette.value = .34; film.uSatt.value = 1.38;
    const lin = THREE.LinearFilter, t = (d: Float32Array | Uint16Array, b: number, h: number, f: THREE.PixelFormat, a: THREE.TextureDataType) => { const x = new THREE.DataTexture(d, b, h, f, a); x.magFilter = x.minFilter = lin; x.needsUpdate = true; return x; };
    this.feldT = t(this.wahr, NX + 1, NZ + 1, THREE.RedFormat, THREE.HalfFloatType); this.glimmT = t(new Uint16Array(GX * GZ * 4), GX, GZ, THREE.RGBAFormat, THREE.HalfFloatType);
    this.eigen = { uFeld: { value: this.feldT }, uGlimm: { value: this.glimmT }, uLampe: { value: new THREE.Vector3(-3, 5.4, 2.6) }, uUnten: { value: -1 }, uOben: { value: 12 }, uSchnitt: { value: Z }, uWarm: { value: 0 }, uSeite: { value: 0 }, uBreit: { value: 1.6 } };
    const g = new THREE.BufferGeometry(); this.netz = new THREE.Mesh(g, stoff(this.u, this.eigen, RELIEF_VS, RELIEF_FS)); this.netz.frustumCulled = false;
    const wand = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), stoff(this.u, this.eigen, VOLL_VS.replace("0., 1. )", "1., 1. )"), HINTEN_FS, { depthTest: false, depthWrite: false })); wand.frustumCulled = false; wand.renderOrder = -9;
    const tisch = new THREE.Mesh(new THREE.PlaneGeometry(20, 20).rotateX(-Math.PI / 2), stoff(this.u, this.eigen, RELIEF_VS, TISCH_FS, { transparent: true, depthWrite: false })); tisch.renderOrder = -8; this.tisch = tisch;
    const k = new THREE.IcosahedronGeometry(1, opt.guete ? 2 : 1); this.kugeln = new THREE.InstancedMesh(k, stoff(this.u, {}, KUGEL_VS, KUGEL_FS), MAX); this.kugeln.frustumCulled = false; this.kugeln.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.aFarbe = new THREE.InstancedBufferAttribute(this.farben, 3).setUsage(THREE.DynamicDrawUsage); k.setAttribute("aFarbe", this.aFarbe);
    for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(i < 4 ? new THREE.BoxGeometry(1, 1, 1) : new THREE.ConeGeometry(.055, .14, 12), this.strich); this.balken.push(b); this.linien.add(b); }
    this.punkte = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.022, 1), this.strich, PUNKTE); this.punkte.frustumCulled = false; this.linien.add(this.punkte);
    this.zug = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .034, .02), this.strich, PUNKTE * 2); this.zug.frustumCulled = false; this.linien.add(this.zug);
    this.szene.add(wand, tisch, this.netz, this.kugeln, this.linien);
  }
  private tisch: THREE.Mesh;

  /** Glühfarbe nach Schwung: träge blau, flott gold, heiß fast weiß */
  private glut(e: number, aus: THREE.Vector3) { const a = klemm(e / .55, 0, 1), m = klemm(e / .7 - .6, 0, 1), b = klemm(e / 1.6 - .7, 0, 1); return aus.set(.03 + .42 * a + .85 * m + .9 * b, .15 + .36 * a - .05 * m + .95 * b, .95 - .43 * a - .45 * m + .8 * b); }

  protected bewege(dt: number) {
    const s = this.schar; if (!s) return; const land = s.land, erst = this.neu;
    if (land !== this.land) { this.land = land; this.relief ? this.relief.nimm(land) : this.relief = new Relief(land); this.stand = ""; this.unten = blatt(Math.min(0, land.art.dH)) - 2; this.oben = blatt(land.spitze) + 2; }
    const ziel = this.seitlich ? PASS : Z; this.schnitt = erst ? ziel : zieh(this.schnitt, ziel, dt, .32); if (Math.abs(this.schnitt - ziel) < .004) this.schnitt = ziel;
    this.warm = erst ? klemm((s.T - .5) / 1.8, 0, 1) : zieh(this.warm, klemm((s.T - .5) / 1.8, 0, 1), dt, .5);
    const e = this.eigen; e.uWarm.value = this.warm; e.uSeite.value = klemm((Z - this.schnitt) / (Z - PASS), 0, 1); e.uSchnitt.value = this.schnitt; e.uUnten.value = this.unten; e.uOben.value = Math.min(this.oben, land.art.ea + 6); e.uBreit.value = this.breit; this.tisch.position.y = this.unten * LAGE;
    const stand = `${this.schnitt.toFixed(3)} ${land.auf.toFixed(3)}`; if (stand !== this.stand) { this.stand = stand; this.schneide(); }
    this.setzeKugeln(s, dt, erst); this.setzeLinien(land);
  }
  private schneide() {
    const r = this.relief!; r.baue(this.schnitt, this.unten); const g = this.netz.geometry, o = g.getAttribute("position") as THREE.BufferAttribute | undefined;
    if (!o || o.array !== r.orte) { g.dispose(); g.setAttribute("position", new THREE.BufferAttribute(r.orte, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute("normal", new THREE.BufferAttribute(r.normalen, 3).setUsage(THREE.DynamicDrawUsage)); }
    for (const n of ["position", "normal"]) { const a = g.getAttribute(n) as THREE.BufferAttribute; a.clearUpdateRanges(); a.addUpdateRange(0, r.ecken * 3); a.needsUpdate = true; } g.setDrawRange(0, r.ecken);
    for (let i = 0; i < r.feld.length; i++) this.wahr[i] = THREE.DataUtils.toHalfFloat(r.feld[i]); this.feldT.needsUpdate = true;
  }
  private setzeKugeln(s: Schar, dt: number, erst: boolean) {
    const c = new THREE.Vector3(), G = this.glimm, f = this.farben, vor = klemm((Z - this.schnitt) / (Z - PASS), 0, 1); G.fill(0);
    for (let i = 0; i < s.n; i++) {
      const x = s.x[i], h = s.land.hoehe(x, s.z[i]), z = s.z[i] + (this.schnitt + R * 1.2 - s.z[i]) * vor, y = Math.max(h, blatt(h)) * LAGE + R, k = (s.vx[i] ** 2 + s.vz[i] ** 2) / 2;
      this.weich[i] = erst ? k : zieh(this.weich[i], k, dt, .12); const blitz = Math.max(0, 1 - s.frisch[i] / 4), gr = R * (1 + .9 * blitz * blitz);
      if (s.fest[i]) c.set(.10, .12, .16); else { this.glut(this.weich[i], c); c.multiplyScalar(1 + 1.6 * blitz); }
      this.kugeln.setMatrixAt(i, this.m.compose(this.p.set(x, y, z), this.q.identity(), this.s.setScalar(gr))); f[i * 3] = c.x; f[i * 3 + 1] = c.y; f[i * 3 + 2] = c.z;
      if (s.fest[i]) continue;
      // Schein aufs Papier: kleine weiche Flecken
      const gx = (x + X) / (2 * X) * GX - .5, gz = (s.z[i] + Z) / (2 * Z) * GZ - .5, ix = Math.round(gx), iz = Math.round(gz);
      for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const u = ix + a, v = iz + b; if (u < 0 || v < 0 || u >= GX || v >= GZ) continue; const w = .115 * Math.exp(-((u - gx) ** 2 + (v - gz) ** 2) / 1.7), o = (v * GX + u) * 4; G[o] += c.x * w; G[o + 1] += c.y * w; G[o + 2] += c.z * w; }
    }
    this.kugeln.count = s.n; this.kugeln.instanceMatrix.needsUpdate = true; this.aFarbe.needsUpdate = true;
    // Viele Kugeln dicht beisammen sollen glühen, nicht ausbrennen
    const d = this.glimmT.image.data as unknown as Uint16Array; for (let i = 0; i < d.length; i++) d[i] = THREE.DataUtils.toHalfFloat(G[i] / (1 + G[i] * .35)); this.glimmT.needsUpdate = true;
  }
  /** Maßlinien des Energiediagramms: Eₐ am Pass, ΔH rechts, dazu gepunktet der Weg des Katalysators */
  private setzeLinien(l: Landschaft) {
    const an = klemm((Z - this.schnitt) / (Z - PASS) * 2 - 1, 0, 1); this.linien.visible = an > .01; if (!this.linien.visible) return; this.strich.opacity = an;
    const z = this.schnitt + .09, g = l.gipfel(PASS), y = (e: number) => Math.max(e, blatt(e)) * LAGE + .005, b = this.balken, st = .016, dH = l.art.dH, xr = 2.62;
    const setz = (m: THREE.Mesh, x: number, yy: number, bx: number, by: number) => { m.position.set(x, yy, z); m.scale.set(bx, Math.max(.001, by), st); };
    setz(b[0], .1, y(0), 5.3, st); setz(b[1], g.x, (y(0) + y(g.e)) / 2, st * 1.4, y(g.e) - y(0)); setz(b[2], xr, (y(0) + y(dH)) / 2, st * 1.4, Math.abs(y(dH) - y(0))); setz(b[3], 2.3, y(dH), .9, st);
    b[4].position.set(g.x, y(g.e) - .07, z); b[4].rotation.set(0, 0, 0); b[5].position.set(xr, y(dH) + (dH < 0 ? .07 : -.07), z); b[5].rotation.set(0, 0, dH < 0 ? Math.PI : 0); b[2].visible = b[3].visible = b[5].visible = Math.abs(dH) > .2;
    const h = l.profil(PASS, PUNKTE * 2 + 1); for (let i = 0; i < PUNKTE * 2; i++) { const [x0, e0] = h[i], [x1, e1] = h[i + 1], dx = x1 - x0, dy = (e1 - e0) * LAGE; this.zug.setMatrixAt(i, this.m.compose(this.p.set((x0 + x1) / 2, (e0 + e1) / 2 * LAGE + .015, z - .03), this.q.setFromAxisAngle(this.s.set(0, 0, 1), Math.atan2(dy, dx)), this.s.set(Math.hypot(dx, dy) * 1.06, 1, 1))); } this.zug.instanceMatrix.needsUpdate = true;
    const pr = l.profil(PASS_KAT, PUNKTE); this.punkte.visible = l.auf > .05; pr.forEach(([x, e], i) => this.punkte.setMatrixAt(i, this.m.makeTranslation(x, e * LAGE + .02, z))); this.punkte.instanceMatrix.needsUpdate = true;
  }

  protected regie(): Einstellung {
    const l = this.land, hoch = l ? l.art.ea * LAGE : .8, tief = l ? Math.min(0, l.art.dH) * LAGE : 0, b = this.breit;
    return this.seitlich ? { ziel: new THREE.Vector3(0, (hoch + tief) / 2 + .1, 0), sicht: Math.max(3.3, 7 / b), winkel: 0, neigung: .05 }
      : { ziel: new THREE.Vector3(.05, hoch * .3 + tief * .3, .15), sicht: Math.max(5.1, 8.1 / b), winkel: -.40, neigung: .68 };
  }
  protected beschrifte() {
    const l = this.land; if (!l) return; const dH = l.art.dH, n = (e: number) => Math.round(e * 10) / 10, z = this.schnitt, y = (e: number) => e * LAGE;
    if (this.schnitt < PASS + .3) {
      const g = l.gipfel(PASS); this.schild("ea", this.zahlen ? `Eₐ = ${n(l.art.ea)}` : "Eₐ", this.p.set(g.x + .42, y(g.e * (l.auf > .5 ? .8 : .5)), z), { titel: "Aktivierungsenergie" });
      if (Math.abs(dH) > .2) this.schild("dh", this.zahlen ? `ΔH = ${dH > 0 ? "+" : "−"}${n(Math.abs(dH))}` : "ΔH", this.p.set(2.25, y(dH / 2), z), { titel: "Reaktionsenergie" });
      if (l.auf > .9) { const k = l.gipfel(PASS_KAT); this.schild("kat", this.zahlen ? `mit Katalysator: ${n(l.art.eaKat)}` : "mit Katalysator", this.p.set(k.x - 1.05, y(l.hoehe(k.x - .55, PASS_KAT)), z)); }
      this.schild("a", "Ausgangsstoffe", this.p.set(-2, y(-.8), z), { art: "mass" }); this.schild("b", "Produkte", this.p.set(1.95, y(dH - .8), z), { art: "mass" });
    } else {
      this.schild("a", "Ausgangsstoffe", this.p.set(-2.1, y(.6), 0), { stiel: 30 }); this.schild("b", "Produkte", this.p.set(2.1, y(dH + .6), 0), { stiel: 30 });
      const g = l.gipfel(PASS); this.schild("pass", "Pass", this.p.set(g.x, y(g.e), PASS), { stiel: 26 }); if (l.auf > .6) { const k = l.gipfel(PASS_KAT); this.schild("kat", "Pass des Katalysators", this.p.set(k.x, y(k.e), PASS_KAT), { stiel: 44 }); }
    }
  }
  entsorge() {
    for (const o of [this.netz, this.tisch, this.kugeln, this.punkte, this.zug, ...this.balken]) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); }
    this.kugeln.dispose(); this.punkte.dispose(); this.zug.dispose(); this.feldT.dispose(); this.glimmT.dispose(); super.entsorge();
  }
}
