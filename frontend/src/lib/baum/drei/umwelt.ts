/**
 * Umgebung: Boden, Gras, Laubstreu, Hügel und Nachbarbäume.
 *
 * Der Blick reicht vom Keimling (30 cm) bis zum Riesen (60 m). Deshalb besteht alles aus Schichten, deren
 * Halbmesser sich jeweils gut verdoppelt; zu sehen sind immer nur die paar, die zum Ausschnitt passen.
 */
import * as THREE from "three";
import type { Baum3D } from "./baum3d";
import { LICHT, RAUSCHEN, stoff, WIND, type Guete, type Uniforms } from "./kit";
import { wuerfel } from "./wuchs";

export const neueErde = () => ({
  /** Halbmesser der Krone, Menge frischen Falllaubs, Bodenstreu */
  uKrone: { value: 3 }, uFall1: { value: 0 }, uStreu: { value: .4 },
  uFalb: { value: [new THREE.Color("#a34d14"), new THREE.Color("#c98a2a"), new THREE.Color("#7a3a16")] },
  /** Humus des alten Stamms: Länge, halbe Breite, Stärke */
  uMulm: { value: new THREE.Vector3(1, .3, 0) },
});

/** Gelände und Wiesenfarbe, gemeinsam für Boden, Gras und Bäume */
const LAND = /* glsl */ `
uniform float uSaison, uTrocken, uSchnee, uNass, uWald, uKrone, uFall1, uStreu; uniform vec3 uFalb[3], uMulm;
float mulm( vec2 p ) { vec2 q = vec2( ( p.x - uMulm.x * .52 ) / ( uMulm.x * .56 ), p.y / uMulm.y ); return uMulm.z * smoothstep( 1.15, .55, length( q * vec2( 1., 1. ) ) + ( ra2( p * 5. / max( uMulm.y, .05 ) * .3 ) - .5 ) * .5 ); }
float gelaende( vec2 p ) {
  float r = length( p );
  return ( fbm( p * .06 + 3., 3 ) - .44 ) * .8 * smoothstep( 5., 34., r ) + smoothstep( 110., 900., r ) * ( fbm( p * .0021 + 11.3, 5 ) * 210. - 62. ) + ( uMulm.z > .01 ? mulm( p ) * uMulm.y * .3 : 0. );
}
float grasDichte( vec2 p ) {
  float r = length( p ), n = fbm( p * .8 + 5., 4 ) * .6 + fbm( p * 4.3, 3 ) * .4;
  float unterKrone = smoothstep( 1.15, .3, r / max( uKrone, .01 ) ) * smoothstep( 1.5, 6., uKrone );
  return clamp( smoothstep( .3, .5, n + .16 - uWald * .24 - unterKrone * .17 - .16 * smoothstep( .3, .05, r ) ), 0., 1. );
}
vec3 wiese( vec2 p, float hell ) {
  float n = clamp( fbm( p * .33, 4 ) * .8 + ( hell - .5 ) * .7 + .1, 0., 1. ), s = uSaison;
  vec3 f = mix( vec3( .050, .105, .014 ), vec3( .150, .245, .040 ), n ), so = mix( vec3( .042, .078, .014 ), vec3( .140, .175, .042 ), n ), h = mix( vec3( .080, .080, .022 ), vec3( .200, .160, .060 ), n ), w = mix( vec3( .080, .072, .034 ), vec3( .180, .150, .080 ), n );
  vec3 c = mix( f, so, smoothstep( .12, .32, s ) ); c = mix( c, h, smoothstep( .45, .66, s ) ); c = mix( c, w, smoothstep( .68, .82, s ) ); c = mix( c, f, smoothstep( .97, 1., s ) ); c = mix( w, c, smoothstep( -.02, .05, s ) );
  c = mix( c, mix( vec3( .20, .15, .055 ), vec3( .36, .29, .13 ), n ), uTrocken * .8 );
  return c * ( 1. - uNass * .25 );
}
`;

