/**
 * Bildnachbearbeitung: Aus dem gerechneten Rohbild wird eine Aufnahme.
 * Verdeckung in Ritzen → Dunst nach Entfernung → Strahlenbündel → Überstrahlen → Schärfentiefe → Film.
 * Eigene, schmale Kette statt einer Bibliothek; jede Stufe lässt sich nach Güte abschalten.
 */
import * as THREE from "three";
import { KARTE, RAUSCHEN, type Guete } from "./kit";

const VS = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0., 1. ); }";

const TIEFE = /* glsl */ `
uniform highp sampler2D uTiefe; uniform mat4 uProjInv; uniform float uNah, uFern;
float weite( float d ) { float z = d * 2. - 1.; return 2. * uNah * uFern / ( uFern + uNah - z * ( uFern - uNah ) ); }
vec3 ortV( vec2 uv ) { vec4 p = uProjInv * vec4( uv * 2. - 1., texture2D( uTiefe, uv ).r * 2. - 1., 1. ); return p.xyz / p.w; }
`;

const AO = /* glsl */ `
varying vec2 vUv; uniform vec2 uPx; uniform float uRadius, uTan;
${TIEFE}
void main() {
  float d0 = texture2D( uTiefe, vUv ).r; if ( d0 >= 1. ) { gl_FragColor = vec4( 1. ); return; }
  vec3 p = ortV( vUv ), r = ortV( vUv + vec2( uPx.x, 0. ) ), l = ortV( vUv - vec2( uPx.x, 0. ) ), o = ortV( vUv + vec2( 0., uPx.y ) ), u = ortV( vUv - vec2( 0., uPx.y ) );
  vec3 dx = abs( r.z - p.z ) < abs( p.z - l.z ) ? r - p : p - l, dy = abs( o.z - p.z ) < abs( p.z - u.z ) ? o - p : p - u, n = normalize( cross( dx, dy ) );
  float rad = min( uRadius / ( -p.z * uTan ) * .5, .12 ), w = 6.283 * fract( 52.9829189 * fract( dot( floor( gl_FragCoord.xy ), vec2( .06711056, .00583715 ) ) ) ), s = 0.;
  for ( int i = 0; i < 12; i++ ) {
    float t = ( float( i ) + .5 ) / 12., a = w + float( i ) * 2.39996; vec2 q = vUv + vec2( cos( a ) * uPx.x / uPx.y, sin( a ) ) * rad * t;
    vec3 v = ortV( q ) - p; float l2 = dot( v, v );
    s += max( dot( v, n ) - .004 * -p.z, 0. ) / ( l2 + uRadius * uRadius * .02 ) * uRadius * smoothstep( uRadius * uRadius * 2.5, 0., l2 );
  }
  gl_FragColor = vec4( clamp( 1. - s * .13, 0., 1. ), 0., 0., 1. );
}`;

/** Dunst und Verdeckung ins Bild rechnen */
const LUFT = /* glsl */ `
varying vec2 vUv; uniform sampler2D uBild, uAO, uHimmel; uniform vec2 uPx; uniform float uAoAn, uDicht, uFraktal, uHoch; uniform mat4 uKamWelt; uniform vec3 uKam, uSonne, uSonnenfarbe;
${TIEFE}
${KARTE}
void main() {
  vec3 c = texture2D( uBild, vUv ).rgb; c = c.r + c.g + c.b < 400. ? max( c, 0. ) : vec3( 0. ); float d = texture2D( uTiefe, vUv ).r;
  if ( d < 1. ) {
    if ( uAoAn > .5 ) {
      // Glätten über 4 × 4 Punkte, nur gleiche Tiefe zählt
      float z = weite( d ), s = 0., g = 0.;
      for ( int y = 0; y < 4; y++ ) for ( int x = 0; x < 4; x++ ) { vec2 q = vUv + ( vec2( x, y ) - 1.5 ) * uPx * 2.; float k = exp( -abs( weite( texture2D( uTiefe, q ).r ) - z ) / z * 60. ) + 1e-4; s += texture2D( uAO, q ).r * k; g += k; }
      c *= mix( 1., s / g, 1. - uFraktal * .5 );
    }
    vec3 v = ortV( vUv ), w = normalize( mat3( uKamWelt ) * v ); float l = length( v );
    // Dunst liegt unten dichter: Dichte entlang des Wegs aufsummiert
    float h = max( uKam.y, 0. ), k = 1. / uHoch, dy = w.y * l * k, t = uDicht * l * exp( -h * k ) * ( abs( dy ) > 1e-3 ? ( 1. - exp( -dy ) ) / dy : 1. );
    vec3 f = texture2D( uHimmel, zuKarte( normalize( vec3( w.x, max( w.y, .02 ) + .02, w.z ) ) ) ).rgb;
    f += uSonnenfarbe * .16 * pow( max( dot( w, uSonne ), 0. ), 8. );
    c = mix( c, f, ( 1. - exp( -t ) ) * ( 1. - uFraktal ) );
  }
  gl_FragColor = vec4( c, 1. );
}`;

