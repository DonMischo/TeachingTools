/**
 * Die Stoffe des Wilson-Blocks: Landschaft, Meer, Wolken, Schnittflächen mit allen Gesteinsschichten, abtauchende Platte.
 * Was wo liegt, kommt aus dem geprüften Modell (Querschnitt als Textur); hier wird nur gemalt.
 */
import * as THREE from "three";
import { LICHT, stoff, type Guete, type Uniforms } from "@/lib/blockbild/kit";
import { BODEN, BREIT, MASSE_GLSL, TIEF } from "./masse";
import { PROFIL, RELIEF, type Relief } from "./relief";

export const neueWerte = () => ({
  uT: { value: 0 }, /** Kante A, Kante B, Rücken, Vulkanbogen (km; −1e5 = gibt es nicht) */ uOrt: { value: new THREE.Vector4() },
  uRiftG: { value: 0 }, uFalten: { value: 0 }, uNaht: { value: 0 }, uMagnet: { value: 1 }, uTrocken: { value: 0 }, /** Tiefe des Plume-Kopfs (km), Stärke */ uPlume: { value: new THREE.Vector2(700, 0) }, uBogenAn: { value: 0 },
  uPol: { value: null as THREE.Texture | null }, uMantel: { value: null as THREE.Texture | null }, uWolkig: { value: 1 },
});
export type Werte = ReturnType<typeof neueWerte>;

const WERTE = /* glsl */ `uniform float uT, uRiftG, uFalten, uNaht, uMagnet, uTrocken, uBogenAn, uWolkig; uniform vec4 uOrt; uniform vec2 uPlume; uniform sampler2D uPol, uMantel;
// Wolkendecke über einem Ort, 0…1
float wolke( vec2 p ) { float a = texture2D( uRausch, p * .052 + uZeit * vec2( .0011, .0003 ) ).r, b = texture2D( uRausch, p * .17 - uZeit * vec2( .0006, .0012 ) ).r; return smoothstep( .57, .80, a * .72 + b * .36 ) * uWolkig; }
`;

const LAND_VS = /* glsl */ `
varying vec2 vUv; varying vec3 vP;
${MASSE_GLSL}
${RELIEF}
void main() { vUv = uv; vP = vec3( ( uv.x - .5 ) * ( X1 - X0 ) / KM, hoch( -hoeheKm( uv ) ), -uv.y * TIEF ); gl_Position = projectionMatrix * viewMatrix * vec4( vP, 1. ); }`;