const BODEN_VS = /* glsl */ `
varying vec3 vP, vN;
${RAUSCHEN}
${LAND}
void main() {
  vec3 p = position; float e = max( 1., length( p.xz ) * .02 ); p.y = gelaende( p.xz );
  vN = normalize( vec3( p.y - gelaende( p.xz + vec2( e, 0. ) ), e, p.y - gelaende( p.xz + vec2( 0., e ) ) ) ); vP = p;
  gl_Position = projectionMatrix * viewMatrix * vec4( p, 1. );
}`;

const BODEN_FS = /* glsl */ `
varying vec3 vP, vN; uniform float uSicht;
${RAUSCHEN}
#define LAND
${LICHT}
${LAND}
// Blätter auf dem Boden: die oberste von neun gedrehten Ellipsen je Zelle
vec4 blatt( vec2 p ) {
  vec2 i = floor( p ), f = fract( p ); vec4 b = vec4( 0. ); float hoch = -1.;
  for ( int y = -1; y <= 1; y++ ) for ( int x = -1; x <= 1; x++ ) {
    vec2 g = vec2( x, y ), h = zu2( i + g ); vec2 d = g + h - f; float w = zu1( i + g + 9. ) * 6.283, z = zu1( i + g + 31. ), c = cos( w ), s = sin( w ); d = vec2( c * d.x - s * d.y, s * d.x + c * d.y ) / vec2( .5, .84 );
    float l = dot( d, d ); if ( l < 1. - .25 * d.y && z > hoch ) { hoch = z; b = vec4( zu1( i + g + 77. ), 1., d.x, .25 + .75 * smoothstep( 1., .5, l ) ); }
  }
  return b;
}
void main() {
  if ( weggeschnitten( vP ) && length( vP.xz ) < uSicht * 6. ) discard;
  vec2 p = vP.xz; float r = length( p ), px = max( length( dFdx( p ) ), length( dFdy( p ) ) ) + 1e-6;
  // Fraktal über alle Maßstäbe: Stufen, die kleiner als ein Bildpunkt sind, laufen in ihren Mittelwert
  float g = 0., a = .5, f = 1.7, fein = 0., fa = .5; vec2 nei = vec2( 0. );
  for ( int i = 0; i < 9; i++ ) {
    float w = smoothstep( .9, .2, px * f ), q = ra2( p * f + float( i ) * 17.3 ); fein += fa * mix( .5, q, w );
    if ( w > .01 ) { float e = .22 / f; nei += w * vec2( ra2( ( p + vec2( e, 0. ) ) * f + float( i ) * 17.3 ) - q, ra2( ( p + vec2( 0., e ) ) * f + float( i ) * 17.3 ) - q ); }
    fa *= .5; f *= 2.17;
  }
  fein = clamp( ( fein - .5 ) * 1.6 + .5, 0., 1. );
  float gras = grasDichte( p );
  vec3 erde = mix( vec3( .022, .014, .008 ), vec3( .13, .09, .055 ), fein );
  // Moos in den Mulden
  erde = mix( erde, mix( vec3( .02, .035, .006 ), vec3( .10, .14, .03 ), fein ), smoothstep( .5, .68, fbm( p * 1.9 + 31., 4 ) ) * ( .5 + .5 * uWald ) );
  float mu = uMulm.z > .01 ? mulm( p ) : 0.;
  // Humus: krümelig, dunkel, mit Moospolstern
  erde = mix( erde, mix( mix( vec3( .016, .009, .005 ), vec3( .10, .055, .03 ), fein ), mix( vec3( .025, .05, .008 ), vec3( .13, .20, .04 ), fein ), smoothstep( .42, .6, fbm( p * 3.1 + 7., 4 ) ) ), mu ); gras *= 1. - mu * .55;
  vec3 c = mix( erde, wiese( p, fein ) * ( .66 + .5 * fein ), gras );
  vec3 n = normalize( vN + vec3( -nei.x, 0., -nei.y ) * 1.5 );
  // Laubstreu: braune Streu vom Vorjahr, darüber das frische Falllaub in Herbstfarben
  float frisch = uFall1 * smoothstep( 1.5, .7, r / max( uKrone, .3 ) ), alt = uStreu * mix( .3, 1., uWald ) * ( .55 + .45 * fbm( p * .7 + 3., 3 ) ) * mix( smoothstep( 2.2, .6, r / max( uKrone, .6 ) ), 1., uWald );
  float menge = clamp( max( frisch, alt ), 0., 1. );
  if ( menge > .01 && r < 90. ) {
    float zeig = smoothstep( .06, .02, px ), ton = zu1( floor( p * 3. ) );
    vec4 b = zeig > .01 ? blatt( p / .062 ) : vec4( ton, 1., 0., .75 ), b2 = zeig > .01 ? blatt( p / .055 + 40. ) : b; if ( b.x > menge ) b = b2;
    float da = mix( menge * .75, step( b.x, menge ) * b.y, zeig );
    float jung = ( frisch > alt ? 1. : 0. ) * smoothstep( .88, .7, uSaison ), z = fract( b.x * 37. ); vec3 herbst = z < .4 ? uFalb[0] : z < .75 ? uFalb[1] : uFalb[2], braun = mix( vec3( .075, .042, .02 ), vec3( .24, .15, .075 ), z );
    herbst = mix( mix( ( uFalb[0] + uFalb[1] ) * .5, herbst, zeig ) * .8, braun, .25 ); braun = mix( vec3( .14, .085, .042 ), braun, zeig );
    c = mix( c, mix( braun, herbst, jung ) * mix( 1., b.w, zeig ), da * ( 1. - .45 * gras * ( 1. - jung ) ) ); n = normalize( n + vec3( b.z * .5, 0., 0. ) * da * zeig );
  }
  // Fernes Land: Wälder und Felder
  float fern = smoothstep( 90., 260., r );
  if ( fern > 0. ) {
    float w = smoothstep( .47, .53, fbm( p * .0052 + 2., 5 ) ); vec2 z = floor( p * .0045 + fbm( p * .002, 2 ) * 2. ); float fz = zu1( z );
    vec3 wa = mix( vec3( .018, .036, .012 ), vec3( .06, .09, .025 ), fbm( p * .09, 4 ) ); wa = mix( wa, mix( uFalb[0], uFalb[1], fbm( p * .05, 3 ) ) * .55, smoothstep( .54, .64, uSaison ) * ( 1. - smoothstep( .7, .76, uSaison ) ) ); wa = mix( wa, vec3( .065, .055, .045 ), smoothstep( .7, .77, uSaison ) + smoothstep( .05, .0, uSaison ) );
    vec3 fe = mix( wiese( p * .1, .5 ), fz < .3 ? mix( vec3( .10, .13, .03 ), vec3( .34, .26, .10 ), smoothstep( .2, .4, uSaison ) ) : fz < .45 ? vec3( .12, .085, .05 ) : wiese( p, .6 ), .8 );
    c = mix( c, mix( fe, wa, w ), fern ); n = normalize( mix( n, vN + vec3( ra2( p * .13 ) - .5, 0., ra2( p * .13 + 9. ) - .5 ) * w * .5, fern ) );
  }
  c *= 1. - uNass * .4;
  float sch = smoothstep( .0, .35, uSchnee * 1.35 - fein * .4 - .3 * smoothstep( .9, .5, r / max( uKrone, .5 ) ) ) * ( 1. - fern * .25 );
  c = mix( c, vec3( .80, .85, .92 ), sch ); n = normalize( mix( n, normalize( vN + vec3( -nei.x, 0., -nei.y ) * .25 ), sch ) );
  // Verdeckung am Stammfuß
  float ao = mix( .55 + .45 * fein, 1., sch );
  gl_FragColor = vec4( beleuchte( c, mix( .95, .4, uNass ), mix( .015, .05, uNass ), vec3( 0. ), ao, n, normalize( cameraPosition - vP ), vP, 3. ), 1. );
}`;