const KLEINER = /* glsl */ `
varying vec2 vUv; uniform sampler2D uBild; uniform vec2 uPx; uniform float uErste;
vec3 h( vec2 o ) { vec3 c = texture2D( uBild, vUv + o * uPx ).rgb; return uErste > .5 ? c / ( 1. + max( c.r, max( c.g, c.b ) ) ) : c; }
void main() {
  vec3 c = h( vec2( 0. ) ) * .25 + ( h( vec2( 1., 1. ) ) + h( vec2( -1., 1. ) ) + h( vec2( 1., -1. ) ) + h( vec2( -1., -1. ) ) ) * .125 + ( h( vec2( 2., 0. ) ) + h( vec2( -2., 0. ) ) + h( vec2( 0., 2. ) ) + h( vec2( 0., -2. ) ) ) * .0625;
  if ( uErste > .5 ) { c = c / max( 1. - max( c.r, max( c.g, c.b ) ), .02 ); float m = max( c.r, max( c.g, c.b ) ); c *= smoothstep( 1., 3., m ); }
  gl_FragColor = vec4( c, 1. );
}`;
const GROESSER = /* glsl */ `
varying vec2 vUv; uniform sampler2D uBild, uDazu; uniform vec2 uPx; uniform float uMenge;
void main() {
  vec3 c = vec3( 0. );
  for ( int y = -1; y <= 1; y++ ) for ( int x = -1; x <= 1; x++ ) c += texture2D( uBild, vUv + vec2( x, y ) * uPx ).rgb * ( x == 0 ? 2. : 1. ) * ( y == 0 ? 2. : 1. ) / 16.;
  gl_FragColor = vec4( texture2D( uDazu, vUv ).rgb + c * uMenge, 1. );
}`;

/** Strahlenbündel: Himmel nahe der Sonne wird von ihr weg verwischt; Äste und Laub schneiden Lücken hinein */
const STRAHL = /* glsl */ `
varying vec2 vUv; uniform sampler2D uBild; uniform highp sampler2D uTiefe; uniform vec2 uSonneBild; uniform float uErste, uSchritt, uBreit;
void main() {
  vec2 d = ( uSonneBild - vUv ) * uSchritt; float w = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) ) * uErste; vec3 s = vec3( 0. );
  for ( int i = 0; i < 12; i++ ) {
    vec2 q = vUv + d * ( float( i ) + w );
    if ( uErste > .5 ) { vec2 e = ( q - uSonneBild ) * vec2( uBreit, 1. ); s += step( 1., texture2D( uTiefe, q ).r ) * min( texture2D( uBild, q ).rgb, vec3( 6. ) ) * exp( -dot( e, e ) * 14. ); }
    else s += texture2D( uBild, q ).rgb;
  }
  gl_FragColor = vec4( s / 12., 1. );
}`;

