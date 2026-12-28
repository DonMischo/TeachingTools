/**
 * Die Druckerpresse: macht aus drei Platten (schnitt.ts) einen Linolschnitt auf Papier.
 * Reines WebGL 2, gezeichnet nur bei neuen Platten und solange die Walze läuft. Ohne WebGL färbt `flach` dieselben Platten.
 */
import { wenigerBewegung } from "@/lib/bausteine/bewegung";
import type { G } from "./schnitt";

export const TINTE = { papier: "#f2e8d5", schwarz: "#1b2622", gruen: "#1f7a78", rot: "#d5432a" };
const WALZE_MS = 1700, TAKT_MS = 340;

const ECKEN = `#version 300 es
in vec2 a; out vec2 v; void main() { v = vec2(a.x * .5 + .5, .5 - a.y * .5); gl_Position = vec4(a, 0., 1.); }`;
const PRESSE = `#version 300 es
precision highp float;
in vec2 v; out vec4 o;
uniform sampler2D uNeu, uAlt; uniform vec2 uMass; uniform float uWalze, uSaat, uDuerre, uGrob;
float hash(vec2 a) { vec3 q = fract(a.xyx * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float r(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
float fbm(vec2 q) { return .5 * r(q) + .3 * r(q * 2.1 + 7.) + .2 * r(q * 4.3 + 3.); }
// Ton -> geschnittene Linien: volle Fläche bleibt voll, halbe Töne werden Rippen, die dem Holz folgen.
float rippe(float t, vec2 p, vec2 richt, float weit) {
  float s = dot(p, richt) + 26. * fbm(p * .006 + richt * 9.), l = abs(fract(s / weit) - .5) * 2.;
  float b = max(.10, 1.6 * fwidth(s) / weit);
  return smoothstep(.02, .07, t) * smoothstep(-b, b, t * 1.12 - l * .98 - .04 + .10 * (r(p * .16) - .5));
}
vec3 platten(sampler2D tx, vec2 p, float saat) {
  vec2 zitter = (vec2(r(p * .11), r(p * .11 + 40.)) - .5) * 3.4 + (vec2(r(p * .4), r(p * .4 + 9.)) - .5) * 1.3; // Kanten vom Messer
  vec2 ver = vec2(hash(vec2(saat, 1.)), hash(vec2(saat, 2.))) - .5; // Passer: jeder Druck sitzt etwas anders
  float k = texture(tx, (p + zitter) / uMass).r;
  float g = texture(tx, (p + zitter + vec2(2.2, -1.6) + ver * 2.5) / uMass).g;
  float z = texture(tx, (p + zitter + vec2(-1.8, 2.1) - ver * 2.5) / uMass).b;
  return vec3(rippe(k, p, normalize(vec2(.35, 1.)), 9. * uGrob), rippe(g, p, normalize(vec2(-.22, 1.)), 10. * uGrob), rippe(z, p, normalize(vec2(.8, .6)), 9. * uGrob));
}
void main() {
  vec2 p = v * uMass; float x = uWalze * (uMass.x + 260.) - 130.;
  bool neu = p.x < x; float saat = neu ? uSaat : uSaat - 1.;
  vec3 m = neu ? platten(uNeu, p, uSaat) : platten(uAlt, p, uSaat - 1.);
  // Der Block endet vor dem Papierrand, mit ausgefranster Kante.
  vec2 e = min(p, uMass - p); float rand = min(e.x, e.y) - 20. * uGrob - 5. * (r(p * .05) + r(p * .21) - 1.);
  m *= smoothstep(-.8, .8, rand);
  // Stehen gebliebene Grate, wo das Messer durchs Leere ging.
  float leer = 1. - clamp(m.r + m.g + m.b, 0., 1.), gs = p.y + 14. * fbm(p * .008 + 3.) + p.x * .08;
  float grat = smoothstep(.13, .05, abs(fract(gs / (17. * uGrob)) - .5)) * smoothstep(.77, .83, r(vec2(p.x * .017, floor(gs / (17. * uGrob)) * 3.7 + 1.))) * smoothstep(5., 9., rand);
  // Farbe deckt nicht überall: große Schlieren, feine Poren.
  float schlier = .80 + .28 * fbm(p * .012 + saat * 3.), pore = smoothstep(.80, .66, r(p * .55 + saat) * .55 + r(p * 1.3) * .5);
  float deck = clamp(schlier, 0., 1.) * mix(.45, 1., pore);
  vec3 papier = mix(vec3(.949, .910, .835), vec3(.957, .853, .640), uDuerre * float(neu));
  papier *= 1. - .05 * fbm(p * vec2(.03, .3)) - .045 * r(p * .9) + .02;
  papier -= .05 * smoothstep(.62, .75, r(p * vec2(.09, .5) + 50.)) * smoothstep(.7, .8, r(p * .05));
  vec3 c = papier;
  c *= mix(vec3(1.), vec3(.122, .478, .471) * 1.04, m.g * deck);
  c *= mix(vec3(1.), vec3(.835, .263, .165) * 1.05, m.b * deck);
  c *= mix(vec3(1.), vec3(.106, .149, .133), max(m.r, grat * leer * .75) * min(1., deck * 1.08));
  float d = m.r + m.g + m.b; c += clamp((dFdx(d) - dFdy(d)) * .035, -.05, .05); // Farbe liegt leicht erhaben
  float nass = float(neu) * exp(-(x - p.x) / 170.) * step(uWalze, .999); c += nass * clamp(d, 0., 1.) * .16;
  // Die Walze selbst.
  float w = (p.x - x) / 62.; if (abs(w) < 1. && uWalze > 0. && uWalze < 1.) {
    float h = sqrt(1. - w * w); vec3 wa = mix(vec3(.04, .16, .16), vec3(.13, .47, .46), h * .8);
    wa += .5 * pow(max(0., dot(vec2(w, h), normalize(vec2(-.5, .85)))), 26.) + .05 * (r(p * vec2(.9, .12)) - .5); c = wa; }
  c *= 1. - .28 * exp(-max(0., abs(p.x - x) - 62.) / 26.) * step(62., abs(p.x - x)) * step(.001, uWalze) * step(uWalze, .999);
  o = vec4(c, 1.);
}`;

