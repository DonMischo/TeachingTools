/**
 * Fälle prüfen: Eingaben ändern und mit der Musterlösung im Ergebnis
 * vergleichen. So geht kein getipptes Ergebnis durch, und jede richtig
 * rechnende Formel gilt.
 */
import type { Adresse } from "./adresse";
import { istFormel, lese, verweise, zerlege } from "./formel";
import { graph } from "./graph";
import { berechne, gleich, istFehler, zeige, type Blatt, type FehlerArt, type Format, type Wert } from "./rechnen";

export type Ziel = { adresse: Adresse; titel: string; auftrag: string; loesung: string; tipp: string };
export type Fall = {
  id: string; titel: string; icon: string; geschichte: string;
  spalten: number; zeilen: number;
  start: Blatt;                                            // Beschriftungen und Eingabewerte, keine Zielzellen
  eingaben: readonly { adresse: Adresse; probe: string }[]; // Zellen, die sich ändern dürfen; probe = anderer Wert
  proben: readonly Blatt[];                                // zusätzliche Änderungen, mehrere Eingaben auf einmal ("" = leeren)
  ziele: readonly Ziel[];
  format: Readonly<Record<Adresse, Format>>;
};
export type Befund =
  | { art: "richtig" }
  | { art: "leer" }
  | { art: "getippt" }
  | { art: "fehler"; fehler: FehlerArt }
  | { art: "falsch" }
  | { art: "starr"; aenderung: Blatt; vorher: Wert | undefined; bekommen: Wert | undefined; erwartet: Wert | undefined }
  | { art: "folge"; von: Adresse };

/** Das Blatt mit den Eingaben des Falls samt Änderung; was Lernende dort verstellt haben, zählt nicht. */
function pruefblatt(fall: Fall, blatt: Blatt, aenderung: Blatt): Blatt {
  const neu: Record<Adresse, string> = { ...blatt };
  for (const e of fall.eingaben) delete neu[e.adresse];
  Object.assign(neu, fall.start, aenderung);
  for (const [a, inhalt] of Object.entries(aenderung)) if (inhalt === "") delete neu[a];
  return neu;
}

/** Eine fest getippte Zahl, auch als »=14*1,2«. Unlesbares zählt nicht dazu, das ist ein Fehler. */
function istGetippt(inhalt: string): boolean {
  if (!istFormel(inhalt)) return true;
  const teile = zerlege(inhalt);
  if (!teile || !lese(teile).ok) return false;
  return !verweise(inhalt).length && !teile.some((t) => t.art === "kaputt");
}

/** Liest `von` direkt oder über Umwege aus `quelle`? */
function liestAus(blatt: Blatt, von: Adresse, quelle: Adresse): boolean {
  const g = graph(blatt);
  const gesehen = new Set([von]);
  for (const a of gesehen) for (const q of g[a] ?? []) gesehen.add(q);
  return gesehen.has(quelle);
}

export function pruefe(fall: Fall, blatt: Blatt): Record<Adresse, Befund> {
  const aenderungen: Blatt[] = [{}, ...fall.eingaben.map((e) => ({ [e.adresse]: e.probe })), ...fall.proben];
  const loesungen: Blatt = Object.fromEntries(fall.ziele.map((z) => [z.adresse, z.loesung]));
  const soll = aenderungen.map((ae) => berechne({ ...pruefblatt(fall, {}, ae), ...loesungen }));
  const ist = aenderungen.map((ae) => berechne(pruefblatt(fall, blatt, ae)));

  const befunde: Record<Adresse, Befund> = {};
  for (const { adresse: a } of fall.ziele) {
    const inhalt = blatt[a] ?? "";
    const abweichung = aenderungen.findIndex((_, i) => !gleich(ist[i][a], soll[i][a]));
    const start = ist[0][a];
    if (!inhalt) befunde[a] = { art: "leer" };
    else if (istGetippt(inhalt)) befunde[a] = { art: "getippt" };
    else if (istFehler(start) && (start.fehler === "#KREIS!" || abweichung >= 0)) {
      befunde[a] = { art: "fehler", fehler: start.fehler };
    } else if (abweichung < 0) befunde[a] = { art: "richtig" };
    else if (abweichung === 0) befunde[a] = { art: "falsch" };
    else {
      befunde[a] = {
        art: "starr", aenderung: aenderungen[abweichung],
        vorher: start, bekommen: ist[abweichung][a], erwartet: soll[abweichung][a],
      };
    }
  }

  // Gegenprobe: Liegt es nur an einer anderen Zielzelle, aus der diese liest?
  for (const { adresse: a } of fall.ziele) {
    const { art } = befunde[a];
    if (art === "richtig" || art === "leer" || art === "getippt") continue;
    const start = ist[0][a];
    if (istFehler(start) && start.fehler === "#KREIS!") continue;
    const andere = fall.ziele.filter((z) => z.adresse !== a);
    const ersatz: Blatt = { ...blatt, ...Object.fromEntries(andere.map((z) => [z.adresse, z.loesung])) };
    if (!aenderungen.every((ae, i) => gleich(berechne(pruefblatt(fall, ersatz, ae))[a], soll[i][a]))) continue;
    const eigenes = pruefblatt(fall, blatt, {});
    const schuld = andere.find((z) => befunde[z.adresse].art !== "richtig" && liestAus(eigenes, a, z.adresse));
    if (schuld) befunde[a] = { art: "folge", von: schuld.adresse };
  }
  return befunde;
}

