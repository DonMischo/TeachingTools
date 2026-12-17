/**
 * Malfilter: Die Szene wird erst in ein Zwischenbild gezeichnet, dann wie mit
 * dem Pinsel vereinfacht (Kuwahara-Filter: je Bildpunkt gewinnt das ruhigste
 * der vier Nachbarviertel — Flächen werden glatt, Kanten bleiben scharf),
 * dazu Leinwandkorn, kräftigere Farben und ein dunkler Rand.
 *
 * Güte 2 = breiter Pinsel, 1 = schmaler Pinsel bei kleinerem Bild, 0 = ohne
 * Pinsel (nur Farben) — für schwache Geräte.
 *
 * Leuchten (Bloom): was heller ist als die Schwelle, wird in fünf halbierten Stufen weichgezeichnet
 * und wieder aufaddiert — Kristalle, Feuer und Bildschirme strahlen in ihre Umgebung. Danach ein
 * Bildton je Welt: Schatten und Lichter leicht eingefärbt (z. B. kühle Schatten, warmes Licht).
 */
import * as THREE from "three";

export type Guete = 0 | 1 | 2;

/** Bildhöhe in Pixeln und Pinselradius je Güte */
const STUFE: Record<Guete, { hoehe: number; radius: number }> = {
  0: { hoehe: 720, radius: 0 },
  1: { hoehe: 540, radius: 2 },
  2: { hoehe: 720, radius: 3 },
};

const ECKE = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4( position.xy, 0.0, 1.0 );
}`;

const PINSEL = /* glsl */ `
precision highp float;
uniform sampler2D tBild;
uniform vec2 uPx;
uniform float uBelichtung;
uniform sampler2D tLeuchten;
uniform float uLeuchten;
uniform vec3 uSchatten;
uniform vec3 uLicht;
uniform sampler2D tTiefe;
uniform vec2 uZ;          // Nah- und Fernebene der Kamera
uniform float uTusche;    // Stärke der Tuschekanten (0 = aus)
uniform float uKorn;      // Leinwandkorn (0 = aus)
uniform float uPixel;     // Pixelbild: Farbstufen je Kanal (0 = aus), gestreut mit einem Bayer-Raster
uniform float uTuscheMass; // Tuschekanten: Maßstab der Tiefe (1; kleiner für eine ferne Kamera mit engem Blickwinkel)
uniform vec3 uTuscheFarbe;
uniform vec3 uDunstFarbe; // Dunst nach Entfernung (linear)
uniform vec3 uDunst;      // x: ab, y: bis (Weltmaß), z: größte Stärke (0 = aus)
varying vec2 vUv;

// Sichttiefe in Weltmaß aus dem Tiefenpuffer (Zentralprojektion)
float tiefe( vec2 uv ) {
  float d = texture2D( tTiefe, uv ).r;
  return uZ.x * uZ.y / ( uZ.y - d * ( uZ.y - uZ.x ) );
}

