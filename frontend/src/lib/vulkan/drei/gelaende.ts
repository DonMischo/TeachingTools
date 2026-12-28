/**
 * Oberfläche des Vulkan-Blocks: Aus dem Höhenfeld des Modells (160²) wird eine feine Landschaft mit Erosionsrinnen,
 * Lavarunzeln, Flächennormale, Schatten und Verdeckung. Farbe und Glut kommen aus den obersten Schichten.
 * Gezeigt wird eine Höhe, die dem Modell weich folgt: So sackt eine Caldera sichtbar ein, statt zu springen.
 */
import * as THREE from "three";
import { RAUSCHEN, VOLL_VS, glatt, klemm, type Guete } from "@/lib/blockbild/kit";
import { STOFFE, type Vulkan } from "@/lib/vulkan/modell";
import { BREIT, HALB, zeigeLava } from "./masse";

const HOEHE = /* glsl */ `
precision highp float; layout( location = 0 ) out vec4 aus; in vec2 vUv; uniform highp sampler2D uH; uniform sampler2D uStand; uniform float uN, uGroesse, uDetail, uBerg; uniform vec2 uMitte;
${RAUSCHEN}
float H( ivec2 i ) { return texelFetch( uH, clamp( i, ivec2( 0 ), ivec2( int( uN ) - 1 ) ), 0 ).x; }
vec4 gew( float f ) { float f2 = f * f, f3 = f2 * f; return vec4( 1. - 3. * f + 3. * f2 - f3, 4. - 6. * f2 + 3. * f3, 1. + 3. * f + 3. * f2 - 3. * f3, f3 ) / 18. + vec4( -f + 2. * f2 - f3, 2. - 5. * f2 + 3. * f3, f + 4. * f2 - 3. * f3, -f2 + f3 ) / 3.; }
float weich( vec2 p ) { p -= .5; ivec2 i = ivec2( floor( p ) ); vec2 f = p - vec2( i ); vec4 a = gew( f.x ), b = gew( f.y ); float s = 0.; for ( int y = 0; y < 4; y++ ) for ( int x = 0; x < 4; x++ ) s += H( i + ivec2( x - 1, y - 1 ) ) * a[ x ] * b[ y ]; return s; }
void main() {
  vec2 p = ( gl_FragCoord.xy - .5 ) / ( uGroesse - 1. ) * uN, d = p - uMitte; float r = length( d );
  vec2 q = p + ( vec2( fbm( p * .21, 3 ), fbm( p * .21 + 17., 3 ) ) - .5 ) * 2.6 * smoothstep( 3., 11., r );
  float h = weich( q ), gx = weich( q + vec2( .7, 0. ) ) - h, gy = weich( q + vec2( 0., .7 ) ) - h; vec4 st = texture( uStand, p / uN );
  float steil = length( vec2( gx, gy ) ) / 70. / uDetail, fluessig = st.a, bau = uBerg * smoothstep( 60., 20., r );
  // Rinnen: Regen schneidet sie vom Gipfel nach außen in lockere, steile Hänge
  float rinne = grate( d / max( r, .01 ) * 6.5 + r * .028 + ra2( p * .16 ) * .5, 3 );
  h -= ( 1. - rinne ) * smoothstep( .12, .55, steil ) * 62. * uDetail * ( 1. - fluessig ) * smoothstep( 2.5, 9., r );
  // Untergrund: sanfte Hügel; Lava: knotige Runzeln
  h += ( fbm( p * .33 + 5., 4 ) - .5 ) * 34. * uDetail * smoothstep( 1.5, 6., r + 6. * ( 1. - uBerg ) ) * ( 1. - .6 * fluessig );
  h += ( fbm( p * 1.7, 3 ) - .5 ) * mix( 5., 13., st.g < .2 ? bau : 0. ) * uDetail;
  aus = vec4( h, steil, rinne, 1. );
}`;
const LICHT_FS = /* glsl */ `
precision highp float; layout( location = 0 ) out vec4 aus0; layout( location = 1 ) out vec4 aus1; in vec2 vUv; uniform highp sampler2D uFein; uniform float uGroesse, uHoch; uniform vec3 uSonne;
float y( ivec2 i ) { return texelFetch( uFein, clamp( i, ivec2( 0 ), ivec2( int( uGroesse ) - 1 ) ), 0 ).x * uHoch; }
float yb( vec2 p ) { ivec2 i = ivec2( floor( p ) ); vec2 f = p - vec2( i ); return mix( mix( y( i ), y( i + ivec2( 1, 0 ) ), f.x ), mix( y( i + ivec2( 0, 1 ) ), y( i + ivec2( 1, 1 ) ), f.x ), f.y ); }
void main() {
  ivec2 i = ivec2( gl_FragCoord.xy ); float mass = ${BREIT.toFixed(1)} / ( uGroesse - 1. ), h = y( i ); vec4 f = texelFetch( uFein, i, 0 );
  vec3 n = normalize( vec3( ( y( i - ivec2( 1, 0 ) ) - y( i + ivec2( 1, 0 ) ) ) / ( 2. * mass ), 1., ( y( i - ivec2( 0, 1 ) ) - y( i + ivec2( 0, 1 ) ) ) / ( 2. * mass ) ) );
  vec2 r = uSonne.xz / max( length( uSonne.xz ), 1e-4 ); float steig = uSonne.y / max( length( uSonne.xz ), 1e-3 ), s = 1., t = .025, ao = 0.; vec2 p0 = vec2( i );
  for ( int k = 0; k < 24; k++ ) { vec2 q = p0 + r * t / mass; if ( min( q.x, q.y ) < 0. || max( q.x, q.y ) > uGroesse ) break; s = min( s, .5 + ( h + .005 + steig * t - yb( q ) ) / ( t * .12 ) ); t *= 1.22; }
  for ( int k = 0; k < 8; k++ ) { float w = float( k ) * .785 + .2; vec2 e = vec2( cos( w ), sin( w ) ); float m = 0.; for ( int j = 0; j < 3; j++ ) { float l = .05 * pow( 2.8, float( j ) ); m = max( m, ( yb( p0 + e * l / mass ) - h ) / l ); } ao += m / sqrt( 1. + m * m ); }
  aus0 = vec4( n.x, n.z, smoothstep( 0., 1., clamp( s, 0., 1. ) ), clamp( 1. - ao / 8. * 1.3, 0., 1. ) ); aus1 = f;
}`;

