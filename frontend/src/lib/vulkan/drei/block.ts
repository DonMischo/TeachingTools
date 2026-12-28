/**
 * Die Stoffe des Vulkan-Blocks: Landschaft mit Lava und Bewuchs, Meer, Kratersee und das herausgeschnittene
 * »Tortenstück«, dessen Wände jede Schicht des Modells zeigen, dazu Magmakammer, Schlot, Gänge und Ringbrüche.
 */
import * as THREE from "three";
import { LICHT, stoff, type Guete, type Uniforms } from "@/lib/blockbild/kit";
import { BREIT, HALB, REIHEN, SPALTEN } from "./masse";
import { GELAENDE, type Gelaende } from "./gelaende";

export const GAENGE = 6;
export const neueWerte = () => ({
  uMitte: { value: new THREE.Vector2() }, /** Richtungen der Wände */ uWandA: { value: new THREE.Vector2(1, 0) }, uWandB: { value: new THREE.Vector2(-1, 0) }, /** Länge beider Wände */ uLang: { value: new THREE.Vector2(8, 8) }, /** Öffnung in rad, 0 = zu */ uOffen: { value: 0 },
  uBoden: { value: -3.4 }, /** Magmakammer: Höhe, halbe Breite, halbe Höhe */ uKammer: { value: new THREE.Vector3(-2.45, 1.7, .56) }, /** Schlot glüht, Kammer pulst, Caldera-Radius, Hotspot? */ uMagma: { value: new THREE.Vector4() },
  uGang: { value: Array.from({ length: GAENGE }, () => new THREE.Vector4(0, 0, 0, -1)) }, /** Höhe des Schlots oben */ uSchlotOben: { value: 0 },
  uSchicht: { value: null as THREE.Texture | null }, uArt: { value: null as THREE.Texture | null }, uAnzahl: { value: 0 }, uBezug: { value: 0 },
  uMeer: { value: -99 }, uWolkig: { value: .75 }, uSchnee: { value: 1 }, /** See: Mitte x, z, Radius, Höhe */ uSee: { value: new THREE.Vector4(0, 0, 0, -99) }, /** Umriss des Sees */ uUmriss: { value: null as THREE.Texture | null },
});
export type Werte = ReturnType<typeof neueWerte>;

const WERTE = /* glsl */ `
uniform vec2 uMitte, uWandA, uWandB, uLang; uniform float uOffen, uBoden, uSchlotOben, uAnzahl, uBezug, uMeer, uWolkig, uSchnee; uniform vec3 uKammer; uniform vec4 uMagma, uSee, uGang[ ${GAENGE} ]; uniform sampler2D uSchicht, uArt;
// Liegt der Ort im herausgeschnittenen Stück?
bool offen( vec2 p ) { if ( uOffen <= 0. ) return false; vec2 d = p - uMitte, m = normalize( uWandA + uWandB + vec2( uWandA.y - uWandB.y, uWandB.x - uWandA.x ) * 1e-3 ); float a = d.x * uWandA.y - d.y * uWandA.x, b = d.x * uWandB.y - d.y * uWandB.x; return uOffen < 3.1416 ? a > 0. && b < 0. : a > 0.; }
float wolke( vec2 p ) { float a = texture2D( uRausch, p * .035 + uZeit * vec2( .0021, .0006 ) ).r, b = texture2D( uRausch, p * .12 - uZeit * vec2( .0011, .0018 ) ).r; return smoothstep( .54, .80, a * .72 + b * .36 ) * uWolkig; }
`;

