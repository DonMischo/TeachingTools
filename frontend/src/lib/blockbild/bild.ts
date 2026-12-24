/**
 * Bildnachbearbeitung der Blockbilder: Rauch darüberlegen → Überstrahlen → Film (AgX, Vignette, Korn).
 * Kurze Fassung der Kette aus der Baum-Bühne. Der Rauch liegt in einem halb so großen Bild: Viele weiche
 * Scheiben übereinander sind das Teuerste, was eine schwache Grafikkarte hier zu tun bekommt.
 */
import * as THREE from "three";
import { VOLL_VS, type Guete } from "./kit";

const MISCH = /* glsl */ `
varying vec2 vUv; uniform sampler2D uBild, uRauch; uniform float uRauchAn;
void main() {
  vec3 c = texture2D( uBild, vUv ).rgb; c = c.r + c.g + c.b < 600. ? max( c, 0. ) : vec3( 0. );
  if ( uRauchAn > .5 ) { vec4 r = texture2D( uRauch, vUv ); c = c * ( 1. - clamp( r.a, 0., 1. ) ) + r.rgb; }
  gl_FragColor = vec4( c, 1. );
}`;
const KLEINER = /* glsl */ `
varying vec2 vUv; uniform sampler2D uBild; uniform vec2 uPx; uniform float uErste;
vec3 h( vec2 o ) { vec3 c = texture2D( uBild, vUv + o * uPx ).rgb; return uErste > .5 ? c / ( 1. + max( c.r, max( c.g, c.b ) ) ) : c; }
void main() {
  vec3 c = h( vec2( 0. ) ) * .25 + ( h( vec2( 1., 1. ) ) + h( vec2( -1., 1. ) ) + h( vec2( 1., -1. ) ) + h( vec2( -1., -1. ) ) ) * .125 + ( h( vec2( 2., 0. ) ) + h( vec2( -2., 0. ) ) + h( vec2( 0., 2. ) ) + h( vec2( 0., -2. ) ) ) * .0625;
  if ( uErste > .5 ) { c = c / max( 1. - max( c.r, max( c.g, c.b ) ), .02 ); float m = max( c.r, max( c.g, c.b ) ); c *= smoothstep( 1.1, 3., m ); }
  gl_FragColor = vec4( c, 1. );
}`;
const GROESSER = /* glsl */ `
varying vec2 vUv; uniform sampler2D uBild, uDazu; uniform vec2 uPx;
void main() {
  vec3 c = vec3( 0. );
  for ( int y = -1; y <= 1; y++ ) for ( int x = -1; x <= 1; x++ ) c += texture2D( uBild, vUv + vec2( x, y ) * uPx ).rgb * ( x == 0 ? 2. : 1. ) * ( y == 0 ? 2. : 1. ) / 16.;
  gl_FragColor = vec4( texture2D( uDazu, vUv ).rgb + c, 1. );
}`;
const FILM = /* glsl */ `
varying vec2 vUv; uniform sampler2D uBild, uGlanz; uniform float uBelichtung, uGlanzM, uZeit, uKorn, uVignette, uSatt, uWarm, uBlendeAuf;
// AgX nach three.js (MIT), Näherung der Kurve von Benjamin Wrensch
vec3 agx( vec3 c ) {
  c = mat3( .6274, .0691, .0164, .3293, .9195, .0880, .0433, .0113, .8956 ) * c;
  c = mat3( .856627153315983, .137318972929847, .11189821299995, .0951212405381588, .761241990602591, .0767994186031903, .0482516061458583, .101439036467562, .811302368396859 ) * c;
  c = clamp( ( log2( max( c, 1e-10 ) ) + 12.47393 ) / 16.5, 0., 1. );
  vec3 x = c * c, y = x * x; c = 15.5 * y * x - 40.14 * y * c + 31.96 * y - 6.868 * x * c + .4298 * x + .1191 * c - .00232;
  c = pow( max( c, 0. ), vec3( 1.5 ) ); float l = dot( c, vec3( .2126, .7152, .0722 ) ); c = l + uSatt * ( c - l );
  c = mat3( 1.1271005818144368, -.1413297634984383, -.14132976349843826, -.11060664309660323, 1.157823702216272, -.11060664309660294, -.016493938717834573, -.016493938717834257, 1.2519364065950405 ) * c;
  c = pow( max( c, 0. ), vec3( 2.2 ) );
  return clamp( mat3( 1.6605, -.1246, -.0182, -.5876, 1.1329, -.1006, -.0728, -.0083, 1.1187 ) * c, 0., 1. );
}
void main() {
  vec2 q = vUv - .5; vec3 c = texture2D( uBild, vUv ).rgb + texture2D( uGlanz, vUv ).rgb * uGlanzM;
  c *= uBelichtung * vec3( 1. + uWarm, 1., 1. - uWarm ); c *= 1. - uVignette * smoothstep( .16, .8, dot( q, q ) * 1.6 );
  c = agx( c ); c = mix( c * 12.92, 1.055 * pow( c, vec3( 1. / 2.4 ) ) - .055, step( .0031308, c ) );
  c += ( fract( 52.9829189 * fract( dot( gl_FragCoord.xy + fract( uZeit ) * 61., vec2( .06711056, .00583715 ) ) ) ) - .5 ) * uKorn;
  gl_FragColor = vec4( c * uBlendeAuf, 1. );
}`;

