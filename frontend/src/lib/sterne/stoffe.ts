/**
 * Shader für »Sternenleben«: Sternoberfläche, Lichthof mit Strahlenkegeln, Gasnebel, Schwarzes Loch, Schnitt durch die Sonne.
 * Alle Größen in Radien des gezeigten Körpers. Farben kommen als lineares sRGB aus dem Modell (lib/sterne/modell.ts).
 */
import * as THREE from "three";

/** Räumliches Rauschen, kachelbar: R weiche Wolken, G Zellen (0 am Rand, 1 in der Mitte). Einmal gerechnet, dann nur gelesen. */
export function raumRauschen(n = 48): THREE.Data3DTexture {
  const ecke = (x: number, y: number, z: number, s: number) => { let h = Math.imul(x, 1597334673) ^ Math.imul(y, 381201580) ^ Math.imul(z, 1103515245) ^ Math.imul(s, 958282171); h = Math.imul(h ^ (h >>> 15), 2246822519); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
  const d = new Uint8Array(n * n * n * 2), Z = 6, P: number[] = []; for (let z = 0; z < Z; z++) for (let y = 0; y < Z; y++) for (let x = 0; x < Z; x++) P.push(x + ecke(x, y, z, 1), y + ecke(x, y, z, 2), z + ecke(x, y, z, 3));
  const wert = (x: number, y: number, z: number, p: number) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), g = (t: number) => t * t * (3 - 2 * t), u = g(x - i), v = g(y - j), w = g(z - k); let s = 0; for (let e = 0; e < 8; e++) { const a = e & 1, b = e >> 1 & 1, c = e >> 2; s += ecke((i + a) % p, (j + b) % p, (k + c) % p, p) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w); } return s; };
  for (let z = 0, o = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, o += 2) {
    let r = 0; for (let k = 0, a = .55, p = 3; k < 4; k++, a *= .5, p *= 2) r += a * wert(x / n * p, y / n * p, z / n * p, p); d[o] = Math.max(0, Math.min(1, (r - .5) * 1.7 + .5)) * 255;
    const a = x / n * Z, b = y / n * Z, c = z / n * Z; let d1 = 9, d2 = 9;
    for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const X = Math.floor(a) + i, Y = Math.floor(b) + j, W = Math.floor(c) + k, m = (t: number) => (t + Z) % Z, q = (m(W) * Z * Z + m(Y) * Z + m(X)) * 3, e = Math.hypot(P[q] - m(X) + X - a, P[q + 1] - m(Y) + Y - b, P[q + 2] - m(W) + W - c); if (e < d1) { d2 = d1; d1 = e; } else if (e < d2) d2 = e; }
    d[o + 1] = Math.min(1, (d2 - d1) * 1.7) * 255;
  }
  const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

