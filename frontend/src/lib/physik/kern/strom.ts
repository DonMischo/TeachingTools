/**
 * Der Stromkreis des Baukastens.
 *
 * Die Bauteile sind Teile wie alle anderen — sie hängen an der Wand, haben
 * Masse und fallen herunter, wenn man die Schraube löst. Elektrisch haben sie
 * zwei Anschlüsse, links und rechts, und ein **Kabel ist kein Bauteil**: was
 * es verbindet, ist derselbe Knoten. Mehr braucht es nicht, damit eine
 * Reihenschaltung eine Reihenschaltung ist.
 *
 * Gerechnet wird mit dem Netz aus `netz.ts` — demselben, das die Wärme trägt.
 * Hier steht nur, welches Bauteil welche Zweige stempelt:
 *
 * - Widerstand und Lämpchen: ein Leitwert.
 * - Batterie: eine Quelle, mit Innenwiderstand in Reihe — dann bricht die
 *   Klemmenspannung unter Last ein, und genau das soll man messen können.
 * - Schalter: geschlossen ein Draht (eine Quelle mit null Volt, deren Strom
 *   damit mit herausfällt), offen gar nichts.
 * - Wechselspannungsquelle: eine Batterie, deren Spannung û·sin(2π·f·t) schwingt.
 * - Spule: ihr Draht (Widerstand), die Induktionsspannung von außen und — neu —
 *   ihre Induktivität. Die rechnet das Verfahren von Euler rückwärts als
 *   Leitwert dt/L mit einer Stromquelle für den Strom von eben. Mehrere Spulen
 *   teilen sich eine Matrix aus L und M; ihre Kopplung steckt damit *im* Löser
 *   und hinkt keinen Takt hinterher — so entsteht ein Transformator aus zwei
 *   Spulen, ohne dass es dafür ein Bauteil mit vier Anschlüssen braucht.
 * - Kondensator: Q = C·U, I = dQ/dt. Wie bei der Spule rechnet das θ-Verfahren einen Leitwert
 *   C/(θ·dt) mit einer Stromquelle für die Ladung von eben. Der Zustand ist die *Ladung*, nicht
 *   die Spannung: zieht man beim Plattenkondensator die Platten auseinander, bleibt Q und U steigt.
 * - Motor: Ankerwiderstand und Gegenspannung k·ω in Reihe. Dieselbe Konstante
 *   steht im Moment M = k·I — deshalb *ist* ein Motor, den man dreht, ein
 *   Dynamo, ohne dass dafür ein zweites Bauteil nötig wäre.
 *
 * Vorzeichen, einmal für alles: **U = V(rechts) − V(links)**, und **I fließt
 * positiv von rechts nach links durch das Bauteil**. Ein Widerstand hat dann
 * beides gleichsinnig, und P = U·I ist positiv, solange er aufnimmt; eine
 * Batterie, die liefert, hat P < 0. Wer den abgegebenen Strom anzeigen will,
 * dreht das Zeichen — das tut die Anzeige, nicht die Rechnung.
 */
import { Knotenzaehler, loeseLGS, loeseNetz, type Zweig } from "./netz";
import { induktivitaet } from "./magnetik";
import { feldstaerke, istKondensator, kapazitaet, type KondensatorBild } from "./kondensator";
import type { Aufbau, Teil } from "./modell";
import { istElektrisch, polAn } from "./teile";
import {
  diodenstrom, diodenLeitwert, begrenze, beleuchtungsstaerke, ldrWiderstand, photostrom, LDR_FLAECHE,
} from "./halbleiter";

/** Was ein Bauteil gerade tut. */
export interface Messung {
  /** Spannung über dem Bauteil in Volt: rechts minus links. */
  spannung: number;
  /** Strom in Ampere, positiv von rechts nach links durch das Bauteil. */
  strom: number;
  /** Leistung in Watt: positiv aufgenommen, negativ abgegeben. */
  leistung: number;
}

const LEER: Messung = { spannung: 0, strom: 0, leistung: 0 };

