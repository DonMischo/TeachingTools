/**
 * Spiel »Wo bin ich?«: Ein Diagramm ohne Namen, ein Globus. Drei Fragen an das Diagramm grenzen die Erde ein,
 * dann wird getippt. Punkte gibt es auch, wenn der Ort falsch, das Klima dort aber dasselbe ist.
 */
import { halbkugel, hauptklima, spanne, type Haupt } from "./diagramm";
import { haupt, typName, feld, mitte, B, H, type Raster } from "./raster";
import { STATIONEN, type Station } from "./stationen";

export type FrageId = "halbkugel" | "klima" | "meer";
export type Antwort = { id: string; text: string };
export type Frage = { id: FrageId; text: string; hilfe: string; antworten: Antwort[] };
export const FRAGEN: Frage[] = [
  { id: "halbkugel", text: "Auf welcher Halbkugel liegt der Ort?", hilfe: "Schau, wann es am wärmsten ist: Juli heißt Norden, Januar heißt Süden.",
    antworten: [{ id: "nord", text: "Nordhalbkugel" }, { id: "sued", text: "Südhalbkugel" }, { id: "aequator", text: "Nicht zu erkennen, nahe am Äquator" }] },
  { id: "klima", text: "Welches Klima passt?", hilfe: "Erst die Temperatur ansehen, dann vergleichen, ob die Säulen über oder unter der roten Linie liegen.",
    antworten: [{ id: "A", text: "tropisch: jeder Monat ab 18 °C, viel Regen" }, { id: "B", text: "trocken: weniger Regen, als verdunsten kann" }, { id: "C", text: "gemäßigt: milder Winter, kein Monat unter 0 °C" }, { id: "D", text: "kaltgemäßigt: warmer Sommer, Winter unter 0 °C" }, { id: "E", text: "polar: kein Monat über 10 °C" }] },
  { id: "meer", text: "Wie nah ist das Meer?", hilfe: "Das Meer gleicht aus. Große Unterschiede zwischen Sommer und Winter heißen: weit weg.",
    antworten: [{ id: "nah", text: "nah: Sommer und Winter liegen dicht beieinander" }, { id: "fern", text: "weit im Land: große Unterschiede" }, { id: "offen", text: "Hier verrät das Diagramm es nicht" }] },
];
/** Spanne, die in dieser Breite für ein Leben am Meer oder tief im Land spricht. In den Tropen verrät sie nichts. */
export function meerNaehe(s: Station): "nah" | "fern" | "offen" {
  const sp = spanne(s);
  if (Math.abs(s.breite) < 25) return "offen";
  return sp < 14 ? "nah" : sp > 24 ? "fern" : "offen";
}
export const richtig = (s: Station, f: FrageId): string => (f === "halbkugel" ? halbkugel(s) : f === "klima" ? hauptklima(s) : meerNaehe(s));

/** Welche Felder nach den richtig beantworteten Fragen noch in Frage kommen (1) */
export function maske(r: Raster, s: Station, beantwortet: readonly FrageId[]): Uint8Array {
  const m = new Uint8Array(B * H), hk = halbkugel(s), kl = hauptklima(s) as Haupt, nah = meerNaehe(s);
  for (let i = 0; i < m.length; i++) {
    if (!r.typ[i]) continue;
    const { breite } = mitte(i);
    if (beantwortet.includes("halbkugel") && !(hk === "nord" ? breite > 0 : hk === "sued" ? breite < 0 : Math.abs(breite) < 24)) continue;
    if (beantwortet.includes("klima") && haupt(r.typ[i]) !== kl) continue;
    if (beantwortet.includes("meer") && (nah === "nah" ? r.meer[i] > 400 : nah === "fern" ? r.meer[i] < 250 : false)) continue;
    m[i] = 1;
  }
  // Der gesuchte Ort selbst bleibt immer offen, auch wenn das grobe Gitter dort Meer oder ein Nachbarklima zeigt.
  const o = feld(s.breite, s.laenge), y = Math.floor(o / B), x = o % B;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const yy = y + dy; if (yy >= 0 && yy < H) m[yy * B + ((x + dx + B) % B)] = 1; }
  return m;
}

