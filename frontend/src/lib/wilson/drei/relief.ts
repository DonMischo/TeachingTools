/**
 * Landschaft auf dem Block, in eine Textur gerechnet: Höhe, Stoff, Glut; danach Flächennormale, Schatten, Verdeckung.
 * Die Vorderkante folgt genau dem geprüften Querschnitt (`spalten`). Nach hinten verschiebt eine gemeinsame Bruchlinie
 * alles seitlich: Beide Küsten erben denselben Riss und passen wie Puzzleteile zusammen, Rücken und Rinne folgen ihm.
 */
import * as THREE from "three";
import { RAUSCHEN, VOLL_VS, type Guete } from "@/lib/blockbild/kit";
import { MASSE_GLSL, TIEF_KM } from "./masse";

export const SPALTEN = 801;

/** Lesen des Querschnitts: Zeile 0 oben, Sediment, Krustenboden, Lithosphärenboden (km); Zeile 1 Ozean?, Alter, Seite B?, See? */
export const PROFIL = /* glsl */ `
uniform highp sampler2D uProfil;
vec4 profil( float x, int zeile ) { float u = clamp( ( x - X0 ) / ( X1 - X0 ), 0., .99999 ) * ${SPALTEN - 1}.; int i = int( u ); return mix( texelFetch( uProfil, ivec2( i, zeile ), 0 ), texelFetch( uProfil, ivec2( i + 1, zeile ), 0 ), u - float( i ) ); }
vec4 profilNah( float x, int zeile ) { return texelFetch( uProfil, ivec2( clamp( ( x - X0 ) / ( X1 - X0 ), 0., 1. ) * ${SPALTEN - 1}. + .5, zeile ), 0 ); }
`;

const HOEHE = /* glsl */ `
precision highp float; layout( location = 0 ) out vec4 aus0; layout( location = 1 ) out vec4 aus1; in vec2 vUv;
uniform vec2 uGroesse; uniform vec4 uVersatz; uniform vec4 uOrte; uniform float uRift, uGebirge, uBogen; uniform vec4 uKegel[10]; uniform float uKegelGlut[10];
${MASSE_GLSL}
${PROFIL}
${RAUSCHEN}
// Bruchlinie: Versatz in km, an der Vorderkante null
float naht( float z ) { float k = smoothstep( 0., 620., z ); return k * ( 330. * ( sin( z / 610. + 5.2 ) + .75 ) + 120. * sin( z / 236. + 1.1 ) ) + min( 1., z / 90. ) * ( fbm( vec2( z / 105., 3.7 ), 5 ) - .5 ) * 190.; }
void main() {
  vec2 uv = ( gl_FragCoord.xy - .5 ) / ( uGroesse - 1. ); float x = mix( X0, X1, uv.x ), z = uv.y * ${TIEF_KM.toFixed(1)};
  float f = naht( z ), x0 = x - f;
  // Transformstörungen: Im offenen Ozean springt der Rücken stückweise, statt der Bruchlinie zu folgen
  float stueck = floor( z / 470. + .15 ), ft = z < 400. ? 0. : naht( ( stueck + .35 ) * 470. ), rand = min( x0 - uOrte.x, uOrte.y - x0 ), offen = smoothstep( 220., 1000., rand );
  float xs = x - mix( f, ft, offen );
  vec4 p = profil( xs, 0 ), q = profil( xs, 1 ), nah = profilNah( xs, 1 );
  float ozean = q.x, b = nah.z, h = -p.x, land = 1. - ozean;
  float mx = xs - ( nah.x > .5 ? ( b > .5 ? uVersatz.w : uVersatz.z ) : ( b > .5 ? uVersatz.y : uVersatz.x ) ); vec2 m = vec2( mx, z );
  // Land: Hügel, alte Rümpfe, junges Hochgebirge mit Kämmen entlang der Naht
  float berg = smoothstep( 1.1, 4.6, h ) * land, n = fbm( m / 430., 6 ) - .5, alt = smoothstep( .44, .7, fbm( m / 1100. + 7.3, 3 ) ) * grate( m / vec2( 190., 300. ), 4 );
  float innen = smoothstep( -.2, .35, h );
  h += land * ( n * ( n > 0. ? 1.9 : mix( 1.4, .7, innen ) ) * ( 1. - .5 * berg ) + alt * 1.7 * innen * ( 1. - berg ) );
  h += berg * ( ( grate( m / vec2( 150., 330. ) + 1.7, 4 ) - .42 ) * 3.3 + ( grate( m / 90. + 9., 2 ) - .4 ) * .8 );
  // Zwischen den Vulkanen des Bogens ist der Kamm niedriger (das Modell kennt nur den Schnitt)
  if ( uBogen > 0. ) { float db = xs - uOrte.w, zw = 0.; for ( int i = 0; i < 6; i++ ) zw = max( zw, exp( -pow( ( z - uKegel[ i ].y ) / 130., 2. ) ) ); h -= land * uBogen * 1.75 * exp( -db * db / 7400. ) * ( 1. - zw ) * smoothstep( 40., 160., z ); }
  // Graben: Schollen sinken in Stufen ab
  if ( uRift > .01 ) { float nr = smoothstep( 420., 120., abs( xs ) ) * uRift, s = .62, e = h / s + ( ra2( m / 90. ) - .5 ) * .7, t = ( floor( e ) + smoothstep( .32, .68, fract( e ) ) ) * s; h = mix( h, t, nr * .85 ); }
  // Meeresboden: Hügel gleichlaufend zum Rücken, Scheiteltal, Störungen, einzelne Seeberge
  float dr = abs( xs - uOrte.z ), glut = 0.;
  if ( ozean > .01 ) {
    float fern = smoothstep( 0., 500., dr ); h += ozean * ( ( fbm( vec2( mx / 95., z / 420. ), 3 ) - .5 ) * mix( .75, .35, fern ) + smoothstep( .84, 1., ra2( m / 74. + 31. ) ) * 1.3 * smoothstep( 150., 450., rand ) );
    float sp = abs( fract( z / 470. + .15 + .5 ) - .5 ) * 470.; h -= ozean * offen * .7 * exp( -sp * sp / 260. );
    float a = uOrte.z > -9e4 ? 1. : 0.; h += a * ( .75 * exp( -dr * dr / 9000. ) - 1.25 * exp( -dr * dr / 500. ) ); glut = a * exp( -dr * dr / 190. ) * smoothstep( .25, .6, ra2( vec2( z / 46., 5. ) ) );
  }
  if ( uRift > .35 ) glut = max( glut, uRift * exp( -xs * xs / 260. ) * smoothstep( .5, .72, ra2( vec2( z / 130., 9. ) ) ) );
  // Vulkankegel mit Krater und Rinnen
  float vulkan = 0.;
  for ( int i = 0; i < 10; i++ ) {
    vec4 k = uKegel[ i ]; if ( k.z <= 0. ) continue; vec2 d = vec2( xs - k.x, z - k.y ); float r = length( d ) / k.w; if ( r > 1.25 ) continue;
    float w = atan( d.y, d.x ), rinne = 1. + .10 * ( ra2( vec2( w * 5., float( i ) * 9. ) ) - .5 ) * smoothstep( .1, .5, r ), kegel = pow( max( 0., 1. - r * rinne / 1.15 ), 1.55 );
    float da = smoothstep( 1.25, .95, r ); vulkan = max( vulkan, da * step( .2, k.z ) ); h = max( h, mix( h, max( h, 0. ) * .4 + k.z * kegel + min( h, 0. ) * .6, da ) ); h -= k.z * .3 * smoothstep( .15, .06, r ); glut = max( glut, uKegelGlut[ i ] * smoothstep( .13, .05, r ) );
  }
  aus0 = vec4( h, land, q.y, glut ); aus1 = vec4( mx * .001, xs * .001, b, vulkan );
}`;