/**
 * Wie stark der neue Zeitpunkt zählt: 1 wäre Euler rückwärts (stabil, aber es verschluckt Energie im Feld),
 * ½ die Trapezregel (energieerhaltend, aber bei winzigen Induktivitäten klingelt sie von Schritt zu Schritt).
 * 0,6 liegt dazwischen: ein Fünftel der Dämpfung von Euler, und das Klingeln klingt ab.
 */
const THETA = 0.6;

/** Der Eingangswiderstand von Oszilloskop und Tastkopf in Ohm. */
export const MESSGERAET_OHM = 1e7;

/** In wie viele Teilschritte ein Takt mit Spulen oder Wechselspannung zerfällt. */
const TEILSCHRITTE = 4;
/** Der Widerstand eines durchgeschlagenen Elkos in Ω. */
const ELKO_DURCH_OHM = 0.5;

/** Der Takt, wenn niemand einen anderen nennt. */
const TAKT_STANDARD = 1 / 60;

/** Was der Stromkreis von außen braucht, wenn Zeit eine Rolle spielt. */
export interface Zeitbezug {
  /** Länge des Schritts in s. */
  dt?: number;
  /** Die Uhr des Versuchs in s — für die Wechselspannung. */
  zeit?: number;
  /** Gegeninduktivität zweier Spulen in H (aus ihrer Lage). */
  gegen?: (a: string, b: string) => number;
}

/** Die Spannung einer Wechselquelle im Augenblick `zeit`. */
export const wechselspannung = (spitze: number, frequenz: number, zeit: number) =>
  spitze * Math.sin(2 * Math.PI * frequenz * zeit);
const wert = (t: Teil, k: string, ersatz: number) => t.werte[k] ?? ersatz;

export class Stromkreis {
  private teile: Teil[];
  /** Knotennummer je `${teilId}.${pol}`. */
  private knoten = new Map<string, number>();
  private anzahlKnoten = 0;
  /** Zusätzliche Knoten zwischen Quelle und Innenwiderstand beziehungsweise Anker. */
  private innen = new Map<string, number>();
  private messungen = new Map<string, Messung>();
  /** Die Spannung jeder Diode vom letzten Rechnen — der Startwert für das nächste. */
  private diodenSpannung = new Map<string, number>();
  /** Der Strom jeder Spule vom letzten Takt (von der Anschlussseite des Drahtes in die Induktivität). */
  private spulenStrom = new Map<string, number>();
  /** Der Strom jeder Spule, gemittelt über den ganzen Takt — er, nicht der Endwert, passt zur Kraft dieses Takts. */
  private spulenMittel = new Map<string, number>();
  private spulenSumme = new Map<string, number>();
  /** Spannung über der Induktivität und Spannung von außen im letzten Teilschritt — das Gedächtnis des θ-Verfahrens. */
  private spulenU = new Map<string, number>();
  private spulenEps = new Map<string, number>();
  /** Was in der Induktivität jeder Spule steckt, in J — vom letzten Rechnen. */
  private feldEnergie = new Map<string, number>();
  /** Die Gegeninduktivitäten des letzten Rechnens, je `${a}|${b}`. */
  private gegenInd = new Map<string, number>();
  /** Die Ladung (C) und der Strom (A) jedes Kondensators vom letzten Teilschritt. */
  private kondQ = new Map<string, number>();
  private kondI = new Map<string, number>();
  private kondBild = new Map<string, KondensatorBild>();
  /** Elkos, die über ihre Nennspannung hinaus geladen wurden: die Spannung und die Energie im Moment des Durchschlags. */
  private kondDurch = new Map<string, { u: number; energie: number; nenn: number }>();
  /** Die Spannungen von Oszilloskop und Tastkopf in den Teilschritten des letzten Takts. */
  private abtastung = new Map<string, number[]>();