const LAND_VS = /* glsl */ `
varying vec3 vP;
${GELAENDE}
void main() { vP = vec3( position.x, hoeheBei( position.xz ), position.z ); gl_Position = projectionMatrix * viewMatrix * vec4( vP, 1. ); }`;
const LAND_FS = /* glsl */ `
varying vec3 vP;
${LICHT}
${GELAENDE}
${WERTE}
void main() {
  if ( offen( vP.xz ) ) discard;
  vec2 k = kart( vP.xz ), q = zuFein( k ), m = vP.xz; vec4 a = texture2D( uLicht, q ), w = texture2D( uFeinW, q );
  vec4 r1 = texture2D( uRausch, m * .19 ), r2 = texture2D( uRausch, m * .83 + .3 ), r3 = texture2D( uRausch, m * 2.9 + .6 );
  // Zellgrenzen des Modells verwischen
  vec2 kj = k + ( vec2( r2.r, r2.g ) - .5 ) * 2.4 / uN + ( vec2( r3.g, r3.r ) - .5 ) * .9 / uN; vec4 ob = texture2D( uFarbe, kj ), st = texture2D( uStand, kj );
  float rau = mix( .16, .5, ob.a * ( 1. - .6 * st.b ) ); vec3 n = normalize( vec3( a.x + ( r3.r - .5 ) * rau, sqrt( max( 0., 1. - a.x * a.x - a.y * a.y ) ), a.y + ( r3.g - .5 ) * rau ) ), v = normalize( cameraPosition - vP );
  float steil = 1. - sqrt( max( 0., 1. - a.x * a.x - a.y * a.y ) ), hm = w.x, nass = uMeer > -90. ? smoothstep( .03, -.05, vP.y ) : 0.;
  // Wiesen und Wälder: große, weiche Flächen; der Wald hat Kronen statt einer glatten Farbe
  vec4 r0 = texture2D( uRausch, m * .043 + .21 ), kr = texture2D( uRausch, m * 1.15 + .13 ); float wd = smoothstep( .47, .56, r0.r * .55 + r1.r * .30 + r2.r * .18 - steil * .4 );
  vec3 wiese = mix( vec3( .085, .120, .034 ), vec3( .150, .165, .058 ), r1.r * .6 + r2.r * .4 ) * ( .85 + .3 * r3.r ), wald = mix( vec3( .012, .032, .012 ), vec3( .050, .088, .028 ), smoothstep( .05, .75, kr.b ) ) * ( .8 + .4 * r2.r );
  vec3 gruen = mix( wiese, wald, wd ); vec3 fels = mix( vec3( .11, .095, .085 ), vec3( .23, .20, .175 ), r3.r );
  vec3 f = mix( gruen, fels, smoothstep( .10, .30, steil + ( r2.r - .5 ) * .12 ) );
  // Abgelagertes: Farbe der obersten Schicht, dunkle Lava rau, Asche glatt mit Rinnen
  vec3 lage = pow( ob.rgb, vec3( 2.2 ) ) * .62 * ( mix( .55, .82, st.b ) + .7 * mix( r3.r * r2.r * 1.6, r3.r * .4, st.b ) ); lage *= .62 + .55 * w.z;
  float frei = clamp( 1. - st.g, 0., 1. ), veg = smoothstep( .15, .55, st.g * 1.25 - r2.r * .55 - steil * 1.6 );
  f = mix( f, mix( lage, mix( gruen, wiese, .4 ) * .9, veg ), ob.a );
  float schnee = uSchnee * smoothstep( 1250., 1650., hm + ( r2.r - .5 ) * 420. - steil * 500. ) * ( 1. - st.r * 4. ) * smoothstep( .02, .10, st.g ); f = mix( f, vec3( .82, .87, .94 ), clamp( schnee, 0., 1. ) );
  if ( uMeer > -90. ) { f = mix( f, vec3( .46, .40, .28 ) * ( .7 + .5 * r3.r ), smoothstep( .10, .02, vP.y ) * ( 1. - .7 * ob.a ) ); f = mix( f, mix( vec3( .30, .27, .19 ), vec3( .10, .105, .10 ), smoothstep( -.1, -1.2, vP.y ) ) * ( .6 + .7 * r2.r ), nass * ( 1. - .65 * ob.a ) ); }
  float s = a.z * ( 1. - .7 * wolke( m + uSonne.xz / uSonne.y * ( 4.6 - vP.y ) ) );
  // Lava: dunkle Schollen, dazwischen Glut; sie fließt hangabwärts (zwei versetzte Phasen)
  float heiss = st.r; vec3 o; 
  if ( heiss > .01 ) {
    vec2 zug = a.xy / max( length( a.xy ), .02 ); float t1 = fract( uZeit * .22 ), t2 = fract( uZeit * .22 + .5 ), g = abs( t1 * 2. - 1. ), fl = st.a;
    vec2 c1 = m * .95 - zug * t1 * .34 * fl, c2 = m * .95 + .37 - zug * t2 * .34 * fl; vec4 z1 = mix( texture2D( uRausch, c1 ), texture2D( uRausch, c2 ), g );
    float riss = smoothstep( .42, .02, z1.b + ( z1.r - .5 ) * .35 ), temp = heiss * mix( .50 + .28 * z1.r, 1.12, riss ); 
    f = mix( f, vec3( .035, .030, .030 ), smoothstep( .02, .25, heiss ) ); o = beleuchte( f, .75, .04, s, a.w, n, v ) + glut( temp ) * smoothstep( .03, .55, heiss * ( .45 + .9 * riss ) ) * mix( 1., .5, nass ) * mix( 1., .34, uNacht );
  } else o = beleuchte( f, mix( .85, .5, schnee ), .03, s, a.w, n, v );
  // Schein der Glut auf die Umgebung
  float schein = textureLod( uStand, k, 3.6 ).r * 1.4 + textureLod( uStand, k, 5.2 ).r * 1.8; o += ( f + .02 ) * vec3( 3.4, .95, .16 ) * schein * ( .5 + .1 * uNacht );
  gl_FragColor = vec4( o, 1. );
}`;