float zufall( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float rauschen( vec2 p ) {
  vec2 i = floor( p ), f = fract( p );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( zufall( i ), zufall( i + vec2( 1.0, 0.0 ) ), f.x ),
              mix( zufall( i + vec2( 0.0, 1.0 ) ), zufall( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
}

vec3 hole( vec2 uv ) { return min( texture2D( tBild, uv ).rgb, vec3( 6.0 ) ); }

#if RADIUS > 0
vec3 pinsel( vec2 uv ) {
  vec3 m0 = vec3( 0.0 ), m1 = vec3( 0.0 ), m2 = vec3( 0.0 ), m3 = vec3( 0.0 );
  vec3 s0 = vec3( 0.0 ), s1 = vec3( 0.0 ), s2 = vec3( 0.0 ), s3 = vec3( 0.0 );
  for ( int j = -RADIUS; j <= RADIUS; j++ ) {
    for ( int i = -RADIUS; i <= RADIUS; i++ ) {
      vec3 c = hole( uv + vec2( float( i ), float( j ) ) * uPx );
      vec3 q = c * c;
      if ( i <= 0 && j <= 0 ) { m0 += c; s0 += q; }
      if ( i >= 0 && j <= 0 ) { m1 += c; s1 += q; }
      if ( i <= 0 && j >= 0 ) { m2 += c; s2 += q; }
      if ( i >= 0 && j >= 0 ) { m3 += c; s3 += q; }
    }
  }
  float n = float( ( RADIUS + 1 ) * ( RADIUS + 1 ) );
  m0 /= n; m1 /= n; m2 /= n; m3 /= n;
  vec3 v0 = abs( s0 / n - m0 * m0 ), v1 = abs( s1 / n - m1 * m1 ), v2 = abs( s2 / n - m2 * m2 ), v3 = abs( s3 / n - m3 * m3 );
  float a = v0.r + v0.g + v0.b, b = v1.r + v1.g + v1.b, c = v2.r + v2.g + v2.b, d = v3.r + v3.g + v3.b;
  vec3 aus = m0; float kl = a;
  if ( b < kl ) { kl = b; aus = m1; }
  if ( c < kl ) { kl = c; aus = m2; }
  if ( d < kl ) { aus = m3; }
  return aus;
}
#endif

// Filmkurve (ACES, Näherung von Narkowicz)
vec3 film( vec3 x ) { return clamp( ( x * ( 2.51 * x + 0.03 ) ) / ( x * ( 2.43 * x + 0.59 ) + 0.14 ), 0.0, 1.0 ); }
vec3 srgb( vec3 c ) { return mix( c * 12.92, 1.055 * pow( c, vec3( 1.0 / 2.4 ) ) - 0.055, step( 0.0031308, c ) ); }

void main() {
  vec2 feld = vUv / uPx;
  #if RADIUS > 0
    // der Pinsel zittert: Kanten werden unregelmäßig wie gemalt
    vec2 uv = vUv + ( vec2( rauschen( feld / 7.0 ), rauschen( feld / 7.0 + 31.0 ) ) - 0.5 ) * uPx * 3.0;
    vec3 c = pinsel( uv );
  #else
    vec3 c = hole( vUv );
  #endif
  // Luftperspektive: je ferner, desto mehr Dunstfarbe (der Himmel selbst bleibt, wie er ist)
  float z0 = 0.0, dunst = 0.0;
  if ( uDunst.z > 0.0 || uTusche > 0.0 ) z0 = tiefe( vUv );
  if ( uDunst.z > 0.0 && texture2D( tTiefe, vUv ).r < 0.99999 ) {
    dunst = smoothstep( uDunst.x, uDunst.y, z0 ) * uDunst.z;
    c = mix( c, uDunstFarbe / max( uBelichtung, 0.01 ), dunst );
  }
  c = srgb( film( c * uBelichtung + texture2D( tLeuchten, vUv ).rgb * uLeuchten ) );
  // Tuschekanten: ein Bildpunkt breit, wo die Sichttiefe springt (Umrisse gegen den Himmel eingeschlossen), nach hinten schwächer
  if ( uTusche > 0.0 ) {
    float e = 0.0;
    vec2 s = uPx * 1.0;
    e = max( e, abs( tiefe( vUv + vec2( s.x, 0.0 ) ) - z0 ) );
    e = max( e, abs( tiefe( vUv - vec2( s.x, 0.0 ) ) - z0 ) );
    e = max( e, abs( tiefe( vUv + vec2( 0.0, s.y ) ) - z0 ) );
    e = max( e, abs( tiefe( vUv - vec2( 0.0, s.y ) ) - z0 ) );
    float zm = z0 * uTuscheMass;
    float kante = smoothstep( 0.035, 0.11, e / max( zm, 1.0 ) ) * uTusche * ( 1.0 - dunst * 0.8 ) * ( 1.0 - 0.8 * smoothstep( 16.0, 50.0, zm ) );
    c = mix( c, uTuscheFarbe, kante );
  }
  // Bildton: Schatten und Lichter getrennt eingefärbt
  float hell = dot( c, vec3( 0.299, 0.587, 0.114 ) );
  c *= mix( uSchatten, uLicht, smoothstep( 0.08, 0.8, hell ) );
  // kräftigere Farben
  float grau = dot( c, vec3( 0.299, 0.587, 0.114 ) );
  c = mix( vec3( grau ), c, 1.22 );
  // Leinwand: grobes und feines Korn
  float korn = rauschen( feld / 2.5 ) * 0.6 + rauschen( feld * vec2( 0.9, 0.25 ) ) * 0.4;
  c *= 1.0 + uKorn * ( 0.1 * korn - 0.06 );
  // dunkler Rand
  vec2 r = vUv - 0.5;
  c *= 1.0 - dot( r, r ) * 0.55;
  // Pixelbild: wenige Farbstufen, gestreut (wie eine Palette mit 256 Farben)
  if ( uPixel > 0.0 ) {
    vec2 q = mod( floor( feld ), 4.0 );
    vec2 q0 = mod( q, 2.0 ), q1 = floor( q / 2.0 );
    float b = 4.0 * mod( 2.0 * q0.x + 3.0 * q0.y, 4.0 ) + mod( 2.0 * q1.x + 3.0 * q1.y, 4.0 ) + 0.5;   // Bayer-Raster 4 × 4
    c = floor( clamp( c, 0.0, 1.0 ) * uPixel + b / 16.0 ) / uPixel;
  }
  gl_FragColor = vec4( clamp( c, 0.0, 1.0 ), 1.0 );
}`;

// ── Leuchten: Helles herausziehen, verkleinern, weich wieder vergrößern ──
const HELL = /* glsl */ `
precision highp float;
uniform sampler2D tBild;
uniform vec2 uPx;
uniform float uBelichtung;
uniform float uSchwelleSatt;
varying vec2 vUv;
void main() {
  // vier bilineare Abgriffe = Mittel aus 4 × 4 Bildpunkten, damit nichts flimmert
  vec4 a = texture2D( tBild, vUv + uPx * vec2( -1.0, -1.0 ) ), b = texture2D( tBild, vUv + uPx * vec2( 1.0, -1.0 ) ),
       d = texture2D( tBild, vUv + uPx * vec2( -1.0, 1.0 ) ), e = texture2D( tBild, vUv + uPx * vec2( 1.0, 1.0 ) );
  vec3 c = ( min( a.rgb, vec3( 8.0 ) ) + min( b.rgb, vec3( 8.0 ) ) + min( d.rgb, vec3( 8.0 ) ) + min( e.rgb, vec3( 8.0 ) ) ) * 0.25 * uBelichtung;
  // Alpha 2 = leuchtendes Teil (glutStoff): dort gilt die Schwelle, sonst die doppelte
  float glut = clamp( ( a.a + b.a + d.a + e.a ) * 0.25 - 1.0, 0.0, 1.0 );
  float uSchwelle = mix( uSchwelleSatt * 2.0, uSchwelleSatt, glut );
  float l = max( c.r, max( c.g, c.b ) );
  // weiches Knie: knapp über der Schwelle leuchtet es nur ein wenig
  float k = clamp( l - uSchwelle + 0.4, 0.0, 0.8 );
  float w = max( k * k / 1.6, l - uSchwelle ) / max( l, 1e-4 );
  gl_FragColor = vec4( c * w, 1.0 );
}`;

const RUNTER = /* glsl */ `
precision highp float;
uniform sampler2D tBild;
uniform vec2 uPx;
varying vec2 vUv;
void main() {
  vec3 c = texture2D( tBild, vUv + uPx * vec2( -1.0, -1.0 ) ).rgb + texture2D( tBild, vUv + uPx * vec2( 1.0, -1.0 ) ).rgb
         + texture2D( tBild, vUv + uPx * vec2( -1.0, 1.0 ) ).rgb + texture2D( tBild, vUv + uPx * vec2( 1.0, 1.0 ) ).rgb;
  gl_FragColor = vec4( c * 0.25, 1.0 );
}`;

const HOCH = /* glsl */ `
precision highp float;
uniform sampler2D tBild;
uniform vec2 uPx;
varying vec2 vUv;
void main() {
  // Zeltfilter 3 × 3 über die kleinere Stufe, auf die größere addiert
  vec3 c = texture2D( tBild, vUv ).rgb * 4.0;
  c += ( texture2D( tBild, vUv + vec2( uPx.x, 0.0 ) ).rgb + texture2D( tBild, vUv - vec2( uPx.x, 0.0 ) ).rgb
       + texture2D( tBild, vUv + vec2( 0.0, uPx.y ) ).rgb + texture2D( tBild, vUv - vec2( 0.0, uPx.y ) ).rgb ) * 2.0;
  c += texture2D( tBild, vUv + uPx ).rgb + texture2D( tBild, vUv - uPx ).rgb
     + texture2D( tBild, vUv + vec2( uPx.x, -uPx.y ) ).rgb + texture2D( tBild, vUv + vec2( -uPx.x, uPx.y ) ).rgb;
  gl_FragColor = vec4( c / 16.0, 1.0 );
}`;

/** Bildton einer Welt; jede Angabe darf fehlen */
export interface Bildton {
  /** Faktor auf die dunklen Töne, z. B. [0.9, 0.97, 1.1] = kühle Schatten */
  schatten?: [number, number, number];
  /** Faktor auf die hellen Töne, z. B. [1.08, 1, 0.9] = warmes Licht */
  licht?: [number, number, number];
  /** Stärke des Leuchtens (0 = aus) */
  leuchten?: number;
  /** ab dieser Helligkeit (linear, nach der Belichtung) leuchtet es */
  schwelle?: number;
  /** Tuschekanten wie in Shadowbloom und Ravenmoor: Stärke 0 bis 1 (Vorgabe aus) */
  tusche?: number;
  /** Leinwandkorn 0 bis 1 (Vorgabe 1) */
  korn?: number;
  /** Maßstab der Tiefe für die Tuschekanten (Vorgabe 1) */
  tuscheMass?: number;
  /** Farbe der Tusche (Hex), Vorgabe fast schwarzes Blau */
  tuscheFarbe?: number;
  /** Luftperspektive: Dunstfarbe (Hex), ab welcher Entfernung (Weltmaß) bis zu welcher sie wächst, und die größte Stärke 0 bis 1 */
  dunst?: { farbe: number; ab: number; bis: number; staerke: number };
  /** Pinselradius (0 = ohne Pinsel, 1 bis 3 = feiner bis breiter); Vorgabe je Güte */
  pinsel?: number;
}
const STUFEN = 5;

export interface Maler {
  /** Größe der Fläche in CSS-Pixeln */
  groesse(b: number, h: number): void;
  male(szene: THREE.Scene, kamera: THREE.Camera): void;
  guete(g: Guete): void;
  /** Pixelbild: etwa so viele Zeilen (ganzzahlig vergrößert, scharfe Pixel, keine Kantenglättung) und Farbstufen je Kanal; 0 = aus */
  pixel(zeilen: number, stufen?: number): void;
  belichtung(b: number): void;
  bildton(t?: Bildton): void;
  entsorge(): void;
}

/** scharf: volle Auflösung (bis 1440 Zeilen) und Kantenglättung, ohne Pinsel und Leinwand: klare Umrisse statt gemalt */
export function baueMaler(renderer: THREE.WebGLRenderer, start: Guete = 2, scharf = false): Maler {
  let stufe = start, breite = 1, hoehe = 1, pinselUeber: number | undefined, pixelZeilen = 0;
  const radius = (g: Guete) => (g === 0 || scharf ? 0 : pinselUeber ?? STUFE[g].radius);
  const ziel = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: true, samples: scharf ? 4 : 0 });
  // Tiefenbild für Tuschekanten und Luftperspektive
  ziel.depthTexture = new THREE.DepthTexture(1, 1);
  ziel.depthTexture.type = THREE.UnsignedIntType;
  const mat = new THREE.ShaderMaterial({
    vertexShader: ECKE, fragmentShader: PINSEL, depthTest: false, depthWrite: false,
    defines: { RADIUS: radius(stufe) },
    uniforms: {
      tBild: { value: ziel.texture }, uPx: { value: new THREE.Vector2(1, 1) }, uBelichtung: { value: 1 },
      tLeuchten: { value: null as THREE.Texture | null }, uLeuchten: { value: 0.6 },
      uSchatten: { value: new THREE.Vector3(1, 1, 1) }, uLicht: { value: new THREE.Vector3(1, 1, 1) },
      tTiefe: { value: ziel.depthTexture }, uZ: { value: new THREE.Vector2(0.1, 100) },
      uTusche: { value: 0 }, uKorn: { value: 1 }, uPixel: { value: 0 }, uTuscheMass: { value: 1 }, uTuscheFarbe: { value: new THREE.Color(0x070a14) },
      uDunstFarbe: { value: new THREE.Color(0xffffff) }, uDunst: { value: new THREE.Vector3(0, 1, 0) },
    },
  });
  // Leuchten: Kette halbierter Bilder
  const stufen = Array.from({ length: STUFEN }, () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }));
  mat.uniforms.tLeuchten.value = stufen[0].texture;
  const pass = (frag: string, extra: Record<string, THREE.IUniform> = {}, dazu = false) => new THREE.ShaderMaterial({
    vertexShader: ECKE, fragmentShader: frag, depthTest: false, depthWrite: false,
    blending: dazu ? THREE.AdditiveBlending : THREE.NoBlending, transparent: dazu,
    uniforms: { tBild: { value: null }, uPx: { value: new THREE.Vector2(1, 1) }, ...extra },
  });
  const hell = pass(HELL, { uBelichtung: mat.uniforms.uBelichtung, uSchwelleSatt: { value: 1 } });
  const runter = pass(RUNTER), hoch = pass(HOCH, {}, true);
  const leinwand = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), hell);
  leinwand.frustumCulled = false;
  const werkstatt = new THREE.Scene();
  werkstatt.add(leinwand);
  const zeichne = (m: THREE.ShaderMaterial, von: THREE.WebGLRenderTarget, nach: THREE.WebGLRenderTarget) => {
    m.uniforms.tBild.value = von.texture;
    m.uniforms.uPx.value.set(1 / von.width, 1 / von.height);
    leinwand.material = m;
    renderer.setRenderTarget(nach);
    renderer.render(werkstatt, auge);
  };
  const leuchte = () => {
    if (mat.uniforms.uLeuchten.value <= 0) return;
    const war = renderer.autoClear;
    zeichne(hell, ziel, stufen[0]);
    for (let i = 1; i < STUFEN; i++) zeichne(runter, stufen[i - 1], stufen[i]);
    renderer.autoClear = false;
    for (let i = STUFEN - 1; i > 0; i--) {
      hoch.uniforms.tBild.value = stufen[i].texture;
      hoch.uniforms.uPx.value.set(1 / stufen[i].width, 1 / stufen[i].height);
      leinwand.material = hoch;
      renderer.setRenderTarget(stufen[i - 1]);
      renderer.render(werkstatt, auge);
    }
    renderer.autoClear = war;
  };
  const flaeche = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  flaeche.frustumCulled = false;
  const buehne = new THREE.Scene();
  buehne.add(flaeche);
  const auge = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const passe = () => {
    // nie mehr Pixel als die Fläche hat; sonst die Höhe der Stufe
    let h = Math.max(1, Math.round(Math.min(scharf ? 1440 : STUFE[stufe].hoehe, hoehe * Math.min(2, window.devicePixelRatio || 1))));
    if (pixelZeilen) {   // ganzzahlig vergrößert (in echten Bildschirmpixeln), mindestens doppelt
      const echt = hoehe * Math.min(3, window.devicePixelRatio || 1);
      h = Math.max(1, Math.round(echt / Math.max(2, Math.round(echt / pixelZeilen))));
    }
    const b = Math.max(1, Math.round((h * breite) / hoehe));
    renderer.domElement.style.imageRendering = pixelZeilen ? "pixelated" : "";
    renderer.setPixelRatio(1);
    renderer.setSize(b, h, false);
    ziel.setSize(b, h);
    mat.uniforms.uPx.value.set(1 / b, 1 / h);
    stufen.forEach((z, i) => z.setSize(Math.max(1, b >> (i + 1)), Math.max(1, h >> (i + 1))));
  };

  return {
    groesse(b, h) { breite = Math.max(1, b); hoehe = Math.max(1, h); passe(); },
    male(szene, kamera) {
      const pk = kamera as THREE.PerspectiveCamera;
      if (pk.isPerspectiveCamera) mat.uniforms.uZ.value.set(pk.near, pk.far);
      renderer.setRenderTarget(ziel);
      renderer.render(szene, kamera);
      leuchte();
      renderer.setRenderTarget(null);
      renderer.render(buehne, auge);
    },
    pixel(zeilen, stufen = 14) {
      mat.uniforms.uPixel.value = zeilen ? stufen : 0;
      if (zeilen === pixelZeilen) return;
      pixelZeilen = zeilen;
      // Kantenglättung nur ohne Pixelbild (sonst verschwimmen die Pixelkanten)
      const proben = scharf && !zeilen ? 4 : 0;
      if (ziel.samples !== proben) { ziel.samples = proben; ziel.dispose(); }
      passe();
    },
    guete(g) {
      if (g === stufe) return;
      stufe = g;
      mat.defines.RADIUS = radius(g);
      mat.needsUpdate = true;
      passe();
    },
    belichtung(b) { mat.uniforms.uBelichtung.value = b; },
    bildton(t = {}) {
      mat.uniforms.uSchatten.value.set(...(t.schatten ?? [1, 1, 1]));
      mat.uniforms.uLicht.value.set(...(t.licht ?? [1, 1, 1]));
      mat.uniforms.uLeuchten.value = t.leuchten ?? 0.6;
      hell.uniforms.uSchwelleSatt.value = t.schwelle ?? 1;
      if (t.pinsel !== pinselUeber) { pinselUeber = t.pinsel; mat.defines.RADIUS = radius(stufe); mat.needsUpdate = true; }
      mat.uniforms.uTusche.value = t.tusche ?? 0;
      mat.uniforms.uKorn.value = scharf ? 0 : t.korn ?? 1;
      mat.uniforms.uTuscheMass.value = t.tuscheMass ?? 1;
      mat.uniforms.uTuscheFarbe.value.set(t.tuscheFarbe ?? 0x070a14);
      const d = t.dunst;
      mat.uniforms.uDunstFarbe.value.set(d?.farbe ?? 0xffffff);
      mat.uniforms.uDunst.value.set(d?.ab ?? 0, d?.bis ?? 1, d?.staerke ?? 0);
    },
    entsorge() {
      ziel.dispose(); mat.dispose(); flaeche.geometry.dispose();
      for (const z of stufen) z.dispose();
      hell.dispose(); runter.dispose(); hoch.dispose(); leinwand.geometry.dispose();
    },
  };
}