  constructor(aufbau: Aufbau) {
    this.teile = aufbau.teile.filter(t => istElektrisch(t.art));
    const anschluesse = new Set(this.teile.flatMap(t => [`${t.id}.0`, `${t.id}.1`]));
    const zaehler = new Knotenzaehler();
    for (const a of anschluesse) zaehler.melde(a);
    for (const v of aufbau.verbinder) {
      if (v.art !== "kabel" || v.a.teil === null || v.b.teil === null) continue;
      const a = `${v.a.teil}.${polAn(v.a.punkt)}`, b = `${v.b.teil}.${polAn(v.b.punkt)}`;
      if (anschluesse.has(a) && anschluesse.has(b)) zaehler.verbinde(a, b);
    }
    // Masse ist der Minuspol der ersten Batterie — irgendein Punkt muss null
    // sein, und an den hängt man im Unterricht das schwarze Kabel.
    const masse = this.teile.find(t => t.art === "batterie") ?? this.teile.find(t => t.art === "wechselquelle");
    this.knoten = zaehler.nummern(masse ? `${masse.id}.0` : undefined);
    this.anzahlKnoten = new Set(this.knoten.values()).size;

    let naechster = this.anzahlKnoten;
    for (const t of this.teile) {
      if (t.art === "motor" || t.art === "spule" || ((t.art === "batterie" || t.art === "wechselquelle") && wert(t, "innenwiderstand", 0) > 0)) {
        this.innen.set(t.id, naechster++);
      }
    }
    this.anzahlKnoten = naechster;
  }

  /** Ob überhaupt etwas Elektrisches dasteht. */
  get leer(): boolean {
    return this.teile.length === 0;
  }

  private nr(teil: string, pol: 0 | 1): number {
    return this.knoten.get(`${teil}.${pol}`) ?? -1;
  }

  /**
   * Rechnet den Kreis neu.
   *
   * Die Werte kommen von außen, weil sich im Versuch etwas an ihnen ändern
   * darf: der Schalter wird umgelegt, die Spannung hochgedreht. Und die
   * Drehzahl kommt aus der Mechanik — das ist die ganze Kopplung.
   */
  rechne(werte: (id: string) => Record<string, number>, drehzahl: (id: string) => number, bezug: Zeitbezug = {}) {
    // Wo ein Strom von seiner Vergangenheit abhängt (Spule) oder die Quelle schwingt, rechnet der Takt in
    // Teilschritten: Euler rückwärts verschiebt die Phase um ω·dt/2, und das fällt mit kleinerem dt.
    const dt = bezug.dt ?? TAKT_STANDARD;
    const n = this.teile.some(t => t.art === "spule" || t.art === "wechselquelle" || istKondensator(t.art)) ? TEILSCHRITTE : 1;
    this.spulenSumme.clear();
    this.abtastung.clear();
    for (let k = 0; k < n; k++) {
      const vorher = new Map(this.spulenStrom);
      this.eineRechnung(werte, drehzahl, { ...bezug, dt: dt / n, zeit: (bezug.zeit ?? 0) + ((k + 1) * dt) / n });
      for (const t of this.teile) {
        if (t.art !== "oszilloskop" && t.art !== "tastkopf") continue;
        const liste = this.abtastung.get(t.id) ?? [];
        liste.push(this.messungen.get(t.id)?.spannung ?? 0);
        this.abtastung.set(t.id, liste);
      }
      for (const [id, j] of this.spulenStrom) this.spulenSumme.set(id, (this.spulenSumme.get(id) ?? 0) + (j + (vorher.get(id) ?? 0)) / 2);
    }
    for (const [id, s] of this.spulenSumme) this.spulenMittel.set(id, s / n);
  }