const GRAS_VS = /* glsl */ `
attribute vec4 aOrt; uniform float uRad, uInnen, uHalm, uBreit, uDa; varying vec3 vP, vN, vF; varying float vT, vZ;
${RAUSCHEN}
${WIND}
${LAND}
uniform vec2 uSchnittN; uniform float uSchnittD;
void main() {
  vec2 c = aOrt.xy * uRad; float r = length( c ), z = aOrt.z, h = aOrt.w, halm = position.z, d = grasDichte( c );
  float da = step( fract( z * 17. ), d ) * uDa * smoothstep( uInnen * .7, uInnen, r + z * uInnen * .3 ) * ( 1. - uSchnee * .75 ) * smoothstep( uRad, uRad * .8, r );
  if ( da < .03 || dot( c, uSchnittN ) > uSchnittD ) { gl_Position = vec4( 2., 2., 2., 1. ); return; }
  float w = z * 6.283 + halm * 2.4, l = uHalm * ( .45 + .9 * fract( h * 7. + halm * .37 ) ) * mix( .6, 1.25, fbm( c * .35 + 9., 2 ) ) * da * mix( 1., .62, smoothstep( .6, .8, uSaison ) ), t = position.y;
  vec2 dir = vec2( cos( w ), sin( w ) ), fuss = c + dir * uBreit * 4. * fract( halm * .618 + h );
  float neig = .25 + .75 * fract( z * 9. + halm * .29 ) + uSaison * .0;
  vec2 b = dir * neig * t * t * l * .75 + uWind.xy * uWind.z * ( .12 + .5 * boe( vec3( c.x, 0., c.y ) ) ) * t * t * l * .7;
  vec3 p = vec3( fuss.x + b.x, gelaende( c ) + l * t * ( 1. - .28 * neig * t ), fuss.y + b.y );
  p.xz += vec2( -dir.y, dir.x ) * position.x * uBreit * ( 1. - t * t );
  vP = p; vT = t; vZ = h; vN = normalize( vec3( dir.x * .5, 1., dir.y * .5 ) ); vF = wiese( c, .35 + .5 * t + .3 * ( h - .5 ) );
  gl_Position = projectionMatrix * viewMatrix * vec4( p, 1. );
}`;
const GRAS_FS = /* glsl */ `
varying vec3 vP, vN, vF; varying float vT, vZ; uniform float uBluete, uSchnee;
#define LAND
${LICHT}
void main() {
  vec3 c = vF * ( .4 + .85 * vT );
  // Einzelne Halme tragen Blüten
  float bl = step( .965, vZ ) * step( .72, vT ) * uBluete; c = mix( c, vZ > .985 ? vec3( .75, .74, .66 ) : vec3( .72, .55, .04 ), bl );
  c = mix( c, vec3( .8, .85, .92 ), uSchnee * smoothstep( .3, .9, vT ) );
  gl_FragColor = vec4( beleuchte( c, .6, .03, c * vec3( .9, 1., .5 ), .35 + .65 * vT, normalize( vN ), normalize( cameraPosition - vP ), vP, 3. ), 1. );
}`;

