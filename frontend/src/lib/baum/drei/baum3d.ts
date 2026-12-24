/**
 * Der Baum auf der Grafikkarte: Holz, Laub und Wurzeln. Wachstum, Jahreszeit und Wind laufen im Shader;
 * von außen ändern sich nur Uniforms.
 */
import * as THREE from "three";
import { maleLaub, maleRinde } from "./bilder";
import { baueGerippe } from "./gerippe";
import { KNOTEN, LICHT, RAUSCHEN, stoff, TIEFE_FS, WIND, type Guete, type Uniforms } from "./kit";
import { baueLaub, BLATT, BUESCHEL, LAUBMASS, ZWEIG } from "./laub";
import { baueGeruest, baueWurzeln, hoehenTafel, STUFEN, WUCHS, type Baumart, type Geruest } from "./wuchs";

const f3 = (h: string) => { const c = new THREE.Color(h); return `vec3( ${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)} )`; };

interface Farben { rinde: [string, string]; jung: string; oben?: [string, string]; moos: number; fruehling: [string, string]; sommer: [string, string]; herbst: [string, string, string] }
/** Rinde: Tiefe und Fläche; oben: Spiegelrinde der Kiefer */
export const FARBEN: Record<Baumart, Farben> = {
  buche: { rinde: ["#3f433d", "#6d7067"], jung: "#6b665b", moos: .8, fruehling: ["#6d9a35", "#9bc255"], sommer: ["#1f3f14", "#46691f"], herbst: ["#a34d14", "#d98a22", "#7a3a16"] },
  stieleiche: { rinde: ["#241d17", "#77695a"], jung: "#6b6352", moos: .7, fruehling: ["#87993a", "#aab556"], sommer: ["#21391a", "#475f25"], herbst: ["#7a5a1f", "#a98432", "#5f4119"] },
  birke: { rinde: ["#2b2624", "#bdb9ae"], jung: "#5a3c30", moos: .25, fruehling: ["#83aa3f", "#a9c95c"], sommer: ["#2f571d", "#5b822c"], herbst: ["#dcae22", "#f0d048", "#b98a1c"] },
  waldkiefer: { rinde: ["#33241b", "#86705d"], oben: ["#7c4522", "#c47c45"], jung: "#7a6a4a", moos: .2, fruehling: ["#5d7f45", "#7f9c58"], sommer: ["#1f3823", "#4a6339"], herbst: ["#3a5c40", "#5d7f56", "#8a7a3a"] },
  fichte: { rinde: ["#3c2d24", "#83695a"], jung: "#7b5a3c", moos: .35, fruehling: ["#6a9440", "#86a94f"], sommer: ["#10281a", "#2a4a26"], herbst: ["#1b3d22", "#30592e", "#6a5a2a"] },
};

/** Farbleiter der Astordnungen (Fraktal-Ansicht): Trieb → Stamm, dunkelblau nach gelb, auch für Farbfehlsichtige geordnet */
export const ORDNUNGSFARBEN = ["#5fd0ff", "#5f9bff", "#8a75ff", "#c65ce6", "#f2589e", "#ff7d57", "#ffb340", "#ffe66b"];