  private eineRechnung(werte: (id: string) => Record<string, number>, drehzahl: (id: string) => number, bezug: Zeitbezug) {
    const dt = bezug.dt ?? TAKT_STANDARD;
    this.messungen.clear();
    if (this.leer) return;

    const zweige: Zweig[] = [];
    const ohmsch: { teil: string; ohm: number }[] = [];
    /** Dioden und Leuchtdioden: ihre Kennlinie ist krumm, also wird sie in Schritten gerade gemacht. */
    const dioden: { teil: string; links: number; rechts: number; fluss: number; n: number; photo: number }[] = [];
    /** Bauteile, deren Strom aus dem Zweigstrom einer Quelle abfällt. */
    const ueberQuelle: string[] = [];
    /** Spulen: Draht plus Induktivität. `a` ist der Knoten zwischen Draht und Induktivität. */
    const spulen: { teil: Teil; a: number; b: number; rechts: number; ri: number; eps: number }[] = [];
    /** Kondensatoren: Kapazität und der Zustand von eben. */
    const kondensatoren: { teil: Teil; werte: Record<string, number>; links: number; rechts: number; c: number; qAlt: number; iAlt: number }[] = [];

    for (const t of this.teile) {
      const v = { ...t.werte, ...werte(t.id) };
      const links = this.nr(t.id, 0), rechts = this.nr(t.id, 1);
      if (links < 0 || rechts < 0) continue;

      if (t.art === "widerstand" || t.art === "lampe" || t.art === "strahler" || t.art === "lautsprecher" || t.art === "oszilloskop" || t.art === "tastkopf" || t.art === "voltmeter") {
        // Messgeräte hängen mit 10 MΩ am Kreis: sie sehen die Spannung, ohne sie zu stören.
        const ohm = t.art === "oszilloskop" || t.art === "tastkopf" || t.art === "voltmeter" ? MESSGERAET_OHM : Math.max(1e-6, v.widerstand ?? 1);
        zweige.push({ art: "leitwert", a: links, b: rechts, wert: 1 / ohm });
        ohmsch.push({ teil: t.id, ohm });
      } else if (t.art === "ldr") {
        // Der Fotowiderstand ist ein Widerstand, den das Licht einstellt: `licht` ist die Leistung, die der Strahl auf ihn bringt.
        const ohm = ldrWiderstand(beleuchtungsstaerke(v.licht ?? 0, LDR_FLAECHE, v.zusatz ?? 0), v.r10 ?? 10000);
        zweige.push({ art: "leitwert", a: links, b: rechts, wert: 1 / ohm });
        ohmsch.push({ teil: t.id, ohm });
      } else if (t.art === "diode" || t.art === "led" || t.art === "solarzelle") {
        // Die Solarzelle ist eine Diode mit einer Stromquelle gegen die Durchlassrichtung: dem Photostrom.
        const solar = t.art === "solarzelle";
        dioden.push({
          teil: t.id, links, rechts,
          fluss: v.fluss ?? (t.art === "led" ? 2 : 0.7),
          n: solar ? Math.max(1, Math.round(v.zellen ?? 1)) : 1,
          photo: solar ? photostrom(v.licht ?? 0, v.flaeche ?? 0.01, v.zusatz ?? 0, Math.max(1, Math.round(v.zellen ?? 1))) : 0,
        });
      } else if (t.art === "schalter" || t.art === "amperemeter" || t.art === "zaehler") {
        // Das Amperemeter ist ein Schalter, der immer geschlossen ist: kein Spannungsabfall, der Strom ist sein Messwert.
        if (t.art === "amperemeter" || t.art === "zaehler" || (v.geschlossen ?? 1) >= 0.5) {
          zweige.push({ art: "quelle", a: rechts, b: links, wert: 0, id: t.id });
          ueberQuelle.push(t.id);
        }
      } else if (t.art === "spule") {
        // Der Draht ist ein Widerstand, dahinter sitzt die Induktivität; die Spannung
        // von außen — die Induktionsspannung eines Magneten — wirkt in Reihe dazu.
        const zwischen = this.innen.get(t.id)!;
        const ri = Math.max(1e-6, v.widerstand ?? 1);
        zweige.push({ art: "leitwert", a: rechts, b: zwischen, wert: 1 / ri });
        spulen.push({ teil: t, a: zwischen, b: links, rechts, ri, eps: v.spannung ?? 0 });
      } else if (this.kondDurch.has(t.id)) {
        // Durchgeschlagen: das Dielektrikum ist zerstört, der Elko leitet wie ein kleiner Widerstand.
        zweige.push({ art: "leitwert", a: links, b: rechts, wert: 1 / ELKO_DURCH_OHM });
        ohmsch.push({ teil: t.id, ohm: ELKO_DURCH_OHM });
      } else if (istKondensator(t.art)) {
        // Q_neu = Q_alt + dt·(θ·I_neu + (1−θ)·I_alt) und U = Q/C ergeben I = (C·U − Q_alt)/(θ·dt) − (1−θ)/θ · I_alt:
        // ein Leitwert C/(θ·dt) und eine Stromquelle aus dem, was von eben übrig ist.
        const c = kapazitaet({ art: t.art, werte: v });
        if (!this.kondQ.has(t.id)) { this.kondQ.set(t.id, c * (v.vorspannung ?? 0)); this.kondI.set(t.id, 0); }
        const qAlt = this.kondQ.get(t.id)!, iAlt = this.kondI.get(t.id)!;
        zweige.push({ art: "leitwert", a: rechts, b: links, wert: c / (THETA * dt) });
        zweige.push({ art: "strom", a: rechts, b: links, wert: -qAlt / (THETA * dt) - ((1 - THETA) / THETA) * iAlt });
        kondensatoren.push({ teil: t, werte: v, links, rechts, c, qAlt, iAlt });
      } else if (t.art === "batterie" || t.art === "wechselquelle") {
        // Die Wechselquelle ist eine Batterie, deren Spannung mit der Zeit schwingt.
        const zwischen = this.innen.get(t.id);
        const ri = v.innenwiderstand ?? 0;
        const u = t.art === "wechselquelle"
          ? wechselspannung(v.spitze ?? 0, v.frequenz ?? 1, bezug.zeit ?? 0)
          : (v.spannung ?? 0);
        if (ri > 0 && zwischen !== undefined) {
          zweige.push({ art: "leitwert", a: rechts, b: zwischen, wert: 1 / ri });
          zweige.push({ art: "quelle", a: zwischen, b: links, wert: u, id: t.id });
        } else {
          zweige.push({ art: "quelle", a: rechts, b: links, wert: u, id: t.id });
        }
        ueberQuelle.push(t.id);
      } else if (t.art === "motor") {
        const zwischen = this.innen.get(t.id)!;
        const ra = Math.max(1e-6, v.widerstand ?? 1);
        zweige.push({ art: "leitwert", a: rechts, b: zwischen, wert: 1 / ra });
        zweige.push({ art: "quelle", a: zwischen, b: links, wert: (v.konstante ?? 0) * drehzahl(t.id), id: t.id });
        ueberQuelle.push(t.id);
      }
    }

    // Induktivitäten: j = j_vorher + dt · L⁻¹ · (u − ε). Als Leitwerte Y = dt · L⁻¹ mit gekoppelten
    // Einträgen und einer Stromquelle aus dem Strom von eben.
    const n = spulen.length;
    this.gegenInd.clear();
    const lMatrix: number[][] = spulen.map(() => new Array<number>(n).fill(0));
    spulen.forEach((s, i) => {
      lMatrix[i][i] = induktivitaet(s.teil);
      for (let j = i + 1; j < n; j++) {
        const m = bezug.gegen?.(s.teil.id, spulen[j].teil.id) ?? 0;
        lMatrix[i][j] = lMatrix[j][i] = m;
        if (m) this.gegenInd.set(`${s.teil.id}|${spulen[j].teil.id}`, m);
      }
    });
    if (n) {
      // j_neu = j_alt + dt · L⁻¹ · (θ · (u_neu − ε_neu) + (1 − θ) · (u_alt − ε_alt))
      const y = invertiere(lMatrix, dt);
      spulen.forEach((s, i) => {
        let quelleStrom = this.spulenStrom.get(s.teil.id) ?? 0;
        for (let j = 0; j < n; j++) {
          const alt = (this.spulenU.get(spulen[j].teil.id) ?? 0) - (this.spulenEps.get(spulen[j].teil.id) ?? 0);
          quelleStrom += (1 - THETA) * y[i][j] * alt - THETA * y[i][j] * spulen[j].eps;
          zweige.push({ art: "kopplung", a: s.a, b: s.b, c: spulen[j].a, d: spulen[j].b, wert: THETA * y[i][j] });
        }
        zweige.push({ art: "strom", a: s.a, b: s.b, wert: quelleStrom });
      });
    }

    // Newton-Verfahren: in jedem Durchgang ersetzt man jede Diode durch ihre Tangente
    // (einen Leitwert und eine Stromquelle) und löst das Netz wie sonst. Die Spannung
    // darf je Durchgang nur begrenzt wachsen, sonst springt e^(U/UT) über alle Grenzen.
    let loesung = loeseNetz({ knoten: this.anzahlKnoten, zweige });
    const spannung = (teil: string) =>
      (loesung.potenzial[this.nr(teil, 1)] ?? 0) - (loesung.potenzial[this.nr(teil, 0)] ?? 0);
    if (dioden.length) {
      for (let durchgang = 0; durchgang < 120; durchgang++) {
        const mitDioden: Zweig[] = [...zweige];
        for (const d of dioden) {
          const u0 = this.diodenSpannung.get(d.teil) ?? 0;
          const g = diodenLeitwert(u0, d.fluss, d.n);
          mitDioden.push({ art: "leitwert", a: d.rechts, b: d.links, wert: g });
          mitDioden.push({ art: "strom", a: d.rechts, b: d.links, wert: diodenstrom(u0, d.fluss, d.n) - g * u0 - d.photo });
        }
        loesung = loeseNetz({ knoten: this.anzahlKnoten, zweige: mitDioden });
        let fehler = 0;
        for (const d of dioden) {
          const alt = this.diodenSpannung.get(d.teil) ?? 0;
          const neu = begrenze(alt, (loesung.potenzial[d.rechts] ?? 0) - (loesung.potenzial[d.links] ?? 0), d.fluss, d.n);
          fehler = Math.max(fehler, Math.abs(neu - alt));
          this.diodenSpannung.set(d.teil, neu);
        }
        if (fehler < 1e-7) break;
      }
      for (const d of dioden) {
        const u = this.diodenSpannung.get(d.teil) ?? 0, i = diodenstrom(u, d.fluss, d.n) - d.photo;
        this.messungen.set(d.teil, { spannung: u, strom: i, leistung: u * i });
      }
    }

    if (n) {
      const jetzt = spulen.map(s => ((loesung.potenzial[s.rechts] ?? 0) - (loesung.potenzial[s.a] ?? 0)) / s.ri);
      spulen.forEach((s, i) => {
        const u = (loesung.potenzial[s.rechts] ?? 0) - (loesung.potenzial[s.b] ?? 0);
        const i_ = jetzt[i];
        this.messungen.set(s.teil.id, { spannung: u, strom: i_, leistung: u * i_ });
        // Die Energie, die im Feld steckt: ½ · j · Σ L_ij j_j — über alle Spulen summiert ½ Σ L_ij j_i j_j.
        this.feldEnergie.set(s.teil.id, 0.5 * i_ * lMatrix[i].reduce((a, l, k) => a + l * jetzt[k], 0));
        this.spulenStrom.set(s.teil.id, i_);
        this.spulenU.set(s.teil.id, (loesung.potenzial[s.a] ?? 0) - (loesung.potenzial[s.b] ?? 0));
        this.spulenEps.set(s.teil.id, s.eps);
      });
    }

    for (const k of kondensatoren) {
      const u = (loesung.potenzial[k.rechts] ?? 0) - (loesung.potenzial[k.links] ?? 0);
      const i = (k.c * u - k.qAlt) / (THETA * dt) - ((1 - THETA) / THETA) * k.iAlt;
      const nenn = k.teil.art === "kondensator" ? (k.werte.nennspannung ?? 0) : 0;
      if (nenn > 0 && Math.abs(u) > nenn) {
        this.kondDurch.set(k.teil.id, { u: Math.abs(u), energie: 0.5 * k.c * u * u, nenn });
        this.kondBild.delete(k.teil.id);
        continue;
      }
      this.kondQ.set(k.teil.id, k.c * u);
      this.kondI.set(k.teil.id, i);
      this.messungen.set(k.teil.id, { spannung: u, strom: i, leistung: u * i });
      const feld = feldstaerke({ art: k.teil.art, werte: k.werte }, u);
      this.kondBild.set(k.teil.id, { c: k.c, u, q: k.c * u, i, energie: 0.5 * k.c * u * u, feld, kraft: 0.5 * k.c * Math.abs(u) * Math.abs(feld) });
    }

    for (const teil of ueberQuelle) {
      const u = spannung(teil), i = loesung.strom.get(teil) ?? 0;
      this.messungen.set(teil, { spannung: u, strom: i, leistung: u * i });
    }
    for (const { teil, ohm } of ohmsch) {
      const u = spannung(teil);
      this.messungen.set(teil, { spannung: u, strom: u / ohm, leistung: (u * u) / ohm });
    }
  }

