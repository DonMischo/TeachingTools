/**
 * Gemeinsame Bausteine der 3D-Blockbilder (Wilson-Zyklus, Vulkane): Uniforms, Rauschen, Himmelskarte, Licht.
 * Himmel und Lichtmodell stammen aus der Baum-Bühne (lib/baum/drei) und sind hier auf ein Blockbild zugeschnitten:
 * Schatten und Verdeckung kommen fertig aus dem Relief (relief.ts), eine Schattenkarte braucht es nicht.
 */
import * as THREE from "three";

export type Guete = 0 | 1 | 2;

/** Von allen Stoffen geteilt: einmal setzen, überall gültig */
export const neueUniforms = () => ({
  uZeit: { value: 0 },
  uSonne: { value: new THREE.Vector3(-.5, .6, .6).normalize() }, uSonnenfarbe: { value: new THREE.Color(3, 2.8, 2.5) },
  uHimmel: { value: null as THREE.Texture | null }, uUmgebung: { value: null as THREE.Texture | null },
  /** 0 Tag … 1 Nacht */
  uNacht: { value: 0 },
  uRausch: { value: rauschTextur() as THREE.Texture },
});
export type Uniforms = ReturnType<typeof neueUniforms>;

/** Rauschen aus ganzzahligen Gitterecken: rundet in jeder Zelle gleich, sonst entstehen in der Nahaufnahme gerade Kanten */
export const RAUSCHEN = /* glsl */ `
float ecke( ivec2 i ) { uvec2 q = uvec2( i ) * uvec2( 1597334673u, 3812015801u ); uint n = ( q.x ^ q.y ) * 1597334673u; n ^= n >> 15; return float( ( n * 2246822519u ) >> 8 ) / 16777216.; }
float ra2( vec2 p ) {
  ivec2 i = ivec2( floor( p ) ); vec2 f = fract( p ); f = f * f * ( 3. - 2. * f );
  return mix( mix( ecke( i ), ecke( i + ivec2( 1, 0 ) ), f.x ), mix( ecke( i + ivec2( 0, 1 ) ), ecke( i + ivec2( 1, 1 ) ), f.x ), f.y );
}
float fbm( vec2 p, int n ) { float s = 0., a = .5; for ( int i = 0; i < n; i++ ) { s += a * ra2( p ); p = mat2( 1.6, 1.2, -1.2, 1.6 ) * p; a *= .5; } return s; }
/** Grate statt Hügel: scharfe Kämme, weiche Täler */
float grate( vec2 p, int n ) { float s = 0., a = .5, w = 1.; for ( int i = 0; i < n; i++ ) { float v = 1. - abs( ra2( p ) * 2. - 1. ); v *= v; s += a * v * w; w = clamp( v * 1.6, 0., 1. ); p = mat2( 1.6, 1.2, -1.2, 1.6 ) * p; a *= .5; } return s; }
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

export const LICHT = /* glsl */ `
uniform vec3 uSonne; uniform vec3 uSonnenfarbe; uniform sampler2D uUmgebung, uRausch; uniform float uZeit, uNacht;
${KARTE}
vec3 umgebung( vec3 n ) { return textureLod( uUmgebung, zuKarte( n ), 0. ).rgb; }
// farbe: Rückstrahlung, rau: Rauheit, glanz: Spiegelanteil, s: Sonnenanteil (Schatten), ao: Verdeckung
vec3 beleuchte( vec3 farbe, float rau, float glanz, float s, float ao, vec3 n, vec3 v ) {
  float nl = max( dot( n, uSonne ), 0. ); vec3 h = normalize( uSonne + v );
  float a = rau * rau, a2 = a * a, nh = max( dot( n, h ), 0. ), d = nh * nh * ( a2 - 1. ) + 1.;
  float f = glanz + ( 1. - glanz ) * pow( 1. - max( dot( v, h ), 0. ), 5. );
  float spiegel = min( a2 / ( 3.1416 * d * d ), 12. ) * f * .25 / max( .12, max( dot( n, v ), nl ) );
  return ( farbe + spiegel * step( .0001, glanz ) ) * nl * uSonnenfarbe * s + umgebung( n ) * farbe * ao;
}
// Glut nach Temperatur 0…1: dunkelrot, orange, gelbweiß (Werte über 1 überstrahlen)
vec3 glut( float t ) { t = clamp( t, 0., 1.15 ); return vec3( 5.2, 1.5, .22 ) * pow( t, 2.2 ) + vec3( 1.6, 2.6, .9 ) * pow( t, 6. ) + vec3( .35, .02, .0 ) * t; }
`;

/** Kurzform: Stoff mit den gemeinsamen Uniforms */
export function stoff(u: Uniforms, eigene: Record<string, THREE.IUniform>, vertexShader: string, fragmentShader: string, mehr: THREE.ShaderMaterialParameters = {}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ uniforms: { ...u, ...eigene }, vertexShader, fragmentShader, ...mehr });
}

export const VOLL_VS = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0., 1. ); }";

/** Kacheltextur mit vier Mustern: R weiche Wolken, G Grate, B Zellen (Risse), A Korn. Einmal gerechnet, überall billig gelesen. */
export function rauschTextur(n = 256): THREE.DataTexture {
  const ecke = (x: number, y: number, s: number) => { let h = Math.imul(x, 1597334673) ^ Math.imul(y, 381201580) ^ Math.imul(s, 958282171); h = Math.imul(h ^ (h >>> 15), 2246822519); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
  const wert = (x: number, y: number, p: number, s: number) => {
    const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), m = (a: number) => ((a % p) + p) % p;
    const a = ecke(m(i), m(j), s), b = ecke(m(i + 1), m(j), s), c = ecke(m(i), m(j + 1), s), d = ecke(m(i + 1), m(j + 1), s);
    return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
  };
  const daten = new Uint8Array(n * n * 4), Z = 8;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let r = 0, g = 0, a = .5, p = 4;
    for (let o = 0; o < 6; o++) { const q = wert(x / n * p, y / n * p, p, o), k = wert(x / n * p, y / n * p, p, o + 20); r += a * q; const z = 1 - Math.abs(k * 2 - 1); g += a * z * z; a *= .5; p *= 2; }
    // Zellen: Abstand zum zweitnächsten minus zum nächsten Punkt, klein an den Rändern
    const cx = x / n * Z, cy = y / n * Z; let d1 = 9, d2 = 9;
    for (let j = Math.floor(cy) - 1; j <= Math.floor(cy) + 1; j++) for (let i = Math.floor(cx) - 1; i <= Math.floor(cx) + 1; i++) { const mi = ((i % Z) + Z) % Z, mj = ((j % Z) + Z) % Z, d = Math.hypot(i + ecke(mi, mj, 50) - cx, j + ecke(mi, mj, 51) - cy); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
    const k = (y * n + x) * 4; daten[k] = Math.max(0, Math.min(1, (r - .5) * 1.5 + .5)) * 255; daten[k + 1] = Math.min(1, g) * 255; daten[k + 2] = Math.min(1, (d2 - d1) * 1.6) * 255; daten[k + 3] = ecke(x, y, 99) * 255;
  }
  const t = new THREE.DataTexture(daten, n, n, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

export const klemm = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
export const glatt = (a: number, b: number, x: number) => { const t = klemm((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** weich nachziehen, unabhängig von der Bildrate */
export const zieh = (ist: number, soll: number, dt: number, zeit: number) => soll + (ist - soll) * Math.exp(-dt / zeit);
/** fester Zufall */
export const wuerfel = (s: number) => () => ((s = Math.imul(s ^ (s >>> 15), 1 | s) + 0x6d2b79f5 | 0), ((s ^ (s >>> 14)) >>> 0) / 4294967296);