const LAND_FS = /* glsl */ `
varying vec2 vUv; varying vec3 vP;
${LICHT}
${MASSE_GLSL}
${RELIEF}
${WERTE}
void main() {
  vec2 q = zuRel( vUv ); vec4 a = texture2D( uRelA, q ), b = texture2D( uRelB, q ), c = texture2D( uRelC, q );
  float h = b.x, land = b.y, alter = b.z, z = vUv.y * TIEF * KM; vec2 m = vec2( c.x * 1000., z );
  vec4 r1 = texture2D( uRausch, m / 900. ), r2 = texture2D( uRausch, m / 210. + .3 ), r3 = texture2D( uRausch, m / 3800. + .6 );
  vec3 n = normalize( vec3( a.x + ( r2.r - .5 ) * .35, sqrt( max( 0., 1. - a.x * a.x - a.y * a.y ) ), a.y + ( r2.g - .5 ) * .3 ) ), v = normalize( cameraPosition - vP );
  float steil = 1. - sqrt( max( 0., 1. - a.x * a.x - a.y * a.y ) ), nass = smoothstep( .02, -.04, h );
  // Land: Trockenheit entscheidet zwischen Wald, Steppe und Wüste, Höhe und Hang über Fels und Schnee
  float dürre = clamp( ( r3.r - .5 ) * 2.6 + .28 + uTrocken * .75 + ( r1.r - .5 ) * .9, 0., 1. );
  vec3 wald = mix( vec3( .030, .066, .022 ), vec3( .070, .105, .034 ), r2.r ), steppe = mix( vec3( .20, .19, .075 ), vec3( .30, .245, .11 ), r2.g ), wueste = mix( vec3( .44, .27, .13 ), vec3( .56, .40, .22 ), r1.g );
  vec3 f = mix( mix( wald, steppe, smoothstep( .28, .52, dürre ) ), wueste, smoothstep( .6, .86, dürre ) );
  vec3 fels = mix( vec3( .135, .115, .10 ), vec3( .27, .235, .20 ), r2.g ) * ( .8 + .4 * r1.r ); fels = mix( fels, vec3( .085, .068, .062 ) * ( .7 + .8 * r2.r ), c.w );
  f = mix( f, fels, clamp( smoothstep( .10, .34, steil + ( r2.r - .5 ) * .16 ) + smoothstep( 2.3, 3.9, h + ( r2.r - .5 ) * 1.6 ) + smoothstep( .25, .7, c.w + ( r2.r - .5 ) * .4 ), 0., 1. ) );
  f = mix( f, mix( vec3( .50, .43, .29 ), f, smoothstep( .03, .17, h + ( r2.r - .5 ) * .06 ) ), 1. - nass );
  float schnee = smoothstep( 3.2, 4.2, h + ( r2.r - .5 ) * 1.5 - steil * 2.6 ); f = mix( f, vec3( .84, .88, .94 ), schnee );
  // Meeresboden: junger Basalt schwarz, mit dem Alter deckt ihn Schlamm zu; am Schelf Sand
  float fuss = land; vec3 grund = mix( vec3( .055, .058, .064 ), vec3( .30, .275, .22 ), smoothstep( 4., 110., alter ) * .85 ) * ( .7 + .6 * r2.r );
  float pol = texture2D( uPol, vec2( ( uT - alter ) / 560., .5 ) ).r; grund = mix( grund, mix( vec3( .035, .04, .055 ), vec3( .74, .77, .82 ), smoothstep( .35, .65, pol ) ), uMagnet * .82 * ( 1. - fuss ) * step( .01, alter ) );
  grund = mix( grund, mix( vec3( .46, .40, .28 ), vec3( .15, .13, .11 ), smoothstep( .15, 2.6, -h ) ) * ( .75 + .5 * r2.r ), fuss ); f = mix( f, grund, nass );
  // Frischer Vulkanfels um die Glut
  float schatten = a.z * ( 1. - .75 * wolke( vP.xz + uSonne.xz / uSonne.y * ( 1.75 - vP.y ) ) );
  vec3 o = beleuchte( f, mix( .82, .5, schnee ), .03 + .03 * schnee, schatten, a.w, n, v );
  o += glut( b.w * ( .75 + .35 * sin( uZeit * 1.3 + m.y * .05 ) * r2.r ) ) * b.w * 1.4;
  gl_FragColor = vec4( o, 1. );
}`.replaceAll("dürre", "duerre");

const MEER_VS = /* glsl */ `varying vec2 vUv; varying vec3 vP; void main() { vUv = uv; vP = position; gl_Position = projectionMatrix * viewMatrix * vec4( vP, 1. ); }`;
const MEER_FS = /* glsl */ `
varying vec2 vUv; varying vec3 vP;
${LICHT}
${MASSE_GLSL}
${RELIEF}
${WERTE}
void main() {
  vec2 q = zuRel( vUv ); vec4 b = texture2D( uRelB, q ); float t = -b.x; if ( t <= 0. ) discard;
  vec2 p = vP.xz; vec3 v = normalize( cameraPosition - vP );
  vec2 w = texture2D( uRausch, p * .9 + uZeit * vec2( .010, .006 ) ).rg + texture2D( uRausch, p * 2.1 - uZeit * vec2( .013, -.009 ) ).gr - 1.;
  vec3 n = normalize( vec3( w.x * .10, 1., w.y * .10 ) );
  // Flach türkis, tief dunkelblau; mit Magnetstreifen wird das Wasser durchsichtiger
  float tief = 1. - exp( -t * .75 ); vec3 farbe = mix( vec3( .06, .34, .36 ), mix( vec3( .012, .085, .19 ), vec3( .006, .030, .085 ), smoothstep( 1.5, 6., t ) ), tief );
  float fres = .02 + .98 * pow( 1. - max( dot( n, v ), 0. ), 5. ), s = 1. - .7 * wolke( p + uSonne.xz / uSonne.y * 1.75 );
  vec3 c = farbe * ( uSonnenfarbe * max( uSonne.y, 0. ) * s * .62 + umgebung( n ) * .9 ); vec3 hv = normalize( uSonne + v );
  float dicht = mix( 1. - exp( -t * 1.5 ), .60 * ( 1. - exp( -t * 1.1 ) ), uMagnet * .85 );
  // Spülsaum
  float saum = smoothstep( .09, .0, t + ( texture2D( uRausch, p * 1.7 + uZeit * .01 ).r - .5 ) * .05 ) * .5; c = mix( c, vec3( .8, .86, .88 ) * ( uSonnenfarbe * .3 * s + umgebung( n ) * .6 ), saum ); dicht = max( dicht, saum );
  vec3 spiegel = textureLod( uUmgebung, zuKarte( reflect( -v, n ) ), 0. ).rgb * fres * .8 + uSonnenfarbe * s * ( pow( max( dot( n, hv ), 0. ), 260. ) * 1.6 + pow( max( dot( n, hv ), 0. ), 40. ) * .05 );
  dicht = clamp( dicht + fres * .5, 0., 1. ); gl_FragColor = vec4( c * dicht + spiegel, dicht );
}`;

