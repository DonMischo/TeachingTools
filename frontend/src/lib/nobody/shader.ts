/** Shader des Nachtgartens. Alles rechnet in Körperlängen; Welt (x, y) des Servers liegt bei (x, Höhe, −y). */

const RAUSCHEN = /* glsl */ `
float hash(vec2 p) { vec3 q = fract(p.xyx * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float rausch(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * rausch(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
`;

/** Was Boden, Halme und Wurm gemeinsam beleuchtet: das Licht, der Blick des Wurms und die Welle nach jedem Zug. */
const LICHT = /* glsl */ `
uniform float uZeit, uKraft, uZug;
uniform vec2 uWurm, uKurs, uLicht;
const vec3 WARM = vec3(1., .62, .2), KALT = vec3(.16, .85, .72);
float warm(vec2 p) { float d = distance(p, uLicht); return uKraft * (2.4 / (1. + d * d * .5) + .5 * exp(-d * .32)); }
float blick(vec2 p) {
  vec2 v = p - uWurm; float d = length(v);
  return smoothstep(.44, .62, dot(v / max(d, .001), uKurs)) * exp(-d * .36) * smoothstep(.2, 1., d);
}
float welle(vec2 p) { float d = distance(p, uWurm) - uZug * 5.; return exp(-d * d * 1.6) * exp(-uZug * 1.1); }
`;

export const BODEN = {
  vertex: /* glsl */ `varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
  fragment: /* glsl */ `
${RAUSCHEN}${LICHT}
uniform vec3 uGlieder[16];
varying vec2 vP;
float adern(vec2 p) { // Geflecht wie Nervenbahnen: dort, wo zwei Zellen aneinanderstoßen
  p += .7 * vec2(rausch(p * 1.3), rausch(p * 1.3 + 9.)); vec2 i = floor(p), f = fract(p); float a = 9., b = 9.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y); float h = hash(i + g); vec2 r = g + vec2(h, fract(h * 57.3)) - f; float d = dot(r, r);
    if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  return sqrt(b) - sqrt(a);
}
void main() {
  float r = length(vP), moos = fbm(vP * .9), fein = fbm(vP * 5.);
  vec3 grund = mix(vec3(.012, .035, .03), vec3(.04, .12, .06), smoothstep(.3, .75, moos)) * (.55 + .9 * fein);
  float schatten = 9.;
  for (int i = 0; i < 16; i += 2) schatten = min(schatten, distance(vP, uGlieder[i].xz));
  float ao = mix(.25, 1., smoothstep(.25, 1.1, schatten));
  vec3 c = grund * (.35 + 5. * warm(vP) * WARM + 5. * blick(vP) * KALT) * ao;
  float e = adern(vP * .62), linie = smoothstep(.07, .0, e) + .25 * smoothstep(.22, .0, e);
  float fluss = .5 + .5 * sin(uZeit * .8 + moos * 14.);
  c += KALT * linie * (.018 + .03 * fluss + 1. * welle(vP) + .1 * exp(-schatten * 1.3)) * step(r, 12.4);
  c += KALT * .05 * exp(-abs(r - 12.15) * 5.);
  gl_FragColor = vec4(mix(c, vec3(.004, .011, .012), smoothstep(12., 19., r)), 1.);
}`,
};

export const HALM = {
  vertex: /* glsl */ `
