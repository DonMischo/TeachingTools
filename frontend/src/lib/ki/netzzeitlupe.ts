/**
 * Die Zeitlupe: ein einziges Beispiel, ein einziger Lernschritt.
 *
 * Vorwärts durch jede Schicht, Vergleich, rückwärts durch jede Schicht,
 * Nachstellen. Gerechnet wird mit denselben Funktionen wie im schnellen
 * Training; hier wird nur an jeder Stelle angehalten.
 */
import { fehlerVon, rueckwaerts, schritt, vorwaerts, type Durchlauf, type Fall, type Gradient, type Netz } from "./netzbau";

export type Zeitlupe = {
  fall: Fall;
  vorher: Netz;
  nachher: Netz;
  hin: Durchlauf;
  grad: Gradient;
  danach: Durchlauf;
  rate: number;
};

export type Phase =
  | { art: "eingang" }
  | { art: "vor"; schicht: number }
  | { art: "vergleich" }
  | { art: "zurueck"; schicht: number }
  | { art: "nachstellen" };

export function zeitlupe(n: Netz, fall: Fall, rate: number): Zeitlupe {
  const hin = vorwaerts(n, fall.ein);
  const grad = rueckwaerts(n, hin, fall.ziel);
  const nachher = schritt(n, grad, rate);
  return { fall, vorher: n, nachher, hin, grad, danach: vorwaerts(nachher, fall.ein), rate };
}

export function phasen(n: Netz): Phase[] {
  const s = n.w.map((_, i) => i);
  return [
    { art: "eingang" },
    ...s.map(schicht => ({ art: "vor" as const, schicht })),
    { art: "vergleich" },
    ...[...s].reverse().map(schicht => ({ art: "zurueck" as const, schicht })),
    { art: "nachstellen" },
  ];
}

/** Was in dieser Phase schon leuchtet: Schichten, die noch nicht dran waren, bleiben dunkel. */
export function sichtbar(z: Zeitlupe, p: Phase): Durchlauf {
  if (p.art === "nachstellen") return z.danach;
  if (p.art === "vergleich" || p.art === "zurueck") return z.hin;
  const bis = p.art === "eingang" ? 0 : p.schicht + 1;
  return { ...z.hin, werte: z.hin.werte.map((w, s) => (s <= bis ? w : new Float64Array(w.length))) };
}

/** Das Beispiel, bei dem das Netz gerade am weitesten danebenliegt. */
export function schwerstes(n: Netz, faelle: readonly Fall[]): number {
  let bestes = 0;
  let max = -1;
  faelle.forEach((f, i) => {
    const e = fehlerVon(vorwaerts(n, f.ein), f.ziel);
    if (e > max) { max = e; bestes = i; }
  });
  return bestes;
}

const pz = (x: number) => `${Math.round(x * 100)} %`;
const komma = (x: number) => x.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const groesstes = (a: Float64Array, wert = (x: number) => x) => a.reduce((b, x, i) => (wert(x) > wert(a[b]) ? i : b), 0);

/** Überschrift und Satz zu einer Phase, mit den echten Zahlen. */
export function erklaere(z: Zeitlupe, p: Phase, namen: readonly string[], bild: boolean): { titel: string; text: string } {
  const L = z.vorher.w.length;
  const vorn = z.hin.werte[L];
  const ziel = z.fall.ziel;
  switch (p.art) {
    case "eingang": return {
      titel: "Eingang",
      text: bild
        ? `Das Bild kommt als 100 Zahlen herein: 1 für ein gemaltes Kästchen, 0 für ein leeres. Dazu steht im Übungsheft, was es ist: »${namen[ziel]}«.`
        : `Der Punkt kommt als zwei Zahlen herein: wie weit rechts und wie weit oben. Dazu steht im Übungsheft die Antwort: »${namen[ziel]}«.`,
    };
    case "vor": {
      if (p.schicht === L - 1) return {
        titel: "Vorwärts zur Antwort",
        text: `Die Antwort hört nur noch auf die Schicht davor. Heraus kommt: ${namen.map((n, i) => `${n} ${pz(vorn[i])}`).join(", ")}.`,
      };
      const a = z.hin.werte[p.schicht + 1];
      const k = groesstes(a);
      return {
        titel: `Vorwärts in Schicht ${p.schicht + 1}`,
        text: `Jedes Neuron zählt zusammen, was bei ihm ankommt, jeden Wert mal sein Gewicht. Am hellsten wird Neuron ${k + 1} mit ${Math.round(a[k] * 100)}.`,
      };
    }
    case "vergleich": return {
      titel: "Vergleichen",
      text: `Richtig wäre »${namen[ziel]}« mit 100 %. Das Netz gibt dafür ${pz(vorn[ziel])}. Daraus wird eine Zahl, der Fehler: ${komma(fehlerVon(z.hin, ziel))}.`,
    };
    case "zurueck": {
      if (p.schicht === L - 1) {
        const falsch = groesstes(z.grad.schuld[L - 1]);
        return {
          titel: "Rückwärts von der Antwort",
          text: `Jetzt läuft der Fehler zurück. Verbindungen, die »${namen[falsch]}« lauter gemacht haben, bekommen Schuld. Verbindungen, die »${namen[ziel]}« leiser gemacht haben, auch.`,
        };
      }
      const k = groesstes(z.grad.schuld[p.schicht], Math.abs);
      return {
        titel: `Rückwärts durch Schicht ${p.schicht + 1}`,
        text: `Jedes Neuron reicht seinen Anteil weiter nach vorn. Den größten Anteil trägt hier Neuron ${k + 1}. Das ist Backpropagation.`,
      };
    }
    case "nachstellen": {
      const alt = vorn[ziel];
      const neu = z.danach.werte[L][ziel];
      const rate = z.rate.toLocaleString("de-DE");
      return {
        titel: "Nachstellen",
        text: neu >= alt
          ? `Jedes Gewicht rückt ein Stück gegen seinen Anteil, so weit, wie die Lernrate ${rate} es erlaubt. Dasselbe Beispiel noch einmal: »${namen[ziel]}« steigt von ${pz(alt)} auf ${pz(neu)}. Beim Training passiert genau das, nur mit vielen Beispielen und viel schneller.`
          : `Jedes Gewicht rückt ein Stück, aber bei Lernrate ${rate} ist das Stück zu groß. Dasselbe Beispiel noch einmal: »${namen[ziel]}« fällt von ${pz(alt)} auf ${pz(neu)}. Der Schritt ging über das Ziel hinaus.`,
      };
    }
  }
}