const WOLKEN_FS = /* glsl */ `
varying vec2 vUv; varying vec3 vP;
${LICHT}
${WERTE}
void main() {
  float d = wolke( vP.xz ); vec2 r = min( vUv, 1. - vUv ); d *= smoothstep( 0., .05, r.x ) * smoothstep( 0., .16, r.y ); if ( d < .01 ) discard;
  float zur = wolke( vP.xz + normalize( uSonne.xz ) * .16 ); vec3 c = vec3( .9 ) * ( uSonnenfarbe * ( .16 + .22 * clamp( 1. + ( d - zur ) * 1.6, 0., 1.6 ) ) + umgebung( vec3( 0., 1., 0. ) ) * .8 );
  gl_FragColor = vec4( c, 1. ) * d * .8;
}`;

/** Schnittflächen: Vorderseite (aSeite 0) und die beiden Enden (±1). aOben 1 = Geländekante, 0 = Unterkante */
const WAND_VS = /* glsl */ `
attribute float aS, aOben, aSeite; varying vec3 vP; varying float vX, vOben, vSeite, vQuer;
${MASSE_GLSL}
${RELIEF}
void main() {
  vec2 uv = aSeite == 0. ? vec2( aS, 0. ) : vec2( aSeite > 0. ? 1. : 0., aS ); float h = hoeheKm( uv ); vOben = -h; vSeite = aSeite; vX = mix( X0, X1, uv.x ); vQuer = aSeite == 0. ? vX : aS * TIEF * KM;
  float y = mix( BODEN, max( hoch( -h ), 0. ), aOben ); vP = vec3( vX / KM, y, -uv.y * TIEF ); gl_Position = projectionMatrix * viewMatrix * vec4( vP, 1. );
}`;
const GESTEIN = /* glsl */ `
vec3 mantelfarbe( float t ) { return mix( mix( vec3( .060, .017, .012 ), vec3( .32, .060, .020 ), smoothstep( .05, .5, t ) ), mix( vec3( .82, .21, .032 ), vec3( 1.9, .72, .12 ), smoothstep( .78, 1.05, t ) ), smoothstep( .42, .85, t ) ); }
float strich( float d, float breit ) { return smoothstep( breit, breit * .35, abs( d ) ); }
`;
const WAND_FS = /* glsl */ `
varying vec3 vP; varying float vX, vOben, vSeite, vQuer;
${LICHT}
${MASSE_GLSL}
${PROFIL}
${WERTE}
${GESTEIN}
// Magma: zähe Blasen, die aufsteigen
float blasen( vec2 p, float s ) { return texture2D( uRausch, vec2( p.x, p.y - uZeit * .035 * s ) ).r; }
void main() {
  float z = tiefeBei( vP.y ), px = fwidth( vP.y ), x = vX; vec4 a = profil( x, 0 ), b = profilNah( x, 1 ), bw = profil( x, 1 ); vec2 q = vec2( vQuer / KM, vP.y );
  vec3 n = vSeite == 0. ? vec3( 0., 0., 1. ) : vec3( vSeite, 0., 0. ), v = normalize( cameraPosition - vP ), c = vec3( 0. ), glueh = vec3( 0. );
  vec4 r1 = texture2D( uRausch, q * .34 ), r2 = texture2D( uRausch, q * 1.3 + .4 ), r3 = texture2D( uRausch, q * 4.1 + .2 );
  float oben = vOben, yo = hoch( oben ), sed = a.y, yk = hoch( a.z ), yl = hoch( a.w ), ys = hoch( oben + sed ), rau = .85, streng = 1.;
  bool meer = b.x > .5;
  if ( z < oben ) {
    // Wassersäule
    float t = clamp( z / 6., 0., 1. ); c = mix( vec3( .030, .20, .27 ), vec3( .008, .05, .12 ), sqrt( t ) ); float strahl = texture2D( uRausch, vec2( q.x * .7 + vP.y * .25 + uZeit * .006, .3 ) ).r;
    c *= .8 + .7 * strahl * ( 1. - t ); c += vec3( .25, .42, .45 ) * strich( vP.y, px * 2.2 ); glueh = c * .16; rau = .25;
  } else {
    if ( vP.y > ys && sed > .04 ) {
      // Sediment: Lage auf Lage
      float l = ( z - oben ) * 5.5 + r1.r * 1.4; c = mix( vec3( .50, .38, .20 ), vec3( .68, .56, .35 ), smoothstep( .3, .7, texture2D( uRausch, vec2( .1, l * .19 ) ).r ) ) * ( .82 + .3 * r3.a );
    } else if ( vP.y > yk && !meer ) {
      // Kontinentale Kruste: oben heller Granit und Gneis, unten dunkler; bei der Kollision in Falten gelegt
      float d = ( ys - vP.y ) / max( ys - yk, .01 ), falt = uFalten * exp( -pow( ( x - 120. ) / 430., 2. ) );
      float w = sin( x / 44. + r1.r * 3. ) * 1.25 + sin( x / 19. + d * 3. ) * .45, lage = d * 8.5 + ( r1.r - .5 ) * 1.6 + falt * w * smoothstep( 1., .15, d );
      float band = smoothstep( .3, .7, texture2D( uRausch, vec2( .37 + ( r2.r - .5 ) * .03, lage * .31 ) ).r ), unten = smoothstep( .47, .53, d + ( r1.r - .5 ) * .08 );
      c = mix( mix( vec3( .33, .155, .098 ), vec3( .50, .30, .205 ), band ), mix( vec3( .125, .080, .072 ), vec3( .215, .145, .125 ), band ), unten ) * ( .84 + .22 * r3.r + .18 * ( r3.a - .5 ) );
      c *= 1. - .5 * strich( fract( lage ) - .5, .055 ) * mix( .35, .9, falt );
      // Überschiebungen im Gebirge, Abschiebungen im Graben, Naht der alten Kontinente
      if ( vSeite == 0. ) {
        for ( int i = 0; i < 4; i++ ) { float o = float( i ) * 95. - 60., k = x - o - ( z - oben ) * ( i < 2 ? 3.4 : -3.4 ); c *= 1. - .62 * uFalten * strich( k, 7. ) * smoothstep( .85, .5, d ) * step( .2, uFalten ); }
        for ( int i = 0; i < 4; i++ ) { float o = i == 0 ? -260. : i == 1 ? -140. : i == 2 ? 140. : 260., k = x - o * ( 1. - .2 * ( z - oben ) / 14. ); c *= 1. - .75 * uRiftG * strich( k, 6. ) * smoothstep( 16., 10., z - oben ); }
        float s = x - mix( -15., 40., d ); c = mix( c, vec3( .035, .15, .085 ) * ( .6 + .9 * r3.r ), uNaht * strich( s + ( r1.r - .5 ) * 60. + ( r2.r - .5 ) * 14., 17. ) );
      }
    } else if ( vP.y > yk ) {
      // Ozeanische Kruste: Kissenlava, Gangschar, Gabbro; oben die Magnetstreifen
      float d = ( ys - vP.y ) / max( ys - yk, .01 ); float gang = texture2D( uRausch, vec2( ( x - uOrt.x ) * .021, .1 ) ).r;
      c = mix( vec3( .060, .078, .078 ) * ( .6 + texture2D( uRausch, vec2( q.x * 7., q.y * 9. ) ).b * 1.1 ), vec3( .085, .115, .11 ) * ( .65 + .8 * gang ), smoothstep( .2, .3, d ) ); c = mix( c, vec3( .125, .145, .135 ) * ( .7 + .6 * r3.r ), smoothstep( .6, .7, d ) );
      float pol = texture2D( uPol, vec2( ( uT - bw.y ) / 560., .5 ) ).r; c = mix( c, mix( vec3( .03, .035, .05 ), vec3( .74, .77, .82 ), smoothstep( .4, .6, pol ) ) * ( .85 + .25 * r3.r ), uMagnet * step( d, .42 ) * step( .4, bw.y ) );
    } else if ( vP.y > yl ) {
      // Lithosphärischer Mantel: zäh und kalt, olivgrün
      float d = ( yk - vP.y ) / max( yk - yl, .01 ); c = mix( vec3( .070, .082, .046 ), vec3( .115, .080, .040 ), d ) * ( .70 + .5 * r1.r + .35 * r3.r ); c += vec3( .05, .075, .02 ) * smoothstep( .55, .9, r3.a ) * .5;
      glueh = mantelfarbe( .7 ) * .16 * smoothstep( .55, 1., d );
    } else {
      // Asthenosphäre und tieferer Mantel: Farbe aus dem Strömungslöser
      float t = texture2D( uMantel, vec2( ( ( x - X0 ) / ( X1 - X0 ) * 240. + .5 ) / 241., ( ( 1. - z / 720. ) * 24. + .5 ) / 25. ) ).r;
      t += ( r1.r - .5 ) * .10 + ( r2.r - .5 ) * .05; vec3 m = mantelfarbe( t ); c = m * .16; glueh = m * .62;
      for ( int i = 0; i < 2; i++ ) { float g = i == 0 ? 410. : 660.; glueh += vec3( .5, .3, .16 ) * strich( vP.y - hoch( g ), px * .9 ) * step( .5, fract( q.x * 5. ) ) * .45; }
    }
    // Grenzen: dunkle Fuge, darunter ein heller Grat
    float fuge = max( strich( vP.y - ys, px * 1.6 ) * step( .1, sed ), max( strich( vP.y - yk, px * 1.8 ), strich( vP.y - yl, px * 1.8 ) * .8 ) ); c *= 1. - .72 * fuge; glueh *= 1. - .6 * fuge;
    if ( vSeite == 0. ) {
      // Schmelze: unter dem Rücken ein Dreieck mit Magmakammer, unter dem Bogen aufsteigende Tropfen, im Graben ein Gang
      float s = 0., bl = blasen( q * vec2( .9, .6 ), 1. );
      if ( uOrt.z > -9e4 ) { float dx = abs( x - uOrt.z ), w = max( 0., z - oben - 1. ) * 2.3; s = max( s, smoothstep( w + 14., w * .25, dx + ( bl - .5 ) * 60. ) * smoothstep( 95., 20., z ) * .62 ); vec2 k = vec2( ( x - uOrt.z ) / 62., ( vP.y - hoch( oben + 3.2 ) ) / .12 ); s = max( s, smoothstep( 1.25, .7, length( k ) + ( bl - .5 ) * .5 ) * .85 ); s = max( s, strich( x - uOrt.z + ( r2.r - .5 ) * 8., 8. ) * step( z, oben + 3.5 ) * .8 ); }
      if ( uBogenAn > .01 ) { float hoeh = clamp( ( z - oben ) / ( 112. - oben ), 0., 1. ), weg = uOrt.w - 26. * hoeh + sin( vP.y * 6. + 1. ) * 12. * hoeh, b1 = blasen( vec2( .23, vP.y * .55 ), 3.2 ), dick = mix( 9., 40., smoothstep( .42, .62, b1 ) ) * smoothstep( 1.02, .9, hoeh ); s = max( s, uBogenAn * smoothstep( dick, dick * .3, abs( x - weg ) ) * step( z, 114. ) ); vec2 k = vec2( ( x - uOrt.w ) / 58., ( vP.y - hoch( 11. ) ) / .17 ); s = max( s, uBogenAn * smoothstep( 1.25, .7, length( k ) + ( bl - .5 ) * .6 ) ); }
      if ( uPlume.y > .01 ) { float yk2 = hoch( uPlume.x ), dx = abs( x ), auf = smoothstep( .6, .0, abs( vP.y - yk2 ) / .62 ); vec2 k = vec2( x / 420., ( vP.y - yk2 ) / .42 ); float kopf = smoothstep( 1.2, .35, length( k ) + ( bl - .5 ) * .7 ), stiel = smoothstep( 95., 25., dx + ( bl - .5 ) * 60. ) * step( vP.y, yk2 ); float pl = max( kopf, stiel ) * uPlume.y * smoothstep( yl + .02, yl - .12, vP.y ); glueh = mix( glueh, mantelfarbe( .72 + .24 * bl + .07 * kopf ) * .85, pl * .85 ); if ( uRiftG > .3 ) s = max( s, uRiftG * strich( x + ( r2.r - .5 ) * 14., 9. ) * step( vP.y, yo ) * step( yk2, vP.y ) * .9 ); }
      s = clamp( s, 0., 1.05 ); glueh = mix( glueh, mix( vec3( .9, .10, .01 ), vec3( 2.5, .60, .05 ), s * s ) * ( .55 + .8 * bl ), smoothstep( .15, .75, s ) ); c *= 1. - smoothstep( .15, .6, s );
    }
  }
  vec3 nn = normalize( n + vec3( ( r2.r - .5 ) * .5 * ( 1. - n.x * n.x ), ( r2.g - .5 ) * .5, 0. ) );
  // Licht auf der Schnittfläche ist ruhig, damit die Schichten überall gleich gut zu lesen sind
  vec3 o = c * ( uSonnenfarbe * ( .30 + .34 * max( dot( nn, uSonne ), 0. ) ) + umgebung( normalize( nn + vec3( 0., .5, 0. ) ) ) * .75 ) + glueh * 1.25;
  o *= 1. - .35 * smoothstep( .10, 0., yo - vP.y ) * step( oben, z ) * step( oben, 0. );
  gl_FragColor = vec4( o, 1. );
}`;

