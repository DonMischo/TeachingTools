/**
 * Knall-Duell: Fragensätze im Editor — leerer Satz, Prüfung (wie auf dem
 * Server, api/knallduell_fragen.py, damit der Editor vor dem Speichern sagt,
 * was fehlt) und Dateiname für den Export.
 */
import type { Frage, Fragensatz } from "./typen";

export const MAX_ANTWORTEN = 4;

export function neueFrage(): Frage {
  return { frage: "", antworten: ["", ""], richtig: 0 };
}

export function neuerSatz(): Fragensatz {
  return { titel: "Neuer Fragensatz", fragen: [neueFrage()] };
}

export function richtigeListe(f: Frage): number[] {
  return Array.isArray(f.richtig) ? f.richtig : [f.richtig];
}

/** Richtig an/aus für eine Antwort; mindestens eine bleibt richtig. */
export function umschalten(f: Frage, i: number): Frage {
  const alt = richtigeListe(f);
  const neu = alt.includes(i) ? alt.filter(x => x !== i) : [...alt, i].sort((a, b) => a - b);
  if (!neu.length) return f;
  return { ...f, richtig: neu.length === 1 ? neu[0] : neu };
}

/** Antwort entfernen und die Indizes in `richtig` nachziehen. */
export function antwortWeg(f: Frage, i: number): Frage {
  if (f.antworten.length <= 2) return f;
  const antworten = f.antworten.filter((_, j) => j !== i);
  let richtig = richtigeListe(f).filter(x => x !== i).map(x => (x > i ? x - 1 : x));
  if (!richtig.length) richtig = [0];
  return { ...f, antworten, richtig: richtig.length === 1 ? richtig[0] : richtig };
}

/** Fehler je Frage (Index → Text) und für den Satz; leer = speicherbar. */
export function pruefe(s: Fragensatz): { satz: string | null; fragen: Record<number, string> } {
  const fragen: Record<number, string> = {};
  s.fragen.forEach((f, i) => {
    if (!f.frage.trim()) fragen[i] = "Fragetext fehlt";
    else if (f.antworten.length < 2 || f.antworten.length > MAX_ANTWORTEN) fragen[i] = "2 bis 4 Antworten";
    else if (f.antworten.some(a => !a.trim())) fragen[i] = "Leere Antwort";
    else if (richtigeListe(f).some(r => r < 0 || r >= f.antworten.length)) fragen[i] = "Richtige Antwort fehlt";
  });
  const satz = !s.titel.trim() ? "Titel fehlt" : !s.fragen.length ? "Mindestens eine Frage" : null;
  return { satz, fragen };
}

/** Eingebaute Beispiele: zum Ausprobieren, ohne erst Fragen zu schreiben. */
function einmaleins(): Fragensatz {
  const fragen: Frage[] = [];
  for (let a = 3; a <= 9; a++) {
    for (const b of [4, 6, 7, 8]) {
      const r = a * b;
      const falsch = [r + a, r - b, r + 10].filter(x => x !== r && x > 0);
      const antworten = [r, ...falsch].slice(0, 4).map(String);
      // Richtige Antwort nicht immer vorn (das Spiel mischt ohnehin noch einmal)
      const pos = (a + b) % antworten.length;
      [antworten[0], antworten[pos]] = [antworten[pos], antworten[0]];
      fragen.push({ frage: `${a} · ${b} = ?`, antworten, richtig: pos });
    }
  }
  return { titel: "Kleines Einmaleins", info: "Eingebautes Beispiel, Klasse 3–5", fragen };
}

export const EINGEBAUT: { id: string; satz: Fragensatz }[] = [
  { id: "einmaleins", satz: einmaleins() },
  {
    id: "europa", satz: {
      titel: "Hauptstädte Europas", info: "Eingebautes Beispiel, Geografie", fragen: [
        { frage: "Hauptstadt von Frankreich?", antworten: ["Paris", "Lyon", "Marseille", "Nizza"], richtig: 0 },
        { frage: "Hauptstadt von Italien?", antworten: ["Mailand", "Rom", "Neapel", "Turin"], richtig: 1 },
        { frage: "Hauptstadt von Spanien?", antworten: ["Barcelona", "Sevilla", "Madrid", "Valencia"], richtig: 2 },
        { frage: "Hauptstadt von Polen?", antworten: ["Krakau", "Danzig", "Breslau", "Warschau"], richtig: 3 },
        { frage: "Hauptstadt von Österreich?", antworten: ["Wien", "Graz", "Salzburg", "Linz"], richtig: 0 },
        { frage: "Hauptstadt der Niederlande?", antworten: ["Rotterdam", "Amsterdam", "Den Haag", "Utrecht"], richtig: 1 },
        { frage: "Hauptstadt von Tschechien?", antworten: ["Brünn", "Pilsen", "Prag", "Ostrau"], richtig: 2 },
        { frage: "Hauptstadt von Dänemark?", antworten: ["Aarhus", "Odense", "Aalborg", "Kopenhagen"], richtig: 3 },
        { frage: "Hauptstadt von Portugal?", antworten: ["Lissabon", "Porto", "Faro", "Braga"], richtig: 0 },
        { frage: "Hauptstadt von Ungarn?", antworten: ["Debrecen", "Budapest", "Szeged", "Pécs"], richtig: 1 },
        { frage: "Hauptstadt von Schweden?", antworten: ["Göteborg", "Malmö", "Stockholm", "Uppsala"], richtig: 2 },
        { frage: "Hauptstadt von Griechenland?", antworten: ["Thessaloniki", "Patras", "Heraklion", "Athen"], richtig: 3 },
        { frage: "Die Hauptstadt der Schweiz ist Bern.", antworten: ["wahr", "falsch"], richtig: 0 },
        { frage: "Die Hauptstadt von Norwegen ist Bergen.", antworten: ["wahr", "falsch"], richtig: 1 },
      ],
    },
  },
];

export function dateiname(s: Fragensatz): string {
  return `${s.titel.replace(/[^\p{L}\p{N} _-]/gu, "").trim() || "fragen"}.knallduell.json`;
}

/** Für den Export: nur bekannte Felder, `info` nur wenn gesetzt. */
export function zumExport(s: Fragensatz): Fragensatz {
  return {
    titel: s.titel,
    ...(s.info ? { info: s.info } : {}),
    fragen: s.fragen.map(f => ({ frage: f.frage, antworten: f.antworten, richtig: f.richtig })),
  };
}