const HOLZ_VS = /* glsl */ `
attribute float aKnoten, aAnsatz; attribute vec2 aRing, aUv;
varying vec3 vP, vN, vT, vQ; varying vec2 vUv; varying float vR, vFuss, vZufall, vOrdnung, vDrin, vAlt;
uniform sampler2D uMarke; uniform float uTot, uFraktal, uPunkt, uSchnittD, uZerfall, uSicht; uniform vec2 uSchnittN;
${WIND}
${KNOTEN}
void main() {
  int i = int( aKnoten + .5 );
  vec4 a = K( i, 0 ), b = K( i, 1 ), u = K( i, 2 ), t = K( i, 3 ), s = K( i, 6 );
  vec3 c = aAnsatz > .5 && b.x >= 0. ? K( int( b.x + .5 ), 0 ).xyz : ortVon( a, b );
  float r = dickeVon( i, a, b );
  vFuss = 0.;
  vec3 v = cross( t.xyz, u.xyz ), n = aRing.x * u.xyz + aRing.y * v;
  #ifdef KRONE
    // Wurzelanläufe: Der Stamm geht unten in Rippen über
    float alt = smoothstep( .02, .3, uStammR ), fuss = s.x * exp( -max( c.y, 0. ) / ( uStammR * 1.7 + 1e-4 ) );
    float w = atan( aRing.y, aRing.x ), rippe = pow( .5 + .5 * cos( w * 5. + sin( w * 2. + 1.3 ) * 1.4 ), 1.5 );
    r *= 1. + fuss * ( .22 + .8 * rippe ) * alt + .1 * alt * s.x * sin( w * 3. + c.y * .7 );
    r *= 1. + aAnsatz * .3;
    c.y -= step( aKnoten, .5 ) * uStammR * .4;
    vFuss = fuss;
    // Abgebrochener Stamm (stehendes Totholz): zackiger Rand
    float bruch = uBruch + sin( w * 3. + 1. ) * uStammR * .8 + sin( w * 7. ) * uStammR * .4;
    if ( a.y > uBruch + uStammR * 1.4 || ( uBruch < 1e3 && s.x < .5 && anteilVon( i ) < .13 + .2 * t.w ) ) r = 0.;
    if ( s.x > .5 && uBruch < 1e3 ) c.y = min( c.y, bruch );
    // Zweige dünner als ein Bildpunkt behalten eine Mindestbreite, sonst verschwindet die Winterkrone in der Ferne
    if ( r > 0. ) r = max( r, length( cameraPosition - c ) * uPunkt * .34 );
    if ( uFraktal > .5 ) r = max( r, step( 1e-5, r ) * uHoehe * .0006 );
  #else
    r *= .62;
    r *= 1. + aAnsatz * .5;
    // Bodenprofil: Die Wurzeln liegen als Relief auf der Schnittwand
    if ( uSchnittD < 1e3 ) { float q = dot( c.xz, uSchnittN ); c.xz += uSchnittN * ( uSchnittD + r * .5 + .012 * abs( q ) - q ); r = r > 0. ? max( r, uSicht * .0011 ) : 0.; }
  #endif
  vec3 p = c + n * r;
  #ifdef KRONE
    p += wind( c, b.w, t.w ) * step( uTot, .5 );
  #endif
  p = ( uFall * vec4( p, 1. ) ).xyz; p.y *= 1. - .72 * uZerfall; n = mat3( uFall ) * n; vec3 lt = mat3( uFall ) * t.xyz;
  vP = p; vN = n; vT = lt; vUv = aUv; vR = r; vZufall = t.w; vQ = c; vAlt = clamp( ( uG - a.w ) / max( a.w, 1e-4 ), 0., 1. );
  vec4 m = texelFetch( uMarke, ivec2( i & 1023, i >> 10 ), 0 );
  vOrdnung = m.r * 25.5; vDrin = m.g;
  gl_Position = projectionMatrix * viewMatrix * vec4( p, 1. );
}`;