/** Zugriff in den Stoffen: Ort im Raum → Höhe (Einheiten), Normale, Schatten */
export const GELAENDE = /* glsl */ `
uniform highp sampler2D uFein; uniform sampler2D uLicht, uFeinW, uFarbe, uStand; uniform float uGroesse, uHoch, uN;
vec2 kart( vec2 p ) { return ( p + ${HALB.toFixed(1)} ) / ${BREIT.toFixed(1)}; }
vec2 zuFein( vec2 k ) { return ( k * ( uGroesse - 1. ) + .5 ) / uGroesse; }
float feinH( ivec2 i ) { return texelFetch( uFein, clamp( i, ivec2( 0 ), ivec2( int( uGroesse ) - 1 ) ), 0 ).x; }
float hoeheBei( vec2 p ) { vec2 q = kart( p ) * ( uGroesse - 1. ); ivec2 i = ivec2( floor( q ) ); vec2 f = q - vec2( i ); return mix( mix( feinH( i ), feinH( i + ivec2( 1, 0 ) ), f.x ), mix( feinH( i + ivec2( 0, 1 ) ), feinH( i + ivec2( 1, 1 ) ), f.x ), f.y ) * uHoch; }
`;

export class Gelaende {
  /** gezeigte Höhe je Zelle in Metern */
  readonly zeige: Float32Array; readonly eigen: Record<string, THREE.IUniform>; neu = true;
  private glut: Float32Array; private tH: THREE.DataTexture; private tF: THREE.DataTexture; private tS: THREE.DataTexture; private oben: Int16Array; private obenStand = "";
  private fein: THREE.WebGLRenderTarget; private licht: THREE.WebGLRenderTarget; private szene = new THREE.Scene(); private kam = new THREE.Camera(); private netz: THREE.Mesh; private m1: THREE.ShaderMaterial; private m2: THREE.ShaderMaterial; private ruhig = 0;

