/**
 * Gemeinsame Bausteine der 3D-Ansicht: Uniforms, Rauschen, Wind, Licht und der Zugriff auf die Knoten-Textur.
 *
 * Alle Stoffe teilen sich ein kleines eigenes Lichtmodell (Sonne mit weichem Schatten, Licht durchs Blatt,
 * Umgebungslicht aus dem gerechneten Himmel). So passen Baum, Boden und Himmel immer zusammen.
 */
import * as THREE from "three";

export type Guete = 0 | 1 | 2;

/** Von allen Materialien geteilt: einmal setzen, überall gültig */
export const neueUniforms = () => ({
  uZeit: { value: 0 },
  /** Wachstumsanteil, Stammhalbmesser (m), Höhe (m) */
  uG: { value: .5 }, uStammR: { value: .2 }, uHoehe: { value: 10 },
  /** Windrichtung (x, z), Stärke */
  uWind: { value: new THREE.Vector3(.8, .6, .4) },
  uSaison: { value: .35 },
  uSonne: { value: new THREE.Vector3(.4, .7, .5) }, uSonnenfarbe: { value: new THREE.Color(3, 2.8, 2.5) },
  uHimmel: { value: null as THREE.Texture | null }, uUmgebung: { value: null as THREE.Texture | null },
  uSchatten: { value: null as THREE.Texture | null }, uSchattenM: { value: new THREE.Matrix4() }, uSchattenPx: { value: 1 / 2048 }, uSchattenAn: { value: 1 },
  /** Kantenlänge eines Schatten-Bildpunkts in m: So weit rückt die Abfrage von der Fläche weg */
  uTexel: { value: .01 },
  /** Schnitt durch den Boden: Richtung zur Kamera (x, z), Abstand der Schnittebene vom Stamm */
  uSchnittN: { value: new THREE.Vector2(0, 1) }, uSchnittD: { value: 1e4 },
  uSchnee: { value: 0 }, uTrocken: { value: 0 }, uNass: { value: 0 }, uMoos: { value: .2 },
  /** Totholz: 0 lebend … 1 kahl und grau; Bruch: ab dieser Höhe (m) fehlt der Stamm; Lage des liegenden Stamms */
  uTot: { value: 0 }, uBruch: { value: 1e4 }, uFall: { value: new THREE.Matrix4() }, uZerfall: { value: 0 },
  /** 1 = Fraktal-Ansicht (Farben nach Astordnung), Fokus auf einen Ast */
  uFraktal: { value: 0 }, uFokus: { value: 0 },
  /** Bildhöhe in m; Größe eines Bildpunkts in 1 m Entfernung */
  uSicht: { value: 10 }, uPunkt: { value: 0 },
  uWald: { value: 0 },
  /** Geschlossenes Kronendach darüber: nur Lichtflecken kommen durch; Versatz durch den Wind */
  uDach: { value: 0 }, uFleck: { value: new THREE.Vector2() },
});
export type Uniforms = ReturnType<typeof neueUniforms>;

export const RAUSCHEN = /* glsl */ `
float zu1( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * .1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float zu3( vec3 p ) { p = fract( p * .1031 ); p += dot( p, p.zyx + 31.32 ); return fract( ( p.x + p.y ) * p.z ); }
vec2 zu2( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * vec3( .1031, .1030, .0973 ) ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.xx + q.yz ) * q.zy ); }
// Gitterecken in ganzen Zahlen: Jede Zelle bekommt für dieselbe Ecke genau denselben Wert. Mit Kommazahlen (zu1) rundet
// die Grafikkarte je nach Zelle anders, und in der Nahaufnahme erscheinen gerade Kanten.
float ecke( ivec3 i ) { uvec3 q = uvec3( i ) * uvec3( 1597334673u, 3812015801u, 2798796415u ); uint n = ( q.x ^ q.y ^ q.z ) * 1597334673u; n ^= n >> 15; return float( ( n * 2246822519u ) >> 8 ) / 16777216.; }
float ra2( vec2 p ) {
  ivec3 i = ivec3( floor( p ), 0 ); vec2 f = fract( p ); f = f * f * ( 3. - 2. * f );
  return mix( mix( ecke( i ), ecke( i + ivec3( 1, 0, 0 ) ), f.x ), mix( ecke( i + ivec3( 0, 1, 0 ) ), ecke( i + ivec3( 1, 1, 0 ) ), f.x ), f.y );
}
float ra3( vec3 p ) {
  ivec3 i = ivec3( floor( p ) ); vec3 f = fract( p ); f = f * f * ( 3. - 2. * f );
  #define E( x, y, z ) ecke( i + ivec3( x, y, z ) )
  return mix( mix( mix( E( 0, 0, 0 ), E( 1, 0, 0 ), f.x ), mix( E( 0, 1, 0 ), E( 1, 1, 0 ), f.x ), f.y ), mix( mix( E( 0, 0, 1 ), E( 1, 0, 1 ), f.x ), mix( E( 0, 1, 1 ), E( 1, 1, 1 ), f.x ), f.y ), f.z );
  #undef E
}
float fbm( vec2 p, int n ) { float s = 0., a = .5; for ( int i = 0; i < n; i++ ) { s += a * ra2( p ); p = mat2( 1.6, 1.2, -1.2, 1.6 ) * p; a *= .5; } return s; }
`;