export function entfernung(a: { breite: number; laenge: number }, b: { breite: number; laenge: number }): number {
  const r = Math.PI / 180, dB = (b.breite - a.breite) * r, dL = (b.laenge - a.laenge) * r;
  const h = Math.sin(dB / 2) ** 2 + Math.cos(a.breite * r) * Math.cos(b.breite * r) * Math.sin(dL / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}
export type Wertung = { km: number; klima: "gleich" | "aehnlich" | "anders" | "meer"; punkteKlima: number; punkteOrt: number; punkteFragen: number; gesamt: number; typDort: string | null };
export const JE_FRAGE = 10;
/** Höchstens 100: 30 für die Fragen, 40 für das passende Klima, 30 für die Nähe. */
export function werte(s: Station, tipp: { breite: number; laenge: number }, r: Raster, richtige: number): Wertung {
  const km = entfernung(s, tipp), n = r.typ[feld(tipp.breite, tipp.laenge)], hier = r.typ[feld(s.breite, s.laenge)];
  const klima = !n && km > 60 ? "meer" : km <= 60 || typName(n) === typName(hier) ? "gleich" : haupt(n) === hauptklima(s) ? "aehnlich" : "anders";
  const punkteKlima = klima === "gleich" ? 40 : klima === "aehnlich" ? 25 : 0;
  const punkteOrt = Math.round(30 * Math.exp(-Math.max(0, km - 150) / 2500));
  const punkteFragen = richtige * JE_FRAGE;
  return { km, klima, punkteKlima, punkteOrt, punkteFragen, gesamt: punkteKlima + punkteOrt + punkteFragen, typDort: typName(n) };
}
export const RUNDEN = 5;
/** Fünf verschiedene Orte, von leicht nach schwer; `zufall` liefert Zahlen aus [0, 1) */
export function ziehe(zufall: () => number, anzahl = RUNDEN): Station[] {
  const misch = (a: Station[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(zufall() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const stufe = (n: number) => misch(STATIONEN.filter(s => s.stufe === n && s.id !== "erfurt"));
  const [a, b, c] = [stufe(1), stufe(2), stufe(3)];
  return [...a.slice(0, 2), ...b.slice(0, 2), ...c].slice(0, anzahl);
}
/** Warum passt das? Ein Satz je Frage, für die Auflösung */
export function begruendung(s: Station, f: FrageId): string {
  if (f === "halbkugel") {
    const h = halbkugel(s);
    return h === "aequator" ? `Zwischen wärmstem und kältestem Monat liegen nur ${spanne(s).toFixed(1).replace(".", ",")} °C: keine Jahreszeiten, also nahe am Äquator.`
      : h === "nord" ? "Am wärmsten ist es um den Juli: Nordhalbkugel." : "Am wärmsten ist es um den Januar: Südhalbkugel.";
  }
  if (f === "meer") {
    const n = meerNaehe(s), sp = Math.round(spanne(s));
    return n === "nah" ? `Nur ${sp} °C Unterschied übers Jahr: Das Meer gleicht aus.` : n === "fern" ? `${sp} °C Unterschied übers Jahr: weit weg vom Meer oder im Windschatten eines großen Kontinents.` : "In den Tropen und bei mittleren Unterschieden verrät die Temperatur das nicht.";
  }
  const max = Math.max(...s.t), min = Math.min(...s.t), z = (x: number) => x.toFixed(1).replace(".", ",").replace("-", "−");
  return { A: `Selbst der kühlste Monat hat ${z(min)} °C, und es regnet reichlich.`, B: "Fast das ganze Jahr liegen die Säulen unter der roten Linie: Es verdunstet mehr, als fällt.",
    C: `Der kälteste Monat bleibt mit ${z(min)} °C über null, Regen fällt genug.`, D: `Der Sommer erreicht ${z(max)} °C, der Winter fällt auf ${z(min)} °C.`, E: `Der wärmste Monat hat nur ${z(max)} °C.` }[hauptklima(s)];
}