export class Bild {
  readonly roh: THREE.WebGLRenderTarget; readonly rauch: THREE.WebGLRenderTarget;
  readonly film = { uBelichtung: { value: 1.7 }, uGlanzM: { value: .09 }, uKorn: { value: .016 }, uVignette: { value: .28 }, uSatt: { value: 1.22 }, uWarm: { value: 0 }, uBlendeAuf: { value: 1 }, uZeit: { value: 0 } };
  private a: THREE.WebGLRenderTarget; private runter: THREE.WebGLRenderTarget[] = []; private rauf: THREE.WebGLRenderTarget[] = [];
  private szene = new THREE.Scene(); private kam = new THREE.Camera(); private netz: THREE.Mesh; private m: Record<"misch" | "kleiner" | "groesser" | "film", THREE.ShaderMaterial>;
  private stufen: number;

  constructor(private r: THREE.WebGLRenderer, public guete: Guete) {
    const z = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    this.stufen = guete ? 5 : 4;
    this.roh = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: guete ? 4 : 2, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    this.a = z(); this.rauch = z(); for (let i = 0; i < this.stufen; i++) { this.runter.push(z()); if (i < this.stufen - 1) this.rauf.push(z()); }
    const px = () => ({ uPx: { value: new THREE.Vector2() } }), bild = () => ({ uBild: { value: null } });
    const m = (fs: string, uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ vertexShader: VOLL_VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false });
    this.m = {
      misch: m(MISCH, { uBild: { value: this.roh.texture }, uRauch: { value: this.rauch.texture }, uRauchAn: { value: 0 } }), kleiner: m(KLEINER, { ...bild(), ...px(), uErste: { value: 0 } }),
      groesser: m(GROESSER, { ...bild(), ...px(), uDazu: { value: null } }), film: m(FILM, { ...this.film, uBild: { value: this.a.texture }, uGlanz: { value: null } }),
    };
    this.netz = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m.film); this.netz.frustumCulled = false; this.szene.add(this.netz);
  }

  groesse(b: number, h: number) {
    const t = (n: number) => [Math.max(1, Math.round(b / n)), Math.max(1, Math.round(h / n))] as const;
    this.roh.setSize(b, h); this.a.setSize(b, h); this.rauch.setSize(...t(2));
    this.runter.forEach((z, i) => z.setSize(...t(2 ** (i + 1)))); this.rauf.forEach((z, i) => z.setSize(...t(2 ** (i + 1))));
  }
  private lauf(m: THREE.ShaderMaterial, ziel: THREE.WebGLRenderTarget | null) { this.netz.material = m; this.r.setRenderTarget(ziel); this.r.render(this.szene, this.kam); }

  /** Rohbild (und Rauchbild) → Leinwand */
  zeige(mitRauch: boolean) {
    const m = this.m; m.misch.uniforms.uRauchAn.value = mitRauch ? 1 : 0; this.lauf(m.misch, this.a);
    let q = this.a;
    this.runter.forEach((z, i) => { const s = m.kleiner.uniforms; s.uBild.value = q.texture; s.uPx.value.set(1 / q.width, 1 / q.height); s.uErste.value = i ? 0 : 1; this.lauf(m.kleiner, z); q = z; });
    for (let i = this.stufen - 2; i >= 0; i--) { const s = m.groesser.uniforms; s.uBild.value = q.texture; s.uPx.value.set(1 / q.width, 1 / q.height); s.uDazu.value = this.runter[i].texture; this.lauf(m.groesser, this.rauf[i]); q = this.rauf[i]; }
    m.film.uniforms.uGlanz.value = q.texture; this.lauf(m.film, null);
  }

  entsorge() { for (const z of [this.roh, this.a, this.rauch, ...this.runter, ...this.rauf]) z.dispose(); this.roh.depthTexture?.dispose(); for (const m of Object.values(this.m)) m.dispose(); this.netz.geometry.dispose(); }
}
