/** Weltkarte in Equal-Earth-Projektion, passend zum Landpfad in karte.json (Mittelmeridian 10° Ost, Breite 1000). */
import KARTE from "./karte.json";

const [A1, A2, A3, A4] = [1.340264, -0.081106, 0.000893, 0.003796];
const M = Math.sqrt(3) / 2, K = KARTE.breite / (2 * 2.7066);
function roh(lon: number, lat: number): [number, number] {
  const l0 = lon - 10, l = ((l0 < -180 ? l0 + 360 : l0) * Math.PI) / 180;
  const t = Math.asin(M * Math.sin((lat * Math.PI) / 180)), t2 = t * t, t6 = t2 ** 3;
  return [(2 * Math.sqrt(3) * l * Math.cos(t)) / (3 * (9 * A4 * t2 ** 4 + 7 * A3 * t6 + 3 * A2 * t2 + A1)), t * (A4 * t2 ** 4 + A3 * t6 + A2 * t2 + A1)];
}
const OBEN = roh(10, 80)[1];
export const KARTE_B = KARTE.breite, KARTE_H = KARTE.hoehe, LAND = KARTE.land;
export function punkt(lon: number, lat: number): [number, number] {
  const [x, y] = roh(lon, lat);
  return [Math.round((KARTE_B / 2 + x * K) * 10) / 10, Math.round((OBEN - y) * K * 10) / 10];
}