${LICHT}
uniform vec3 uGlieder[16];
uniform float uRuhig;
attribute vec4 aOrt; // x, z, Höhe, Zufall
varying vec3 vFarbe;
void main() {
  float h = position.y, w = aOrt.w * 6.283;
  vec2 o = aOrt.xy;
  vec3 p = vec3(position.x * cos(w) * .05 * (1. - h * .9), h * aOrt.z, position.x * sin(w) * .05 * (1. - h * .9));
  float wind = sin(uZeit * 1.1 + o.x * .5 + o.y * .35 + aOrt.w * 2.) * .16 * uRuhig;
  vec2 biege = vec2(cos(w), sin(w)) * .22 + vec2(wind, wind * .5);
  for (int i = 0; i < 16; i += 2) { vec2 v = o - uGlieder[i].xz; float d = length(v); biege += v / max(d, .05) * 1.5 * smoothstep(1., .15, d); }
  p.xz += biege * h * h * aOrt.z; p.y *= 1. / sqrt(1. + dot(biege, biege) * h);
  p.xz += o;
  vec3 gruen = mix(vec3(.03, .075, .05), vec3(.07, .2, .12), aOrt.w);
  vFarbe = gruen * (.25 + h * (.5 + 5.5 * warm(o) * WARM + 2.4 * blick(o) * KALT));
  vFarbe += KALT * h * h * h * (.02 + step(.93, fract(aOrt.w * 7.)) * (.35 + .25 * sin(uZeit * .9 + w * 3.)) + .7 * welle(o));
  vFarbe *= mix(1., .3, smoothstep(12.5, 16., length(o)));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`,
  fragment: /* glsl */ `varying vec3 vFarbe; void main() { gl_FragColor = vec4(vFarbe, 1.); }`,
};

export const WURM = {
  vertex: /* glsl */ `
uniform vec3 uGlieder[16];
uniform float uZeit, uZug;
varying vec3 vN, vW; varying float vU;
vec3 mitte(float u) {
  float s = clamp(u, 0., 1.) * 15.; int i = int(min(floor(s), 14.)); float f = s - float(i);
  vec3 a = uGlieder[max(i - 1, 0)], b = uGlieder[i], c = uGlieder[i + 1], d = uGlieder[min(i + 2, 15)];
  return .5 * (2. * b + (c - a) * f + (2. * a - 5. * b + 4. * c - d) * f * f + (3. * b - a - 3. * c + d) * f * f * f);
}
float dicke(float u) {
  float kopf = sqrt(max(0., 1. - pow(1. - min(u / .13, 1.), 2.))), ende = sqrt(max(0., 1. - pow(max(u - .3, 0.) / .7, 2.4)));
  float drueck = exp(-pow((u - uZug * 1.5) * 7., 2.)) * exp(-uZug * .8); // jeder Zug läuft als Welle durch den Körper
  return .46 * kopf * ende * (1. + .16 * drueck + .035 * sin(uZeit * 2.4 - u * 14.)) + .022 * sin(u * 105.) * kopf * ende;
}
void main() {
  float u = position.x, a = position.y, r = dicke(u);
  vec3 t = normalize(mitte(u + .02) - mitte(u - .02) + vec3(1e-5, 0., 0.)), s = normalize(cross(vec3(0., 1., 0.), t));
  vec3 n = s * cos(a) + vec3(0., 1., 0.) * sin(a), p = mitte(u) + n * r; p.y += r * .85 + .02;
  float steig = (dicke(u + .01) - dicke(u - .01)) / .02 / 2.6;
  vN = normalize(n - t * -steig); vW = p; vU = u;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`,
  fragment: /* glsl */ `
${LICHT}
varying vec3 vN, vW; varying float vU;
void main() {
  vec3 n = normalize(vN), v = normalize(cameraPosition - vW), l = vec3(uLicht.x, 1.1, uLicht.y) - vW;
  float d = length(l), rand = pow(1. - max(dot(n, v), 0.), 2.4); l /= d;
  float ring = .5 + .5 * sin(vU * 105.);
  vec3 haut = mix(vec3(.6, .13, .11), vec3(1., .4, .28), ring);
  float an = max(dot(n, l) * .6 + .4, 0.), kraft = uKraft * (2.6 / (1. + d * d * .16));
  vec3 c = haut * (vec3(.3, .36, .36) * (.45 + .75 * n.y) + kraft * an * WARM * 1.15);
  c += haut * vec3(1., .3, .15) * kraft * pow(max(dot(-n, l) * .5 + .5, 0.), 3.) * .35; // Licht scheint durch
  c += vec3(1., .9, .75) * pow(max(dot(n, normalize(l + v)), 0.), 60.) * (kraft * .7) + vec3(.5, .9, .85) * pow(max(dot(n, normalize(vec3(-.3, 1., .4) + v)), 0.), 40.) * .22;
  c += KALT * rand * .28;
  float puls = exp(-pow((vU - uZug * 1.5) * 13., 2.)) * exp(-uZug * .8);
  c += KALT * (puls * .42 + .06 * (1. - ring) * (.6 + .4 * sin(uZeit * 1.7 - vU * 12.)));
  gl_FragColor = vec4(c, 1.);
}`,
};

/** Hof ums Licht: ein Schild zur Kamera, Strahlen aus Rauschen */
export const HOF = {
  vertex: /* glsl */ `varying vec2 vP; uniform vec2 uLicht; uniform float uGroesse;
void main() { vP = position.xy; vec4 m = viewMatrix * vec4(uLicht.x, 1.1, uLicht.y, 1.); m.xy += position.xy * uGroesse; gl_Position = projectionMatrix * m; }`,
  fragment: /* glsl */ `${RAUSCHEN}
uniform float uZeit, uKraft; varying vec2 vP;
void main() {
  float d = length(vP), a = atan(vP.y, vP.x), s = rausch(vec2(a * 3.2 + 20., uZeit * .25)) * rausch(vec2(a * 7. - 9., uZeit * .18 + 5.));
  float h = pow(max(0., 1. - d), 3.) * (.5 + 1.9 * s) + 1.1 * exp(-d * 8.);
  gl_FragColor = vec4(vec3(1., .6, .2) * h * uKraft * smoothstep(1., .7, d), 1.);
}`,
};

/** Sporen in der Luft und die Leuchtspur: Punkte mit weichem Rand */
export const SPORE = {
  vertex: /* glsl */ `
${LICHT}
uniform float uSkala; attribute vec4 aZufall; varying float vA; varying vec3 vFarbe;
void main() {
  vec3 p = position; float t = uZeit * (.12 + .1 * aZufall.x);
  p += vec3(sin(t * 2. + aZufall.y * 6.3), .5 * sin(t * 3. + aZufall.z * 6.3), cos(t * 1.7 + aZufall.x * 6.3)) * .9;
  float w = warm(p.xz);
  vA = (.35 + .65 * pow(.5 + .5 * sin(uZeit * (.4 + aZufall.z) + aZufall.y * 20.), 2.));
  vFarbe = KALT * .35 + WARM * min(w, 1.) * 2.;
  vec4 m = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m;
  gl_PointSize = uSkala * (.05 + .1 * aZufall.w) / -m.z;
}`,
  fragment: /* glsl */ `varying float vA; varying vec3 vFarbe;
void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vFarbe * vA * pow(max(0., 1. - d), 2.), 1.); }`,
};
export const SPUR_SHADER = {
  vertex: /* glsl */ `uniform float uSkala; attribute float aAlter; varying float vA;