  /** Ist der Elko durchgeschlagen — und bei welcher Spannung, mit wie viel Energie im Feld? */
  durchschlag(teil: string): { u: number; energie: number; nenn: number } | undefined {
    return this.kondDurch.get(teil);
  }

  /** Was ein Kondensator gerade speichert. */
  kondensator(teil: string): KondensatorBild | undefined {
    return this.kondBild.get(teil);
  }

  /** Die Spannung eines Messgeräts in jedem Teilschritt des letzten Takts. */
  abtastungen(teil: string): number[] {
    return this.abtastung.get(teil) ?? [];
  }

  /**
   * Der Strom einer Spule, mit dem die Kraft dieses Takts rechnet: zwischen dem Mittel über den Takt und
   * dem Wert an seinem Ende. Nur das Mittel überschätzt bei Wechselstrom die Voreilung, nur das Ende
   * die Verspätung; gleich gewichtet gehen Energie und Wirkleistung am besten auf.
   */
  mittelStrom(teil: string): number {
    const ende = this.messung(teil).strom;
    return 0.5 * (this.spulenMittel.get(teil) ?? ende) + 0.5 * ende;
  }

  /** Die Energie, die im Magnetfeld dieser Spule steckt, in J. */
  feld(teil: string): number {
    return this.feldEnergie.get(teil) ?? 0;
  }

