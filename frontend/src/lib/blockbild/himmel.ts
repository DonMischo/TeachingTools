/**
 * Himmel hinter dem Block: Lichtstreuung in der Lufthülle (Rayleigh und Mie, einfach gestreut), gerechnet in eine kleine
 * Karte. Dieselbe Karte liefert das Umgebungslicht, deshalb passen Block und Hintergrund bei jedem Sonnenstand zusammen.
 * Aus der Baum-Bühne übernommen; die Rückwand steht hier immer hinter dem Block, auch wenn die Kamera nach unten schaut.
 */
import * as THREE from "three";
import { glatt, KARTE, RAUSCHEN, stoff, VOLL_VS, type Uniforms } from "./kit";

const STREUUNG = /* glsl */ `
varying vec2 vUv; uniform vec3 uTag; uniform float uDunst; uniform vec3 uGrund;
${KARTE}
const float RE = 6360e3, RA = 6420e3;
const vec3 BR = vec3( 5.8e-6, 13.5e-6, 33.1e-6 ), BO = vec3( .65e-6, 1.88e-6, .085e-6 );
vec2 kugel( vec3 o, vec3 d, float r ) { float b = dot( o, d ), c = dot( o, o ) - r * r, h = b * b - c; if ( h < 0. ) return vec2( 1e9, -1e9 ); h = sqrt( h ); return vec2( -b - h, -b + h ); }
vec3 luft( vec3 d, vec3 s, float bm ) {
  vec3 o = vec3( 0., RE + 200., 0. ); float weit = kugel( o, d, RA ).y; vec2 erde = kugel( o, d, RE ); if ( erde.x > 0. && erde.x < 1e8 ) weit = min( weit, erde.x );
  float seg = weit / 16., tr = 0., tm = 0., mu = dot( d, s ), g = .76; vec3 R = vec3( 0. ), M = vec3( 0. );
  float pr = .0597 * ( 1. + mu * mu ), pm = .1194 * ( 1. - g * g ) * ( 1. + mu * mu ) / ( ( 2. + g * g ) * pow( 1. + g * g - 2. * g * mu, 1.5 ) );
  for ( int i = 0; i < 16; i++ ) {
    vec3 p = o + d * seg * ( float( i ) + .5 ); float h = length( p ) - RE, hr = exp( -h / 7994. ) * seg, hm = exp( -h / 1200. ) * seg; tr += hr; tm += hm;
    vec2 e = kugel( p, s, RE ); if ( e.x > 0. && e.x < 1e8 ) continue;
    float l = kugel( p, s, RA ).y / 6., sr = 0., sm = 0.;
    for ( int j = 0; j < 6; j++ ) { float k = length( p + s * l * ( float( j ) + .5 ) ) - RE; sr += exp( -k / 7994. ) * l; sm += exp( -k / 1200. ) * l; }
    vec3 a = exp( -( BR * ( tr * .5 + sr ) + BO * ( tr + sr ) * 1.6 + bm * 1.1 * ( tm * .5 + sm ) ) ); R += a * hr; M += a * hm;
  }
  return 20. * ( R * BR * pr + M * bm * pm );
}
void main() {
  vec3 d = ausKarte( vUv ), o = d; float bm = 21e-6 * uDunst;
  o.y = max( o.y, .004 ); o = normalize( o );
  vec3 c = luft( o, uTag, bm ) + vec3( .012, .020, .045 ) * ( .6 + .4 * o.y );
  if ( d.y < 0. ) { float h = max( uTag.y, 0. ); c = mix( c, uGrund * ( c * .55 + vec3( 1.6, 1.45, 1.2 ) * h * .55 ), smoothstep( 0., .12, -d.y ) ); }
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

/** Rückwand: Der Himmel vom Horizont (unten im Bild) bis hoch hinauf, mit ziehenden Wolken und Sternen */
const WAND_FS = /* glsl */ `
varying vec2 vUv; uniform sampler2D uHimmel; uniform float uZeit, uNacht, uBreit, uDreh, uWolken; uniform vec3 uTag;
${KARTE}
${RAUSCHEN}
void main() {
  float w = uDreh + ( vUv.x - .5 ) * .9, e = mix( .015, .62, pow( vUv.y, 1.25 ) );
  vec3 d = vec3( cos( e ) * cos( w ), sin( e ), cos( e ) * sin( w ) ), c = texture2D( uHimmel, zuKarte( d ) ).rgb;
  // Unten dunstig und ruhig, damit der Block davor steht
  c = mix( c, vec3( dot( c, vec3( .3, .5, .2 ) ) ) * vec3( .88, .97, 1.1 ), .35 );
  vec2 p = vec2( w * 3.4, e * 8.5 ) + vec2( uZeit * .004, 0. ); p += ( vec2( fbm( p * 1.3 + 3., 3 ), fbm( p * 1.3 + 19., 3 ) ) - .5 ) * .6;
  float n = fbm( p * vec2( 1., 1.7 ), 5 ), wolke = smoothstep( .5, .78, n ) * uWolken * smoothstep( .0, .25, vUv.y );
  float oben = clamp( .72 + ( n - fbm( p * vec2( 1., 1.7 ) + vec2( 0., .22 ), 4 ) ) * 2.6, .4, 1.25 );
  c = mix( c, ( textureLod( uHimmel, vec2( zuKarte( d ).x, .62 ), 0. ).rgb * .75 + vec3( .42, .40, .37 ) * smoothstep( -.05, .3, uTag.y ) ) * oben, wolke * .75 );
  vec2 q = vec2( vUv.x * uBreit, vUv.y ) * 95., i = floor( q ), f = fract( q ) - .5; float z = ecke( ivec2( i ) ), z2 = ecke( ivec2( i ) + 71 );
  c += uNacht * step( .93, z ) * smoothstep( .16, 0., length( f - ( vec2( z2, fract( z2 * 7.3 ) ) - .5 ) * .6 ) ) * ( .5 + .5 * sin( uZeit * ( 1. + 3. * z2 ) + z * 90. ) ) * vec3( .8, .85, 1. ) * smoothstep( .1, .5, vUv.y ) * ( 1. - wolke );
  gl_FragColor = vec4( c * mix( mix( 1.75, 1.35, vUv.y ), mix( .62, 1., smoothstep( 0., .5, vUv.y ) ), uNacht ), 1. );
}`;

/** Farbe und Stärke des Sonnenlichts nach dem Weg durch die Luft (Höhe als Sinus) */
export function sonnenlicht(sinus: number, dunst: number, ziel: THREE.Color): THREE.Color {
  const grad = Math.asin(Math.max(-1, Math.min(1, sinus))) * 57.3, m = 1 / (Math.max(0, sinus) + .15 * Math.pow(Math.max(.3, grad + 3.885), -1.253));
  const e = (r: number, o: number) => Math.exp(-(r * 7994 + 21e-6 * dunst * 1200 * 1.1 + o * 12000) * Math.min(m, 40));
  const an = Math.max(0, Math.min(1, (sinus + .035) / .07));
  return ziel.setRGB(5.9 * e(5.8e-6, .65e-6) * an, 5.6 * e(13.5e-6, 1.88e-6) * an, 5.2 * e(33.1e-6, .085e-6) * an);
}

export class Himmel {
  readonly eigen = { uTag: { value: new THREE.Vector3(0, 1, 0) }, uDunst: { value: 1.3 }, uGrund: { value: new THREE.Color("#3a4046") }, uBreit: { value: 1.6 }, uDreh: { value: 0 }, uWolken: { value: .8 } };
  readonly wand: THREE.Mesh;
  private karte = new THREE.WebGLRenderTarget(192, 96, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping });
  private rund = new THREE.WebGLRenderTarget(24, 16, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping });
  private szene = new THREE.Scene(); private kamera = new THREE.Camera(); private flaeche: THREE.Mesh; private streu: THREE.ShaderMaterial; private mittel: THREE.ShaderMaterial;
  private stand = "";

  constructor(private u: Uniforms) {
    this.streu = stoff(u, this.eigen, VOLL_VS, STREUUNG, { depthTest: false, depthWrite: false });
    this.mittel = stoff(u, { uHimmel: { value: this.karte.texture } }, VOLL_VS, MITTEL, { depthTest: false, depthWrite: false });
    this.flaeche = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.streu); this.flaeche.frustumCulled = false; this.szene.add(this.flaeche);
    u.uHimmel.value = this.karte.texture; u.uUmgebung.value = this.rund.texture;
    this.wand = new THREE.Mesh(this.flaeche.geometry, stoff(u, this.eigen, "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 1., 1. ); }", WAND_FS, { depthWrite: false, depthFunc: THREE.LessEqualDepth }));
    this.wand.frustumCulled = false; this.wand.renderOrder = 5;
  }

  /** Sonnenstand setzen: hoehe als Sinus (negativ = Nacht), richtung in rad von vorn (0) nach rechts */
  sonne(hoehe: number, richtung: number) {
    const u = this.u, c = Math.sqrt(1 - hoehe * hoehe), t = this.eigen.uTag.value.set(Math.sin(richtung) * c, hoehe, Math.cos(richtung) * c), nacht = glatt(.02, -.14, hoehe);
    u.uNacht.value = nacht;
    if (hoehe > -.03) { u.uSonne.value.copy(t).setY(Math.max(t.y, .12)).normalize(); sonnenlicht(Math.max(hoehe, .02), this.eigen.uDunst.value, u.uSonnenfarbe.value); }
    else { u.uSonne.value.set(-.45, .62, .5).normalize(); u.uSonnenfarbe.value.setRGB(.26, .34, .52).multiplyScalar(glatt(-.03, -.12, hoehe)); }
  }

  /** Beim nächsten Mal neu rechnen, auch wenn sich nichts geändert hat */
  vergiss() { this.stand = ""; }
  /** Karten neu rechnen, wenn sich der Sonnenstand merklich geändert hat */
  rechne(r: THREE.WebGLRenderer) {
    const e = this.eigen, s = [e.uTag.value.y.toFixed(3), e.uTag.value.x.toFixed(2), e.uDunst.value.toFixed(1)].join();
    if (s === this.stand) return;
    this.stand = s; const alt = r.getRenderTarget();
    this.flaeche.material = this.streu; r.setRenderTarget(this.karte); r.render(this.szene, this.kamera);
    this.flaeche.material = this.mittel; r.setRenderTarget(this.rund); r.render(this.szene, this.kamera);
    r.setRenderTarget(alt);
  }

  entsorge() { this.karte.dispose(); this.rund.dispose(); this.streu.dispose(); this.mittel.dispose(); this.flaeche.geometry.dispose(); (this.wand.material as THREE.Material).dispose(); }
}