const HOLZ_FS = (art: Baumart) => {
  const f = FARBEN[art];
  return /* glsl */ `
varying vec3 vP, vN, vT, vQ; varying vec2 vUv; varying float vR, vFuss, vZufall, vOrdnung, vDrin, vAlt;
uniform sampler2D uRinde; uniform float uMoos, uSchnee, uNass, uTot, uZerfall, uFraktal, uFokus, uHoehe, uSaison; uniform vec3 uOrdnung[8];
${RAUSCHEN}
${LICHT}
void main() {
  if ( vR < 1e-6 ) discard;
  vec3 n = normalize( vN ), t = normalize( vT ), q = normalize( cross( t, n ) ), v = normalize( cameraPosition - vP );
  #ifdef ERDE
    float k = fbm( vUv * vec2( 6., 14. ), 3 );
    vec3 farbe = mix( ${f3("#8a6a48")}, ${f3("#d8bd94")}, k * .7 + .4 * smoothstep( .015, .0, vR ) );
    n = normalize( n + q * ( k - .4 ) * .5 );
    float s1 = .85, glanz = .02, ao = .75 + .25 * smoothstep( -.2, 0., vP.y );
    vec3 aus = beleuchte( farbe, s1, glanz, vec3( 0. ), ao, n, v, vP, 3. );
    aus += farbe * ( umgebung( vec3( 0., 1., 0. ) ) * .5 + uSonnenfarbe * .06 );
  #else
    vec4 r = texture2D( uRinde, vUv );
    // Jung glatt, mit der Dicke reißt die Borke auf
    float borke = smoothstep( ${art === "buche" ? ".03, .3" : art === "birke" ? ".012, .05" : ".02, .16"}, vR ), hoehe = r.b;
    vec2 g = ( r.rg - .5 ) * 2. * mix( .25, ${art === "stieleiche" || art === "waldkiefer" ? "1.7" : art === "fichte" ? "1.2" : ".7"}, borke );
    vec3 m = normalize( n + q * g.x - t * g.y );
    vec3 alt = mix( ${f3(f.rinde[0])}, ${f3(f.rinde[1])}, smoothstep( .05, .8, hoehe ) );
    ${art === "buche" ? `alt = mix( alt, ${f3("#8b8e80")}, r.a * .5 ); alt = mix( alt, ${f3("#5f6f4c")}, .5 * smoothstep( .5, .75, fbm( vQ.xy * 2.3 + vQ.z, 4 ) ) );` : ""}
    ${art === "stieleiche" ? `alt *= .82 + .36 * r.a;` : ""}
    ${art === "birke" ? `// Am Fuß alter Birken reißt die weiße Rinde schwarz und rautenförmig auf
    alt = mix( alt, ${f3("#262120")}, r.a * .92 ); alt = mix( alt, ${f3("#e8c9b2")}, .22 * fbm( vUv * vec2( 3., 9. ), 3 ) );
    float raute = smoothstep( .52, .6, fbm( vUv * vec2( 3.4, 1.7 ), 4 ) + .34 * smoothstep( 2.4, 0., vQ.y ) * smoothstep( .08, .2, vR ) - .06 );
    alt = mix( alt, ${f3("#2a2523")} * ( .6 + r.b * .8 ), raute );` : ""}
    ${art === "waldkiefer" ? `// Spiegelrinde: oben dünn und fuchsrot
    float spiegel = smoothstep( .3, .62, vQ.y / max( uHoehe, .1 ) + ( r.a - .5 ) * .2 ) * smoothstep( 4., 12., uHoehe );
    alt = mix( alt, mix( ${f3(f.oben![0])}, ${f3(f.oben![1])}, smoothstep( .2, .9, r.a * .6 + hoehe * .5 ) ), spiegel ); m = normalize( mix( m, n, spiegel * .7 ) );` : ""}
    ${art === "fichte" ? `alt = mix( alt, ${f3("#8d5b41")}, r.a * .4 );` : ""}
    // Grüner Spross → brauner Zweig → Borke
    vec3 jung = mix( ${f3("#7f9a4a")}, ${f3(f.jung)}, smoothstep( .2, .8, vAlt + smoothstep( .002, .008, vR ) ) );
    vec3 farbe = mix( jung, alt, borke );
    float ao = mix( 1., .45 + .55 * hoehe, borke );
    // Moos: unten, auf der Wetterseite und auf waagerechten Ästen
    float feucht = fbm( vQ.xz * 2.1 + vQ.y * 1.3, 4 ) + fbm( vUv * 23., 3 ) * .45 - .22;
    float moos = smoothstep( .45, .7, feucht + ( .35 * exp( -vQ.y / max( uHoehe * .06, .3 ) ) + .24 * max( n.y, 0. ) + .16 * dot( n.xz, vec2( -.7, .7 ) ) ) * uMoos * ${(f.moos * 1.5).toFixed(2)} + uZerfall * ( .5 + n.y * .6 ) - .25 ) * smoothstep( .05, .14, vR );
    vec3 gruen = mix( ${f3("#33481a")}, ${f3("#7f9733")}, fbm( vUv * 60., 3 ) );
    farbe = mix( farbe, gruen, moos * .92 ); m = normalize( mix( m, n + ( fbm( vUv * 90., 2 ) - .4 ) * .5, moos ) ); ao = mix( ao, .9, moos );
    // Totholz: Rinde blättert ab, das Holz wird silbergrau
    float ab = smoothstep( 0., .12, uTot * 1.25 - fbm( vUv * vec2( 2., 1.2 ) + 4., 4 ) * 1.15 );
    vec3 kahl = mix( ${f3("#6f6254")}, ${f3("#b3a896")}, fbm( vUv * vec2( 34., 2. ), 4 ) );
    farbe = mix( farbe, kahl, ab * ( 1. - moos ) );
    // Modernder Stamm: dunkel, rotbraun, würfelig
    farbe = mix( farbe, mix( ${f3("#2b1a10")}, ${f3("#6d3f22")}, fbm( vUv * vec2( 9., 9. ), 4 ) ), clamp( uZerfall * 1.1 - .15, 0., .85 ) * ( 1. - moos ) );
    farbe *= 1. - uNass * .45;
    float weiss = smoothstep( .35, .75, n.y + ( fbm( vUv * 13., 3 ) - .5 ) * .5 ) * uSchnee;
    farbe = mix( farbe, vec3( .9, .93, .97 ), weiss ); m = normalize( mix( m, n, weiss ) ); ao = mix( ao, 1., weiss );
    ao *= 1. - .35 * vFuss * smoothstep( .1, 0., vQ.y / max( uHoehe * .02, .02 ) );
    vec3 aus = beleuchte( farbe, mix( .82, .35, uNass ), mix( .025, .05, uNass ), vec3( 0. ), ao, m, v, vP, 2.4 );
    if ( uFraktal > .001 ) {
      int o = clamp( int( vOrdnung + .5 ) - 1, 0, 7 );
      vec3 fr = uOrdnung[ o ] * ( .3 + .75 * pow( max( dot( n, v ), 0. ), .7 ) ) * 1.15;
      fr *= mix( 1., mix( .09, 1.15, vDrin ), uFokus );
      aus = mix( aus, fr, uFraktal );
    }
  #endif
  gl_FragColor = vec4( aus, 1. );
}`;
};