const FLACH_VS = /* glsl */ `varying vec3 vP; uniform vec4 uSee; uniform float uIstSee; void main() { vP = uIstSee > .5 ? vec3( uSee.x + position.x / ${BREIT.toFixed(1)} * uSee.z * 2., uSee.w, uSee.y + position.z / ${BREIT.toFixed(1)} * uSee.z * 2. ) : position; gl_Position = projectionMatrix * viewMatrix * vec4( vP, 1. ); }`;
const MEER_FS = /* glsl */ `
varying vec3 vP; uniform float uIstSee; uniform sampler2D uUmriss;
${LICHT}
${GELAENDE}
${WERTE.replace(", uSee,", ",")} uniform vec4 uSee;
void main() {
  if ( offen( vP.xz ) ) discard; vec2 k = kart( vP.xz ); vec4 a = texture2D( uLicht, zuFein( k ) ); float t = ( vP.y - texture2D( uFeinW, zuFein( k ) ).x * uHoch ); if ( t <= 0. || ( uIstSee > .5 && texture2D( uUmriss, k ).r < .2 ) ) discard;
  vec2 p = vP.xz; vec3 v = normalize( cameraPosition - vP ); vec2 w = texture2D( uRausch, p * .55 + uZeit * vec2( .012, .008 ) ).rg + texture2D( uRausch, p * 1.7 - uZeit * vec2( .016, -.011 ) ).gr - 1.;
  vec3 n = normalize( vec3( w.x * mix( .13, .045, uMagma.w ), 1., w.y * mix( .13, .045, uMagma.w ) ) ); float tief = 1. - exp( -t * 2.4 );
  vec3 farbe = uIstSee > .5 ? mix( vec3( .10, .36, .33 ), vec3( .03, .19, .22 ), tief ) : mix( vec3( .05, .33, .35 ), mix( vec3( .010, .085, .17 ), vec3( .006, .030, .080 ), smoothstep( .5, 2.4, t ) ), tief );
  float fres = .02 + .98 * pow( 1. - max( dot( n, v ), 0. ), 5. ), s = mix( .55, 1., a.z ) * ( 1. - .7 * wolke( p + uSonne.xz / uSonne.y * 4.6 ) );
  vec3 c = farbe * ( uSonnenfarbe * max( uSonne.y, 0. ) * s * .62 + umgebung( n ) * .9 ), hv = normalize( uSonne + v ); float dicht = 1. - exp( -t * 5. );
  float saum = uIstSee > .5 ? 0. : smoothstep( .055, .0, t + ( texture2D( uRausch, p * 1.3 + uZeit * .012 ).r - .5 ) * .05 ) * .7; c = mix( c, vec3( .8, .86, .88 ) * ( uSonnenfarbe * .3 * s + umgebung( n ) * .6 ), saum ); dicht = max( dicht, saum );
  vec3 spiegel = textureLod( uUmgebung, zuKarte( reflect( -v, n ) ), 0. ).rgb * fres * .8 + uSonnenfarbe * s * ( pow( max( dot( n, hv ), 0. ), 260. ) * 1.6 + pow( max( dot( n, hv ), 0. ), 40. ) * .05 );
  c += vec3( 2.4, .6, .1 ) * textureLod( uStand, k, 3.6 ).r * .5; dicht = clamp( dicht + fres * .5, 0., 1. ); gl_FragColor = vec4( c * dicht + spiegel, dicht );
}`;

