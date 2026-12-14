/**
 * Der Wirbel (Nexus) über dem Becken des Teleportsteins in der 3D-Welt: dasselbe Bild wie der CSS-Wirbel der Kachelansicht
 * (Bestiarium.tsx, Nexus), nur als Körper im Raum, damit er aus jedem Blickwinkel auf dem Becken sitzt.
 *
 *  - Wirbelscheibe: drei Arme in Cyan, Weiß und Violett drehen sich auf dem Becken, die Mitte glüht
 *  - Hose: zwei Trichter aus schrägen Lichtstreifen steigen auf (außen hellblau, innen violett, gegenläufig)
 *  - Funken steigen in einer Spirale auf, fünf Kristallsplitter schweben langsam um die Mitte (wie im 2D-Bild)
 *
 * Maße in Metern wie das Modell (Weltenwerkstatt blender/portal.py, BECKEN_Z und BECKEN_R); die Szene setzt die Gruppe in Feldern.
 * Ruhend (Stein noch nicht berührt) ist alles dunkler und träger.
 * Derselbe Wirbel steht auch im Durchgang der Ruinenbögen, die in ein Verlies führen: flach auf dem Boden, ohne Splitter.
 */
import * as THREE from "three";

/** Wasserspiegel und Rand des Beckens im Modell (m) */
export const BECKEN_Z = 0.245, BECKEN_R = 0.56;

const SCHEIBE = /* glsl */ `
uniform float uZeit; uniform float uHell;
varying vec2 vUv;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;
  float a = atan(p.y, p.x);
  float arm = sin(a * 3.0 - r * 7.0 + uZeit * 2.2);
  float arm2 = sin(a * 2.0 + r * 5.0 - uZeit * 1.3);
  float hell = smoothstep(0.1, 0.95, arm) * smoothstep(0.1, 0.35, r) * smoothstep(1.0, 0.72, r);
  float hell2 = smoothstep(0.4, 1.0, arm2) * smoothstep(0.2, 0.5, r) * smoothstep(0.95, 0.6, r) * 0.7;
  vec3 cyan = vec3(0.41, 0.75, 1.0), weiss = vec3(0.91, 0.97, 1.0), violett = vec3(0.54, 0.42, 1.0);
  vec3 c = mix(cyan, weiss, smoothstep(0.7, 1.0, arm)) * hell + violett * hell2;
  float kern = smoothstep(0.42, 0.0, r);
  c += mix(violett, weiss, kern) * kern * 1.1;
  gl_FragColor = vec4(c * uHell, 1.0);
}`;

const HOSE = /* glsl */ `
uniform float uZeit; uniform float uHell; uniform float uRicht; uniform float uStreifen; uniform vec3 uFarbe;
varying vec2 vUv;
void main() {
  float s = fract(vUv.x * uStreifen + vUv.y * 1.3 * uRicht - uZeit * 0.45);
  float band = smoothstep(0.0, 0.16, s) * smoothstep(0.55, 0.28, s);
  float hoch = smoothstep(0.0, 0.2, vUv.y) * smoothstep(1.0, 0.45, vUv.y);
  gl_FragColor = vec4(uFarbe * band * hoch * uHell * 0.62, 1.0);
}`;

const ECKEN = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