const LAUB_VS = /* glsl */ `
attribute float aKnoten; attribute vec4 aRichtung, aWerte;
uniform float uEben, uKahl, uFraktal, uTot, uAnteil, uDauer;
varying vec2 vUv; varying vec3 vP, vN, vS, vD, vAussen; varying float vZufall, vInnen, vDa, vLicht;
${WIND}
${KNOTEN}
void main() {
  int i = int( aKnoten + .5 );
  float geb = aWerte.z, tod = aWerte.w, z = aWerte.y;
  float da = smoothstep( geb, geb * 1.09 + 1e-6, uG ) * ( 1. - smoothstep( tod * .96, tod, uG ) );
  if ( fract( z * 7.31 ) < uKahl || fract( z * 91.7 ) > uAnteil || uTot > .02 || uFraktal > .5 ) da = 0.;
  if ( da <= 0. ) { gl_Position = vec4( 2., 2., 2., 1. ); return; }
  vec4 a = K( i, 0 ), b = K( i, 1 ), t = K( i, 3 );
  vec3 c = ortVon( a, b ), d = aRichtung.xyz;
  // Zweigebene: Buche und Fichte breiten ihre Zweige waagerecht aus, die übrigen stehen in alle Richtungen
  vec3 s = normalize( cross( d, abs( d.y ) > .95 ? vec3( 1., 0., 0. ) : vec3( 0., 1., 0. ) ) ), n = cross( s, d );
  float w = aRichtung.w * uEben, cw = cos( w ), sw = sin( w );
  vec3 s2 = s * cw + n * sw; n = n * cw - s * sw; s = s2;
  float g = aWerte.x * ( .4 + .6 * da );
  // Flattern: um den Stiel drehen, außen am stärksten
  float b1 = boe( c ), fl = uWind.z * ( .1 * sin( uZeit * ( 4. + z * 3. ) + z * 50. ) + .07 * sin( uZeit * 9.3 + z * 90. ) ) * ( .3 + b1 );
  vec3 q = position;
  q.z += fl * q.y * 1.4 + abs( q.x ) * fl * .8;
  vec3 p = c + ( s * q.x + d * q.y + n * q.z ) * g;
  p += wind( c, b.w, t.w );
  p = ( uFall * vec4( p, 1. ) ).xyz;
  #ifdef EINZELN
    vUv = uv;
  #else
    vUv = vec2( ( uv.x + step( .5, fract( z * 13.7 ) ) ) * .5, uv.y );   // zwei Spielarten nebeneinander
  #endif
  vZufall = z;
  vN = normalize( s * normal.x + d * normal.y + n * normal.z ); vS = s; vD = d; vP = p;
  #ifdef KEGEL
    vAussen = normalize( vec3( p.x, length( p.xz ) * .55 + uHoehe * .01, p.z ) );   // Fichte: Kegelmantel, bis unten im Licht
  #else
    vec3 mitte = vec3( 0., uHoehe * .58, 0. );
    vAussen = normalize( ( p - mitte ) * vec3( 1., .8, 1. ) + vec3( 0., uHoehe * .06, 0. ) );
  #endif
  // Früh geborenes Laub sitzt tief in der Krone
  vInnen = clamp( ( uG - geb ) / ( geb * uDauer ), 0., 1. );
  vLicht = clamp( .5 + .5 * p.y / uHoehe - vInnen * .5, 0., 1. ); vDa = da;
  gl_Position = projectionMatrix * viewMatrix * vec4( p, 1. );
}`;