/** Wände: aArt 0/1 = Schnittwand A/B, 2…5 = Außenseiten; aS läuft entlang, aOben 1 = Geländekante */
const WAND_VS = /* glsl */ `
attribute float aS, aOben, aArt; varying vec3 vP, vN; varying float vWeg, vArt, vOben;
${GELAENDE}
uniform vec2 uMitte, uWandA, uWandB, uLang; uniform float uOffen, uBoden, uMeer;
void main() {
  vec2 p, d; float R = ${HALB.toFixed(1)}; vArt = aArt; vWeg = 0.;
  if ( aArt < 1.5 ) { d = aArt < .5 ? uWandA : uWandB; vWeg = aS * ( aArt < .5 ? uLang.x : uLang.y ); p = uMitte + d * vWeg; vN = aArt < .5 ? vec3( d.y, 0., -d.x ) : vec3( -d.y, 0., d.x ); }
  else if ( aArt < 2.5 ) { p = vec2( aS * 2. * R - R, R ); vN = vec3( 0., 0., 1. ); } else if ( aArt < 3.5 ) { p = vec2( R, R - aS * 2. * R ); vN = vec3( 1., 0., 0. ); }
  else if ( aArt < 4.5 ) { p = vec2( R - aS * 2. * R, -R ); vN = vec3( 0., 0., -1. ); } else { p = vec2( -R, aS * 2. * R - R ); vN = vec3( -1., 0., 0. ); }
  vOben = hoeheBei( p ); float y = mix( uBoden, max( vOben, uMeer > -90. ? 0. : -99. ), aOben ); vP = vec3( p.x, y, p.y );
  // Zugeklappt: die Schnittwände fallen in sich zusammen
  gl_Position = aArt < 1.5 && uOffen <= 0. ? vec4( 2., 2., 2., 1. ) : projectionMatrix * viewMatrix * vec4( vP, 1. );
}`;
const WAND_FS = /* glsl */ `
varying vec3 vP, vN; varying float vWeg, vArt, vOben;
${LICHT}
${GELAENDE}
${WERTE}
float strich( float d, float breit ) { return smoothstep( breit, breit * .35, abs( d ) ); }
// Mittel der Schichtfarben über einen Bildpunkt: ferne, dünne Schichten flimmern sonst
vec3 schichtTon( float a ) { vec3 f = texture2D( uArt, vec2( ( a + .5 ) / ${REIHEN}., .5 ) ).rgb; return f * f; }
float reihe( float u, float r ) { return texture2D( uSchicht, vec2( u, ( ( vArt < .5 ? 0. : ${REIHEN}. ) + r + .5 ) / ${REIHEN * 2}. ) ).r; }
vec3 mantel( float t ) { return mix( mix( vec3( .10, .022, .010 ), vec3( .42, .085, .018 ), smoothstep( .1, .5, t ) ), vec3( 1.5, .48, .07 ), smoothstep( .5, 1., t ) ); }
void main() {
  if ( vArt > 1.5 && offen( vP.xz - vN.xz * .002 ) ) discard;
  bool schnitt = vArt < 1.5; float y = vP.y, px = fwidth( y ), len = vArt < .5 ? uLang.x : uLang.y, L = schnitt ? vWeg * ( vArt < .5 ? 1. : -1. ) : ( abs( vN.x ) > .5 ? vP.z : vP.x );
  vec2 q = vec2( L, y ); vec4 r1 = texture2D( uRausch, q * .16 + vArt * .13 ), r2 = texture2D( uRausch, q * .67 + .4 ), r3 = texture2D( uRausch, q * 2.3 + .2 ), r4 = texture2D( uRausch, q * 7. );
  vec3 c = vec3( 0. ), glueh = vec3( 0. ), v = normalize( cameraPosition - vP ); float buckel = 1.;
  // Schichtgrenzen in Einheiten über dem Bezug; oben folgt die Wand der feinen (und weich nachlaufenden) Oberfläche
  float u = ( vWeg / max( len, .001 ) * ${SPALTEN - 1}. + .5 ) / ${SPALTEN}., oben = schnitt ? reihe( u, ${REIHEN - 1}. ) : 0., grund = schnitt ? reihe( u, 0. ) : 0., sohle = uBezug + grund, z = schnitt ? grund + ( y < sohle ? y - sohle : ( y - sohle ) / max( vOben - sohle, .002 ) * ( oben - grund ) ) : y - vOben;
  if ( y > vOben + px * .5 ) {
    // Meer im Schnitt
    float t = clamp( -y / 1.6, 0., 1. ); c = mix( vec3( .030, .21, .28 ), vec3( .008, .05, .12 ), sqrt( t ) ) * ( .8 + .7 * r1.r * ( 1. - t ) ); c += vec3( .25, .42, .45 ) * strich( y, px * 2.2 ); glueh = c * .16; buckel = 0.;
  } else if ( schnitt && z > grund ) {
    // Schicht durch Halbieren suchen
    float a = 0., b = uAnzahl; for ( int i = 0; i < 7; i++ ) { if ( b - a <= 1. ) break; float m = floor( ( a + b ) * .5 ); if ( reihe( u, m ) <= z ) a = m; else b = m; }
    float zu = reihe( u, a ), zo = reihe( u, b ), dick = zo - zu, lage = clamp( ( z - zu ) / max( dick, 1e-4 ), 0., 1. ); vec4 art = texture2D( uArt, vec2( ( a + .5 ) / ${REIHEN}., .5 ) ); c = art.rgb * art.rgb; if ( dick < px * 3. ) { vec3 sum = vec3( 0. ); float g = 0., q0 = reihe( u, max( a - 3., 0. ) ); for ( float i = max( a - 3., 0. ); i <= min( a + 3., uAnzahl - 1. ); i++ ) { float q1 = reihe( u, i + 1. ), w = max( 0., min( q1, z + px * 1.2 ) - max( q0, z - px * 1.2 ) ); sum += schichtTon( i ) * w; g += w; q0 = q1; } if ( g > 0. ) c = sum / g; } float s = floor( art.a * 8. + .1 );
    if ( s < 2.5 ) { float saeulen = texture2D( uRausch, vec2( L * 1.9, .3 + a * .07 ) ).r; c *= .66 + .5 * saeulen + .3 * ( r4.r - .3 ); c *= 1. - .35 * smoothstep( .75, 1., lage ); }
    else if ( s < 3.5 ) c *= .6 + .9 * r4.b;
    else if ( s < 4.5 ) c *= .74 + .34 * texture2D( uRausch, vec2( .2, z * 5.5 + r2.r * .1 ) ).r + .24 * ( r4.a - .4 );
    else c *= .68 + .62 * r4.b * r3.r + .3 * step( .8, r4.r );
    // Grenzen nur zeigen, wo die Schicht dick genug im Bild ist
    c *= 1. - .62 * smoothstep( 2.5, 7., dick / px ) * max( strich( z - zu, px * 1.1 ), strich( zo - z, px * 1.1 ) );
    if ( z > reihe( u, ${REIHEN - 2}. ) ) { glueh = glut( .9 ) * .8; }
  } else if ( uMagma.w < .5 ) {
    // Grundgebirge: gefaltete alte Gesteine, nach unten dunkler
    float t = ( vOben - y ) / 3.4, l = y * 2.6 + sin( L * .55 + r1.r * 2.5 ) * .55 + r1.g * .7; float band = texture2D( uRausch, vec2( .37 + r2.r * .02, l * .21 ) ).r;
    c = mix( vec3( .165, .135, .115 ), vec3( .30, .255, .215 ), smoothstep( .3, .7, band ) ) * ( .72 + .35 * r3.r + .2 * ( r4.a - .5 ) ) * mix( 1., .55, clamp( t, 0., 1. ) ); c *= 1. - .4 * strich( fract( l * 1.6 ) - .5, .05 ); c *= 1. - .35 * smoothstep( .5, .56, r2.b ) * 0.;
  } else {
    // Hotspot: Ozeankruste, zähe Lithosphäre, darunter heißer Mantel, der als Plume aufsteigt
    float b = ( schnitt ? sohle : min( vOben, -1.42 ) ) - y;
    if ( b < .34 ) c = vec3( .075, .10, .105 ) * ( .6 + .9 * texture2D( uRausch, vec2( L * 1.3, .1 ) ).r ) * ( .8 + .4 * r4.r );
    else if ( b < 1.75 ) { c = mix( vec3( .085, .10, .058 ), vec3( .13, .09, .045 ), ( b - .34 ) / 1.4 ) * ( .7 + .55 * r1.r + .3 * r3.r ); glueh = mantel( .6 ) * .22 * smoothstep( 1.1, 1.75, b ); }
    else { float t = .42 + ( r1.r - .5 ) * .35 + ( r2.r - .5 ) * .12; c = mantel( t ) * .12; glueh = mantel( t ) * .55; }
    c *= 1. - .6 * max( strich( b - .34, px * 1.6 ), strich( b - 1.75, px * 1.6 ) );
    if ( schnitt ) { float dx = vWeg + ( texture2D( uRausch, vec2( .3, y * .22 - uZeit * .02 ) ).r - .5 ) * .5, unten = -y + uKammer.x, pl = smoothstep( .42 + unten * .16, .1 + unten * .04, dx ) * smoothstep( -.05, .5, unten ); float kopf = smoothstep( 1.3, .35, length( vec2( vWeg / 2.4, ( y - uKammer.x + .72 ) / .42 ) ) + ( r2.r - .5 ) * .4 ); pl = max( pl, kopf * .8 ); glueh = mix( glueh, mantel( .78 + .3 * r2.r ) * 1.05, pl ); c *= 1. - pl; }
  }
  if ( schnitt && y < vOben + px ) {
    // Magmakammer: brodelt langsam, heller, wenn der Vulkan tätig ist
    vec2 k = vec2( vWeg / uKammer.y, ( y - uKammer.x ) / uKammer.z ); float wab = texture2D( uRausch, q * .45 + vec2( sin( uZeit * .1 ) * .05, -uZeit * .012 ) ).r, wab2 = texture2D( uRausch, q * 1.1 - uZeit * vec2( .011, .02 ) ).r, r = length( k ) + ( r2.r - .5 ) * .22, ka = smoothstep( 1.04, .97, r );
    vec3 mg = glut( mix( .50, .72, uMagma.y ) + .22 * wab + .16 * ( wab2 - .5 ) - .16 * r ) * .85; glueh += vec3( .85, .17, .025 ) * smoothstep( 1.7, .98, r ) * ( .28 + .3 * uMagma.y ) * ( 1. - ka ); glueh = mix( glueh, mg, ka ); c *= 1. - ka; c *= 1. - .7 * smoothstep( .1, .0, abs( r - 1.03 ) ) * ( 1. - ka );
    // Schlot: beim Ausbruch glühend und mit Blasen, sonst erstarrter Pfropfen
    float sw = ( uMagma.w > .5 ? .055 : .085 ) * ( 1. + .5 * ( texture2D( uRausch, vec2( .7, y * .5 ) ).r - .5 ) ) * ( 1. + 1.1 * smoothstep( uSchlotOben - .45, uSchlotOben, y ) ), sl = smoothstep( sw + px, sw - px, vWeg ) * step( uKammer.x, y ), blas = texture2D( uRausch, vec2( L * 1.4, y * .8 - uZeit * .55 * uMagma.x ) ).r;
    vec3 pf = vec3( .13, .065, .052 ) * ( .6 + .8 * r4.r ); c = mix( c, pf * ( 1. - uMagma.x ), sl ); glueh = mix( glueh, glut( .62 + .45 * blas ) * uMagma.x + vec3( .16, .02, .0 ) * ( 1. - uMagma.x ), sl ); glueh += vec3( .9, .2, .03 ) * uMagma.x * smoothstep( sw + .22, sw, vWeg ) * ( 1. - sl ) * .4 * step( uKammer.x, y );
    // Gänge zu Nebenkratern und Spalten
    for ( int i = 0; i < ${GAENGE}; i++ ) {
      vec4 g = uGang[ i ]; if ( g.w < -.5 || abs( g.w - vArt ) > .5 ) continue; float ys = mix( uKammer.x + uKammer.z, uSchlotOben, uMagma.w > .5 ? .55 : .42 ), h = max( g.y - ys, .05 ), t = clamp( ( y - ys ) / h, 0., 1. ); t = sqrt( t );
      float xk = g.x * ( 1. - ( 1. - t ) * ( 1. - t ) ), ty = 1. - sqrt( clamp( 1. - vWeg / g.x, 0., 1. ) ), yk = ys + h * ty * ty, da = abs( vWeg - xk ) + 9. * step( y, ys ) + 9. * step( g.y, y ), db = abs( y - yk ) + 9. * step( g.x, vWeg ), gd = smoothstep( .045 + px, .045 - px, min( da, db ) );
      c = mix( c, pf * ( 1. - g.z ), gd ); glueh = mix( glueh, glut( .62 + .4 * blas ) * g.z + vec3( .14, .02, .0 ) * ( 1. - g.z ), gd );
    }
    // Ringbruch der Caldera
    if ( uMagma.z > 0. ) { float d = vWeg - uMagma.z * ( 1. + .05 * ( y - uKammer.x ) * -.6 ); c *= 1. - .8 * strich( d + ( r3.r - .5 ) * .05, .03 ) * step( uKammer.x, y ); }
  }
  vec3 nn = normalize( vN + ( vec3( r3.r, r3.g, r2.g ) - .5 ) * .55 * buckel );
  vec3 o = c * ( uSonnenfarbe * ( .30 + .36 * max( dot( nn, uSonne ), 0. ) ) + umgebung( normalize( nn + vec3( 0., .5, 0. ) ) ) * .75 + vec3( .05, .06, .09 ) * uNacht ) + glueh * mix( 1., .30, uNacht );
  o *= 1. - .35 * smoothstep( .09, 0., vOben - y ) * step( y, vOben );
  gl_FragColor = vec4( o, 1. );
}`;
/** Boden im Ausschnitt: läuft von den Wänden weg ins Nichts aus, sonst steht bei weiter Öffnung eine Platte vor dem Block */
const BODEN_FS = /* glsl */ `varying vec3 vP; uniform vec2 uMitte, uWandA, uWandB; ${LICHT}
float weg( vec2 d, vec2 w ) { return length( d - w * max( dot( d, w ), 0. ) ); }
void main() { vec4 r = texture2D( uRausch, vP.xz * .21 ); vec2 d = vP.xz - uMitte; float a = smoothstep( 2.4, .2, min( weg( d, uWandA ), weg( d, uWandB ) ) ); gl_FragColor = vec4( vec3( .030, .024, .023 ) * ( .5 + r.r ) * ( uSonnenfarbe * .28 + umgebung( vec3( 0., 1., 0. ) ) * .5 ) * a, a ); }`;
const WOLKEN_FS = /* glsl */ `
varying vec3 vP; uniform float uIstSee;
${LICHT}
${WERTE.replace(", uSee,", ",")} uniform vec4 uSee;
void main() {
  float d = wolke( vP.xz ); vec2 r = ${HALB.toFixed(1)} - abs( vP.xz ); d *= smoothstep( 0., 1.6, min( r.x, r.y ) ) * smoothstep( 1.6, 4.2, length( vP.xz - uMitte ) ); if ( d < .01 ) discard;
  float zur = wolke( vP.xz + normalize( uSonne.xz ) * .35 ); vec3 c = vec3( .9 ) * ( uSonnenfarbe * ( .16 + .22 * clamp( 1. + ( d - zur ) * 1.6, 0., 1.6 ) ) + umgebung( vec3( 0., 1., 0. ) ) * .8 );
  gl_FragColor = vec4( c, 1. ) * d * .62;
}`;

