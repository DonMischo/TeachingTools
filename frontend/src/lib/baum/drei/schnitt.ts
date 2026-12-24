/**
 * Bodenprofil: Eine Wand steht dicht vor dem Stamm quer zum Blick. Davor ist der Boden weggenommen, die Wurzeln
 * liegen wie ausgegraben auf der Wand (Schichten nach der Bodenkunde: Humusauflage, Ober-, Unterboden, Ausgangsgestein).
 */
import * as THREE from "three";
import { KNOTEN, LICHT, RAUSCHEN, stoff, type Uniforms } from "./kit";
import type { Baum3D } from "./baum3d";
import { wuerfel } from "./wuchs";

/** Untergrenze je Schicht in m */
export const SCHICHTEN: [string, number, string][] = [["Humusauflage", .06, "abgefallenes Laub, Pilze, Asseln"], ["Oberboden", .35, "dunkel durch Humus, voller Leben"], ["Unterboden", 1.2, "heller, Wasser und Mineralstoffe"], ["Ausgangsgestein", 9, "verwittert langsam zu neuem Boden"]];

const WAND_VS = `varying vec3 vP; varying vec2 vB; uniform vec2 uSchnittN; uniform float uSchnittD, uSicht;
void main() { vec2 q = vec2( uSchnittN.y, -uSchnittN.x ); vB = vec2( position.x * uSicht * 6., position.y * ( uSicht * 2. + 1. ) ); vP = vec3( uSchnittN.x * uSchnittD + q.x * vB.x, vB.y, uSchnittN.y * uSchnittD + q.y * vB.x ); gl_Position = projectionMatrix * viewMatrix * vec4( vP, 1. ); }`;
const WAND_FS = /* glsl */ `
varying vec3 vP; varying vec2 vB; uniform float uNass, uTrocken, uSicht;
${RAUSCHEN}
${LICHT}
void main() {
  vec2 p = vB; float t = -p.y, px = max( length( dFdx( p ) ), length( dFdy( p ) ) ) + 1e-6, fein = 0., a = .5, f = 2.3; vec2 nei = vec2( 0. );
  // Relief nur aus Zellen, die deutlich kleiner sind als der Bildausschnitt, und jede Oktave gedreht:
  // Sonst kippen im Streiflicht ganze Flächen ins Helle oder Dunkle und zeigen das Gitter des Rauschens
  mat2 R = mat2( 1. );
  for ( int i = 0; i < 10; i++ ) { vec2 g = R * p * f + float( i ) * 13.7; float w = smoothstep( .9, .2, px * f ), q = ra2( g ); fein += a * mix( .5, q, w );
    w *= smoothstep( 4., 14., uSicht * f ); if ( w > .01 ) nei += w * vec2( ra2( g + R[0] * .25 ) - q, ra2( g + R[1] * .25 ) - q ); a *= .5; f *= 2.1; R = mat2( .8, .6, -.6, .8 ) * R; }
  fein = clamp( ( fein - .5 ) * 1.7 + .5, 0., 1. );
  float w1 = ( fbm( vec2( p.x * 2.2, 3. ), 5 ) - .5 ), w2 = ( fbm( vec2( p.x * .9, 8. ), 5 ) - .5 ) + ( fein - .5 ) * .12;
  float o = smoothstep( .05, .068, t + w1 * .025 ), b = smoothstep( .29, .41, t + w2 * .16 ), c = smoothstep( 1.02, 1.36, t + w2 * .5 );
  // Humusauflage: flache Lagen aus Blattresten
  float lage = fbm( vec2( p.x * 26. + ( fein - .5 ) * 1.2, p.y * 210. + ( fein - .5 ) * 3. ), 5 ); vec3 co = mix( vec3( .022, .012, .007 ), vec3( .16, .085, .038 ), smoothstep( .35, .65, lage * .7 + fein * .3 ) ) * mix( 2., 1., smoothstep( .1, 1., uSicht ) );
  vec3 ca = mix( vec3( .034, .021, .012 ), vec3( .105, .068, .040 ), fein ), cb = mix( vec3( .115, .064, .029 ), vec3( .245, .150, .074 ), fein ), cc = mix( vec3( .15, .115, .072 ), vec3( .32, .265, .185 ), fein );
  vec3 k = mix( co, ca, o ); k = mix( k, cb, b ); k = mix( k, cc, c );
  // Steine: nach unten mehr und größer
  for ( int s = 0; s < 2; s++ ) {
    float g = s == 0 ? .055 : .24; vec2 q = p / g + float( s ) * 17.; q += ( vec2( fbm( q * 1.3, 3 ), fbm( q * 1.3 + 9., 3 ) ) - .5 ) * .5; vec2 i = floor( q ), h = zu2( i ), d = fract( q ) - .5 - ( h - .5 ) * .35; vec2 zr = min( fract( q ), 1. - fract( q ) );
    // rand: Stein und Schatten laufen vor der Zellgrenze aus, sonst schnitte sie eine gerade Kante hinein
    float r = .16 + .24 * zu1( i + 4. ), l = length( d * vec2( .8, 1.15 ) ), rand = smoothstep( 0., .07, min( zr.x, zr.y ) ) * smoothstep( .07, .1, t );
    float da = step( zu1( i + 11. ), ( s == 0 ? .05 + .12 * b : .0 ) + .5 * c ) * smoothstep( r, r - .05, l ) * rand;
    if ( da > 0. ) { vec3 st = mix( vec3( .13, .115, .10 ), vec3( .30, .26, .21 ), h.x ) * ( .75 + .5 * fein ); k = mix( k, st, da ); nei = mix( nei, -d * ( l / r ) * 2.2, da ); }
    k *= 1. - .45 * smoothstep( r + .1, r, l ) * step( zu1( i + 11. ), .05 + .12 * b + .5 * c ) * ( 1. - da ) * rand;
  }
  // Regenwurmgänge im Oberboden
  float gang = abs( fbm( vec2( p.x * 9., p.y * 3.4 ) + 40., 3 ) - .47 ); k *= 1. - .6 * smoothstep( .012, .004, gang ) * o * ( 1. - c ) * smoothstep( 1.2, .5, t );
  float feucht = clamp( uNass * .5 + .25 * b - uTrocken * .3, 0., .6 ); k *= 1. - feucht * .55;
  vec3 n = normalize( vec3( uSchnittN.x, 0., uSchnittN.y ) + vec3( uSchnittN.y, 0., -uSchnittN.x ) * -nei.x * 1.05 + vec3( 0., -nei.y * 1.05 + .1, 0. ) ), v = normalize( cameraPosition - vP );
  float ao = ( .45 + .55 * fein ) * mix( .45, 1., smoothstep( 0., .02 + uSicht * .012, t ) );
  vec3 aus = beleuchte( k, .9, .015, vec3( 0. ), ao, n, v, vP, 3. ) + k * ( umgebung( vec3( 0., 1., 0. ) ) * .8 + uSonnenfarbe * .1 ) * ao * ( 1. + 1.5 * smoothstep( 1.6, .2, uSicht ) );
  gl_FragColor = vec4( aus, 1. );
}`;