const STREU_VS = /* glsl */ `
attribute vec4 aOrt; uniform float uRad, uGross, uDa; varying vec3 vP, vN; varying vec2 vUv; varying float vZ, vFrisch;
${RAUSCHEN}
${LAND}
uniform vec2 uSchnittN; uniform float uSchnittD;
void main() {
  vec2 c = aOrt.xy * uRad; float r = length( c ), z = aOrt.z, h = aOrt.w;
  float frisch = uFall1 * smoothstep( 1.6, .7, r / max( uKrone, .3 ) ), alt = uStreu * mix( .35, .95, uWald );
  if ( z > max( frisch, alt ) * uDa || uSchnee > .6 || dot( c, uSchnittN ) > uSchnittD || r < uGross * .8 ) { gl_Position = vec4( 2., 2., 2., 1. ); return; }
  float w = fract( z * 57. ) * 6.283, k = ( h - .5 ) * 1.1, s = uGross * ( .7 + .5 * fract( h * 13. ) ); vec3 q = position; q.y -= .5;
  // Trocken rollt sich das Blatt ein
  q.z = q.z * 1.6 + ( q.y * q.y - .1 ) * .5 * ( h - .2 );
  vec3 n = normalize( normal + vec3( 0., -q.y * ( h - .2 ), 0. ) );
  mat3 kipp = mat3( 1., 0., 0., 0., cos( k ), sin( k ), 0., -sin( k ), cos( k ) ), dreh = mat3( cos( w ), 0., -sin( w ), 0., 1., 0., sin( w ), 0., cos( w ) );
  q = dreh * kipp * vec3( q.x, q.z, -q.y ); n = dreh * kipp * vec3( n.x, n.z, -n.y );
  vP = vec3( c.x, gelaende( c ) + s * ( .1 + .16 * h ), c.y ) + q * s; vN = n * sign( n.y ); vUv = uv; vZ = fract( z * 91. ); vFrisch = step( alt, frisch ) * step( z, frisch ) * smoothstep( .88, .7, uSaison );
  gl_Position = projectionMatrix * viewMatrix * vec4( vP, 1. );
}`;
const STREU_FS = /* glsl */ `
varying vec3 vP, vN; varying vec2 vUv; varying float vZ, vFrisch; uniform sampler2D uLaubA, uLaubB; uniform vec3 uFalb[3]; uniform float uNass, uNadel;
#define LAND
${LICHT}
void main() {
  vec4 A = texture2D( uLaubA, vUv ), B = texture2D( uLaubB, vUv ); if ( max( A.a, B.b ) < .5 ) discard;
  vec3 h = vZ < .4 ? uFalb[0] : vZ < .75 ? uFalb[1] : uFalb[2], b = mix( vec3( .06, .032, .016 ), vec3( .20, .12, .055 ), fract( vZ * 7. ) );
  vec3 c = mix( b, mix( h, b, .2 ), vFrisch * ( 1. - uNadel * .7 ) ) * ( .5 + A.b * .8 ) * ( 1. - uNass * .4 ), n = normalize( vN );
  gl_FragColor = vec4( beleuchte( c, .55 - uNass * .3, .04, c * .5, .8, n, normalize( cameraPosition - vP ), vP, 2.5 ), 1. );
}`;

