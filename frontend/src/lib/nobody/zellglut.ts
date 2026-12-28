/**
 * Die Nervenzelle auf dem Handy als Shader: atmende Hülle, Kern und Arme, durch die Signale laufen.
 * Reines WebGL 2 ohne three.js, klein gerechnet und mit 30 Bildern je Sekunde, damit Handys kühl bleiben.
 * Was sie zeigt, steht auch in der Zeichnung darüber (Punkt.tsx); ohne WebGL fehlt nur der Schmuck.
 */
import { wenigerBewegung } from "@/lib/bausteine/bewegung";
import type { MeineZelle } from "./live";

const KANTE = 380;
const ECKEN = `#version 300 es
in vec2 a; out vec2 p; void main() { p = a * 100.; gl_Position = vec4(a, 0., 1.); }`;
const FARBEN = `#version 300 es
precision highp float;
in vec2 p; out vec4 o;
uniform float uZeit, uWach, uPause, uHalt, uZu, uFeuer; uniform vec4 uFaden[4]; uniform int uZahl; // Winkel, an, still, Stärke
float hash(vec2 a) { vec3 q = fract(a.xyx * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float r(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
float fbm(vec2 q) { return .5 * r(q) + .3 * r(q * 2.1 + 7.) + .2 * r(q * 4.3 + 3.); }
void main() {
  vec2 q = p + vec2(0., 5.); float d = length(q), t = uZeit;
  vec3 kalt = vec3(.22, .95, .8), blau = vec3(.5, .74, 1.), c = vec3(0.);
  float R = 30. * mix(1., .72, uPause) * (1. + .03 * sin(t * 1.7)) + 5. * (r(q * .06 + t * .25) - .5) + 3. * (r(q * .13 - t * .2) - .5);
  for (int i = 0; i < 4; i++) {
    if (i >= uZahl) break;
    vec4 f = uFaden[i]; vec2 e = vec2(cos(f.x), -sin(f.x)); float l = dot(q, e), s = q.x * e.y - q.y * e.x;
    s += 5. * (r(vec2(l * .07, float(i) * 9. + t * .15)) - .5) * smoothstep(30., 55., l) * smoothstep(90., 70., l);
    float da = smoothstep(18., 34., l) * smoothstep(93., 84., l), dick = 1.4 + 5. * exp(-(l - 26.) * .11);
    vec3 farbe = mix(kalt, blau, f.z);
    c += farbe * da * (.10 + .5 * f.y * f.w) * exp(-abs(s) / dick);
    float lauf = 88. - 62. * fract(t * 1.1); // Signale laufen von außen nach innen
    c += farbe * da * f.y * 1.1 * exp(-(s * s) / 22. - pow((l - lauf) / 7., 2.));
  }
  float innen = smoothstep(R + 1., R - 3., d), rand = exp(-abs(d - R) * .38), plasma = fbm(q * .09 + vec2(t * .12, -t * .09));
  float macht = mix(.42, 1.15, uWach) * mix(1., .45, uPause);
  vec3 leib = mix(vec3(.03, .22, .19), kalt, .25 + .6 * plasma) * macht;
  leib = mix(leib, vec3(.02, .10, .09), .7 * smoothstep(12., 8., length(q - vec2(2. * sin(t * .5), 2. * cos(t * .4)))));
  c = mix(c, leib, innen) + kalt * rand * .8 * macht + kalt * .55 * macht * exp(-max(d - R, 0.) * .075) * (1. - innen);
  c = mix(c, c * vec3(1.1) + vec3(.25) * rand, uHalt);
  c = mix(c, c * .4 + blau * rand * .8, uZu);
  float w = d - R - uFeuer * 75.; c += kalt * exp(-w * w / 60.) * exp(-uFeuer * 3.2) * 1.2;
  c = 1. - exp(-c * 1.35); c += (hash(p + t) - .5) * .02;
  c *= smoothstep(100., 88., max(abs(p.x), abs(p.y)));
  c = max(c, 0.); o = vec4(c, max(c.r, max(c.g, c.b))); // vormultipliziert: Schwarz ist durchsichtig
}`;

export type Zellglut = { setze: (z: MeineZelle, winkel: number[]) => void; beende: () => void };

export function starteZellglut(c: HTMLCanvasElement): Zellglut | null {
  const g = c.getContext("webgl2", { premultipliedAlpha: true, antialias: false, powerPreference: "low-power" });
  if (!g) return null;
  const prog = g.createProgram()!;
  for (const [art, text] of [[g.VERTEX_SHADER, ECKEN], [g.FRAGMENT_SHADER, FARBEN]] as const) {
    const s = g.createShader(art)!;
    g.shaderSource(s, text); g.compileShader(s); g.attachShader(prog, s); g.deleteShader(s);
  }
  g.linkProgram(prog);
  if (!g.getProgramParameter(prog, g.LINK_STATUS)) return null;
  c.width = c.height = KANTE;
  g.viewport(0, 0, KANTE, KANTE);
  g.useProgram(prog);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
  g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
  g.bindAttribLocation(prog, 0, "a");
  const a = g.getAttribLocation(prog, "a");
  g.enableVertexAttribArray(a);
  g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
  const ort = (n: string) => g.getUniformLocation(prog, n);
  const U = { zeit: ort("uZeit"), wach: ort("uWach"), pause: ort("uPause"), halt: ort("uHalt"), zu: ort("uZu"), feuer: ort("uFeuer"), faden: ort("uFaden"), zahl: ort("uZahl") };

  let ziel: MeineZelle | null = null, winkel: number[] = [], n = 0, feuer = 9, zeit = Math.random() * 50, vorher = 0, nr = 0;
  const w = { wach: 0, pause: 0, halt: 0, zu: 0 }, an = [0, 0, 0, 0], ruhig = wenigerBewegung() ? 0.25 : 1;
  const bild = (jetzt: number) => {
    nr = requestAnimationFrame(bild);
    if (jetzt - vorher < 30 || !ziel) return;
    const dt = Math.min(0.1, (jetzt - vorher) / 1000), weich = 1 - Math.exp(-dt * 11), z = ziel;
    vorher = jetzt; zeit += dt * ruhig; feuer += dt;
    const zu = z.gesperrt || z.faeden.some(f => f.an && f.still);
    w.wach += (+z.faeden.some(f => f.an && !f.still) - w.wach) * weich; w.pause += (+z.pause - w.pause) * weich;
    w.halt += (+z.haelt - w.halt) * weich; w.zu += (+zu - w.zu) * weich;
    g.uniform4fv(U.faden, an.flatMap((_, i) => {
      const f = z.faeden[i];
      an[i] += ((f?.an ? 1 : 0) - an[i]) * weich;
      return f ? [winkel[i] ?? 0, an[i], +f.still, f.hell / 2] : [0, 0, 0, 0];
    }));
    g.uniform1i(U.zahl, Math.min(4, z.faeden.length));
    g.uniform1f(U.zeit, zeit); g.uniform1f(U.wach, w.wach); g.uniform1f(U.pause, w.pause);
    g.uniform1f(U.halt, w.halt); g.uniform1f(U.zu, w.zu); g.uniform1f(U.feuer, feuer);
    g.drawArrays(g.TRIANGLES, 0, 3);
  };
  nr = requestAnimationFrame(bild);
  return {
    setze: (z, ws) => { if (ziel && z.n > n) feuer = 0; n = z.n; ziel = z; winkel = ws; },
    beende: () => { cancelAnimationFrame(nr); g.deleteProgram(prog); },
  };
}