type Male = (g: G, takt: number) => void;
export type Presse = {
  /** Neues Motiv; mit `walze` läuft die Walze darüber, sonst steht es sofort. */
  drucke: (male: Male, o: { walze: boolean; duerre?: boolean }) => void;
  beende: () => void;
};

function shader(g: WebGL2RenderingContext) {
  const prog = g.createProgram()!;
  for (const [art, text] of [[g.VERTEX_SHADER, ECKEN], [g.FRAGMENT_SHADER, PRESSE]] as const) {
    const s = g.createShader(art)!;
    g.shaderSource(s, text); g.compileShader(s); g.attachShader(prog, s); g.deleteShader(s);
  }
  g.linkProgram(prog);
  if (!g.getProgramParameter(prog, g.LINK_STATUS)) { console.warn("SATT-Druck:", g.getProgramInfoLog(prog)); return null; }
  g.useProgram(prog);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
  g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
  const a = g.getAttribLocation(prog, "a");
  g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
  const tex = [0, 1].map(i => {
    const t = g.createTexture(); g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, t);
    for (const [k, w] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, w);
    return t;
  });
  const U = Object.fromEntries(["uNeu", "uAlt", "uMass", "uWalze", "uSaat", "uDuerre", "uGrob"].map(n => [n, g.getUniformLocation(prog, n)]));
  return { U, tex };
}

const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
/** Ohne WebGL: dieselben Platten, glatt eingefärbt, ohne Walze und ohne Bewegung. */
function flach(ziel: G, platte: G) {
  const { width: b, height: h } = platte.canvas, d = platte.getImageData(0, 0, b, h), [pa, k, gr, z] = [TINTE.papier, TINTE.schwarz, TINTE.gruen, TINTE.rot].map(rgb);
  for (let i = 0; i < d.data.length; i += 4) {
    const t = [d.data[i] / 255, d.data[i + 1] / 255, d.data[i + 2] / 255];
    for (let j = 0; j < 3; j++) d.data[i + j] = pa[j] * (1 - t[0] * (1 - k[j] / 255)) * (1 - t[1] * (1 - gr[j] / 255)) * (1 - t[2] * (1 - z[j] / 255));
    d.data[i + 3] = 255;
  }
  ziel.putImageData(d, 0, 0);
}

