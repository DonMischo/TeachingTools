/**
 * Die Strickmaschine: macht aus einem Netz (muster.ts) Maschen mit Licht, Drall und Flusen.
 * Ein WebGL-2-Shader ohne Bilddateien; ohne WebGL stehen dieselben Maschen als schlichte Fäden da.
 */
import type { Netz } from "./muster";

const ECKEN = `#version 300 es
in vec2 a; uniform vec2 uMass; out vec2 p; void main() { p = vec2(a.x * .5 + .5, .5 - a.y * .5) * uMass; gl_Position = vec4(a, 0., 1.); }`;
const WOLLE = `#version 300 es
precision highp float;
in vec2 p; out vec4 o;
uniform sampler2D uBand, uDecke; uniform vec2 uBandMass, uDeckeMass, uLage; uniform float uStich, uNadel, uStillstand;
float hash(vec2 a) { vec3 q = fract(a.xyx * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float r(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
// Rechtsmasche: zwei schräge Fadenbeine je Feld. Die Scherung legt die Reihen ineinander.
vec2 feld(vec2 q) { float ax = abs(fract(q.x) * 2. - 1.); return vec2(floor(q.x), floor(q.y - (1. - ax) * .55 + .28)); }
vec3 faden(vec2 q, vec3 farbe) {
  float x = fract(q.x) * 2. - 1., ax = abs(x), f = fract(q.y - (1. - ax) * .55 + .28) * 2. - 1., g = ax * 2. - 1.;
  float hoch = sqrt(max(0., 1. - f * f * .96)) * (1. - pow(abs(g), 5.) * .75);
  vec3 n = normalize(vec3(sign(x) * g * .7, f * 1.05, .35 + hoch));
  float licht = .50 + .66 * max(0., dot(n, normalize(vec3(-.45, -.62, .72))));
  float drall = sin((f * 1.5 + ax * 3.4) * 5.2); // verzwirntes Garn
  vec2 z = floor(q);
  licht *= mix(.34, 1., smoothstep(.05, .75, hoch)) * (1. + .085 * drall) * (.94 + .12 * hash(z + 3.));
  licht += .09 * (r(q * vec2(9., 23.)) - .5) + .07 * (r(q * 31.) - .5); // Flusen
  return farbe * licht;
}
void main() {
  vec2 d = p / uStich, q = d - uLage; // Decke liegt still, das Band läuft
  vec2 fd = feld(d); vec3 c = faden(d, texelFetch(uDecke, ivec2(mod(fd, uDeckeMass)), 0).rgb) * .92;
  float a = 0.;
  if (uBandMass.x > 0.) {
    float reihe = q.y;
    vec2 w = q + vec2(0., .10 * sin(q.x * .23)); vec2 f = feld(w); // leicht wellig, wie Handarbeit
    bool drin = all(greaterThanEqual(f, vec2(0.))) && all(lessThan(f, uBandMass));
    vec4 t = drin ? texelFetch(uBand, ivec2(f), 0) : vec4(0.);
    bool fertig = f.x < uNadel; // links der Nadel ist gestrickt
    a = t.a * (f.y < 11. || fertig ? 1. : 0.);
    // Schatten des Bandes auf der Decke
    float unten = fertig ? uBandMass.y : 11., rx = min(q.x, uBandMass.x - q.x) + 1.;
    float ab = max(max(-reihe, reihe - unten), 0.);
    c *= 1. - .45 * exp(-ab * .9) * smoothstep(-1., 1., rx);
    if (a > .5) {
      vec3 g = faden(w, t.rgb);
      if (uStillstand < .5) g *= fertig ? .80 : 1.;
      c = g;
    }
  } else a = 1.;
  o = vec4(pow(max(c, 0.), vec3(.94)), 1.);
}`;

export type Blick = { /** Pixel je Masche (CSS) */ stich: number; /** linke obere Ecke des Bandes, in Maschen */ x: number; y: number; /** bis zu dieser Spalte ist gestrickt */ nadel: number };
export type Maschine = { zeig: (b: Blick) => void; beende: () => void };