// Pilzfäden: dünne Linien von den Wurzelenden in den Boden, durch die Lichtpunkte laufen
const FADEN_VS = /* glsl */ `
attribute float aKnoten, aWeg; attribute vec3 aVer; uniform vec2 uSchnittN; uniform float uSchnittD, uZeit; varying float vWeg, vDa;
${KNOTEN}
void main() {
  int i = int( aKnoten + .5 ); vec4 a = K( i, 0 ), b = K( i, 1 ); vDa = step( a.w, uG ) * step( uG, b.z ); vWeg = aWeg; if ( vDa < .5 ) { gl_Position = vec4( 2., 2., 2., 1. ); return; }
  vec3 p = ortVon( a, b ); vec2 q = vec2( uSchnittN.y, -uSchnittN.x ); p.xz = uSchnittN * ( uSchnittD + .004 ) + q * ( dot( p.xz, q ) + aVer.x ); p.y = min( p.y + aVer.y, -.004 );
  gl_Position = projectionMatrix * viewMatrix * vec4( p, 1. );
}`;
const FADEN_FS = `varying float vWeg, vDa; uniform float uZeit; void main() { float q = fract( vWeg * .7 - uZeit * .22 ); vec3 c = mix( vec3( .55, .5, .42 ), vec3( 1.5, 1.2, .55 ), smoothstep( .9, 1., q ) ); gl_FragColor = vec4( c, 1. ); }`;

export class Schnitt {
  readonly gruppe = new THREE.Group();
  readonly faeden: THREE.LineSegments;
  private weg: { dispose(): void }[] = [];
  constructor(u: Uniforms, b: Baum3D, seed: number) {
    const g = new THREE.PlaneGeometry(1, 1, 1, 1); g.translate(0, -.5, 0);
    const m = stoff(u, {}, WAND_VS, WAND_FS, { side: THREE.DoubleSide, defines: { WAND: "" } }), w = new THREE.Mesh(g, m); w.frustumCulled = false; this.gruppe.add(w); this.weg.push(g, m);
    // Fadennetz: verzweigte Zufallswege ab jeder Feinwurzel
    const r = wuerfel(seed + 17), W = b.wurzeln, kn: number[] = [], ver: number[] = [], weg: number[] = [], enden: number[] = [];
    for (let i = 1; i < W.n; i++) if (W.kinder[i].length === 0 || r() < .12) enden.push(i);
    const lauf = (i: number, x: number, y: number, w0: number, l: number, s: number, tiefe: number, gross: number) => {
      let a = w0;
      for (let k = 0; k < l; k++) { a += (r() - .5) * .9; const nx = x + Math.cos(a) * gross, ny = y + Math.sin(a) * gross; kn.push(i, i); ver.push(x, y, 0, nx, ny, 0); weg.push(s + k * .13, s + k * .13 + .13); x = nx; y = ny; if (tiefe < 2 && r() < .2) lauf(i, x, y, a + (r() < .5 ? -1 : 1) * .9, l - k, s + k * .13, tiefe + 1, gross * .85); }
    };
    const jede = Math.max(1, Math.floor(enden.length / 420));
    enden.forEach((i, k) => { if (k % jede) return; const gross = Math.max(.0025, Math.min(.035, W.geburt[i] * 1.4)); for (let j = 0; j < 2; j++) lauf(i, 0, 0, r() * 6.283, 9, r() * 3, 0, gross); });
    const fg = new THREE.BufferGeometry(); fg.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(kn.length * 3), 3)); fg.setAttribute("aKnoten", new THREE.Float32BufferAttribute(kn, 1)); fg.setAttribute("aVer", new THREE.Float32BufferAttribute(ver, 3)); fg.setAttribute("aWeg", new THREE.Float32BufferAttribute(weg, 1));
    const fm = stoff(u, { uKnoten: { value: b.knotenWurzel } }, FADEN_VS, FADEN_FS); this.faeden = new THREE.LineSegments(fg, fm); this.faeden.frustumCulled = false; this.gruppe.add(this.faeden); this.weg.push(fg, fm);
    this.gruppe.visible = false;
  }
  entsorge() { for (const w of this.weg) w.dispose(); }
}