/** Himmelskarte: Richtung ↔ Bildpunkt, am Horizont feiner aufgelöst */
export const KARTE = /* glsl */ `
vec2 zuKarte( vec3 d ) {
  float e = asin( clamp( d.y, -1., 1. ) ) / 1.5707963;
  return vec2( atan( d.z, d.x ) / 6.2831853 + .5, .5 + .5 * sign( e ) * sqrt( abs( e ) ) );
}
vec3 ausKarte( vec2 uv ) {
  float w = ( uv.x - .5 ) * 6.2831853, v = uv.y * 2. - 1., e = sign( v ) * v * v * 1.5707963;
  return vec3( cos( e ) * cos( w ), sin( e ), cos( e ) * sin( w ) );
}
`;

export const WIND = /* glsl */ `
uniform vec3 uWind; uniform float uZeit, uHoehe;
// Böen ziehen als Wellen über das Land; alles rechnet in Baumhöhen, damit der Sämling so schwankt wie der Riese
float boe( vec3 p ) { float q = dot( p.xz, uWind.xy ) / max( uHoehe, .2 ); return .5 + .5 * sin( uZeit * .7 - q * 1.6 + 1.7 * sin( uZeit * .23 + q * .6 ) ); }
vec3 wind( vec3 p, float flex, float zufall ) {
  float h = max( p.y, 0. ) / max( uHoehe, .01 ), b = boe( p );
  float haupt = h * h * ( .25 + b + .22 * sin( uZeit * 1.3 ) ) * .016;
  float ast = flex * ( .35 + b ) * .0055;
  vec3 v = vec3( uWind.x, 0., uWind.y ) * haupt;
  v += ast * vec3( sin( uZeit * 1.9 + zufall * 6.28 + p.y * .8 ), .55 * sin( uZeit * 2.6 + zufall * 9. + p.x ), cos( uZeit * 1.6 + zufall * 12. + p.z * .7 ) );
  return v * uHoehe * uWind.z;
}
`;

/** Zugriff auf das Gerüst: acht Texel je Knoten (siehe gerippe.ts) */
export const KNOTEN = /* glsl */ `
uniform highp sampler2D uKnoten;
uniform float uG, uStammR, uBruch;
uniform mat4 uFall;
vec4 K( int i, int k ) { int t = i * 8 + k; return texelFetch( uKnoten, ivec2( t & 1023, t >> 10 ), 0 ); }
// Ort jetzt: Der Trieb schiebt sich vom Elternknoten zu diesem Knoten vor
vec3 ortVon( vec4 a, vec4 b ) {
  if ( b.x < 0. ) return a.xyz;
  vec3 q = K( int( b.x + .5 ), 0 ).xyz;
  return mix( q, a.xyz, clamp( ( uG - b.y ) / max( a.w - b.y, 1e-7 ), 0., 1. ) );
}
float anteilVon( int i ) {
  float x = clamp( log( max( uG, 1e-5 ) / .02 ) / 3.912023 * 7., 0., 6.999 ), f = fract( x );
  vec4 u = K( i, 4 ), o = K( i, 5 );
  float w[8] = float[8]( u.x, u.y, u.z, u.w, o.x, o.y, o.z, o.w );
  int j = int( x );
  return mix( w[ j ], w[ j + 1 ], f );
}
float dickeVon( int i, vec4 a, vec4 b ) {
  float jung = clamp( ( uG - a.w ) / ( a.w * .4 + 1e-6 ), 0., 1. );
  float r = anteilVon( i ) * uStammR * pow( jung, .7 );
  return r * ( 1. - smoothstep( b.z, b.z * 1.07, uG ) );
}
`;