const LICHT_FS = /* glsl */ `
precision highp float; layout( location = 0 ) out vec4 aus0; layout( location = 1 ) out vec4 aus1; layout( location = 2 ) out vec4 aus2; in vec2 vUv;
uniform highp sampler2D uH, uM; uniform vec2 uGroesse; uniform vec3 uSonne;
${MASSE_GLSL}
float y( ivec2 i ) { return hoch( -texelFetch( uH, clamp( i, ivec2( 0 ), ivec2( uGroesse ) - 1 ), 0 ).x ); }
float yb( vec2 p ) { ivec2 i = ivec2( floor( p ) ); vec2 f = p - vec2( i ); return mix( mix( y( i ), y( i + ivec2( 1, 0 ) ), f.x ), mix( y( i + ivec2( 0, 1 ) ), y( i + ivec2( 1, 1 ) ), f.x ), f.y ); }
void main() {
  ivec2 i = ivec2( gl_FragCoord.xy ); vec2 mass = vec2( ( X1 - X0 ) / KM, TIEF ) / ( uGroesse - 1. ); float h = y( i );
  vec3 n = normalize( vec3( ( y( i - ivec2( 1, 0 ) ) - y( i + ivec2( 1, 0 ) ) ) / ( 2. * mass.x ), 1., -( y( i - ivec2( 0, 1 ) ) - y( i + ivec2( 0, 1 ) ) ) / ( 2. * mass.y ) ) );
  // Sonnenstrahl durch die Landschaft verfolgen (z zählt nach hinten)
  vec2 r = vec2( uSonne.x, -uSonne.z ) / max( length( uSonne.xz ), 1e-4 ); float steig = uSonne.y / max( length( uSonne.xz ), 1e-3 ), s = 1., t = .02, ao = 0.; vec2 p0 = vec2( i );
  for ( int k = 0; k < 22; k++ ) { vec2 q = p0 + r * t / mass; if ( q.x < 0. || q.y < 0. || q.x > uGroesse.x || q.y > uGroesse.y ) break; s = min( s, .5 + ( h + .004 + steig * t - yb( q ) ) / ( t * .16 ) ); t *= 1.24; }
  for ( int k = 0; k < 8; k++ ) { float w = float( k ) * .785 + .2; vec2 e = vec2( cos( w ), sin( w ) ); float m = 0.; for ( int j = 0; j < 3; j++ ) { float l = .035 * pow( 2.6, float( j ) ); vec2 q = p0 + e * l / mass; if ( q.y < 0. ) continue; m = max( m, ( yb( q ) - h ) / l ); } ao += m / sqrt( 1. + m * m ); }
  aus0 = vec4( n.x, n.z, smoothstep( 0., 1., clamp( s, 0., 1. ) ), clamp( 1. - ao / 8. * 1.25, 0., 1. ) ); aus1 = texelFetch( uH, i, 0 ); aus2 = texelFetch( uM, i, 0 );
}`;