/** Schärfentiefe: Streukreis nach Abstand von der Schärfeebene, Goldene Spirale */
const SCHAERFE = /* glsl */ `
varying vec2 vUv; uniform sampler2D uBild; uniform vec2 uPx; uniform float uFokusWeite, uBlende, uGroesse;
${TIEFE}
// Jeder Abtastpunkt liest ein Bild, das so weich ist wie der Abstand der Punkte: Sonst bleibt ihr Muster als feines Gewebe stehen
vec3 weich( vec2 q, float k ) { return textureLod( uBild, q, log2( max( min( uGroesse * .267, k ) * .8, 1. ) ) ).rgb; }
float kreis( float z ) { return clamp( ( 1. / uFokusWeite - 1. / z ) * uFokusWeite * uBlende, -1., 1. ) * uGroesse; }
void main() {
  float z = weite( texture2D( uTiefe, vUv ).r ), k0 = kreis( z ), k = abs( k0 ); vec3 c = weich( vUv, k ); float g = 1., r = .8;
  for ( int i = 0; i < 44; i++ ) {
    float a = float( i ) * 2.39996; r += 1. / r * uGroesse * uGroesse / 88.; if ( r > uGroesse ) break;
    vec2 q = vUv + vec2( cos( a ), sin( a ) ) * uPx * r; float zs = weite( texture2D( uTiefe, q ).r ), ks = abs( kreis( zs ) );
    if ( zs > z ) ks = clamp( ks, 0., k * 2. );
    vec3 s = min( weich( q, ks ), vec3( 12. ) );
    float m = smoothstep( r - .7, r + .7, ks ); c += mix( c / g, s, m ); g += 1.;
  }
  gl_FragColor = vec4( c / g, 1. );
}`;

const FILM = /* glsl */ `
varying vec2 vUv; uniform sampler2D uBild, uGlanz, uStrahl; uniform float uBelichtung, uGlanzM, uStrahlM, uZeit, uKorn, uVignette, uSatt, uWarm, uBlendeAuf; uniform vec3 uTon;
${RAUSCHEN}
// AgX nach three.js (MIT), Näherung der Kurve von Benjamin Wrensch
vec3 agx( vec3 c ) {
  c = mat3( .6274, .0691, .0164, .3293, .9195, .0880, .0433, .0113, .8956 ) * c;
  c = mat3( .856627153315983, .137318972929847, .11189821299995, .0951212405381588, .761241990602591, .0767994186031903, .0482516061458583, .101439036467562, .811302368396859 ) * c;
  c = clamp( ( log2( max( c, 1e-10 ) ) + 12.47393 ) / 16.5, 0., 1. );
  vec3 x = c * c, y = x * x; c = 15.5 * y * x - 40.14 * y * c + 31.96 * y - 6.868 * x * c + .4298 * x + .1191 * c - .00232;
  c = pow( max( c, 0. ), vec3( 1.62 ) ); float l = dot( c, vec3( .2126, .7152, .0722 ) ); c = l + uSatt * ( c - l );
  c = mat3( 1.1271005818144368, -.1413297634984383, -.14132976349843826, -.11060664309660323, 1.157823702216272, -.11060664309660294, -.016493938717834573, -.016493938717834257, 1.2519364065950405 ) * c;
  c = pow( max( c, 0. ), vec3( 2.2 ) );
  return clamp( mat3( 1.6605, -.1246, -.0182, -.5876, 1.1329, -.1006, -.0728, -.0083, 1.1187 ) * c, 0., 1. );
}
void main() {
  vec2 q = vUv - .5; vec3 c = texture2D( uBild, vUv ).rgb;
  c += texture2D( uGlanz, vUv ).rgb * uGlanzM + texture2D( uStrahl, vUv ).rgb * uStrahlM;
  c *= uBelichtung * uTon * vec3( 1. + uWarm, 1., 1. - uWarm ); c *= 1. - uVignette * smoothstep( .12, .75, dot( q, q ) * 1.6 );
  c = agx( c );
  c = mix( c * 12.92, 1.055 * pow( c, vec3( 1. / 2.4 ) ) - .055, step( .0031308, c ) );
  c += ( zu1( gl_FragCoord.xy + fract( uZeit ) * 61. ) - .5 ) * uKorn;
  gl_FragColor = vec4( c * uBlendeAuf, 1. );
}`;