/** Abtauchende Platte vor der Schnittfläche: x = Weg, y = 0 Oberseite … 1 Unterseite */
const PLATTE_VS = /* glsl */ `attribute vec4 aP; varying vec4 vPl; varying vec3 vP; void main() { vPl = aP; vP = position; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1. ); }`;
const PLATTE_FS = /* glsl */ `
varying vec4 vPl; varying vec3 vP;
${LICHT}
${MASSE_GLSL}
${PROFIL}
${WERTE}
${GESTEIN}
void main() {
  // vPl: Weg hinter der Rinne (km), quer 0…1, Dicke (km), Deckkraft
  float x = vP.x * KM, z = tiefeBei( vP.y ); if ( vP.y < BODEN || x > X1 ) discard; if ( uFalten > 0. && z < profil( x, 0 ).z ) discard;
  float w = vPl.x, d = vPl.y * vPl.z; vec4 r = texture2D( uRausch, vec2( w / 900., d / 260. ) ), r3 = texture2D( uRausch, vec2( w / 160., d / 60. ) );
  float warm = smoothstep( 250., 1300., w ), rand = min( vPl.y, 1. - vPl.y ) * vPl.z;
  vec3 kruste = mix( vec3( .050, .075, .078 ), vec3( .045, .13, .12 ), smoothstep( 60., 260., w ) ) * ( .7 + .7 * r3.r ), mantel = vec3( .062, .082, .078 ) * ( .7 + .55 * r.r + .25 * r3.r );
  float istKruste = step( d, min( 7.5, vPl.z * .3 ) ); vec3 c = mix( mantel, kruste, istKruste ); c *= 1. - .6 * strich( d - min( 7.5, vPl.z * .3 ), 1.6 );
  vec3 glueh = mantelfarbe( .62 + .2 * r.r ) * ( .55 * warm + .7 * smoothstep( 14., 0., rand ) * smoothstep( 120., 420., w ) );
  // Wasser aus der Platte lässt den Mantel darüber schmelzen
  float nass = smoothstep( 60., 30., abs( z - 112. ) ) * uBogenAn; glueh += vec3( .12, .42, .62 ) * nass * istKruste * ( .6 + .6 * sin( w * .16 - uZeit * 2.4 ) );
  c *= 1. - .75 * smoothstep( 3.2, .8, rand ); vec3 o = c * ( uSonnenfarbe * ( .30 + .34 * uSonne.z ) + umgebung( vec3( 0., .4, .9 ) ) * .75 ) + glueh * .8;
  o = mix( mantelfarbe( .6 ) * .65, o, vPl.w ); gl_FragColor = vec4( o, 1. );
}`;