export function geschafft(befunde: Record<Adresse, Befund>): boolean {
  return Object.values(befunde).every((b) => b.art === "richtig");
}

export function gesperrt(fall: Fall): ReadonlySet<Adresse> {
  const eingaben = new Set(fall.eingaben.map((e) => e.adresse));
  return new Set(Object.keys(fall.start).filter((a) => !eingaben.has(a)));
}

const FEHLERSATZ: Record<FehlerArt, (a: Adresse) => string> = {
  "#KREIS!": (a) => `${a} rechnet im Kreis: Die Formel braucht ihr eigenes Ergebnis.`,
  "#WERT!": (a) => `${a} rechnet mit einer Zelle, in der Text steht.`,
  "#DIV/0!": (a) => `${a} teilt durch 0 oder durch eine leere Zelle.`,
  "#BEZUG!": () => "Beim Kopieren ist ein Bezug aus dem Blatt gerutscht.",
  "#FEHLER!": (a) => `Die Formel in ${a} ist noch nicht vollständig.`,
};

/** »B4 von 4,75 auf 2,25« bzw. »B2 auf 1 und B4 auf 4«. */
function beschreibe(fall: Fall, aenderung: Blatt): string {
  const wert = (a: Adresse, inhalt: string | undefined) => {
    if (!inhalt) return "leer";
    return zeige(berechne({ [a]: inhalt })[a], fall.format[a]);
  };
  const liste = Object.entries(aenderung);
  if (liste.length === 1) {
    const [[a, neu]] = liste;
    return `${a} von ${wert(a, fall.start[a])} auf ${wert(a, neu)}`;
  }
  const teile = liste.map(([a, neu]) => `${a} auf ${wert(a, neu)}`);
  return `${teile.slice(0, -1).join(", ")} und ${teile[teile.length - 1]}`;
}

export function erklaere(fall: Fall, ziel: Ziel, befund: Befund): string {
  const a = ziel.adresse;
  switch (befund.art) {
    case "richtig":
      return `${a} stimmt, auch mit anderen Zahlen.`;
    case "leer":
      return `In ${a} steht noch nichts.`;
    case "getippt":
      return `In ${a} steht eine fest getippte Zahl. Ändert sich oben etwas, bleibt sie stehen. Bau eine Formel, die aus den Zellen liest.`;
    case "fehler":
      return FEHLERSATZ[befund.fehler](a);
    case "falsch":
      return `Schon mit den Zahlen im Blatt kommt in ${a} etwas anderes heraus, als es sollte. ${ziel.tipp}`;
    case "folge":
      return `Die Formel in ${a} stimmt. Sie rechnet aber mit ${befund.von}, und dort stimmt noch etwas nicht.`;
    case "starr": {
      const zahl = (w: Wert | undefined) => zeige(w, fall.format[a]);
      const geaendert = `Ich habe ${beschreibe(fall, befund.aenderung)} geändert`;
      return gleich(befund.bekommen, befund.vorher)
        ? `${geaendert}, aber ${a} blieb bei ${zahl(befund.vorher)} stehen. Richtig wäre ${zahl(befund.erwartet)}.`
        : `${geaendert}. In ${a} steht jetzt ${zahl(befund.bekommen)}, richtig wäre ${zahl(befund.erwartet)}.`;
    }
  }
}
