/**
 * Maße des Blockbilds zum Wilson-Zyklus: Kilometer ↔ Einheiten im Raum. Rein rechnerisch, mit Tests.
 *
 * Waagerecht ist der Block maßstäblich (600 km je Einheit). Senkrecht ist er wie im Schema stückweise gestaucht:
 * Gebirge und Ozean wären neben 700 km Mantel sonst nicht zu sehen. Die Skala am Block zeigt das ehrlich.
 */
import { X_MAX, X_MIN } from "@/components/wilson/zeichnen";

export const KM = 600;
/** Tiefe des Blocks nach hinten, km */
export const TIEF_KM = 3300;
export const BREIT = (X_MAX - X_MIN) / KM, TIEF = TIEF_KM / KM;
/** Tiefe z in km (nach unten positiv, Höhen negativ) → Höhe im Raum */
export const STUETZEN: [number, number][] = [[-10, 2.1], [0, 0], [15, -1.5], [160, -3.6], [720, -6.1]];
export const BODEN = STUETZEN[STUETZEN.length - 1][1];

export function hoch(z: number): number {
  let i = 1; while (i < STUETZEN.length - 1 && z > STUETZEN[i][0]) i++;
  const [a, ya] = STUETZEN[i - 1], [b, yb] = STUETZEN[i];
  return ya + ((z - a) / (b - a)) * (yb - ya);
}
/** Umkehrung von `hoch` */
export function tiefeBei(y: number): number {
  let i = 1; while (i < STUETZEN.length - 1 && y < STUETZEN[i][1]) i++;
  const [a, ya] = STUETZEN[i - 1], [b, yb] = STUETZEN[i];
  return a + ((y - ya) / (yb - ya)) * (b - a);
}
export const raumX = (km: number) => km / KM;

const f = (x: number) => { const s = String(x); return /[.e]/.test(s) ? s : s + "."; };
/** Dieselbe Abbildung für die Grafikkarte */
export const MASSE_GLSL = /* glsl */ `
const float X0 = ${f(X_MIN)}, X1 = ${f(X_MAX)}, KM = ${f(KM)}, TIEF = ${f(TIEF)}, BODEN = ${f(BODEN)};
float hoch( float z ) {
${STUETZEN.slice(1).map(([b, yb], i) => { const [a, ya] = STUETZEN[i], letzte = i === STUETZEN.length - 2; return `  ${letzte ? "" : `if ( z <= ${f(b)} ) `}return ${f(ya)} + ( z - ( ${f(a)} ) ) * ( ${f((yb - ya) / (b - a))} );`; }).join("\n")}
}
float tiefeBei( float y ) {
${STUETZEN.slice(1).map(([b, yb], i) => { const [a, ya] = STUETZEN[i], letzte = i === STUETZEN.length - 2; return `  ${letzte ? "" : `if ( y >= ${f(yb)} ) `}return ${f(a)} + ( y - ( ${f(ya)} ) ) * ( ${f((b - a) / (yb - ya))} );`; }).join("\n")}
}
`;

// ---------- Bruchlinie: dieselbe Rechnung wie im Relief-Shader, damit Rauch und Schilder am richtigen Ort sitzen ----------
const ecke = (x: number, y: number) => { let n = Math.imul(Math.imul(x, 1597334673) ^ Math.imul(y, 3812015801), 1597334673); n ^= n >>> 15; return (Math.imul(n, 2246822519) >>> 8) / 16777216; };
function ra2(x: number, y: number) {
  const i = Math.floor(x), j = Math.floor(y), s = (a: number) => a * a * (3 - 2 * a), f = s(x - i), g = s(y - j), m = (a: number, b: number, k: number) => a + (b - a) * k;
  return m(m(ecke(i, j), ecke(i + 1, j), f), m(ecke(i, j + 1), ecke(i + 1, j + 1), f), g);
}
const stufe = (b: number, x: number) => { const k = Math.max(0, Math.min(1, x / b)); return k * k * (3 - 2 * k); };
/** Seitlicher Versatz (km) der Bruchlinie in der Tiefe z (km hinter der Schnittfläche) */
export function naht(z: number): number {
  let s = 0, a = .5, x = z / 105, y = 3.7; for (let i = 0; i < 5; i++) { s += a * ra2(x, y); [x, y] = [1.6 * x - 1.2 * y, 1.2 * x + 1.6 * y]; a *= .5; }
  return stufe(620, z) * (330 * (Math.sin(z / 610 + 5.2) + .75) + 120 * Math.sin(z / 236 + 1.1)) + Math.min(1, z / 90) * (s - .5) * 190;
}
