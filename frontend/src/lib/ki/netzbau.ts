/**
 * Ein Netz beliebiger Größe — bauen, fragen, trainieren.
 *
 * `netz2.ts` ist das kleinste tiefe Netz mit fester Form. Hier legen die
 * Lernenden selbst fest, wie viele Schichten und Neuronen es gibt. Gerechnet
 * wird überall gleich, nur mit mehr Zahlen:
 *
 *   1. **Vorwärts** (`vorwaerts`): Jedes verdeckte Neuron zählt gewichtet
 *      zusammen, was die Schicht davor meldet, und drückt die Summe mit der
 *      Sigmoid auf 0 bis 1. Die letzte Schicht macht mit der Softmax daraus
 *      Anteile, die zusammen 100 % ergeben.
 *   2. **Rückwärts** (`rueckwaerts`): Der Fehler wird von hinten nach vorn
 *      verteilt. `schuld[s][j]` ist der Anteil von Neuron j in Schicht s.
 *   3. **Nachstellen** (`schritt`): jedes Gewicht ein Stück gegen seinen
 *      Anteil am Fehler.
 *
 * Alles ist rein: Kein Aufruf verändert ein Netz, jeder gibt ein neues zurück.
 * Die Zeitlupe und das schnelle Training benutzen dieselben Funktionen — was
 * man langsam sieht, ist also genau das, was schnell passiert.
 */
import { rng } from "@/lib/bausteine/rng";

/** Ein Beispiel: die Eingangszahlen und die Nummer der richtigen Antwort. */
export type Fall = { ein: readonly number[]; ziel: number };

/**
 * `form` zählt die Knoten je Schicht, vom Eingang bis zur Antwort. `w[s]` führt
 * von Schicht s nach s + 1, zeilenweise je Zielneuron: Gewicht von `von` nach
 * `nach` steht an `nach * form[s] + von`.
 */
export type Netz = { form: number[]; w: Float64Array[]; b: Float64Array[] };

/** Was in jeder Schicht herauskommt; `werte[0]` ist der Eingang. */
export type Durchlauf = { werte: Float64Array[]; antwort: number };

/** Ableitungen in derselben Form wie das Netz. */
export type Gradient = { w: Float64Array[]; b: Float64Array[]; schuld: Float64Array[] };

const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));

/**
 * Zufällige Startgewichte. Je mehr Eingänge ein Neuron hat, desto kleiner
 * fallen sie aus — bei Bildern besonders klein, damit nach dem Üben das
 * Gelernte zu sehen ist und nicht der Würfel vom Anfang.
 */
export function baue(form: readonly number[], seed: number): Netz {
  const wuerfel = rng(seed);
  const w: Float64Array[] = [];
  const b: Float64Array[] = [];
  for (let s = 0; s + 1 < form.length; s++) {
    const spanne = Math.min(3 / Math.sqrt(form[s]), 10 / form[s]);
    w.push(Float64Array.from({ length: form[s] * form[s + 1] }, () => (wuerfel() * 2 - 1) * spanne));
    b.push(new Float64Array(form[s + 1]));
  }
  return { form: [...form], w, b };
}

/** Wie viele Zahlen das Training einstellen kann. */
export const stellschrauben = (n: Netz) =>
  n.w.reduce((z, x) => z + x.length, 0) + n.b.reduce((z, x) => z + x.length, 0);

export function vorwaerts(n: Netz, ein: ArrayLike<number>): Durchlauf {
  const werte: Float64Array[] = [Float64Array.from(ein)];
  const letzte = n.w.length - 1;
  for (let s = 0; s <= letzte; s++) {
    const von = n.form[s];
    const nach = n.form[s + 1];
    const a = werte[s];
    const aus = new Float64Array(nach);
    for (let j = 0; j < nach; j++) {
      let z = n.b[s][j];
      for (let i = 0; i < von; i++) z += n.w[s][j * von + i] * a[i];
      aus[j] = z;
    }
    if (s < letzte) {
      for (let j = 0; j < nach; j++) aus[j] = sigmoid(aus[j]);
    } else {
      // Softmax; das Maximum vorher abziehen, sonst läuft exp() über.
      const max = Math.max(...aus);
      let summe = 0;
      for (let j = 0; j < nach; j++) { aus[j] = Math.exp(aus[j] - max); summe += aus[j]; }
      for (let j = 0; j < nach; j++) aus[j] /= summe;
    }
    werte.push(aus);
  }
  const raus = werte[werte.length - 1];
  let antwort = 0;
  for (let j = 1; j < raus.length; j++) if (raus[j] > raus[antwort]) antwort = j;
  return { werte, antwort };
}

/**
 * Das Netz an jeder Stelle eines Feldes von −1 bis 1 fragen (nur bei zwei
 * Eingängen). `[s][j]` ist das Bild von Neuron j in Schicht s + 1, zeilenweise
 * von oben links — so sieht man, wo welches Neuron anspringt.
 */