  /** Die Gegeninduktivität zweier Spulen in H, wie im letzten Rechnen verwendet. */
  gegeninduktivitaet(a: string, b: string): number {
    return this.gegenInd.get(`${a}|${b}`) ?? this.gegenInd.get(`${b}|${a}`) ?? 0;
  }

  messung(teil: string): Messung {
    return this.messungen.get(teil) ?? LEER;
  }

  /**
   * Das Moment, das ein Motor abgibt, in Newtonmetern.
   *
   * M = k · I, dieselbe Konstante wie in der Gegenspannung. Wer die Welle von
   * Hand dreht, bekommt daraus von selbst die Bremskraft eines Dynamos.
   */
  moment(t: Teil): number {
    if (t.art !== "motor") return 0;
    return wert(t, "konstante", 0) * this.messung(t.id).strom;
  }
}

/** dt · A⁻¹ — für die kleine Matrix der Induktivitäten. */
function invertiere(a: number[][], dt: number): number[][] {
  const n = a.length;
  const aus = a.map(() => new Array<number>(n).fill(0));
  for (let k = 0; k < n; k++) {
    const spalte = loeseLGS(a, Array.from({ length: n }, (_, i) => (i === k ? 1 : 0)));
    // Nicht umkehrbar (zu enge Kopplung): dann rechnet jede Spule für sich.
    if (!spalte) return a.map((z, i) => z.map((_, j) => (i === j ? dt / a[i][i] : 0)));
    for (let i = 0; i < n; i++) aus[i][k] = spalte[i] * dt;
  }
  return aus;
}