const WALD_VS = /* glsl */ `
attribute vec4 aOrt; attribute float aNah; uniform float uWaldH, uSeite, uDichte, uFrei; uniform vec2 uBlick; uniform float uAbstand; varying vec2 vUv; varying float vZ, vWeg; varying vec3 vP;
${RAUSCHEN}
${LAND}
void main() {
  vec2 c = aOrt.xy; float r = length( c ), h = uWaldH * ( .8 + .4 * aOrt.w ), vorn = dot( c, uBlick );
  // Zwischen Kamera und Baum bleibt die Sicht frei
  vWeg = aNah > .5 ? smoothstep( .2, .24, vorn / max( r, .1 ) + .12 * ( aOrt.z - .5 ) ) : smoothstep( uAbstand * .9, uAbstand * .5, length( c - uBlick * uAbstand ) );
  if ( vWeg > .98 || ( aNah > .5 && ( aOrt.z > uDichte || r < uFrei ) ) ) { gl_Position = vec4( 2., 2., 2., 1. ); return; }
  vec2 z = normalize( cameraPosition.xz - c ); vec3 p = vec3( c.x, gelaende( c ) - h * .012, c.y ) + vec3( z.y, 0., -z.x ) * position.x * h * uSeite + vec3( 0., position.y * h, 0. );
  vP = p; vZ = aOrt.z; float sp = step( .5, fract( aOrt.z * 13. ) ), va = step( .5, fract( aOrt.z * 29. ) ); vUv = vec2( ( mix( uv.x, 1. - uv.x, sp ) + va ) * .5, uv.y );
  gl_Position = projectionMatrix * viewMatrix * vec4( p, 1. );
}`;
const WALD_FS = /* glsl */ `
varying vec2 vUv; varying float vZ, vWeg; varying vec3 vP; uniform sampler2D uTafel; uniform float uWaldAn;
${RAUSCHEN}
void main() {
  vec4 t = texture2D( uTafel, vUv ); float a = t.a * ( 1. + .3 * max( 0., log2( max( length( dFdx( vUv ) ), length( dFdy( vUv ) ) ) * 512. ) ) );
  if ( a < .3 + .4 * zu1( gl_FragCoord.xy ) * step( .05, vWeg ) + vWeg * .8 || uWaldAn < .5 ) discard;
  gl_FragColor = vec4( t.rgb / max( t.a, .05 ) * ( .72 + .5 * fract( vZ * 53. ) ), clamp( ( a - .3 ) / max( fwidth( a ), .05 ) + .5, 0., 1. ) );
}`;