/** `mass`: Größe des Motivs in Zeicheneinheiten, `grob` macht Schnitt und Rand auf kleinen Blättern passend. */
export function baueauf(leinwand: HTMLCanvasElement, mass: readonly [number, number], grob = 1): Presse | null {
  const hilf = document.createElement("canvas"), platte = hilf.getContext("2d", { willReadFrequently: false });
  if (!platte) return null;
  const ruhig = wenigerBewegung();
  const dichte = () => Math.min(1920, Math.max(480, Math.round((leinwand.clientWidth || 800) * Math.min(2, window.devicePixelRatio || 1))));
  let g = leinwand.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "low-power" }), s = g && shader(g);
  const zwei = g ? null : leinwand.getContext("2d");
  if (!s && !zwei) return null;
  let male: Male | null = null, saat = 1, duerre = false, walzeAb = -1, takt = 0, naechster = 0, nr = 0, neuDa = 0, hatAlt = false, weg = false;

  const groesse = () => {
    const w = zwei ? Math.min(1000, dichte()) : dichte(), h = Math.round((w * mass[1]) / mass[0]);
    if (leinwand.width !== w || leinwand.height !== h) { leinwand.width = w; leinwand.height = h; }
    const pb = Math.min(w, 1600), ph = Math.round((pb * mass[1]) / mass[0]);
    if (hilf.width !== pb || hilf.height !== ph) { hilf.width = pb; hilf.height = ph; }
  };
  const belichte = () => {
    if (!male) return;
    groesse(); male(platte, takt);
    if (zwei) { flach(zwei, platte); return; }
    if (!g || !s) return;
    g.activeTexture(g.TEXTURE0 + neuDa); g.bindTexture(g.TEXTURE_2D, s.tex[neuDa]);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, hilf);
  };
  const abzug = (walze: number) => {
    if (!g || !s) return;
    g.viewport(0, 0, leinwand.width, leinwand.height);
    g.uniform1i(s.U.uNeu, neuDa); g.uniform1i(s.U.uAlt, 1 - neuDa);
    g.uniform2f(s.U.uMass, mass[0], mass[1]); g.uniform1f(s.U.uWalze, walze); g.uniform1f(s.U.uSaat, saat);
    g.uniform1f(s.U.uDuerre, duerre ? 1 : 0); g.uniform1f(s.U.uGrob, grob);
    g.drawArrays(g.TRIANGLES, 0, 3);
  };
  const bild = (jetzt: number) => {
    nr = requestAnimationFrame(bild);
    if (weg || !male) return;
    if (walzeAb >= 0) {
      const t = Math.min(1, (jetzt - walzeAb) / WALZE_MS);
      abzug(t < 1 ? t * t * (3 - 2 * t) : 1);
      if (t >= 1) { walzeAb = -1; naechster = jetzt + TAKT_MS; }
    } else if (jetzt >= naechster) { naechster = jetzt + TAKT_MS; takt++; belichte(); abzug(1); }
  };
  const verloren = (e: Event) => { e.preventDefault(); weg = true; };
  const wieder = () => { s = g && shader(g); if (s) { weg = false; walzeAb = -1; belichte(); abzug(1); } };
  leinwand.addEventListener("webglcontextlost", verloren); leinwand.addEventListener("webglcontextrestored", wieder);
  const mitgroesse = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => { if (male && !weg && walzeAb < 0) { belichte(); abzug(1); } });
  mitgroesse?.observe(leinwand);
  if (!ruhig && !zwei) nr = requestAnimationFrame(bild);

  return {
    drucke: (m, o) => {
      male = m; duerre = !!o.duerre; saat++;
      const rollt = o.walze && hatAlt && !ruhig && !zwei && !document.hidden;
      if (rollt) neuDa = 1 - neuDa;
      hatAlt = true;
      belichte();
      if (rollt) walzeAb = performance.now(); else { walzeAb = -1; abzug(1); }
    },
    beende: () => {
      cancelAnimationFrame(nr); mitgroesse?.disconnect();
      leinwand.removeEventListener("webglcontextlost", verloren); leinwand.removeEventListener("webglcontextrestored", wieder);
      if (g && s) s.tex.forEach(t => g!.deleteTexture(t));
      g = null; s = null;
    },
  };
}
