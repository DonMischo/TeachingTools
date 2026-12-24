/**
 * Himmel: Lichtstreuung in der Lufthülle (Rayleigh und Mie, einfach gestreut), gerechnet in eine kleine Karte.
 * Dieselbe Karte liefert das Umgebungslicht für alle Stoffe und die Farbe des Dunstes, deshalb passt beides
 * bei jedem Sonnenstand zusammen. Wolken, Sterne und Mond kommen erst im großen Bild dazu.
 */
import * as THREE from "three";
import { KARTE, RAUSCHEN, stoff, type Uniforms } from "./kit";

const VOLL_VS = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 1., 1. ); }";

const STREUUNG = /* glsl */ `
varying vec2 vUv; uniform vec3 uTag; uniform vec3 uMond; uniform float uDunst, uSchnee, uTrueb; uniform vec3 uGrund;
${KARTE}
const float RE = 6360e3, RA = 6420e3;
const vec3 BR = vec3( 5.8e-6, 13.5e-6, 33.1e-6 ), BO = vec3( .65e-6, 1.88e-6, .085e-6 );
vec2 kugel( vec3 o, vec3 d, float r ) { float b = dot( o, d ), c = dot( o, o ) - r * r, h = b * b - c; if ( h < 0. ) return vec2( 1e9, -1e9 ); h = sqrt( h ); return vec2( -b - h, -b + h ); }
vec3 luft( vec3 d, vec3 s, float bm ) {
  vec3 o = vec3( 0., RE + 200., 0. ); float weit = kugel( o, d, RA ).y; vec2 erde = kugel( o, d, RE ); if ( erde.x > 0. && erde.x < 1e8 ) weit = min( weit, erde.x );
  float seg = weit / 18., tr = 0., tm = 0., mu = dot( d, s ), g = .76; vec3 R = vec3( 0. ), M = vec3( 0. );
  float pr = .0597 * ( 1. + mu * mu ), pm = .1194 * ( 1. - g * g ) * ( 1. + mu * mu ) / ( ( 2. + g * g ) * pow( 1. + g * g - 2. * g * mu, 1.5 ) );
  for ( int i = 0; i < 18; i++ ) {
    vec3 p = o + d * seg * ( float( i ) + .5 ); float h = length( p ) - RE, hr = exp( -h / 7994. ) * seg, hm = exp( -h / 1200. ) * seg; tr += hr; tm += hm;
    vec2 e = kugel( p, s, RE ); if ( e.x > 0. && e.x < 1e8 ) continue;
    float l = kugel( p, s, RA ).y / 6., sr = 0., sm = 0.;
    for ( int j = 0; j < 6; j++ ) { float k = length( p + s * l * ( float( j ) + .5 ) ) - RE; sr += exp( -k / 7994. ) * l; sm += exp( -k / 1200. ) * l; }
    // Der Sehweg zählt nur halb: So hellt mehrfach gestreutes Licht den Horizont auf
    vec3 a = exp( -( BR * ( tr * .5 + sr ) + BO * ( tr + sr ) * 1.6 + bm * 1.1 * ( tm * .5 + sm ) ) ); R += a * hr; M += a * hm;
  }
  return 20. * ( R * BR * pr + M * bm * pm );
}
void main() {
  vec3 d = ausKarte( vUv ), o = d; float bm = 21e-6 * uDunst;
  o.y = max( o.y, .004 ); o = normalize( o );
  vec3 c = luft( o, uTag, bm );
  c = mix( c, vec3( dot( c, vec3( .3, .5, .2 ) ) ) * vec3( .92, .97, 1.05 ), uTrueb * .8 );
  // Nacht: schwaches Eigenleuchten und Mondlicht
  c += vec3( .010, .016, .034 ) * ( .6 + .4 * o.y ) + vec3( .02, .028, .045 ) * pow( max( dot( o, uMond ), 0. ), 6. ) * step( 0., uMond.y );
  if ( d.y < 0. ) {
    // Unterhalb: Boden, der Himmel und Sonne zurückwirft
    float h = max( uTag.y, 0. ); vec3 grund = mix( uGrund, vec3( .75, .8, .86 ), uSchnee );
    vec3 b = grund * ( c * .55 + vec3( 1.6, 1.45, 1.2 ) * h * ( 1. - uTrueb * .7 ) * .55 );
    c = mix( c, b, smoothstep( 0., .12, -d.y ) );
  }
  gl_FragColor = vec4( c, 1. );
}`;