/** Jahreszeit je Blatt: Saison 0 = Frühlingsbeginn, 0,75 = Winterbeginn */
const LAUB_ZEIT = (nadel: boolean) => /* glsl */ `
uniform sampler2D uLaubA, uLaubB; uniform float uSaison, uTrocken, uWelk, uKante;
varying vec2 vUv; varying vec3 vP, vN, vS, vD, vAussen; varying float vZufall, vInnen, vDa, vLicht;
vec4 A; vec4 B; float nr, gruen;
float blattDa() {
  ${nadel ? "return 1.;" : `
  float auf = .012 + ( 1. - vLicht ) * .04 + nr * .03, an = .53 + nr * .1, ab = min( .745, an + .07 + fract( nr * 7. ) * .06 ) - uTrocken * .12 * nr;
  float da = smoothstep( auf, auf + .05, uSaison );
  float weg = step( ab, uSaison );
  // Junge Buchen und Eichen behalten braunes Laub bis ins Frühjahr
  if ( fract( nr * 23. ) < uWelk ) { weg = 0.; da = max( da, step( uSaison, auf ) ); }
  return ( 1. - weg ) * step( A.g, da * 1.02 ) * step( .001, da );`}
}
// Deckung: Kanten bleiben auch in der Ferne scharf und das Laub dünnt nicht aus
float deckung() {
  A = texture2D( uLaubA, vUv ); B = texture2D( uLaubB, vUv ); nr = fract( A.r * 3.7 + vZufall * 5.3 );
  vec2 dx = dFdx( vUv ) * uKante, dy = dFdy( vUv ) * uKante;
  float stufe = max( 0., .5 * log2( max( dot( dx, dx ), dot( dy, dy ) ) ) );
  gruen = A.a * blattDa(); float d = max( gruen * ( 1. + stufe * .1 ), B.b * ( .95 + stufe * .45 ) );
  // Nah: scharfer Blattrand. Fern: halb durchsichtig, sonst sähe jeder Zweig wie ein einziges großes Blatt aus
  return mix( clamp( ( d - .5 ) / max( fwidth( d ), 1e-3 ) + .5, 0., 1. ), clamp( d, 0., 1. ), smoothstep( 1.2, 3.2, stufe ) );
}
`;