const instanzen = (form: THREE.BufferGeometry, daten: Float32Array, n: number) => {
  const g = new THREE.InstancedBufferGeometry(); g.index = form.index; for (const k of Object.keys(form.attributes)) g.setAttribute(k, form.attributes[k]);
  g.setAttribute("aOrt", new THREE.InstancedBufferAttribute(daten, 4)); g.instanceCount = n;
  return g;
};

export class Umwelt {
  readonly gruppe = new THREE.Group();
  readonly erde = neueErde();
  private weg: { dispose(): void }[] = [];
  private gras: { netz: THREE.Mesh; rad: number; da: THREE.IUniform }[] = [];
  private streu: { netz: THREE.Mesh; rad: number; da: THREE.IUniform }[] = [];
  private streuU = { uLaubA: { value: null as THREE.Texture | null }, uLaubB: { value: null as THREE.Texture | null }, uGross: { value: .08 }, uNadel: { value: 0 } };
  readonly bluete = { value: 0 };
  // Nachbarbäume: Bilder des eigenen Baums, zwei Ansichten nebeneinander
  private tafel: THREE.WebGLRenderTarget; private tafelKam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 100); private tafelSzene = new THREE.Scene(); private stand = ["", ""]; private naechste = 0;
  readonly wald = { uTafel: { value: null as THREE.Texture | null }, uWaldH: { value: 26 }, uSeite: { value: .78 }, uDichte: { value: 0 }, uFrei: { value: 0 }, uBlick: { value: new THREE.Vector2(0, 1) }, uAbstand: { value: 40 }, uWaldAn: { value: 0 } };

  constructor(private u: Uniforms, guete: Guete) {
    const e = this.erde, r = wuerfel(77);
    // Boden: Ringe, deren Halbmesser wächst (innen Zentimeter, außen Kilometer)
    const pos: number[] = [0, 0, 0], idx: number[] = [], S = guete ? 128 : 72, R: number[] = [];
    for (let q = .02; q < 3400; q *= guete ? 1.13 : 1.2) R.push(q);
    R.forEach((q, i) => { for (let k = 0; k < S; k++) { const w = (k + i % 2 * .5) / S * 6.28319; pos.push(Math.cos(w) * q, 0, Math.sin(w) * q); const a = 1 + i * S + k, b = 1 + i * S + (k + 1) % S; if (!i) idx.push(0, b, a); else idx.push(a - S, b - S, a, b - S, b, a); } });
    const boden = new THREE.BufferGeometry(); boden.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); boden.setIndex(idx);
    this.dazu(boden, stoff(u, e, BODEN_VS, BODEN_FS, { side: THREE.DoubleSide }));

    // Gras: Büschel aus fünf Halmen
    const hp: number[] = [], hi: number[] = [];
    for (let k = 0; k < 5; k++) { const o = hp.length / 3; hp.push(-.5, 0, k, .5, 0, k, -.5, .5, k, .5, .5, k, 0, 1, k); hi.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4); }
    const halm = new THREE.BufferGeometry(); halm.setAttribute("position", new THREE.Float32BufferAttribute(hp, 3)); halm.setIndex(hi); this.weg.push(halm);
    const n = [2200, 7000, 12000][guete];
    [[.75, .02, .035, .0016], [2, .3, .07, .003], [5, 1, .13, .0052], [12, 2.8, .24, .010], [28, 7, .30, .021], [64, 17, .34, .045]].forEach(([rad, innen, hoch, breit]) => {
      const d = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) { const q = Math.sqrt(r()), w = r() * 6.28319; d.set([Math.cos(w) * q, Math.sin(w) * q, r(), r()], i * 4); }
      const da = { value: 1 }, m = stoff(u, { ...e, uRad: { value: rad }, uInnen: { value: innen }, uHalm: { value: hoch }, uBreit: { value: breit }, uDa: da, uBluete: this.bluete }, GRAS_VS, GRAS_FS, { side: THREE.DoubleSide });
      this.gras.push({ netz: this.dazu(instanzen(halm, d, n), m), rad, da });
    });

    // Laubstreu als echte Blätter
    const blatt = new THREE.PlaneGeometry(1, 1, 4, 6); blatt.translate(0, .5, 0); const bp = blatt.attributes.position;
    for (let i = 0; i < bp.count; i++) bp.setZ(i, Math.abs(bp.getX(i)) * .3); blatt.computeVertexNormals(); this.weg.push(blatt);
    ([[.9, 420], [4, 1500], [13, guete ? 5000 : 1500]] as const).forEach(([rad, anz]) => {
      const d = new Float32Array(anz * 4);
      for (let i = 0; i < anz; i++) { const q = Math.sqrt(r()), w = r() * 6.28319; d.set([Math.cos(w) * q, Math.sin(w) * q, r(), r()], i * 4); }
      const da = { value: 1 }; this.streu.push({ netz: this.dazu(instanzen(blatt, d, anz), stoff(u, { ...e, ...this.streuU, uRad: { value: rad }, uDa: da }, STREU_VS, STREU_FS, { side: THREE.DoubleSide })), rad, da });
    });

    // Wald: nahe Nachbarn im versetzten Raster, ferne Gruppen auf den Hügeln
    this.tafel = new THREE.WebGLRenderTarget(guete ? 1024 : 512, guete ? 640 : 320, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.wald.uTafel.value = this.tafel.texture;
    const orte: number[] = [], nah: number[] = [];
    for (let z = -8; z <= 8; z++) for (let x = -8; x <= 8; x++) { const px = (x + (z & 1) * .5 + (r() - .5) * .55) * 8.6, pz = (z * .87 + (r() - .5) * .5) * 8.6, d = Math.hypot(px, pz); if (d > 7 && d < 72) { orte.push(px, pz, r(), r()); nah.push(1); } }
    for (let i = 0; i < (guete ? 900 : 350); i++) { const g = Math.floor(r() * 46), w = g * 2.399 + (r() - .5) * .16, d = 130 + (g * 61 % 46) / 46 * 620 + r() * 60; orte.push(Math.cos(w) * d, Math.sin(w) * d, r(), r()); nah.push(0); }
    const karte = new THREE.PlaneGeometry(1, 1); karte.translate(0, .5, 0); this.weg.push(karte);
    const wg = instanzen(karte, Float32Array.from(orte), nah.length); wg.setAttribute("aNah", new THREE.InstancedBufferAttribute(Float32Array.from(nah), 1));
    this.dazu(wg, stoff(u, { ...e, ...this.wald }, WALD_VS, WALD_FS, { side: THREE.DoubleSide, alphaToCoverage: true }));
    this.weg.push(this.tafel);
  }

  private dazu(g: THREE.BufferGeometry, m: THREE.Material) { const n = new THREE.Mesh(g, m); n.frustumCulled = false; this.gruppe.add(n); this.weg.push(g, m); return n; }

  /** Zur neuen Baumart passend: Blattbilder, Herbstfarben */
  art(b: Baum3D, falb: string[], blattmass: number) {
    this.streuU.uLaubA.value = b.bilder.blatt[0]; this.streuU.uLaubB.value = b.bilder.blatt[1]; this.streuU.uGross.value = blattmass; this.streuU.uNadel.value = b.art === "fichte" || b.art === "waldkiefer" ? 1 : 0;
    falb.forEach((f, i) => this.erde.uFalb.value[i].set(f)); this.stand = ["", ""];
  }

  /** Schichten passend zum Ausschnitt (Bildhöhe in m) ein- und ausblenden */
  sicht(s: number) {
    const da = (rad: number, von: number, bis: number) => Math.max(0, Math.min(1, (s / rad - von * .7) / (von * .3), (bis - s / rad) / (bis * .4)));
    for (const g of this.gras) { g.da.value = da(g.rad, .06, 9); g.netz.visible = g.da.value > .02; }
    for (const g of this.streu) { g.da.value = da(g.rad, .04, 5); g.netz.visible = g.da.value > .02; }
  }

  /** Ein Bild des eigenen Baums als Nachbar aufnehmen; je Aufruf höchstens eines */
  /** Beim nächsten Mal neu aufnehmen, auch wenn sich nichts geändert hat */
  vergiss() { this.stand = ["", ""]; }
  nachbarn(r: THREE.WebGLRenderer, b: Baum3D, winkel: number, schattenwurf: (hoehe: number) => void) {
    const u = this.u, w = this.wald, v = this.naechste;
    const s = [winkel.toFixed(1), u.uSaison.value.toFixed(2), u.uSonne.value.y.toFixed(1), u.uSonne.value.x.toFixed(1), u.uSchnee.value.toFixed(1), u.uSonnenfarbe.value.g.toFixed(1)].join();
    this.naechste = 1 - v;
    if (this.stand[v] === s) return;
    this.stand[v] = s; w.uWaldAn.value = 1;
    const alt = { g: u.uG.value, h: u.uHoehe.value, st: u.uStammR.value, f: u.uFraktal.value, t: u.uTot.value, br: u.uBruch.value, wi: u.uWind.value.z, fall: u.uFall.value.clone(), so: u.uSonne.value.clone(), ka: b.eigen.uAnteil.value, sn: u.uSchnittD.value, vis: b.wurzelnetz.visible, z: b.gruppe.visible };
    const H = b.krone.ort.reduce((m, y, i) => i % 3 === 1 ? Math.max(m, y) : m, 0) * .82, dreh = v * 2.3, W = this.tafel.width / 2, Hp = this.tafel.height, seite = W / Hp;
    u.uG.value = .82; u.uHoehe.value = H; u.uStammR.value = b.durchmesser * .4; u.uFraktal.value = 0; u.uTot.value = 0; u.uBruch.value = 1e4; u.uWind.value.z = 0; u.uFall.value.identity(); u.uSchnittD.value = 1e4; b.eigen.uAnteil.value = 1; b.wurzelnetz.visible = false; b.gruppe.visible = true;
    u.uSonne.value.applyAxisAngle(this.hoch, -dreh); schattenwurf(H);
    const k = this.tafelKam, a = winkel - dreh, hh = H * 1.04; w.uSeite.value = seite; this.wald.uWaldH.value = H * 1.02;
    k.left = -hh * seite / 2; k.right = hh * seite / 2; k.top = hh; k.bottom = 0; k.near = 1; k.far = H * 6; k.position.set(Math.sin(a) * H * 3, 0, Math.cos(a) * H * 3); k.lookAt(0, 0, 0); k.updateProjectionMatrix(); k.updateMatrixWorld();
    const eltern = b.gruppe.parent; this.tafelSzene.add(b.gruppe);
    const ziel = r.getRenderTarget(), cc = r.getClearColor(this.farbe), ca = r.getClearAlpha(), auto = r.autoClear;
    r.setClearColor(0, 0); r.autoClear = false; this.tafel.viewport.set(v * W, 0, W, Hp); this.tafel.scissor.set(v * W, 0, W, Hp); this.tafel.scissorTest = true;
    r.setRenderTarget(this.tafel); r.clear(); r.render(this.tafelSzene, k); r.setRenderTarget(ziel); r.setClearColor(cc, ca); r.autoClear = auto;
    eltern?.add(b.gruppe);
    u.uG.value = alt.g; u.uHoehe.value = alt.h; u.uStammR.value = alt.st; u.uFraktal.value = alt.f; u.uTot.value = alt.t; u.uBruch.value = alt.br; u.uWind.value.z = alt.wi; u.uFall.value.copy(alt.fall); u.uSonne.value.copy(alt.so); b.eigen.uAnteil.value = alt.ka; u.uSchnittD.value = alt.sn; b.wurzelnetz.visible = alt.vis; b.gruppe.visible = alt.z;
  }
  private hoch = new THREE.Vector3(0, 1, 0); private farbe = new THREE.Color();

  entsorge() { for (const w of this.weg) w.dispose(); }
}