/** Umgebungslicht: Mittel über die Halbkugel um die Flächennormale */
const MITTEL = /* glsl */ `
varying vec2 vUv; uniform sampler2D uHimmel;
${KARTE}
void main() {
  vec3 n = ausKarte( vUv ), t = normalize( cross( n, abs( n.y ) > .9 ? vec3( 1., 0., 0. ) : vec3( 0., 1., 0. ) ) ), b = cross( n, t ), s = vec3( 0. );
  for ( int i = 0; i < 48; i++ ) {
    float u = ( float( i ) + .5 ) / 48., w = float( i ) * 2.39996, r = sqrt( u );
    vec3 d = t * cos( w ) * r + b * sin( w ) * r + n * sqrt( 1. - u );
    s += min( textureLod( uHimmel, zuKarte( d ), 0. ).rgb, vec3( 4. ) );
  }
  gl_FragColor = vec4( s / 48., 1. );
}`;

const KUPPEL_FS = /* glsl */ `
varying vec3 vD; uniform sampler2D uHimmel, uUmgebung; uniform vec3 uTag, uMond, uSonnenfarbe; uniform float uZeit, uWolken, uTrueb, uNacht, uFraktal, uSterne;
${KARTE}
${RAUSCHEN}
void main() {
  vec3 d = normalize( vD ); vec3 c = texture2D( uHimmel, zuKarte( vec3( d.x, max( d.y, .002 ), d.z ) ) ).rgb;
  float mu = dot( d, uTag );
  c += uSonnenfarbe * ( 1. - uNacht ) * ( smoothstep( .99985, .99993, mu ) * 26. + .10 * pow( max( mu, 0. ), 900. ) ) * step( -.03, uTag.y ) * ( 1. - uTrueb * .9 );
  // Sterne und Mond
  if ( uSterne > .01 && d.y > 0. ) {
    vec3 q = d * 160., i = floor( q ); float z = zu3( i ); vec3 f = fract( q ) - .5 - ( vec3( zu3( i + 3. ), zu3( i + 7. ), zu3( i + 11. ) ) - .5 ) * .6;
    float st = step( .982, z ) * smoothstep( .16, .0, length( f ) ) * ( .55 + .45 * sin( uZeit * ( 1. + 3. * zu3( i + 5. ) ) + z * 90. ) );
    float band = fbm( d.xz * 3. + d.y * 2., 5 ) * smoothstep( .55, .0, abs( dot( d, normalize( vec3( .5, .35, -.8 ) ) ) ) );
    c += ( st * vec3( 1., .96, .88 ) * 1.3 + band * vec3( .035, .04, .06 ) ) * uSterne * smoothstep( 0., .25, d.y );
    float mm = dot( d, uMond ), r = acos( clamp( mm, -1., 1. ) );
    vec3 mk = vec3( .95, .96, 1. ) * ( .75 + .35 * fbm( ( d.xy - uMond.xy ) * 160., 4 ) );
    c += ( mk * smoothstep( .0165, .0155, r ) * 1.6 + vec3( .10, .13, .2 ) * exp( -r * 16. ) ) * uSterne * step( 0., uMond.y );
  }
  // Wolken: fraktales Rauschen auf einer fernen Decke, zur Sonne hin dünner gerechnet = heller Rand
  if ( d.y > .015 && uWolken > .01 ) {
    vec2 p = d.xz / ( d.y + .1 ) * .95 + uZeit * vec2( .005, .0025 ), q = p + ( vec2( fbm( p * 1.7 + 3., 4 ), fbm( p * 1.7 + 19., 4 ) ) - .5 ) * .42;
    float n = fbm( q, 6 ), dicht = smoothstep( .72 - uWolken * .5, 1.02 - uWolken * .5, n + .14 * fbm( q * 5., 4 ) );
    // Zur Sonne hin tasten: Dünne Ränder leuchten, dichte Mitten bleiben grau
    float n2 = fbm( q + normalize( uTag.xz - d.xz + 1e-4 ) * .13, 5 ), hell = clamp( .75 + ( n - n2 ) * 3.4 - dicht * .28, .12, 1.3 ); vec3 oben = umg( vec3( 0., 1., 0. ) );
    vec3 w = oben * mix( .8, .34, uNacht ) + uSonnenfarbe * ( .3 * hell + .55 * pow( max( mu, 0. ), 22. ) * ( 1. - dicht ) ) * ( 1. - uTrueb * .8 );
    w = mix( w, oben * .75, uTrueb * .7 );
    c = mix( c, w, dicht * .95 * smoothstep( .01, .13, d.y ) );
  }
  vec3 raum = mix( vec3( .012, .016, .04 ), vec3( .03, .045, .10 ), smoothstep( .6, -.2, d.y ) );
  gl_FragColor = vec4( mix( c, raum, uFraktal ), 1. );
}`.replace("void main() {\n  vec3 d = normalize( vD )", "vec3 umg( vec3 n ) { return textureLod( uUmgebung, zuKarte( n ), 0. ).rgb; }\nvoid main() {\n  vec3 d = normalize( vD )");

