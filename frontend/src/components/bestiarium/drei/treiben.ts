/**
 * Was in der Luft treibt (nur »fein«): Schnee im Eis, Blütenblätter im Dorf, Blütenstaub im Wald, Sand in der Wüste,
 * Asche auf dem Friedhof. Ein einziger Punktschwarm, der mit der Figur wandert; die Bewegung rechnet der Shader.
 */
import * as THREE from "three";

/** farbe (und Rand, damit Weißes auf Weißem sichtbar bleibt), Anzahl, Fallen und Wind (Felder je Sekunde), Größe, Deckkraft */
interface Art { farbe: number; rand?: number; anzahl: number; fall: number; wind: number; groesse: number; deckung: number }

const ARTEN: Record<string, Art> = {
  ice: { farbe: 0xffffff, rand: 0x6f8fbc, anzahl: 800, fall: 0.55, wind: 0.25, groesse: 120, deckung: 0.95 },
  mountains: { farbe: 0xf2f6ff, rand: 0x7d93b4, anzahl: 260, fall: 0.4, wind: 0.7, groesse: 61, deckung: 0.75 },
  village: { farbe: 0xffd4de, anzahl: 110, fall: 0.22, wind: 0.35, groesse: 83, deckung: 0.85 },
  forest: { farbe: 0xffe7a0, anzahl: 220, fall: 0.05, wind: 0.08, groesse: 48, deckung: 0.7 },
  dark_forest: { farbe: 0xb8d8c0, anzahl: 160, fall: 0.04, wind: 0.05, groesse: 48, deckung: 0.55 },
  desert: { farbe: 0xe9c588, anzahl: 320, fall: 0.06, wind: 2.2, groesse: 45, deckung: 0.6 },
  graveyard: { farbe: 0xaab4c4, anzahl: 140, fall: 0.1, wind: 0.15, groesse: 54, deckung: 0.55 },
  rainforest: { farbe: 0xd8f0b0, anzahl: 180, fall: 0.12, wind: 0.05, groesse: 54, deckung: 0.6 },
  moor: { farbe: 0xcfd8b8, anzahl: 150, fall: 0.03, wind: 0.25, groesse: 48, deckung: 0.5 },
};

/** Kantenlängen des Schwarms (Felder) */
const BREIT = 22, HOCH = 5;

export interface Treiben {
  objekt: THREE.Points;
  /** jeden Takt: Zeit (s) und Ort der Figur */
  folge(zeit: number, x: number, z: number): void;
  /** Nacht 0…1: Im Dunkeln leuchtet nichts Treibendes von selbst */
  nacht(g: number): void;
  frei(): void;
}

export function baueTreiben(region: string, zufall: () => number): Treiben | null {
  const art = ARTEN[region];
  if (!art) return null;
  const orte = new Float32Array(art.anzahl * 3), phase = new Float32Array(art.anzahl);
  for (let i = 0; i < art.anzahl; i++) {
    orte.set([zufall() * BREIT, zufall() * HOCH, zufall() * BREIT], i * 3);
    phase[i] = zufall() * 6.283;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(orte, 3));
  geo.setAttribute("phase", new THREE.BufferAttribute(phase, 1));
  const hell = new THREE.Color(art.farbe);
  const saum = art.rand === undefined ? hell.clone().multiplyScalar(0.8) : new THREE.Color(art.rand);
  const uniforms = {
    zeit: { value: 0 }, mitte: { value: new THREE.Vector2() }, farbe: { value: hell.clone() }, rand: { value: saum.clone() }, deckung: { value: art.deckung },
    fall: { value: art.fall }, wind: { value: art.wind }, groesse: { value: art.groesse },
  };
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms,
    vertexShader: `uniform float zeit, fall, wind, groesse; uniform vec2 mitte; attribute float phase; varying float vNah;
      void main(){
        vec3 p = position;
        p.y = mod(p.y - zeit * fall + sin(zeit * 0.7 + phase) * 0.15, ${HOCH.toFixed(1)});
        p.x = mod(p.x + zeit * wind + sin(zeit * 0.5 + phase * 2.0) * 0.4 - mitte.x, ${BREIT.toFixed(1)}) + mitte.x - ${(BREIT / 2).toFixed(1)};
        p.z = mod(p.z + cos(zeit * 0.4 + phase) * 0.4 - mitte.y, ${BREIT.toFixed(1)}) + mitte.y - ${(BREIT / 2).toFixed(1)};
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = min(15.0, groesse / -mv.z);
        vNah = smoothstep(1.5, 4.0, -mv.z);   // dicht vor der Linse wäre ein Flöckchen ein Klecks
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform vec3 farbe, rand; uniform float deckung; varying float vNah;
      void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(mix(rand, farbe, smoothstep(0.42, 0.22, d)), smoothstep(0.5, 0.36, d) * deckung * vNah); }`,
  });
  const objekt = new THREE.Points(geo, mat);
  objekt.frustumCulled = false;
  objekt.renderOrder = 6;
  return {
    objekt,
    folge(zeit, x, z) { uniforms.zeit.value = zeit; uniforms.mitte.value.set(x, z); },
    nacht(g) {
      uniforms.farbe.value.copy(hell).multiplyScalar(1 - 0.75 * g);
      uniforms.rand.value.copy(saum).multiplyScalar(1 - 0.75 * g);
    },
    frei() { geo.dispose(); mat.dispose(); },
  };
}