function aufbau(g: WebGL2RenderingContext, band: Netz, decke: Netz) {
  const prog = g.createProgram()!;
  for (const [art, text] of [[g.VERTEX_SHADER, ECKEN], [g.FRAGMENT_SHADER, WOLLE]] as const) {
    const s = g.createShader(art)!;
    g.shaderSource(s, text); g.compileShader(s); g.attachShader(prog, s); g.deleteShader(s);
  }
  g.linkProgram(prog);
  if (!g.getProgramParameter(prog, g.LINK_STATUS)) { console.warn("Tippfehler-Wolle:", g.getProgramInfoLog(prog)); return null; }
  g.useProgram(prog);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
  g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
  const a = g.getAttribLocation(prog, "a");
  g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
  [band, decke].forEach((n, i) => {
    g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, g.createTexture());
    for (const [k, w] of [[g.TEXTURE_MIN_FILTER, g.NEAREST], [g.TEXTURE_MAG_FILTER, g.NEAREST], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, w);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, n.b, n.h, 0, g.RGBA, g.UNSIGNED_BYTE, n.daten);
  });
  const u = (n: string) => g.getUniformLocation(prog, n);
  g.uniform1i(u("uBand"), 0); g.uniform1i(u("uDecke"), 1);
  g.uniform2f(u("uBandMass"), band.b, band.h); g.uniform2f(u("uDeckeMass"), decke.b, decke.h);
  return { mass: u("uMass"), lage: u("uLage"), stich: u("uStich"), nadel: u("uNadel"), still: u("uStillstand") };
}

/** Ohne WebGL: je Masche zwei schräge Striche. */
function schlicht(z: CanvasRenderingContext2D, band: Netz, decke: Netz, b: Blick, dichte: number) {
  const s = b.stich * dichte, { width: w, height: h } = z.canvas;
  z.fillStyle = "#2f4430"; z.fillRect(0, 0, w, h); z.lineCap = "round"; z.lineWidth = s * 0.46;
  const reihe = (n: Netz, x0: number, y0: number, endlos: boolean) => {
    for (let y = Math.floor(-y0) - 1; (y + y0) * s < h; y++) for (let x = Math.floor(-x0) - 1; (x + x0) * s < w; x++) {
      if (!endlos && (x < 0 || y < 0 || x >= n.b || y >= n.h || (y >= 11 && x >= b.nadel))) continue;
      const i = 4 * ((((y % n.h) + n.h) % n.h) * n.b + (((x % n.b) + n.b) % n.b)), d = n.daten;
      if (!d[i + 3]) continue;
      z.strokeStyle = `rgb(${d[i]},${d[i + 1]},${d[i + 2]})`;
      const px = (x + x0) * s, py = (y + y0) * s;
      z.beginPath(); z.moveTo(px + s * 0.2, py + s * 0.2); z.lineTo(px + s * 0.42, py + s * 0.8); z.moveTo(px + s * 0.8, py + s * 0.2); z.lineTo(px + s * 0.58, py + s * 0.8); z.stroke();
    }
  };
  reihe(decke, 0, 0, true); reihe(band, b.x, b.y, false);
}

export function strickmaschine(leinwand: HTMLCanvasElement, band: Netz, decke: Netz, still = false): Maschine | null {
  let g = leinwand.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "low-power" }), u = g && aufbau(g, band, decke), letzter: Blick | null = null;
  const zwei = g ? null : leinwand.getContext("2d");
  if (!u && !zwei) return null;
  const zeig = (b: Blick) => {
    letzter = b;
    const dichte = still ? 1 : Math.min(2, window.devicePixelRatio || 1);
    if (!still) {
      const w = Math.round(leinwand.clientWidth * dichte), h = Math.round(leinwand.clientHeight * dichte);
      if (leinwand.width !== w || leinwand.height !== h) { leinwand.width = w; leinwand.height = h; }
    }
    if (zwei) return schlicht(zwei, band, decke, b, dichte);
    if (!g || !u) return;
    g.viewport(0, 0, leinwand.width, leinwand.height);
    g.uniform2f(u.mass, leinwand.width, leinwand.height); g.uniform1f(u.stich, b.stich * dichte);
    g.uniform2f(u.lage, b.x, b.y); g.uniform1f(u.nadel, b.nadel); g.uniform1f(u.still, still ? 1 : 0);
    g.drawArrays(g.TRIANGLES, 0, 3);
  };
  const weg = (e: Event) => { e.preventDefault(); u = null; };
  const wieder = () => { u = g && aufbau(g, band, decke); if (letzter) zeig(letzter); };
  leinwand.addEventListener("webglcontextlost", weg); leinwand.addEventListener("webglcontextrestored", wieder);
  return {
    zeig,
    beende: () => {
      leinwand.removeEventListener("webglcontextlost", weg); leinwand.removeEventListener("webglcontextrestored", wieder);
      if (still) g?.getExtension("WEBGL_lose_context")?.loseContext(); // Hilfsleinwand, wird nie wieder benutzt
      g = null; u = null;
    },
  };
}

/** Ein stehendes Strickbild als Bilddatei-Adresse, für Knöpfe und Ergebnis. */
export function strickbild(n: Netz, decke: Netz, stich = 14): string | null {
  const l = document.createElement("canvas");
  l.width = n.b * stich; l.height = n.h * stich;
  const m = strickmaschine(l, n, decke, true);
  if (!m) return null;
  m.zeig({ stich, x: 0, y: 0, nadel: 1e6 });
  const url = l.toDataURL("image/png");
  m.beende();
  return url;
}