const STROM_VS = "attribute float aHell; varying float vH; void main() { vH = aHell; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1. ); }";
const STROM_FS = "varying float vH; void main() { gl_FragColor = vec4( vec3( 1., .62, .30 ) * vH * .62, 1. ); }";
const BEBEN_VS = "attribute vec2 aB; uniform float uZeit, uHochPx; varying float vA; void main() { vA = fract( uZeit * .42 + aB.x ); gl_Position = projectionMatrix * viewMatrix * vec4( position, 1. ); gl_PointSize = uHochPx * ( .009 + .020 * vA ) * aB.y; }";
const BEBEN_FS = "varying float vA; void main() { float l = length( gl_PointCoord - .5 ) * 2.; if ( l > 1. ) discard; float kern = smoothstep( .32 / ( 1. + 2.2 * vA ), 0., l ), ring = smoothstep( .16, .0, abs( l - .82 ) ) * ( 1. - vA ); gl_FragColor = vec4( vec3( 3.2, 2.7, .5 ) * kern * ( 1. - .55 * vA ) + vec3( 2.2, 1.6, .3 ) * ring, 1. ); }";
const PFEIL_FS = `varying vec3 vN, vP; ${LICHT} void main() { vec3 n = normalize( vN ); gl_FragColor = vec4( beleuchte( vec3( .52, .17, .012 ), .5, .03, 1., 1., n, normalize( cameraPosition - vP ) ), 1. ); }`;