export class Block {
  readonly gruppe = new THREE.Group(); readonly w = neueWerte(); readonly meer: THREE.Mesh; readonly see: THREE.Mesh; readonly wolken: THREE.Mesh; private boden: THREE.Mesh;
  /** Schichtgrenzen beider Wände (halbe Genauigkeit, damit die Grafikkarte zwischen den Spalten mitteln darf) */
  readonly grenzen = new Uint16Array(SPALTEN * REIHEN * 2); readonly arten = new Uint8Array(REIHEN * 4); private tG: THREE.DataTexture; private tA: THREE.DataTexture; private weg: { dispose(): void }[] = [];

  /** 255 = See, eine Zelle über das Ufer hinaus */
  readonly umriss: Uint8Array; private tU: THREE.DataTexture;

  constructor(u: Uniforms, gel: Gelaende, guete: Guete) {
    const e = { ...gel.eigen, ...this.w }, dazu = (g: THREE.BufferGeometry, m: THREE.Material, ordnung = 0) => { const n = new THREE.Mesh(g, m); n.frustumCulled = false; n.renderOrder = ordnung; this.gruppe.add(n); this.weg.push(g, m); return n; };
    this.tG = new THREE.DataTexture(this.grenzen, SPALTEN, REIHEN * 2, THREE.RedFormat, THREE.HalfFloatType); this.tG.magFilter = this.tG.minFilter = THREE.LinearFilter; this.w.uSchicht.value = this.tG;
    this.tA = new THREE.DataTexture(this.arten, REIHEN, 1, THREE.RGBAFormat); this.w.uArt.value = this.tA; 
    this.umriss = new Uint8Array(gel.n * gel.n); this.tU = new THREE.DataTexture(this.umriss, gel.n, gel.n, THREE.RedFormat); this.tU.magFilter = this.tU.minFilter = THREE.LinearFilter; this.tU.unpackAlignment = 1; this.w.uUmriss.value = this.tU; this.weg.push(this.tG, this.tA, this.tU);
    const D = [170, 260, 380][guete], land = new THREE.PlaneGeometry(BREIT, BREIT, D, D); land.rotateX(-Math.PI / 2); dazu(land, stoff(u, e, LAND_VS, LAND_FS));
    const s: number[] = [], o: number[] = [], art: number[] = [], idx: number[] = [], n = [120, 180, 260][guete];
    for (let a = 0; a < 6; a++) { const m = a < 2 ? n : Math.round(n * .7), ab = s.length; for (let i = 0; i <= m; i++) { s.push(i / m, i / m); o.push(0, 1); art.push(a, a); if (i < m) { const k = ab + i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(s.length * 3), 3)); for (const [name, w] of [["aS", s], ["aOben", o], ["aArt", art]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(w, 1)); g.setIndex(idx);
    dazu(g, stoff(u, e, WAND_VS, WAND_FS, { side: THREE.DoubleSide }));
    const flach = () => { const p = new THREE.PlaneGeometry(BREIT, BREIT); p.rotateX(-Math.PI / 2); return p; }, durch = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;
    this.meer = dazu(flach(), stoff(u, { ...e, uIstSee: { value: 0 } }, FLACH_VS, MEER_FS, durch), 6); this.see = dazu(flach(), stoff(u, { ...e, uIstSee: { value: 1 } }, FLACH_VS, MEER_FS, durch), 6);
    this.wolken = dazu(flach(), stoff(u, { ...e, uIstSee: { value: 0 } }, "varying vec3 vP; void main() { vP = position + vec3( 0., 4.6, 0. ); gl_Position = projectionMatrix * viewMatrix * vec4( vP, 1. ); }", WOLKEN_FS, { ...durch, side: THREE.DoubleSide }), 7);
    this.boden = dazu(flach(), stoff(u, this.w, "varying vec3 vP; void main() { vP = ( modelMatrix * vec4( position, 1. ) ).xyz; gl_Position = projectionMatrix * viewMatrix * vec4( vP, 1. ); }", BODEN_FS, { ...durch, side: THREE.DoubleSide }), 6);
  }
  umrissNeu() { this.tU.needsUpdate = true; }
  schichtenNeu() { this.tG.needsUpdate = this.tA.needsUpdate = true; }
  tief(y: number) { this.w.uBoden.value = y; this.boden.position.y = y; }
  entsorge() { for (const x of this.weg) x.dispose(); }
}