export class Bild {
  readonly roh: THREE.WebGLRenderTarget;
  /** Stellschrauben für die Aufnahme */
  readonly film = { uBelichtung: { value: 1.9 }, uGlanzM: { value: .1 }, uStrahlM: { value: .5 }, uKorn: { value: .022 }, uVignette: { value: .45 }, uSatt: { value: 1.22 }, uWarm: { value: 0 }, uTon: { value: new THREE.Vector3(1, 1, 1) }, uBlendeAuf: { value: 1 }, uZeit: { value: 0 } };
  radius = 1; dicht = .0007; dunstHoehe = 90; blende = 0; fokus = 10; fraktal = 0;
  private a: THREE.WebGLRenderTarget; private b: THREE.WebGLRenderTarget; private ao: THREE.WebGLRenderTarget; private s1: THREE.WebGLRenderTarget; private s2: THREE.WebGLRenderTarget;
  private runter: THREE.WebGLRenderTarget[] = []; private rauf: THREE.WebGLRenderTarget[] = [];
  private szene = new THREE.Scene(); private kam = new THREE.Camera(); private netz: THREE.Mesh;
  private m: Record<"ao" | "luft" | "kleiner" | "groesser" | "strahl" | "schaerfe" | "film", THREE.ShaderMaterial>;
  private schwarz = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  private b0 = 1; private h0 = 1;
  private proj = new THREE.Vector3();