void main() { vA = exp(-aAlter * .22) * smoothstep(0., .6, aAlter); vec4 m = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; gl_PointSize = uSkala * .55 / -m.z; }`,
  fragment: /* glsl */ `varying float vA;
void main() { float d = length((gl_PointCoord - .5) * vec2(1., 1.5)) * 2.; gl_FragColor = vec4(vec3(.1, .6, .5) * vA * .2 * pow(max(0., 1. - d), 1.5), 1.); }`,
};

/** Letzter Durchgang: Druckwelle, Schmerz, Farbsaum, Nebel der Überlast, Randabdunklung und Korn */
export const FILM = {
  vertex: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragment: /* glsl */ `${RAUSCHEN}
uniform sampler2D tDiffuse; uniform float uZeit, uGold, uSchmerz, uNebel, uSeite, uRuhig; uniform vec2 uOrt;
varying vec2 vUv;
void main() {
  vec2 q = vec2(uSeite, 1.), v = (vUv - uOrt) * q; float d = length(v); vec2 r = v / max(d, .001) / q, uv = vUv;
  float g = 0., s = 0.;
  if (uGold < 1.) { float x = (d - uGold * 1.3) * 19.; g = exp(-x * x) * (1. - uGold) * (1. - uGold); uv -= r * g * .05 * uRuhig; }
  if (uSchmerz < 1.) {
    float x = (d - (1. - uSchmerz) * .42) * 38.; s = exp(-x * x) * sin(uSchmerz * 3.14);
    uv += r * s * .02 * uRuhig; s *= step(.35, fract(atan(v.y, v.x) * 14. / 6.283)); // gestrichelt, damit es nicht nur die Farbe ist
  }
  vec2 m = vUv - .5; float rand = dot(m, m); vec2 saum = m * rand * .012 + r * g * .006 * uRuhig;
  vec3 c = vec3(texture2D(tDiffuse, uv + saum).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - saum).b);
  c += vec3(1., .62, .18) * g * .42 + vec3(1., .16, .2) * s * .7;
  float weh = uSchmerz < 1. ? sin(uSchmerz * 3.14) : 0.;
  c = mix(c, vec3(dot(c, vec3(.3, .6, .1))) * vec3(1.05, .8, .8), weh * .55);
  float dunst = fbm(vUv * q * 3. + vec2(uZeit * .06, uZeit * .03));
  c = mix(c, vec3(.42, .5, .48) * (.5 + dunst), uNebel * .85);
  c += vec3(.01, .035, .04) * dunst * .1;
  c = mix(vec3(dot(c, vec3(.25, .65, .1))), c, 1.22);
  c *= 1. - rand * 1.05;
  c *= 1. + (hash(vUv * 900. + fract(uZeit) * 7.) - .5) * .09;
  gl_FragColor = vec4(max(c, 0.), 1.);
}`,
};