const LAUB_FS = (art: Baumart, nadel: boolean) => {
  const f = FARBEN[art];
  return /* glsl */ `
uniform float uSchnee, uNass, uRund;
#ifdef WEICH
  #define SCHWELLE .12
#else
  #define SCHWELLE ( .25 + .5 * zu1( gl_FragCoord.xy ) )
#endif
${RAUSCHEN}
${LICHT}
${LAUB_ZEIT(nadel)}
void main() {
  float d = deckung();
  vec3 v = normalize( cameraPosition - vP ), flach = normalize( vN );
  // Karten, die man von der Kante sieht, ausblenden
  d *= smoothstep( .04, .22, abs( dot( flach, v ) ) + ${nadel ? ".04" : "0."} );
  if ( d < SCHWELLE ) discard;
  float laub = smoothstep( -.05, .05, gruen - B.b * .95 );
  vec2 k = ( B.rg - .5 ) * 2.;
  vec3 n = normalize( flach + vS * k.x * 1.1 + vD * k.y * 1.1 );
  if ( dot( n, v ) < 0. ) n = -n;
  // Blattnormale mit der Kronenform mischen: So wirkt die Krone als Körper
  n = normalize( mix( n, vAussen, ${nadel ? "uRund * 1.15" : "uRund"} ) );
  float ton = fract( nr * 11. ), sonnig = clamp( vLicht * .8 + ton * .35 - .05, 0., 1. );
  vec3 fr = mix( ${f3(f.fruehling[0])}, ${f3(f.fruehling[1])}, sonnig ), so = mix( ${f3(f.sommer[0])}, ${f3(f.sommer[1])}, sonnig );
  ${nadel ? `// Maitriebe: Die Spitzen sind im Frühling hellgrün
  float mai = smoothstep( .02, .1, uSaison ) * ( 1. - smoothstep( .2, .42, uSaison ) );
  vec3 farbe = mix( so, fr, mai * smoothstep( .45, .8, vUv.y ) );
  farbe = mix( farbe, ${f3(f.herbst[2])}, uTrocken * .75 * step( nr, uTrocken * .22 ) );   // Dürre: nur ein Teil der älteren Nadeln wird braun`
    : `float an = .53 + nr * .1;
  vec3 farbe = mix( fr, so, smoothstep( .1, .24, uSaison + nr * .04 ) );
  vec3 he = ton < .34 ? ${f3(f.herbst[0])} : ton < .7 ? ${f3(f.herbst[1])} : ${f3(f.herbst[2])};
  // Verfärbung vom Rand zur Mittelrippe, außen in der Krone zuerst
  float t = clamp( ( uSaison + uTrocken * .07 - an + .05 * sonnig ) / .075, 0., 1. );
  farbe = mix( farbe, mix( ${f3("#b9a52e")}, he, smoothstep( .35, 1., t ) ), smoothstep( 0., .5, t + ( A.g - .5 ) * .2 ) );
  if ( uSaison >= .74 || uSaison < .06 ) farbe = mix( farbe, ${f3("#8a5a2c")}, step( fract( nr * 23. ), uWelk ) );`}
  farbe *= .55 + A.b * .75;
  farbe = mix( ${f3(f.jung)}, farbe, laub );
  farbe *= 1. - uNass * .15;
  float ao = ${nadel ? "( .5 + .5 * smoothstep( .35, .75, A.b ) ) * " : ""}mix( 1., ${nadel ? ".3" : ".34"}, vInnen * vInnen ) * ( .62 + .38 * clamp( vAussen.y + .75, 0., 1. ) );
  vec3 durch = laub * farbe * ${nadel ? "vec3( .4, .45, .2 )" : "vec3( 1.25, 1.35, .42 )"} * ( 1. - uNass * .2 );
  float weiss = uSchnee * smoothstep( .1, .6, abs( vN.y ) + ( ra2( vP.xz * 3. + vP.y ) - .5 ) * .9 ) * mix( .4, 1., smoothstep( -.7, .3, vAussen.y ) ) * ${nadel ? ".9" : ".6"};
  farbe = mix( farbe, vec3( .88, .92, .97 ), weiss ); durch *= 1. - weiss;
  vec3 aus = beleuchte( farbe, ${nadel ? ".62" : ".5"} - uNass * .25, ${nadel ? ".03" : ".045"}, durch, ao, n, v, vP + vAussen * uTexel, 3. );
  gl_FragColor = vec4( aus, d );
}`;
};

const LAUB_TIEFE = (nadel: boolean) => /* glsl */ `${LAUB_ZEIT(nadel)} void main() { if ( deckung() < .42 ) discard; gl_FragColor = vec4( 1. ); }`;

/** Zwei gekreuzte, leicht gebogene Flächen (Zweig) */
function kartenform(flaechen: number, biegung: number): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let k = 0; k < flaechen; k++) {
    const w = k / flaechen * Math.PI + (k ? .2 : 0), c = Math.cos(w), s = Math.sin(w), o = pos.length / 3;
    for (let j = 0; j <= 2; j++) for (const x of [-.5, 0, .5]) {
      const y = j / 2, z = -biegung * (y * y) - Math.abs(x) * biegung * .7;
      pos.push(x * c - z * s, y, x * s + z * c);
      const nx = Math.sign(x) * biegung * .7, l = Math.hypot(nx, 2 * biegung * y, 1);
      nor.push((nx * c - s) / l, 2 * biegung * y / l, (nx * s + c) / l); uv.push(x + .5, y);
    }
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const a = o + j * 3 + i; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Ein einzelnes Blatt mit Falte und hängender Spitze */
function blattform(): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(1, 1, 8, 12); g.translate(0, .5, 0);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, Math.abs(x) * .32 - y * y * .22 + Math.sin(y * 9) * Math.abs(x) * .05); }
  g.computeVertexNormals();
  return g;
}

export interface Laubteil { netz: THREE.Mesh; schatten: THREE.Mesh }

export class Baum3D {
  readonly art: Baumart;
  readonly krone: Geruest; readonly wurzeln: Geruest;
  readonly tafel: { g: Float32Array; h: Float32Array };
  readonly gruppe = new THREE.Group();
  /** Was Schatten wirft (eigene Szene, nur Tiefe) */
  readonly schatten = new THREE.Group();
  readonly wurzelnetz: THREE.Mesh;
  readonly knotenKrone: THREE.DataTexture; readonly knotenWurzel: THREE.DataTexture;
  readonly eigen = {
    uKahl: { value: 0 }, uAnteil: { value: 1 }, uWelk: { value: 0 }, uRund: { value: .68 },
    uMarke: { value: null as THREE.Texture | null }, uOrdnung: { value: ORDNUNGSFARBEN.map(f => new THREE.Color(f)) },
  };
  readonly marke: Uint8Array;
  private weg: { dispose(): void }[] = [];
  readonly bilder: ReturnType<typeof maleLaub>;
  private dicke: Float32Array;

  constructor(renderer: THREE.WebGLRenderer, u: Uniforms, art: Baumart, seed: number, licht: number, readonly durchmesser: number, guete: Guete) {
    this.art = art;
    // Das Gerüst ist auf jedem Gerät gleich, sonst wichen die Zahlen der Fraktal-Ansicht voneinander ab; gespart wird am Laub
    const menge = [.45, .8, 1][guete], g = this.krone = baueGeruest(art, seed, licht, 1);
    this.wurzeln = baueWurzeln(art, seed);
    this.tafel = hoehenTafel(g);
    const R = durchmesser / 2, rinde = maleRinde(renderer, art, guete ? 1024 : 512);
    const krone = baueGerippe(g, R, guete ? 1 : .7), wurzel = baueGerippe(this.wurzeln, R * .6, .6);
    this.dicke = krone.dicke; this.knotenKrone = krone.knoten; this.knotenWurzel = wurzel.knoten;
    const hoch = Math.ceil(Math.max(g.n, this.wurzeln.n) / 1024);
    this.marke = new Uint8Array(1024 * hoch * 4);
    const marke = new THREE.DataTexture(this.marke, 1024, hoch, THREE.RGBAFormat, THREE.UnsignedByteType); marke.needsUpdate = true;
    this.eigen.uMarke.value = marke;
    this.weg.push(rinde, krone.knoten, krone.geometrie, wurzel.knoten, wurzel.geometrie, marke);

    const holzU = { ...this.eigen, uKnoten: { value: krone.knoten }, uRinde: { value: rinde.texture } };
    const holz = stoff(u, holzU, HOLZ_VS, HOLZ_FS(art), { defines: { KRONE: "" } });
    this.gruppe.add(this.netz(krone.geometrie, holz));
    this.schatten.add(this.netz(krone.geometrie, stoff(u, holzU, HOLZ_VS, TIEFE_FS, { defines: { KRONE: "" }, side: THREE.DoubleSide })));
    this.wurzelnetz = this.netz(wurzel.geometrie, stoff(u, { ...this.eigen, uKnoten: { value: wurzel.knoten }, uRinde: { value: rinde.texture } }, HOLZ_VS, HOLZ_FS(art), { defines: { ERDE: "" } }));
    this.gruppe.add(this.wurzelnetz);

    // Laub: je Sorte ein Aufruf
    const nadel = art === "fichte" || art === "waldkiefer", l = baueLaub(g, art, seed, menge * 1.35), S = guete === 2 ? 1024 : 512;
    this.bilder = maleLaub(art, S);
    const eben = art === "buche" ? .22 : 1;
    for (const [sorte, bild, form, kante] of [
      [BUESCHEL, this.bilder.bueschel, kartenform(2, art === "birke" ? .1 : .2), S * 2],
      [ZWEIG, this.bilder.zweig, kartenform(nadel ? 3 : 2, .14), S],
      [BLATT, this.bilder.blatt, blattform(), S / 2],
    ] as const) {
      const wahl: number[] = [];
      for (let i = 0; i < l.n; i++) if (l.sorte[i] === sorte) wahl.push(i);
      this.weg.push(form);
      if (!wahl.length) continue;
      const geo = new THREE.InstancedBufferGeometry(); geo.index = form.index; geo.setAttribute("position", form.attributes.position); geo.setAttribute("normal", form.attributes.normal); geo.setAttribute("uv", form.attributes.uv);
      const nimm = (a: Float32Array, n: number) => { const o = new Float32Array(wahl.length * n); wahl.forEach((i, k) => { for (let j = 0; j < n; j++) o[k * n + j] = a[i * n + j]; }); return new THREE.InstancedBufferAttribute(o, n); };
      geo.setAttribute("aKnoten", nimm(l.knoten, 1)); geo.setAttribute("aRichtung", nimm(l.richtung, 4)); geo.setAttribute("aWerte", nimm(l.werte, 4));
      geo.instanceCount = wahl.length; geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
      const lu = { ...this.eigen, uKnoten: { value: krone.knoten }, uLaubA: { value: bild[0] }, uLaubB: { value: bild[1] }, uKante: { value: kante }, uEben: { value: sorte === BLATT ? .25 : eben }, uDauer: { value: WUCHS[art].laubdauer - 1 } };
      if (sorte === BLATT) lu.uRund = { value: .12 } as typeof lu.uRund;
      const einzeln = { ...(sorte === BLATT ? { EINZELN: "" } : {}), ...(guete ? { WEICH: "" } : {}), ...(art === "fichte" ? { KEGEL: "" } : {}) };
      this.gruppe.add(this.netz(geo, stoff(u, lu, LAUB_VS, LAUB_FS(art, nadel), { side: THREE.DoubleSide, alphaToCoverage: guete > 0, defines: einzeln })));
      this.schatten.add(this.netz(geo, stoff(u, lu, LAUB_VS, LAUB_TIEFE(nadel), { side: THREE.DoubleSide, defines: einzeln })));
      this.weg.push(geo);
    }
    for (const b of [this.bilder.bueschel, this.bilder.zweig, this.bilder.blatt]) this.weg.push(...b);
  }

  private netz(g: THREE.BufferGeometry, m: THREE.Material) {
    const n = new THREE.Mesh(g, m); n.frustumCulled = false; this.weg.push(m);
    return n;
  }

  /** Mitte und Halbmesser (Anteil am Fuß) des Schafts in der Höhe h */
  schaft(h: number, ziel: THREE.Vector3): number {
    const g = this.krone; let b = 0;
    for (let i = 0; i < g.n; i++) if (g.schaft[i] && Math.abs(g.ort[i * 3 + 1] - h) < Math.abs(g.ort[b * 3 + 1] - h)) b = i;
    ziel.set(g.ort[b * 3], h, g.ort[b * 3 + 2]);
    return this.dicke[b * STUFEN + STUFEN - 1];
  }

  /** Größe eines Einzelblatts in m (für Falllaub) */
  get blattmass() { return LAUBMASS[this.art][0]; }

  entsorge() { for (const w of new Set(this.weg)) w.dispose(); }
}