  constructor(guete: Guete, readonly n: number, sonne: THREE.IUniform) {
    const N = n * n, G = [384, 576, 768][guete], hoch = { value: .002 }; this.zeige = new Float32Array(N); this.glut = new Float32Array(N); this.oben = new Int16Array(N);
    this.tH = new THREE.DataTexture(this.zeige, n, n, THREE.RedFormat, THREE.FloatType); const t = () => { const x = new THREE.DataTexture(new Uint8Array(N * 4), n, n, THREE.RGBAFormat, THREE.UnsignedByteType); x.magFilter = THREE.LinearFilter; x.minFilter = THREE.LinearFilter; return x; };
    this.tF = t(); this.tS = t(); this.tS.minFilter = THREE.LinearMipmapLinearFilter; this.tS.generateMipmaps = true;
    this.fein = new THREE.WebGLRenderTarget(G, G, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }); this.licht = new THREE.WebGLRenderTarget(G, G, { count: 2, type: THREE.HalfFloatType, depthBuffer: false });
    this.eigen = { uFein: { value: this.fein.texture }, uLicht: { value: this.licht.textures[0] }, uFeinW: { value: this.licht.textures[1] }, uFarbe: { value: this.tF }, uStand: { value: this.tS }, uGroesse: { value: G }, uHoch: hoch, uN: { value: n } };
    const m = (fs: string, uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VOLL_VS.replace("varying", "out"), fragmentShader: fs, uniforms, depthTest: false, depthWrite: false });
    this.m1 = m(HOEHE, { ...this.eigen, uH: { value: this.tH }, uDetail: { value: 1 }, uBerg: { value: 0 }, uMitte: { value: new THREE.Vector2(n / 2, n / 2) } }); this.m2 = m(LICHT_FS, { ...this.eigen, uSonne: sonne });
    this.netz = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m1); this.netz.frustumCulled = false; this.szene.add(this.netz);
  }
  /** Höhe in Metern an einem Kartenort (Zellen) */
  bei(x: number, y: number): number {
    const n = this.n, fx = klemm(x - .5, 0, n - 1.001), fy = klemm(y - .5, 0, n - 1.001), i = Math.floor(fx), j = Math.floor(fy), u = fx - i, w = fy - j, k = j * n + i, z = this.zeige;
    return (z[k] * (1 - u) + z[k + 1] * u) * (1 - w) + (z[k + n] * (1 - u) + z[k + n + 1] * u) * w;
  }
  /** Stand des Modells übernehmen; `traege` = Sekunden, bis die gezeigte Höhe folgt. Rechnet nur, wenn sich etwas bewegt. */
  folge(v: Vulkan, dt: number, traege: number, r: THREE.WebGLRenderer, hoch: number, geaendert: boolean) {
    const z = this.zeige, { G, L, T } = v, N = z.length, q = this.neu ? 1 : 1 - Math.exp(-dt / traege); if (geaendert || this.neu) this.ruhig = 0;
    if (this.ruhig > 1.6 * Math.max(1, traege * 4)) return; this.ruhig += dt; let weit = 0;
    for (let k = 0; k < N; k++) { const d = G[k] + zeigeLava(L[k]) - z[k]; if (d) { z[k] += Math.abs(d) < .02 ? d : d * q; if (d > weit) weit = d; else if (-d > weit) weit = -d; } }
    const t0 = v.ausbruch?.t0 ?? 1100, sp = v.ausbruch?.spanne ?? 140, g = this.glut, F = this.tF.image.data as Uint8Array, S = this.tS.image.data as Uint8Array, ab = Math.exp(-dt / 2.2), land = v.meer ?? -1e9;
    // Oberste Schicht je Zelle: nur neu suchen, wenn eine Schicht dazukam oder ab und zu im Ausbruch
    const stand = `${v.nr}/${v.schichten.length}/${v.ausbruch ? Math.floor(v.ausbruch.schritt / 10) : "r"}`; if (stand !== this.obenStand || this.neu) { this.obenStand = stand; const o = this.oben.fill(-1); v.schichten.forEach((s, i) => { const d = s.d; for (let k = 0; k < N; k++) if (d[k] > .3) o[k] = i; }); }
    for (let k = 0; k < N; k++) {
      const p = k * 4, s = this.oben[k], heiss = L[k] > .05 ? klemm(1 - (t0 - T[k]) / sp * .72, .28, 1) * (G[k] + L[k] < land ? .35 : 1) : 0; g[k] = Math.max(heiss, this.neu ? 0 : g[k] * ab);
      S[p] = g[k] * 255; S[p + 3] = L[k] > .05 ? 255 : 0;
      if (s < 0) { F[p + 3] = 0; S[p + 1] = 255; S[p + 2] = 0; continue; }
      const x = v.schichten[s], b = STOFFE[x.stoff], alter = v.nr - x.nr, grau = Math.min(1, alter / 6) * .5;
      for (let c = 0; c < 3; c++) F[p + c] = b.farbe[c] + ([112, 98, 84][c] - b.farbe[c]) * grau;
      F[p + 3] = Math.min(1, (G[k] - v.start[k] - .5) / 14) * 255; S[p + 1] = klemm((alter - 5) / 18, 0, 1) * 255; S[p + 2] = b.locker ? 255 : 0;
    }
    this.tH.needsUpdate = this.tF.needsUpdate = this.tS.needsUpdate = true; this.eigen.uHoch.value = hoch;
    const u = this.m1.uniforms, m = v.mitte; u.uDetail.value = .002 / hoch; u.uMitte.value.set(m % v.n + .5, Math.floor(m / v.n) + .5); u.uBerg.value = glatt(0, 6, v.nr);
    const alt = r.getRenderTarget(); this.netz.material = this.m1; r.setRenderTarget(this.fein); r.render(this.szene, this.kam); this.netz.material = this.m2; r.setRenderTarget(this.licht); r.render(this.szene, this.kam); r.setRenderTarget(alt); this.neu = false;
  }
  /** Beim nächsten Mal neu rechnen (neuer Sonnenstand) */
  wecke() { this.ruhig = 0; }
  entsorge() { for (const x of [this.tH, this.tF, this.tS, this.fein, this.licht, this.m1, this.m2, this.netz.geometry]) x.dispose(); }
}