/** weicher Lichtpunkt (Kern, Funken) */
function punktTextur(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const v = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  v.addColorStop(0, "rgba(255,255,255,1)");
  v.addColorStop(0.3, "rgba(191,230,255,0.85)");
  v.addColorStop(1, "rgba(104,192,255,0)");
  g.fillStyle = v;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/** schwebende Splitter wie im 2D-Bild: Abstand zur Mitte, Winkel, Höhe (m) */
const SPLITTER: [number, number, number][] = [[0.36, 2.6, 1.7], [0.4, 0.5, 1.85], [0.14, 1.57, 2.25], [0.62, 3.0, 1.25], [0.64, 0.15, 1.2]];
const FUNKEN = 10, FUNKEN_LEBEN = 2.6;

export interface NexusWahl {
  /** Höhe der Scheibe über dem Boden (m); sonst der Wasserspiegel im Becken des Portals */
  boden?: number;
  /** schwebende Kristallsplitter (im Ruinenbogen nicht: Sie stießen an den Bogen) */
  splitter?: boolean;
  /** Anfangszustand (ohne Überblenden) */
  an?: boolean;
}

export interface Nexus {
  gruppe: THREE.Group;
  /** je Bild: dt in Sekunden (0 = still, z. B. bei reduzierter Bewegung: Dann springt nur die Helligkeit) */
  takt(dt: number): void;
  /** berührt (hell und schnell) oder ruhend (dunkel und träge) */
  setze(an: boolean): void;
  frei: { dispose(): void }[];
}

export function baueNexus(wahl: NexusWahl = {}): Nexus {
  const boden = wahl.boden ?? BECKEN_Z;
  const gruppe = new THREE.Group();
  gruppe.name = "nexus";
  const frei: { dispose(): void }[] = [];
  const uZeit = { value: 0 }, uHell = { value: 1 };
  const additiv = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false } as const;

  // Wirbelscheibe knapp über dem Becken
  const scheibeGeo = new THREE.CircleGeometry(BECKEN_R * 0.98, 64);
  const scheibeStoff = new THREE.ShaderMaterial({ uniforms: { uZeit, uHell }, vertexShader: ECKEN, fragmentShader: SCHEIBE, ...additiv });
  const scheibe = new THREE.Mesh(scheibeGeo, scheibeStoff);
  scheibe.rotation.x = -Math.PI / 2;
  scheibe.position.y = boden + 0.012;
  scheibe.renderOrder = 2;
  gruppe.add(scheibe);
  frei.push(scheibeGeo, scheibeStoff);

  // Hose: zwei offene Trichter, unten weit, oben enger, aus schrägen Streifen
  const hose = (unten: number, oben: number, hoch: number, streifen: number, richt: number, farbe: number) => {
    const geo = new THREE.CylinderGeometry(oben, unten, hoch, 40, 1, true);
    const stoff = new THREE.ShaderMaterial({
      uniforms: { uZeit, uHell, uRicht: { value: richt }, uStreifen: { value: streifen }, uFarbe: { value: new THREE.Color(farbe) } },
      vertexShader: ECKEN, fragmentShader: HOSE, side: THREE.DoubleSide, ...additiv,
    });
    const m = new THREE.Mesh(geo, stoff);
    m.position.y = boden + hoch / 2;
    m.renderOrder = 3;
    gruppe.add(m);
    frei.push(geo, stoff);
  };
  hose(0.44, 0.24, 1.55, 6, 1, 0xbfe6ff);
  hose(0.28, 0.14, 1.1, 4, -1, 0xc8b8ff);

  // Kern: glühender Punkt über der Mitte, pulsiert
  const tex = punktTextur();
  frei.push(tex);
  const kernStoff = new THREE.SpriteMaterial({ map: tex, color: 0xe8f8ff, ...additiv });
  const kern = new THREE.Sprite(kernStoff);
  kern.position.y = boden + 0.22;
  kern.renderOrder = 4;
  gruppe.add(kern);
  frei.push(kernStoff);

  // Funken steigen in einer Spirale auf
  const funkenStoff = new THREE.SpriteMaterial({ map: tex, color: 0xbfe6ff, ...additiv });
  frei.push(funkenStoff);
  const funken = Array.from({ length: FUNKEN }, (_, i) => {
    const s = new THREE.Sprite(funkenStoff);
    s.userData.winkel = (i / FUNKEN) * Math.PI * 2 * 3.7;
    s.renderOrder = 4;
    gruppe.add(s);
    return s;
  });

  // Kristallsplitter schweben langsam um die Mitte und drehen sich
  const splitterGeo = new THREE.OctahedronGeometry(0.075, 0);
  splitterGeo.scale(1, 1.9, 1);
  const splitterStoff = new THREE.MeshBasicMaterial({ color: 0xbfe6ff, toneMapped: false });
  frei.push(splitterGeo, splitterStoff);
  const splitter = (wahl.splitter === false ? [] : SPLITTER).map(([r, w, h], i) => {
    const m = new THREE.Mesh(splitterGeo, splitterStoff);
    m.userData = { r, w, h, i };
    m.rotation.z = (i % 2 ? 1 : -1) * 0.2;
    gruppe.add(m);
    return m;
  });

  let an = wahl.an ?? true, phase = 0, wach = an ? 1 : 0;
  const stelle = () => {
    const t = phase;
    uZeit.value = t;
    uHell.value = 0.35 + 0.65 * wach;
    kern.scale.setScalar((0.42 + 0.1 * wach) * (1 + 0.08 * Math.sin(t * 3.9)));
    kernStoff.opacity = 0.55 + 0.45 * wach;
    funken.forEach((s, i) => {
      const u = (((t * 1.0 + (i * FUNKEN_LEBEN) / FUNKEN) % FUNKEN_LEBEN) + FUNKEN_LEBEN) % FUNKEN_LEBEN / FUNKEN_LEBEN;
      const a = s.userData.winkel + u * 3.2;
      const r = 0.1 + 0.32 * u;
      s.position.set(Math.cos(a) * r, boden + 0.15 + u * 1.7, Math.sin(a) * r);
      s.scale.setScalar(0.13 * Math.sin(u * Math.PI) * (0.4 + 0.6 * wach));
    });
    for (const m of splitter) {
      const { r, w, h, i } = m.userData as { r: number; w: number; h: number; i: number };
      const a = w + t * 0.18;
      m.position.set(Math.cos(a) * r, h + 0.07 * Math.sin(t * 1.3 + i * 1.7), -Math.sin(a) * r);
      m.rotation.y = t * 0.9 + i;
    }
  };
  stelle();

  return {
    gruppe, frei,
    takt(dt) {
      const ziel = an ? 1 : 0;
      if (dt <= 0) {   // still (reduzierte Bewegung): nur die Helligkeit folgt dem Zustand
        if (wach !== ziel) { wach = ziel; stelle(); }
        return;
      }
      // sanft zwischen ruhend und wach überblenden; ruhend dreht sich alles träger
      wach += (ziel - wach) * Math.min(1, dt * 2);
      phase += dt * (0.35 + 0.65 * wach);
      stelle();
    },
    setze(neu) { an = neu; },
  };
}
