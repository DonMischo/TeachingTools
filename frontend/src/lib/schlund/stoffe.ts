/** Shader für »SCHLUND«: Nebel, Gravitationsgitter, Sterne, Funken, Löcher, Lichtablenkung und das Schlussbild. */
export const LOECHER = 24, WELLEN = 6;

/** Ein einziger ungültiger Bildpunkt würde beim Leuchten über das ganze Bild laufen. */
const HEIL = /* glsl */ `vec3 heil( vec3 c ) { return any( isnan( c ) ) || any( isinf( c ) ) ? vec3( 0. ) : clamp( c, 0., 24. ); }`;
const RAUSCH = /* glsl */ `
float h1( vec2 p ) { vec3 q = fract( p.xyx * .1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float ns( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); return mix( mix( h1( i ), h1( i + vec2( 1, 0 ) ), f.x ), mix( h1( i + vec2( 0, 1 ) ), h1( i + 1. ), f.x ), f.y ); }
float fbm( vec2 p ) { float a = .5, s = 0.; for ( int i = 0; i < 5; i++ ) { s += a * ns( p ); p = mat2( 1.6, 1.2, -1.2, 1.6 ) * p + 7.; a *= .5; } return s; }`;

export const VOLL_VS = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 1., 1. ); }`;

/** Ferner Hintergrund: Nebelfäden und zwei Lagen Sterne, die sich langsamer als die Arena verschieben */
export const HIMMEL_FS = /* glsl */ `varying vec2 vUv; uniform float uBreit, uZeit; uniform vec2 uOrt; ${RAUSCH}
vec3 lage( vec2 p, float dichte ) { vec2 i = floor( p ), f = fract( p ) - .5; float k = h1( i ); vec2 o = vec2( h1( i + 3.1 ), h1( i + 9.7 ) ) * .7 - .35; float d = length( f - o ); return mix( vec3( 1., .72, .5 ), vec3( .6, .8, 1.25 ), h1( i + 5. ) ) * step( 1. - dichte, k ) * ( exp( -d * d * 900. ) * 1.6 + exp( -d * 26. ) * .10 ) * ( .7 + .3 * sin( uZeit * ( 1. + k * 3. ) + k * 60. ) ); }
void main() {
  vec2 p = ( vUv - .5 ) * vec2( uBreit, 1. ), q = p * 1.5 + uOrt * .006; float w = fbm( q * 1.3 + 3. ), n = fbm( q + vec2( w * 1.9, w * 1.1 ) ), m = fbm( q * 2.3 - w * 2.2 + 11. );
  float faden = pow( 1. - abs( 2. * m - 1. ), 6. ) * smoothstep( .35, .75, n );
  vec3 c = vec3( .003, .004, .012 ) + vec3( .045, .010, .075 ) * smoothstep( .35, .9, n ) + vec3( .004, .040, .070 ) * smoothstep( .4, .85, w ) + vec3( .20, .045, .10 ) * faden * .35;
  c += lage( p * 26. + uOrt * .10, .10 ) * .8 + lage( p * 13. + uOrt * .16 + 40., .05 ) * 1.3; gl_FragColor = vec4( c, 1. );
}`;

const FELD = /* glsl */ `uniform vec4 uLoch[${LOECHER}]; uniform vec4 uWelle[${WELLEN}]; uniform int uZahl;`;

/** Die Raumzeit als Gummituch: Jedes Loch drückt einen Trichter, jede Verschmelzung schickt eine Welle hindurch. */
export const GITTER_VS = /* glsl */ `varying vec3 vOrt; varying float vNah; varying float vWelle; ${FELD}
void main() {
  vec3 p = ( modelMatrix * vec4( position, 1. ) ).xyz; float t = 0., w = 0., nah = 0.;
  for ( int i = 0; i < ${LOECHER}; i++ ) { if ( i >= uZahl ) break; vec2 d = p.xz - uLoch[i].xy; float R = uLoch[i].z; float k = 1. / ( 1. + dot( d, d ) / ( R * R * 5. ) ); t += R * 1.7 * k; nah = max( nah, k ); }
  for ( int i = 0; i < ${WELLEN}; i++ ) { float d = length( p.xz - uWelle[i].xy ) - uWelle[i].z; w += uWelle[i].w * exp( -d * d * .035 ) * cos( d * .9 ); }
  vNah = nah; vWelle = w; vOrt = p; p.y -= 2.2 + t; p.y += w * 2.6; gl_Position = projectionMatrix * viewMatrix * vec4( p, 1. );
}`;
export const GITTER_FS = /* glsl */ `varying vec3 vOrt; varying float vNah; varying float vWelle; uniform float uWeit, uZeit, uFern;
float linien( vec2 p, float dick ) { vec2 b = max( fwidth( p ), 1e-4 ), g = abs( fract( p - .5 ) - .5 ); vec2 l = smoothstep( b * ( dick + 1. ), b * dick, g ); return max( l.x, l.y ) * clamp( .35 / max( b.x, b.y ), 0., 1. ); }
void main() {
  float r = length( vOrt.xz ), innen = smoothstep( uWeit + .5, uWeit - .5, r ), g = linien( vOrt.xz / 5., .35 ) * .75 + linien( vOrt.xz, .1 ) * .13 * smoothstep( 90., 30., uFern );
  float k = vNah; vec3 f = mix( vec3( .035, .16, .30 ), vec3( .42, .10, .75 ), smoothstep( 0., .45, k ) ); f = mix( f, vec3( 1.6, .55, .12 ), smoothstep( .35, 1., k ) );
  vec3 c = f * g * ( .42 + 1.1 * k ) * mix( .55, 1., smoothstep( 260., 70., uFern ) ) * innen + abs( vWelle ) * vec3( .30, .75, 1.3 ) * ( g * 1.6 + .06 ) * innen;
  float a = atan( vOrt.z, vOrt.x ), rand = exp( -abs( r - uWeit ) * 1.6 ) * ( .6 + .4 * sin( a * 90. + uZeit * 2. ) ) + exp( -max( 0., uWeit - r ) * .28 ) * .10 * step( r, uWeit );
  c += vec3( 1.3, .10, .34 ) * rand; gl_FragColor = vec4( c, 1. );
}`;

/** Sterne: Lichtpunkte mit Strahlenkreuz, die nahe an einem Loch zum Faden werden */
export const STERN_VS = /* glsl */ `attribute vec4 aStern; attribute float aAlter; varying vec2 vQ; varying vec3 vFarbe; varying float vArt; varying float vZieh; varying float vSaat; uniform float uZeit, uFern; uniform vec3 uRechts, uHoch; ${FELD}
void main() {
  float art = aStern.z, s = aStern.w; vec3 o = vec3( aStern.x, sin( uZeit * .8 + s * 40. ) * .25, aStern.y ); vec2 zug = vec2( 0. ); float nah = 0.;
  for ( int i = 0; i < ${LOECHER}; i++ ) { if ( i >= uZahl ) break; vec2 d = uLoch[i].xy - o.xz; float l = length( d ), R = uLoch[i].z, k = clamp( 1. - ( l - R ) / ( R * 2.2 + 1. ), 0., 1. ); if ( k > nah ) { nah = k; zug = d / max( l, .01 ); } }
  float gr = art < .5 ? .62 : art < 1.5 ? .86 : art < 2.5 ? 1.55 : art < 3.5 ? .95 : art < 4.5 ? .42 : 7.5;
  vFarbe = art < .5 ? vec3( 1.5, .38, .13 ) : art < 1.5 ? vec3( 1.6, 1.02, .40 ) : art < 2.5 ? vec3( .42, .78, 2.1 ) : art < 3.5 ? vec3( .75, 1.6, 1.9 ) : art < 4.5 ? vec3( 1.1, .8, 1.3 ) : vec3( 2.2, .9, .5 );
  if ( art > 4.5 ) { float f = .75 + .25 * sin( uZeit * 21. ) * sin( uZeit * 13. ); gr *= f; vFarbe *= f * 1.5; }
  gr *= smoothstep( 0., .5, aAlter ) * ( 1. + .5 * smoothstep( .5, .0, aAlter ) ) * pow( max( 1., uFern / 95. ), .55 );
  vec3 laengs = uRechts; if ( nah > 0. ) { vec3 z = vec3( zug.x, 0., zug.y ); z *= sign( dot( z, uRechts ) + .0001 ); laengs = normalize( mix( uRechts, z, smoothstep( 0., .5, nah ) ) ); }
  vec3 quer = normalize( cross( laengs, cross( uRechts, uHoch ) ) ); vec2 q = position.xy * 2.; vQ = q * 3.4; vArt = art; vZieh = nah; vSaat = s;
  o += laengs * q.x * gr * 1.7 * ( 1. + nah * nah * 3.2 ) + quer * q.y * gr * 1.7 / ( 1. + nah * 1.4 ); gl_Position = projectionMatrix * viewMatrix * vec4( o, 1. );
}`;
export const STERN_FS = /* glsl */ `varying vec2 vQ; varying vec3 vFarbe; varying float vArt; varying float vZieh; varying float vSaat; uniform float uZeit;
void main() {
  float d = length( vQ ), kern = smoothstep( 1., .62, d ), hof = exp( -d * 1.55 ) * .62; vec2 a = abs( vQ ); float kreuz = ( exp( -a.x * 9. ) * exp( -a.y * 1.1 ) + exp( -a.y * 9. ) * exp( -a.x * 1.1 ) ) * ( vArt > 1.5 ? .85 : .28 ) * ( 1. - vZieh );
  vec3 c = mix( vFarbe, vec3( 2.2 ), .55 ) * kern * ( .85 + .15 * sin( uZeit * 3. + vSaat * 90. ) ) + vFarbe * ( hof + kreuz );
  if ( vArt > 2.5 && vArt < 3.5 ) { float w = atan( vQ.y, vQ.x ) - uZeit * 7. - vSaat * 20.; c += vFarbe * pow( abs( cos( w ) ), 60. ) * exp( -d * .7 ) * 1.9; }
  gl_FragColor = vec4( c * smoothstep( 3.4, 2.2, d ), 1. );
}`;

export const FUNKE_VS = /* glsl */ `attribute vec4 aFarbe; varying vec4 vFarbe; uniform float uHoehe; void main() { vec4 p = modelViewMatrix * vec4( position, 1. ); vFarbe = aFarbe; gl_Position = projectionMatrix * p; gl_PointSize = clamp( aFarbe.a * uHoehe / -p.z, 1., 90. ); }`;
export const FUNKE_FS = /* glsl */ `varying vec4 vFarbe; void main() { float d = length( gl_PointCoord - .5 ) * 2.; gl_FragColor = vec4( vFarbe.rgb * exp( -d * d * 3.6 ) * smoothstep( 1., .7, d ), 1. ); }`;

/**
 * Lichtablenkung: Um jedes Loch wird das Bild dahinter verbogen (Einsteinring), Wellen stauchen es kurz.
 * uSchirm: Bildort xy, Radius in Bildhöhen, Stärke. uRing: Bildort, Radius, Stärke.
 */
export const LINSE_FS = /* glsl */ `varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uBreit; uniform vec4 uSchirm[${LOECHER}]; uniform vec4 uRing[${WELLEN}]; uniform int uZahl; ${HEIL}
void main() {
  vec2 a = vec2( uBreit, 1. ), p = vUv * a, v = vec2( 0. ); float bunt = 0.;
  for ( int i = 0; i < ${LOECHER}; i++ ) { if ( i >= uZahl ) break; vec2 d = p - uSchirm[i].xy * a; float R = uSchirm[i].z, l = max( length( d ), R * .55 ), e = R * 1.75; v -= d / l * e * e / l * exp( -l * l / ( R * R * 42. ) ) * uSchirm[i].w; }
  for ( int i = 0; i < ${WELLEN}; i++ ) { vec2 d = p - uRing[i].xy * a; float l = length( d ), k = ( l - uRing[i].z ) / ( .028 + uRing[i].z * .10 ), s = uRing[i].w * exp( -k * k ); v -= d / max( l, .001 ) * s * .075; bunt += s; }
  vec2 u = ( p + v ) / a; vec2 s = v / a * ( .05 + .28 * min( bunt, 1.5 ) );
  gl_FragColor = vec4( heil( vec3( texture2D( tDiffuse, u + s ).r, texture2D( tDiffuse, u ).g, texture2D( tDiffuse, u - s ).b ) ), 1. );
}`;

/** Ein Loch als Bild: Schatten, Photonenring, Scheibe davor und (durch die Ablenkung) dahinter hochgebogen, Jet, Schutzblase */
export const LOCH_VS = /* glsl */ `attribute vec4 aOrt; attribute vec3 aFarbe; attribute vec4 aArt; attribute vec2 aJet; varying vec2 vQ; varying vec3 vFarbe; varying vec4 vArt; varying vec2 vJet; uniform vec3 uRechts, uHoch;
void main() { vQ = position.xy * 11.; vFarbe = aFarbe; vArt = aArt; vJet = aJet; vec3 o = aOrt.xyz + ( uRechts * vQ.x + uHoch * vQ.y ) * aOrt.w; gl_Position = projectionMatrix * viewMatrix * vec4( o, 1. ); }`;
export const LOCH_FS = /* glsl */ `varying vec2 vQ; varying vec3 vFarbe; varying vec4 vArt; varying vec2 vJet; uniform float uZeit; ${RAUSCH} ${HEIL}
float gas( float r, float w, float t ) { r = max( r, .4 ); float s = 0.; for ( int k = 0; k < 2; k++ ) { float f = fract( t * .23 + float( k ) * .5 ), a = w - f * 11. / pow( r, 1.4 ); vec2 d = vec2( cos( a ), sin( a ) ); s += ( ns( d * r * 1.7 + float( k ) * 9. ) * .55 + ns( vec2( r * 7., 3. ) + d * 2.6 ) * .65 ) * ( 1. - abs( 2. * f - 1. ) ); } return s; }
vec3 glut( float r, float hell ) { float h = clamp( ( 3.7 - r ) / 2.3, 0., 1. ); return mix( vFarbe * .45, mix( vFarbe * 1.25, vec3( 1.5 ), .30 ), h * h * h ) * hell; }
void main() {
  float R = length( vQ ), saat = vArt.x, schutz = vArt.y, puls = vArt.z, jet = vArt.w, dreh = saat * 6.28 + sin( uZeit * .25 + saat * 9. ) * .25; mat2 m = mat2( cos( dreh * .12 - .30 ), sin( dreh * .12 - .30 ), -sin( dreh * .12 - .30 ), cos( dreh * .12 - .30 ) );
  vec2 q = m * vQ; float d = length( q );
  #ifdef SCHATTEN
  if ( d > 1.05 ) discard;
  #endif
  float t = uZeit + saat * 50., deck = smoothstep( 1.03, .985, d ); vec3 c = vec3( 0. );
  float kraft = 1. + puls * 1.6;
  vec2 e = vec2( q.x, q.y / .19 ); float r = length( e ), w = atan( e.y, e.x ), dop = pow( 1. + .42 * q.x / max( r, .6 ), 2.4 ), band = smoothstep( 1.35, 1.75, r ) * smoothstep( 3.9, 2.3, r ), dichte = band * smoothstep( .22, .85, gas( r, w, t ) );
  float hinten = smoothstep( -.02, .06, q.y ); vec3 scheibe = glut( r, dichte * dop * 1.25 * kraft );
  float oben = smoothstep( -.6, .9, q.y / max( d, .01 ) ), rb = max( 1.25 + ( d - 1.08 ) * 3.2, .4 ), bogen = smoothstep( 1.02, 1.12, d ) * smoothstep( 1.85, 1.25, d ) * mix( .22, 1., oben ) * smoothstep( .15, .8, gas( rb, atan( q.y, -q.x ) * .9, t ) );
  c += glut( rb, bogen * pow( 1. + .36 * q.x / max( d, .6 ), 2.4 ) * 1.0 * kraft );
  c += scheibe * hinten * ( 1. - deck );
  c += mix( vFarbe, vec3( 1.5 ), .4 ) * exp( -( d - 1.045 ) * ( d - 1.045 ) * 976. ) * 1.1 * kraft; c += vFarbe * exp( -max( d - 1., 0. ) * 1.25 ) * .15 * kraft * ( 1. - deck );
  if ( jet > .01 ) { float l = dot( vQ, vJet ), b = abs( dot( vQ, vec2( -vJet.y, vJet.x ) ) ), br = .16 + l * .085; if ( l > .8 ) c += mix( vec3( .45, .8, 2.2 ), vec3( 1.9 ), exp( -b / br * 2.4 ) ) * exp( -b * b / ( br * br ) ) * smoothstep( .8, 1.2, l ) * exp( -l * .42 ) * ( .7 + .7 * ns( vec2( l * 2.2 - t * 16., b * 4. ) ) ) * 2.6 * jet; }
  c *= 1. - deck; c += scheibe * ( 1. - hinten );
  if ( schutz > .01 ) { float k = ( R - 2.6 ) / .10, s = exp( -k * k ) * .7 + smoothstep( 1.2, 2.6, R ) * step( R, 2.6 ) * .10; float wabe = smoothstep( .75, .95, ns( vQ * 3.2 + t * .6 ) ); c += vec3( .5, 1.1, 1.5 ) * s * ( .55 + .45 * sin( t * 6. ) + wabe ) * schutz; }
  #ifdef SCHATTEN
  gl_FragColor = vec4( 0., 0., 0., .94 * deck * ( 1. - clamp( dichte * ( 1. - hinten ) * 2.2, 0., 1. ) ) * ( 1. - max( min( puls, 1. ) * .3, 0. ) ) ); return;
  #endif
  float deckt = max( deck, clamp( dichte * ( 1. - hinten ) * .75, 0., 1. ) ), rand = smoothstep( 5.5, 4.3, R ); gl_FragColor = vec4( heil( c * rand ), deckt );
}`;

/** Schluss: Sog zur Mitte beim Jet, Farbsäume, Tonwerte, Vignette, Korn */
export const SCHLUSS_FS = /* glsl */ `varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uZeit, uSog, uBunt, uGrau, uGefahr, uBlitz; uniform vec2 uMitte;
float h1( vec2 p ) { vec3 q = fract( p.xyx * .1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
vec3 aces( vec3 x ) { return clamp( x * ( 2.51 * x + .03 ) / ( x * ( 2.43 * x + .59 ) + .14 ), 0., 1. ); }
void main() {
  vec2 d = vUv - uMitte, r = vUv - .5; float e = dot( r, r ); vec3 c = vec3( 0. ); vec2 s = r * ( uBunt * .016 + e * .010 );
  if ( uSog > .01 ) { for ( int i = 0; i < 8; i++ ) { vec2 u = vUv - d * ( float( i ) + h1( vUv * 900. + uZeit ) ) * .011 * uSog * smoothstep( .04, .5, length( d ) ); c += vec3( texture2D( tDiffuse, u + s ).r, texture2D( tDiffuse, u ).g, texture2D( tDiffuse, u - s ).b ); } c /= 8.; }
  else c = vec3( texture2D( tDiffuse, vUv + s ).r, texture2D( tDiffuse, vUv ).g, texture2D( tDiffuse, vUv - s ).b );
  c += uBlitz * vec3( .55, .75, 1. ); c = aces( c * .92 ); float g = dot( c, vec3( .3, .59, .11 ) ); c = mix( c, vec3( g ) * vec3( .72, .80, 1. ), uGrau );
  c = mix( c, c * vec3( 1., .25, .25 ) + vec3( .30, .0, .02 ), smoothstep( .10, .48, e ) * uGefahr ); c *= 1. - e * .75;
  c = pow( c, vec3( 1. / 1.55 ) ); c = mix( vec3( dot( c, vec3( .3, .59, .11 ) ) ), c, 1.18 ); c += ( h1( vUv * 1100. + fract( uZeit ) * 7. ) - .5 ) * .028; gl_FragColor = vec4( c, 1. );
}`;