export class Block {
  readonly gruppe = new THREE.Group(); readonly w = neueWerte();
  readonly hochPx = { value: 600 };
  readonly pfeile: THREE.Mesh[] = []; readonly platte: THREE.Mesh; readonly strom: THREE.LineSegments; readonly beben: THREE.Points; readonly wolken: THREE.Mesh;
  private weg: { dispose(): void }[] = [];

  constructor(u: Uniforms, relief: Relief, guete: Guete, stroeme: number) {
    const e = { ...relief.eigen, ...this.w }, dazu = (g: THREE.BufferGeometry, m: THREE.Material, ordnung = 0) => { const n = new THREE.Mesh(g, m); n.frustumCulled = false; n.renderOrder = ordnung; this.gruppe.add(n); this.weg.push(g, m); return n; };
    const dicht = [[300, 100], [440, 150], [620, 210]][guete];
    dazu(new THREE.PlaneGeometry(1, 1, dicht[0], dicht[1]), stoff(u, e, LAND_VS, LAND_FS));
    // Schnittflächen: Streifen aus senkrechten Vierecken, oben der Geländekante nach
    const s: number[] = [], o: number[] = [], art: number[] = [], idx: number[] = [], pos: number[] = [];
    for (const [seite, n] of [[0, dicht[0]], [1, dicht[1]], [-1, dicht[1]]] as const) { const ab = s.length; for (let i = 0; i <= n; i++) { s.push(i / n, i / n); o.push(0, 1); art.push(seite, seite); pos.push(0, 0, 0, 0, 0, 0); if (i < n) { const a = ab + i * 2; if (seite < 0) idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); else idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); for (const [n, w] of [["aS", s], ["aOben", o], ["aSeite", art]] as const) g.setAttribute(n, new THREE.Float32BufferAttribute(w, 1)); g.setIndex(idx);
    dazu(g, stoff(u, e, WAND_VS, WAND_FS, { side: THREE.DoubleSide }));
    const flach = (y: number) => { const p = new THREE.PlaneGeometry(BREIT, TIEF); p.rotateX(-Math.PI / 2); p.translate(0, y, -TIEF / 2); const uv = p.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, p.attributes.position.getX(i) / BREIT + .5, -p.attributes.position.getZ(i) / TIEF); return p; };
    const durch = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;
    dazu(flach(0), stoff(u, e, MEER_VS, MEER_FS, durch), 6); this.wolken = dazu(flach(1.75), stoff(u, e, MEER_VS, WOLKEN_FS, { ...durch, side: THREE.DoubleSide }), 7);
    // Rückseite und Boden, damit der Block beim Drehen geschlossen bleibt
    const zu = new THREE.PlaneGeometry(BREIT, -BODEN); zu.rotateY(Math.PI); zu.translate(0, BODEN / 2, -TIEF); dazu(zu, new THREE.MeshBasicMaterial({ color: 0x1a0e0a }));

    const N = 340, pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 2 * 3), 3)); pg.setAttribute("aP", new THREE.BufferAttribute(new Float32Array(N * 2 * 4), 4)); const pi: number[] = []; for (let i = 0; i < N - 1; i++) pi.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); pg.setIndex(pi);
    this.platte = dazu(pg, stoff(u, e, PLATTE_VS, PLATTE_FS, { side: THREE.DoubleSide }), 1);
    const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(stroeme * 6), 3)); sg.setAttribute("aHell", new THREE.BufferAttribute(new Float32Array(stroeme * 2), 1)); const sm = stoff(u, {}, STROM_VS, STROM_FS, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.strom = new THREE.LineSegments(sg, sm); this.strom.frustumCulled = false; this.strom.renderOrder = 2; this.gruppe.add(this.strom); this.weg.push(sg, sm);
    const bg = new THREE.BufferGeometry(); bg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(60 * 3), 3)); bg.setAttribute("aB", new THREE.BufferAttribute(Float32Array.from({ length: 120 }, (_, i) => (i % 2 ? .6 + ((i * 37) % 10) / 14 : ((i * 61) % 97) / 97)), 2)); const bm = stoff(u, { uHochPx: this.hochPx }, BEBEN_VS, BEBEN_FS, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.beben = new THREE.Points(bg, bm); this.beben.frustumCulled = false; this.beben.renderOrder = 9; this.gruppe.add(this.beben); this.weg.push(bg, bm);
    // Pfeile der Platten: liegen über dem Land, Länge nach Tempo
    const f = new THREE.Shape(); f.moveTo(0, .09); f.lineTo(.62, .09); f.lineTo(.62, .21); f.lineTo(1, 0); f.lineTo(.62, -.21); f.lineTo(.62, -.09); f.lineTo(0, -.09); const fg = new THREE.ExtrudeGeometry(f, { depth: .07, bevelEnabled: true, bevelSize: .015, bevelThickness: .015, bevelSegments: 1 }); fg.rotateX(-Math.PI / 2 + .35); fg.computeVertexNormals();
    const fm = stoff(u, {}, "varying vec3 vN, vP; void main() { vN = normalize( mat3( modelMatrix ) * normal ); vP = ( modelMatrix * vec4( position, 1. ) ).xyz; gl_Position = projectionMatrix * viewMatrix * vec4( vP, 1. ); }", PFEIL_FS, { side: THREE.DoubleSide }); this.weg.push(fg, fm);
    for (let i = 0; i < 2; i++) { const p = new THREE.Mesh(fg, fm); p.renderOrder = 3; this.pfeile.push(p); this.gruppe.add(p); }
  }
  entsorge() { for (const x of this.weg) x.dispose(); this.w.uPol.value?.dispose(); this.w.uMantel.value?.dispose(); }
}