export const LICHT = /* glsl */ `
uniform vec3 uSonne; uniform vec3 uSonnenfarbe;
uniform sampler2D uUmgebung;
uniform highp sampler2DShadow uSchatten; uniform mat4 uSchattenM; uniform float uSchattenPx, uSchattenAn, uTexel, uDach; uniform vec2 uFleck;
uniform vec2 uSchnittN; uniform float uSchnittD;
${KARTE}
vec3 umgebung( vec3 n ) { return textureLod( uUmgebung, zuKarte( n ), 0. ).rgb; }
// Lichtflecken unter dem Kronendach, entlang der Sonnenstrahlen projiziert
float flecken( vec3 p ) {
  vec2 q = ( p.xz - uSonne.xz / max( uSonne.y, .15 ) * p.y ) * .9 + uFleck; float s = 0., a = 1.;
  for ( int i = 0; i < 4; i++ ) { s += a * sin( q.x + 1.3 * sin( q.y * .7 + 1. ) ) * sin( q.y * 1.1 + 1.7 * sin( q.x * .6 ) ); q = mat2( 1.5, 1.1, -1.1, 1.5 ) * q + 3.1; a *= .72; }
  return mix( 1., .05 + .95 * smoothstep( .45, 1.05, s ), uDach * smoothstep( 27., 15., p.y ) );
}
float schatten( vec3 p, vec3 n, float weit ) {
  // Bodenprofil und Wurzeln sind nur zum Zeigen freigelegt: Der Schatten endet an der Schnittwand, bei den Wurzeln knapp unter der Oberfläche
  #ifdef WAND
    return 1.;
  #endif
  #ifdef LAND
    float oben = 1.;   // Mulden liegen tiefer als der Stammfuß, aber nicht unter der Erde
  #else
    float oben = smoothstep( -.3, -.04, p.y );
  #endif
  if ( oben <= 0. ) return 1.;
  float dach = mix( 1., uDach > .01 ? flecken( p ) : 1., oben );
  if ( uSchattenAn < .5 ) return dach;
  vec4 q = uSchattenM * vec4( p + n * uTexel * 1.6, 1. ); q.xyz /= q.w;
  vec2 rand = abs( q.xy - .5 );
  float aus = smoothstep( .46, .5, max( rand.x, rand.y ) );
  if ( aus >= 1. || q.z > 1. ) return dach;
  float w = fract( sin( dot( gl_FragCoord.xy, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) * 6.283, s = 0.;
  vec2 c = vec2( cos( w ), sin( w ) ) * uSchattenPx * weit;
  s += texture( uSchatten, vec3( q.xy + c * .35, q.z ) );
  s += texture( uSchatten, vec3( q.xy + vec2( -c.y, c.x ) * .7, q.z ) );
  s += texture( uSchatten, vec3( q.xy - c, q.z ) );
  s += texture( uSchatten, vec3( q.xy + vec2( c.y, -c.x ) * 1.3, q.z ) );
  return mix( 1., s * .25, ( 1. - aus ) * oben ) * dach;
}
// farbe: Rückstrahlung, rau: Rauheit, glanz: Spiegelanteil, durch: Licht, das von hinten durchscheint, ao: Verdeckung
vec3 beleuchte( vec3 farbe, float rau, float glanz, vec3 durch, float ao, vec3 n, vec3 v, vec3 p, float weit ) {
  float s = schatten( p, n, weit ), nl = dot( n, uSonne );
  vec3 h = normalize( uSonne + v );
  float a = rau * rau, a2 = a * a, nh = max( dot( n, h ), 0. ), d = nh * nh * ( a2 - 1. ) + 1.;
  float f = glanz + ( 1. - glanz ) * pow( 1. - max( dot( v, h ), 0. ), 5. );
  float spiegel = min( a2 / ( 3.1416 * d * d ), 12. ) * f * .25 / max( .12, max( dot( n, v ), nl ) );
  vec3 licht = farbe * max( nl, 0. ) + spiegel * max( nl, 0. ) * step( .0001, glanz );
  // Blatt gegen die Sonne: vorwärts gestreut, am stärksten im Gegenlicht
  float gegen = max( -nl, 0. ) * .55 + .45 * pow( max( dot( -v, uSonne ), 0. ), 4. );
  licht += durch * gegen;
  vec3 rund = umgebung( n ) * farbe + umgebung( -n ) * durch * .35;
  float rand = pow( 1. - max( dot( n, v ), 0. ), 4. ) * glanz * 2.;
  rund += umgebung( reflect( -v, n ) ) * rand;
  return licht * uSonnenfarbe * s + rund * ao * ( 1. - .3 * uDach );
}
// Vor der Schnittebene ist der Boden aufgeschnitten
bool weggeschnitten( vec3 p ) { return dot( p.xz, uSchnittN ) > uSchnittD; }
`;

/** Kurzform: Material mit den gemeinsamen Uniforms */
export function stoff(u: Uniforms, eigene: Record<string, THREE.IUniform>, vertexShader: string, fragmentShader: string, mehr: THREE.ShaderMaterialParameters = {}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ uniforms: { ...u, ...eigene }, vertexShader, fragmentShader, ...mehr });
}

/** Tiefenbild für den Schatten: nur die Form zählt */
export const TIEFE_FS = /* glsl */ `void main() { gl_FragColor = vec4( 1. ); }`;

export function datenTextur(daten: Float32Array, breite = 1024): THREE.DataTexture {
  const hoehe = Math.ceil(daten.length / 4 / breite), voll = new Float32Array(breite * hoehe * 4);
  voll.set(daten);
  const t = new THREE.DataTexture(voll, breite, hoehe, THREE.RGBAFormat, THREE.FloatType);
  t.needsUpdate = true;
  return t;
}