/** Farbe und Stärke des Sonnenlichts nach dem Weg durch die Luft (Höhe als Sinus) */
export function sonnenlicht(sinus: number, dunst: number, ziel: THREE.Color): THREE.Color {
  const grad = Math.asin(Math.max(-1, Math.min(1, sinus))) * 57.3, m = 1 / (Math.max(0, sinus) + .15 * Math.pow(Math.max(.3, grad + 3.885), -1.253));
  const e = (r: number, o: number) => Math.exp(-(r * 7994 + 21e-6 * dunst * 1200 * 1.1 + o * 12000) * Math.min(m, 40));
  const an = Math.max(0, Math.min(1, (sinus + .035) / .07));
  return ziel.setRGB(5.9 * e(5.8e-6, .65e-6) * an, 5.6 * e(13.5e-6, 1.88e-6) * an, 5.2 * e(33.1e-6, .085e-6) * an);
}

export class Himmel {
  readonly eigen = {
    uTag: { value: new THREE.Vector3(0, 1, 0) }, uMond: { value: new THREE.Vector3(0, -1, 0) }, uDunst: { value: 1.4 }, uTrueb: { value: 0 }, uGrund: { value: new THREE.Color("#3c4a22") },
    uWolken: { value: .45 }, uNacht: { value: 0 }, uSterne: { value: 0 },
  };
  readonly kuppel: THREE.Mesh;
  private karte = new THREE.WebGLRenderTarget(192, 96, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping });
  private rund = new THREE.WebGLRenderTarget(24, 16, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping });
  private szene = new THREE.Scene(); private kamera = new THREE.Camera();
  private flaeche: THREE.Mesh; private streu: THREE.ShaderMaterial; private mittel: THREE.ShaderMaterial;
  private stand = "";

  constructor(private u: Uniforms) {
    this.streu = stoff(u, this.eigen, VOLL_VS, STREUUNG, { depthTest: false, depthWrite: false });
    this.mittel = stoff(u, { uHimmel: { value: this.karte.texture } }, VOLL_VS, MITTEL, { depthTest: false, depthWrite: false });
    this.flaeche = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.streu); this.flaeche.frustumCulled = false; this.szene.add(this.flaeche);
    u.uHimmel.value = this.karte.texture; u.uUmgebung.value = this.rund.texture;
    this.kuppel = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), stoff(u, this.eigen,
      "varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * mat4( mat3( viewMatrix ) ) * vec4( position, 1. ); gl_Position = p.xyww; }", KUPPEL_FS, { side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth }));
    this.kuppel.frustumCulled = false; this.kuppel.renderOrder = 10;
  }

  /** Karten neu rechnen, wenn sich Sonne oder Wetter merklich geändert haben */
  /** Beim nächsten Mal neu rechnen, auch wenn sich nichts geändert hat */
  vergiss() { this.stand = ""; }
  rechne(renderer: THREE.WebGLRenderer) {
    const e = this.eigen, s = [e.uTag.value.y.toFixed(3), e.uTag.value.x.toFixed(2), e.uDunst.value.toFixed(1), e.uTrueb.value.toFixed(2), this.u.uSchnee.value.toFixed(1), e.uMond.value.y.toFixed(1), e.uGrund.value.getHexString()].join();
    if (s === this.stand) return;
    this.stand = s;
    const alt = renderer.getRenderTarget();
    this.flaeche.material = this.streu; renderer.setRenderTarget(this.karte); renderer.render(this.szene, this.kamera);
    this.flaeche.material = this.mittel; renderer.setRenderTarget(this.rund); renderer.render(this.szene, this.kamera);
    renderer.setRenderTarget(alt);
  }

  entsorge() { this.karte.dispose(); this.rund.dispose(); this.streu.dispose(); this.mittel.dispose(); this.flaeche.geometry.dispose(); this.kuppel.geometry.dispose(); (this.kuppel.material as THREE.Material).dispose(); }
}