/** Zugriff in den Stoffen: uv 0…1 über den Block */
export const RELIEF = /* glsl */ `
uniform sampler2D uRelA, uRelB, uRelC; uniform highp sampler2D uRelH; uniform vec2 uGroesse;
vec2 zuRel( vec2 uv ) { return ( uv * ( uGroesse - 1. ) + .5 ) / uGroesse; }
float hKm( ivec2 i ) { return texelFetch( uRelH, min( i, ivec2( uGroesse ) - 1 ), 0 ).x; }
float hoeheKm( vec2 uv ) { vec2 p = uv * ( uGroesse - 1. ); ivec2 i = ivec2( p ); vec2 f = p - vec2( i ); return mix( mix( hKm( i ), hKm( i + ivec2( 1, 0 ) ), f.x ), mix( hKm( i + ivec2( 0, 1 ) ), hKm( i + ivec2( 1, 1 ) ), f.x ), f.y ); }
`;

export class Relief {
  readonly b: number; readonly t: number;
  readonly profil: THREE.DataTexture; readonly eigen: Record<string, THREE.IUniform>;
  readonly orte = { value: new THREE.Vector4() }; readonly versatz = { value: new THREE.Vector4() }; readonly rift = { value: 0 }; readonly bogen = { value: 0 }; readonly gebirge = { value: 0 };
  readonly kegel = { value: Array.from({ length: 10 }, () => new THREE.Vector4()) }; readonly kegelGlut = { value: new Array(10).fill(0) as number[] };
  private hoehe: THREE.WebGLRenderTarget; private licht: THREE.WebGLRenderTarget; private szene = new THREE.Scene(); private kam = new THREE.Camera(); private netz: THREE.Mesh; private m1: THREE.ShaderMaterial; private m2: THREE.ShaderMaterial;

  constructor(guete: Guete, sonne: THREE.IUniform) {
    this.b = [640, 960, 1280][guete]; this.t = [220, 330, 440][guete]; const g = { uGroesse: { value: new THREE.Vector2(this.b, this.t) } };
    this.profil = new THREE.DataTexture(new Float32Array(SPALTEN * 2 * 4), SPALTEN, 2, THREE.RGBAFormat, THREE.FloatType);
    this.hoehe = new THREE.WebGLRenderTarget(this.b, this.t, { count: 2, type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
    this.licht = new THREE.WebGLRenderTarget(this.b, this.t, { count: 3, type: THREE.HalfFloatType, depthBuffer: false });
    const m = (fs: string, uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VOLL_VS.replace("varying", "out"), fragmentShader: fs, uniforms, depthTest: false, depthWrite: false });
    this.m1 = m(HOEHE, { ...g, uProfil: { value: this.profil }, uVersatz: this.versatz, uOrte: this.orte, uRift: this.rift, uBogen: this.bogen, uGebirge: this.gebirge, uKegel: this.kegel, uKegelGlut: this.kegelGlut });
    this.m2 = m(LICHT_FS, { ...g, uH: { value: this.hoehe.textures[0] }, uM: { value: this.hoehe.textures[1] }, uSonne: sonne });
    this.netz = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m1); this.netz.frustumCulled = false; this.szene.add(this.netz);
    this.eigen = { ...g, uProfil: { value: this.profil }, uRelH: { value: this.hoehe.textures[0] }, uRelA: { value: this.licht.textures[0] }, uRelB: { value: this.licht.textures[1] }, uRelC: { value: this.licht.textures[2] } };
  }
  rechne(r: THREE.WebGLRenderer) {
    const alt = r.getRenderTarget(); this.profil.needsUpdate = true;
    this.netz.material = this.m1; r.setRenderTarget(this.hoehe); r.render(this.szene, this.kam); this.netz.material = this.m2; r.setRenderTarget(this.licht); r.render(this.szene, this.kam); r.setRenderTarget(alt);
  }
  entsorge() { this.hoehe.dispose(); this.licht.dispose(); this.profil.dispose(); this.m1.dispose(); this.m2.dispose(); this.netz.geometry.dispose(); }
}