export const KUGEL_VS = /* glsl */ `varying vec3 vN, vP, vS; void main() { vP = position; vN = normalize( mat3( modelMatrix ) * position ); vec4 w = modelMatrix * vec4( position, 1. ); vS = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

/** uZellen: wenige große Blasen (Riesen) bis feine Körnung (Sonne); uKorn: Stärke; uFleck: Sternflecken; uKeil: Schnitt offen */
export const STERN_FS = /* glsl */ `precision highp sampler3D;
varying vec3 vN, vP, vS; uniform sampler3D uRaum; uniform vec3 uKalt, uMitte, uHeiss; uniform float uZeit, uZellen, uKorn, uFleck, uHell, uKeil;
void main() {
  vec3 p = normalize( vP ); if ( uKeil > .5 && p.x > 0. && p.z > 0. ) discard;
  float t = uZeit * .012, mu = max( dot( normalize( vN ), normalize( vS ) ), 0. );
  vec3 w = vec3( texture( uRaum, p * .7 + t ).r, texture( uRaum, p.yzx * .7 - t ).r, texture( uRaum, p.zxy * .7 + t * .7 ).r ) - .5;
  float weich = texture( uRaum, p * uZellen * .5 + w * .25 + t * .8 ).r, z = texture( uRaum, p * uZellen + w * .22 + vec3( 0., t, 0. ) ).g, f = texture( uRaum, p * uZellen * 2.7 + w * .4 - t * 1.6 ).g;
  float fein = smoothstep( 3., 4., uZellen ), grob = texture( uRaum, p * 1.3 + w * .5 + t ).r;
  float h = mix( smoothstep( 0., .75, z ) * .55 + smoothstep( 0., .7, f ) * .22 + ( weich - .5 ) * .8 - .42, z * .30 + f * .16 - .17 + ( grob - .5 ) * .75 + ( texture( uRaum, p * 4.1 + w * .3 ).r - .5 ) * .55, fein ) * uKorn;
  float band = smoothstep( .66, .40, abs( p.y ) ) * smoothstep( .04, .16, abs( p.y ) ), s = texture( uRaum, p * .83 + vec3( .31, .05, t * .1 ) ).r * .55 + texture( uRaum, p * 2.7 ).r * .47 + ( texture( uRaum, p * 7. ).r - .5 ) * .16 - ( 1. - band ) * .5, fleck = uFleck * ( smoothstep( .80, .86, s ) * .45 + smoothstep( .87, .93, s ) * .75 ), fackel = uFleck * smoothstep( .62, .80, s ) * .22 * ( 1. - mu * .6 ); h += fackel;
  h -= fleck; float hell = clamp( .5 + h, 0., 1.1 );
  vec3 c = hell < .5 ? mix( uKalt * .10, uMitte * .62, hell * 2. ) : mix( uMitte * .62, uHeiss * 2.1, pow( hell * 2. - 1., 1.3 ) );
  float rand = 1. - .58 * ( 1. - mu ) - .18 * ( 1. - mu * mu ); c *= rand * mix( uKalt / max( uMitte, vec3( .05 ) ), vec3( 1. ), smoothstep( 0., .75, mu ) );
  gl_FragColor = vec4( c * uHell, 1. );
}`;

export const HOF_VS = /* glsl */ `varying vec2 vQ; uniform float uWeite; void main() { vQ = position.xy * uWeite; vec4 m = viewMatrix * modelMatrix * vec4( 0., 0., 0., 1. ); float s = length( modelMatrix[ 0 ].xyz ); m.xy += position.xy * uWeite * s; gl_Position = projectionMatrix * m; }`;
/** Lichthof und Korona; uStrahl: Kegel eines Neutronensterns entlang uAchse (in Bildkoordinaten) */
export const HOF_FS = /* glsl */ `precision highp sampler3D;
varying vec2 vQ; uniform sampler3D uRaum; uniform vec3 uFarbe, uAchse; uniform float uZeit, uWeite, uKorona, uStrahl, uStaerke;
void main() {
  float d = length( vQ ), a = max( d - .985, 0. ); vec2 n = vQ / max( d, .001 ); float rand = smoothstep( uWeite, uWeite * .55, d );
  float s = texture( uRaum, vec3( n * .55, uZeit * .006 + d * .035 ) ).r, fein = texture( uRaum, vec3( n * 1.9, uZeit * .01 + d * .06 ) ).r;
  float hof = .55 * exp( -a * 9. ) + .16 * exp( -a * 2.6 ) + .035 / ( 1. + a * a * 6. ), kor = uKorona * exp( -a * ( 2.1 - 1.4 * s ) ) * smoothstep( .38, .85, s * .7 + fein * .4 ) * .55;
  vec3 c = uFarbe * ( hof + kor ) * uStaerke * smoothstep( .94, 1., d );
  if ( uStrahl > 0. ) for ( int i = 0; i < 2; i++ ) { vec2 x = uAchse.xy * ( i == 0 ? 1. : -1. ); float z = uAchse.z * ( i == 0 ? 1. : -1. ), l = max( length( x ), .05 ), e = dot( vQ, x / l ), q = abs( dot( vQ, vec2( -x.y, x.x ) / l ) ), b = .10 + e * .17 / l; if ( e > 0. ) c += vec3( .42, .66, 1.25 ) * uStrahl * exp( -q * q / ( b * b ) ) * exp( -e / l * .32 ) * .55 * ( 1. + .8 * z ) * ( .75 + .5 * texture( uRaum, vec3( vQ * .3 - n * uZeit * .12, uZeit * .05 ) ).r ); c += vec3( .6, .8, 1.2 ) * uStrahl * pow( max( z, 0. ), 26. ) * .9 * exp( -d * .55 ); }
  gl_FragColor = vec4( c * rand, 1. );
}`;

const RAUMSTRAHL = /* glsl */ `precision highp sampler3D; uniform sampler3D uRaum; uniform float uZeit, uAnteil, uSchritte; uniform vec3 uLicht;
float fbm3( vec3 p ) { return texture( uRaum, p ).r * .6 + texture( uRaum, p * 2.17 + .3 ).r * .28 + texture( uRaum, p * 4.6 + .7 ).r * .12; }`;
export const NEBEL_VS = /* glsl */ `varying vec3 vO, vR; void main() { mat4 u = inverse( modelMatrix ); vO = ( u * vec4( cameraPosition, 1. ) ).xyz; vR = position - vO; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }`;
/** uArt 0 Wolke mit Scheibe und Jets, 1 planetarischer Nebel, 2 Supernova */
export const NEBEL_FS = /* glsl */ `varying vec3 vO, vR; uniform int uArt; ${RAUMSTRAHL}
void main() {
  vec3 r = normalize( vR ); float b = dot( vO, r ), k = b * b - dot( vO, vO ) + 1.; if ( k < 0. ) discard; k = sqrt( k );
  float t0 = max( -b - k, 0. ), t1 = -b + k, dt = ( t1 - t0 ) / uSchritte, t = t0 + dt * fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) ); vec3 licht = vec3( 0. ); float durch = 1., A = uAnteil;
  for ( int i = 0; i < 64; i++ ) {
    if ( float( i ) >= uSchritte || durch < .02 ) break; vec3 p = vO + r * t; t += dt; float d = length( p ), rand = smoothstep( 1., .72, d ), dichte = 0.; vec3 f = vec3( 0. ), glut = vec3( 0. );
    if ( uArt == 0 ) {
      float q = length( p.xz ), eng = mix( 1., .62, A ), w = atan( p.z, p.x ) + ( .5 / ( q + .16 ) ) * ( .3 + A * 1.5 ); vec3 s = vec3( cos( w ) * q, p.y, sin( w ) * q ) / eng;
      float n = fbm3( s * .62 + vec3( 0., uZeit * .003, .13 ) ), m = texture( uRaum, s * 2.3 + n * .5 ).g, form = n * 1.25 - d * d * .42 / eng - .16 * ( 1. - m );
      float huelle = smoothstep( .36, .60, form - .30 * smoothstep( .25, 1., A ) * smoothstep( .95, .3, d ) ) * ( 1. - .5 * A ), trichter = smoothstep( .9, 2.2, abs( p.y ) / ( q + .05 ) ) * smoothstep( .3, .7, A ); huelle *= 1. - .85 * trichter;
      float scheibe = exp( -pow( p.y / ( .012 + q * .055 ), 2. ) ) * smoothstep( .62, .12, q ) * smoothstep( .03, .09, q ) * smoothstep( .25, .8, A ) * ( .45 + .9 * texture( uRaum, vec3( q * 2.6, .3, .1 ) ).r );
      dichte = ( huelle * 4.5 + scheibe * 13. ) * rand; float nah = 1. / ( 1. + d * d * 30. ), kante = smoothstep( .62, .36, form );
      f = mix( vec3( .035, .016, .022 ), vec3( .16, .055, .03 ), n ) + mix( vec3( .02, .10, .19 ), vec3( .62, .17, .035 ), smoothstep( .78, .22, d + ( n - .5 ) * .7 ) ) * kante * kante * .75 + ( uLicht * .8 + vec3( .5, .18, .05 ) ) * nah * ( .15 + 4. * A * A );
      float jet = exp( -pow( q / ( .010 + abs( p.y ) * .035 ), 2. ) ) * smoothstep( .95, .3, d ) * smoothstep( .40, .7, A ) * smoothstep( 1., .88, A ); glut = vec3( 1.3, .35, .6 ) * jet * ( .3 + 2.2 * pow( texture( uRaum, vec3( .3, p.y * 1.3 - sign( p.y ) * uZeit * .10, .6 ) ).r, 2. ) ) * 7.;
      glut += vec3( .9, .34, .10 ) * nah * trichter * n * 2.2;
    } else if ( uArt == 1 ) {
      float gr = .14 + .62 * sqrt( A ), e = length( p * vec3( 1.16, .84, 1.16 ) ); vec3 r3 = normalize( p ) * .55; float n = fbm3( r3 * .8 + .2 ), netz = pow( 1. - abs( 2. * fbm3( r3 * 2.1 + .4 + e * .25 ) - 1. ), 10. ), z = pow( 1. - texture( uRaum, r3 * 2.6 + n * .4 ).g, 5. );
      float x = e - gr - ( n - .5 ) * .22, sch = exp( -pow( x / ( .016 + gr * .045 ), 2. ) ), innen = exp( -pow( ( x + gr * .15 ) / ( gr * .10 ), 2. ) ), strahl = pow( texture( uRaum, normalize( p ) * 1.9 ).r, 5. ) * 5.;
      glut = ( vec3( 1.7, .16, .04 ) * sch * ( .10 + 2.4 * netz + 1.8 * z ) + vec3( .02, .62, .55 ) * innen * ( .12 + 1.3 * netz + .5 * n ) + vec3( .03, .10, .42 ) * smoothstep( gr, 0., e ) * .16 + vec3( .62, .04, .07 ) * smoothstep( 0., .05, x ) * exp( -max( x, 0. ) * 7. ) * strahl * .8 ) * ( 1.5 - 1.1 * A ) * 1.35 * rand; dichte = sch * z * .9 * rand; f = vec3( .05, .01, .005 );
    } else {
      float gr = .04 + .78 * pow( A, .5 ); vec3 r3 = p / max( d, .02 ) * .62; float n = fbm3( r3 * .8 + .1 ), netz = pow( 1. - abs( 2. * fbm3( r3 * 1.9 + n * .5 + d * 1.1 ) - 1. ), 12. ), z = pow( 1. - texture( uRaum, r3 * 1.7 + n * .5 + d * 1.2 ).g, 8. );
      float x = d - gr - ( n - .5 ) * gr * .40, sch = exp( -pow( x / ( .010 + gr * .032 ), 2. ) ), tief = smoothstep( .01, -gr * .12, x ) * smoothstep( -gr * .50, -gr * .15, x ) * .62, heiss = exp( -A * 9. );
      glut = ( vec3( 1.9, .30, .05 ) * z * tief * 1.7 + vec3( .08, .62, .52 ) * netz * tief * 1.2 + mix( vec3( .10, .32, 1.1 ), vec3( 1.3, .16, .24 ), smoothstep( .42, .62, n ) ) * sch * ( .16 + 2.4 * netz + 1.4 * z ) + vec3( .04, .06, .22 ) * smoothstep( .02, -gr * .3, x ) * .18 ) * ( 1.9 - 1.1 * A ) * rand;
      glut += vec3( 9., 5., 2.6 ) * heiss * ( exp( -d * d / ( gr * gr * .5 ) ) * 3.4 + heiss * exp( -d * 7. ) * .9 ) + vec3( 3., 1.1, .35 ) * heiss * sch * ( .8 + 6. * netz ); dichte = tief * z * 2. * ( 1. - heiss ); f = vec3( .12, .02, .005 );
    }
    float a = 1. - exp( -dichte * dt * 3.4 ); licht += durch * ( f * a + glut * dt ); durch *= 1. - a;
  }
  gl_FragColor = vec4( licht, 1. - durch );
}`;

/**
 * Schwarzes Loch: Jeder Sehstrahl wird Schritt für Schritt verbogen (Lichtweg um eine ruhende Masse, x'' = −1,5 h² x / r⁵ mit
 * Schwarzschildradius 1). Dadurch erscheint die Scheibe hinter dem Loch darüber und darunter, wie in den NASA-Rechnungen.
 */
export const LOCH_FS = /* glsl */ `varying vec2 vQ; uniform vec3 uRechts, uHoch, uVor; uniform float uScheibe; ${RAUMSTRAHL}
float korn( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
vec3 sterne( vec3 d ) { vec3 a = abs( d ); vec2 u = a.x > a.y && a.x > a.z ? d.yz / a.x : a.y > a.z ? d.xz / a.y + 7. : d.xy / a.z + 13.; u *= 34.; vec2 i = floor( u ), f = fract( u ) - .5; float k = korn( i ); vec2 o = vec2( korn( i + 3.1 ), korn( i + 9.7 ) ) * .7 - .35; return mix( vec3( 1., .75, .5 ), vec3( .6, .78, 1.2 ), korn( i + 5. ) ) * step( .80, k ) * exp( -dot( f - o, f - o ) * 1100. ) * pow( ( k - .80 ) * 5., 3. ) * 7.; }
void main() {
  float D = 26.; vec3 x = -uVor * D + ( uRechts * vQ.x + uHoch * vQ.y ), v = uVor; vec3 L = cross( x, v ); float h2 = dot( L, L ), durch = 1.; vec3 c = vec3( 0. ); bool drin = false;
  x += v * ( D - 15. );
  for ( int i = 0; i < 150; i++ ) {
    float r = length( x ); if ( r < 1. ) { drin = true; break; } if ( r > 17. && dot( x, v ) > 0. ) break;
    float s = clamp( r * .09, .05, 1. ) * uSchritte; vec3 alt = x; v += -1.5 * h2 * x / pow( r, 5. ) * s; x += v * s;
    if ( alt.y * x.y < 0. ) { float k = alt.y / ( alt.y - x.y ); vec3 q = mix( alt, x, k ); float e = length( q.xz ); if ( e > 2.6 && e < 11. ) {
      float w = atan( q.z, q.x ), om = 2.2 * pow( e, -1.5 ), ph = w - uZeit * om * 1.4; float n = texture( uRaum, vec3( cos( ph ) * e * .10, e * .55, sin( ph ) * e * .10 ) ).r * .7 + texture( uRaum, vec3( cos( ph ) * e * .28, e * 1.3, sin( ph ) * e * .28 ) ).r * .45;
      float dichte = smoothstep( 2.6, 3.3, e ) * smoothstep( 11., 5.5, e ) * smoothstep( .28, .85, n ), T = pow( 3. / e, .9 ); vec3 bahn = normalize( vec3( -q.z, 0., q.x ) ); float dop = pow( 1. / max( .25, 1. - .72 * pow( e, -.5 ) * dot( bahn, -normalize( v ) ) * 1.3 ), 3. );
      vec3 f = mix( vec3( 1.1, .22, .04 ), vec3( 1.5, 1.05, .62 ), clamp( T * dop * .55, 0., 1. ) ) * T * dop * 1.5; float a = clamp( dichte * .92, 0., 1. ) * uScheibe; c += durch * f * a; durch *= 1. - a; } }
  }
  if ( !drin ) c += durch * ( sterne( normalize( v ) ) + vec3( .0035, .0045, .010 ) ); float rand = smoothstep( 15., 8., length( vQ ) );
  gl_FragColor = vec4( c * rand, rand );
}`;

/** Schnittflächen der Sonne: Kern bis 0,25, Strahlungszone bis 0,70, Konvektionszone bis zur Oberfläche */
export const SCHNITT_VS = /* glsl */ `varying vec2 vQ; void main() { vQ = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }`;
export const SCHNITT_FS = /* glsl */ `precision highp sampler3D; varying vec2 vQ; uniform sampler3D uRaum; uniform float uZeit, uWahl;
void main() {
  float r = length( vQ ), w = atan( vQ.y, vQ.x ); vec3 c; float zone;
  if ( r < .25 ) { zone = 1.; float n = texture( uRaum, vec3( vQ * 1.6, uZeit * .05 ) ).r; c = vec3( 2.6, 2.25, 1.75 ) * ( .8 + .55 * n ) * ( 1.25 - r * 1.8 ); }
  else if ( r < .70 ) { zone = 2.; float n = texture( uRaum, vec3( vQ * 3.4, uZeit * .02 ) ).g, k = ( r - .25 ) / .45; c = mix( vec3( 1.75, 1.02, .30 ), vec3( 1.05, .38, .06 ), k ) * ( .75 + .35 * n ); }
  else { zone = 3.; float d = ( r - .70 ) / .30, a = w * 7.; vec2 u = vec2( a, d ); float roll = sin( a * 1. ) * sin( d * 3.1416 ), n = texture( uRaum, vec3( a * .12 + cos( a ) * d * .10, d * .5 - sin( a ) * uZeit * .02, .3 ) ).r; c = mix( vec3( .42, .09, .02 ), vec3( 1.3, .52, .10 ), clamp( n * .8 + .35 * cos( a ) * ( 1. - d ) + .25 * roll, 0., 1. ) ); }
  float linie = smoothstep( .006, .0, abs( r - .25 ) ) + smoothstep( .006, .0, abs( r - .70 ) ); c += vec3( .5, .35, .2 ) * linie; if ( uWahl > .5 ) c *= abs( zone - uWahl ) < .5 ? 1.12 : .30;
  gl_FragColor = vec4( c * .62, 1. );
}`;