  constructor(private r: THREE.WebGLRenderer, public guete: Guete, himmel: THREE.Texture) {
    const h = { type: THREE.HalfFloatType, depthBuffer: false }, z = (o: THREE.RenderTargetOptions = h) => new THREE.WebGLRenderTarget(4, 4, o);
    this.roh = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: guete ? 4 : 2, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    this.a = z({ ...h, generateMipmaps: guete > 0, minFilter: guete ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter }); this.b = z(); this.s1 = z(); this.s2 = z(); this.ao = z({ depthBuffer: false, format: THREE.RedFormat });
    for (let i = 0; i < 6; i++) { this.runter.push(z()); if (i < 5) this.rauf.push(z()); }
    this.schwarz.needsUpdate = true;
    const t = { uTiefe: { value: this.roh.depthTexture }, uProjInv: { value: new THREE.Matrix4() }, uNah: { value: .1 }, uFern: { value: 1000 } }, px = () => ({ uPx: { value: new THREE.Vector2() } }), bild = () => ({ uBild: { value: null } });
    const m = (fs: string, uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false });
    this.m = {
      ao: m(AO, { ...t, ...px(), uRadius: { value: 1 }, uTan: { value: 1 } }),
      luft: m(LUFT, { ...t, ...px(), ...bild(), uAO: { value: this.ao.texture }, uHimmel: { value: himmel }, uAoAn: { value: guete > 0 ? 1 : 0 }, uDicht: { value: 0 }, uHoch: { value: 40 }, uFraktal: { value: 0 }, uKamWelt: { value: new THREE.Matrix4() }, uKam: { value: new THREE.Vector3() }, uSonne: { value: new THREE.Vector3() }, uSonnenfarbe: { value: new THREE.Color() } }),
      kleiner: m(KLEINER, { ...bild(), ...px(), uErste: { value: 0 } }),
      groesser: m(GROESSER, { ...bild(), ...px(), uDazu: { value: null }, uMenge: { value: 1 } }),
      strahl: m(STRAHL, { ...bild(), uTiefe: t.uTiefe, uSonneBild: { value: new THREE.Vector2() }, uErste: { value: 1 }, uSchritt: { value: .1 }, uBreit: { value: 1.6 } }),
      schaerfe: m(SCHAERFE, { ...t, ...bild(), ...px(), uFokusWeite: { value: 10 }, uBlende: { value: 0 }, uGroesse: { value: 16 } }),
      film: m(FILM, { ...this.film, ...bild(), uGlanz: { value: null }, uStrahl: { value: this.schwarz } }),
    };
    this.netz = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m.film); this.netz.frustumCulled = false; this.szene.add(this.netz);
  }

  groesse(b: number, h: number) {
    this.b0 = b; this.h0 = h; const t = (n: number) => [Math.max(1, Math.round(b / n)), Math.max(1, Math.round(h / n))] as const;
    this.roh.setSize(b, h); this.a.setSize(b, h); this.b.setSize(b, h); this.ao.setSize(...t(2)); this.s1.setSize(...t(4)); this.s2.setSize(...t(4));
    this.runter.forEach((z, i) => z.setSize(...t(2 ** (i + 1)))); this.rauf.forEach((z, i) => z.setSize(...t(2 ** (i + 1))));
  }

  private lauf(m: THREE.ShaderMaterial, ziel: THREE.WebGLRenderTarget | null) { this.netz.material = m; this.r.setRenderTarget(ziel); this.r.render(this.szene, this.kam); }

  /** Rohbild → Leinwand (oder anderes Ziel) */
  zeige(k: THREE.PerspectiveCamera, sonne: THREE.Vector3, farbe: THREE.Color, ziel: THREE.WebGLRenderTarget | null = null) {
    const m = this.m, b = this.b0, h = this.h0, t = m.ao.uniforms;
    // Geteilte Werte: ao, luft und schaerfe nutzen dieselben Uniform-Objekte
    t.uProjInv.value.copy(k.projectionMatrixInverse); t.uNah.value = k.near; t.uFern.value = k.far;
    if (this.guete > 0) { t.uPx.value.set(1 / b, 1 / h); t.uRadius.value = this.radius; t.uTan.value = Math.tan(k.fov * Math.PI / 360); this.lauf(m.ao, this.ao); }
    const l = m.luft.uniforms; l.uBild.value = this.roh.texture; l.uPx.value.set(1 / b, 1 / h); l.uDicht.value = this.dicht; l.uHoch.value = this.dunstHoehe; l.uFraktal.value = this.fraktal;
    l.uKamWelt.value.copy(k.matrixWorld); l.uKam.value.setFromMatrixPosition(k.matrixWorld); l.uSonne.value.copy(sonne); l.uSonnenfarbe.value.copy(farbe);
    this.lauf(m.luft, this.a);
    let bild = this.a;
    if (this.blende > .01 && this.guete > 0) {
      const s = m.schaerfe.uniforms; s.uBild.value = bild.texture; s.uPx.value.set(1 / b, 1 / h); s.uFokusWeite.value = this.fokus; s.uBlende.value = this.blende; s.uGroesse.value = h / 46;
      this.lauf(m.schaerfe, this.b); bild = this.b;
    }
    // Strahlenbündel nur, wenn die Sonne vor der Kamera steht
    const p = this.proj.copy(sonne).multiplyScalar(k.far * .5).add(l.uKam.value).project(k), vorn = this.v.set(0, 0, -1).transformDirection(k.matrixWorld).dot(sonne);
    const an = Math.max(0, Math.min(1, (vorn - .35) * 3)) * (1 - this.fraktal) * (this.guete > 0 ? 1 : 0);
    if (an > 0) {
      const s = m.strahl.uniforms; s.uSonneBild.value.set(p.x * .5 + .5, p.y * .5 + .5); s.uBreit.value = b / h;
      s.uBild.value = this.a.texture; s.uErste.value = 1; s.uSchritt.value = .5 / 12; this.lauf(m.strahl, this.s1);
      s.uBild.value = this.s1.texture; s.uErste.value = 0; s.uSchritt.value = .5 / 144; this.lauf(m.strahl, this.s2);
      m.film.uniforms.uStrahl.value = this.s2.texture;
    } else m.film.uniforms.uStrahl.value = this.schwarz;
    const strahl = this.film.uStrahlM.value; this.film.uStrahlM.value = strahl * an;
    let q = bild;
    this.runter.forEach((z, i) => { const s = m.kleiner.uniforms; s.uBild.value = q.texture; s.uPx.value.set(1 / q.width, 1 / q.height); s.uErste.value = i ? 0 : 1; this.lauf(m.kleiner, z); q = z; });
    for (let i = 4; i >= 0; i--) { const s = m.groesser.uniforms; s.uBild.value = q.texture; s.uPx.value.set(1 / q.width, 1 / q.height); s.uDazu.value = this.runter[i].texture; s.uMenge.value = 1; this.lauf(m.groesser, this.rauf[i]); q = this.rauf[i]; }
    m.film.uniforms.uBild.value = bild.texture; m.film.uniforms.uGlanz.value = q.texture;
    this.lauf(m.film, ziel);
    this.film.uStrahlM.value = strahl;
  }
  private v = new THREE.Vector3();

  entsorge() { for (const z of [this.roh, this.a, this.b, this.ao, this.s1, this.s2, ...this.runter, ...this.rauf]) z.dispose(); for (const m of Object.values(this.m)) m.dispose(); this.netz.geometry.dispose(); this.schwarz.dispose(); this.roh.depthTexture?.dispose(); }
}