export function landkarte(n: Netz, kante: number): Float64Array[][] {
  const bilder = n.form.slice(1).map(k => Array.from({ length: k }, () => new Float64Array(kante * kante)));
  for (let y = 0; y < kante; y++) {
    for (let x = 0; x < kante; x++) {
      const { werte } = vorwaerts(n, [((x + 0.5) / kante) * 2 - 1, 1 - ((y + 0.5) / kante) * 2]);
      bilder.forEach((schicht, s) => schicht.forEach((b, j) => { b[y * kante + x] = werte[s + 1][j]; }));
    }
  }
  return bilder;
}

/** Der Fehler eines Beispiels (Kreuzentropie): 0, wenn das Netz der richtigen Antwort 100 % gibt. */
export const fehlerVon = (d: Durchlauf, ziel: number) =>
  -Math.log(Math.max(1e-12, d.werte[d.werte.length - 1][ziel]));

/** Den Fehler eines Beispiels rückwärts durch das Netz verteilen. */
export function rueckwaerts(n: Netz, d: Durchlauf, ziel: number): Gradient {
  const letzte = n.w.length - 1;
  const schuld: Float64Array[] = new Array(letzte + 1);
  // Hinten ist es einfach: gesagt minus richtig.
  schuld[letzte] = d.werte[letzte + 1].map((p, j) => p - (j === ziel ? 1 : 0));
  for (let s = letzte - 1; s >= 0; s--) {
    const breit = n.form[s + 1];
    const danach = n.form[s + 2];
    schuld[s] = new Float64Array(breit);
    for (let j = 0; j < breit; j++) {
      let x = 0;
      for (let k = 0; k < danach; k++) x += n.w[s + 1][k * breit + j] * schuld[s + 1][k];
      const a = d.werte[s + 1][j];
      schuld[s][j] = x * a * (1 - a);
    }
  }
  const w = n.w.map((m, s) => {
    const von = n.form[s];
    const ein = d.werte[s];
    const g = new Float64Array(m.length);
    for (let j = 0; j < schuld[s].length; j++) {
      const x = schuld[s][j];
      // Leere Kästchen tragen nichts bei — das spart beim Malen fast alles.
      for (let i = 0; i < von; i++) if (ein[i] !== 0) g[j * von + i] = x * ein[i];
    }
    return g;
  });
  return { w, b: schuld.map(x => x.slice()), schuld };
}

/** Der Gradient über mehrere Beispiele: der Durchschnitt der einzelnen. */
export function gradient(n: Netz, faelle: readonly Fall[]): Gradient {
  const g: Gradient = {
    w: n.w.map(x => new Float64Array(x.length)),
    b: n.b.map(x => new Float64Array(x.length)),
    schuld: n.b.map(x => new Float64Array(x.length)),
  };
  for (const f of faelle) {
    const e = rueckwaerts(n, vorwaerts(n, f.ein), f.ziel);
    for (const teil of ["w", "b", "schuld"] as const) {
      g[teil].forEach((x, s) => { for (let i = 0; i < x.length; i++) x[i] += e[teil][s][i] / faelle.length; });
    }
  }
  return g;
}

/** Ein Schritt bergab. `rate` ist die Lernrate: wie weit auf einmal. */
export function schritt(n: Netz, g: Gradient, rate: number): Netz {
  return {
    form: n.form,
    w: n.w.map((m, s) => m.map((x, i) => x - rate * g.w[s][i])),
    b: n.b.map((m, s) => m.map((x, i) => x - rate * g.b[s][i])),
  };
}

/** So viele Beispiele sieht das Netz, bevor es einmal nachstellt. */
export const PORTION = 8;

/**
 * Ein Durchgang: alle Übungsbeispiele einmal, in gewürfelter Reihenfolge und
 * kleinen Portionen. `wurf` legt die Reihenfolge fest — so hängt der ganze
 * Verlauf nur an Startwert, Daten und Lernrate.
 */
export function durchgang(n: Netz, faelle: readonly Fall[], rate: number, wurf: number): Netz {
  const wuerfel = rng(wurf * 7919 + 13);
  const folge = [...faelle];
  for (let i = folge.length - 1; i > 0; i--) {
    const j = Math.floor(wuerfel() * (i + 1));
    [folge[i], folge[j]] = [folge[j], folge[i]];
  }
  let netz = n;
  for (let i = 0; i < folge.length; i += PORTION) {
    netz = schritt(netz, gradient(netz, folge.slice(i, i + PORTION)), rate);
  }
  return netz;
}

export type Messung = { fehler: number; richtig: number; von: number };

/** Nur fragen, nichts nachstellen: mittlerer Fehler und Treffer. */
export function miss(n: Netz, faelle: readonly Fall[]): Messung {
  let fehler = 0;
  let richtig = 0;
  for (const f of faelle) {
    const d = vorwaerts(n, f.ein);
    fehler += fehlerVon(d, f.ziel);
    if (d.antwort === f.ziel) richtig++;
  }
  return { fehler: faelle.length ? fehler / faelle.length : 0, richtig, von: faelle.length };
}

export const quote = (m: Messung) => (m.von ? m.richtig / m.von : 0);
