/**
 * Licht im Baukasten: Strahlen, die irgendwo ankommen.
 *
 * Optik ist der einzige Bereich ohne eigene Zeitachse — ein Strahl braucht
 * keine Sekunde, er ist da. Gerechnet wird deshalb nicht »ein Takt Licht«,
 * sondern bei jedem Takt die ganze Bahn neu: vom Strahler los, durch Linsen
 * gebrochen, an Spiegeln geworfen, bis sie auf etwas Undurchsichtiges trifft.
 * Dort endet der Strahl und gibt seine Leistung ab — **und genau dort hängt die
 * Optik an der Wärme**. Ein Brennglas, das ein Brett anwärmt, ist keine eigene
 * Fallunterscheidung, sondern fällt aus beidem zusammen heraus.
 *
 * Die Linse ist die dünne Linse des Schulbuchs: ein Strahl, der sie in der
 * Höhe h über der Achse trifft, wird um h/f zur Achse hin abgelenkt. Das ist
 * paraxial gedacht und weit außen entsprechend ungenau — dafür kommt die
 * Brennweite heraus, die auf dem Glas steht, und die Abbildungsgleichung
 * 1/g + 1/b = 1/f stimmt.
 */
import type { Punkt } from "../typen";
import type { Aufbau, Teil } from "./modell";
import { teilTyp, type Form } from "./teile";
import { EINFARBIG, MITTE_NM, ORDNUNGEN, SPEKTRUM, bricht, brechzahl, gitterWinkel, glasEcken, istGlas } from "./prisma";

/** Wie oft ein Strahl gebrochen oder geworfen werden darf, ehe er aufgibt. */
const UMWEGE = 12;
/** Wie weit ein Strahl läuft, der nirgends ankommt, in Metern. */
const WEIT = 30;
/** Näher als das gilt als »derselbe Punkt« — sonst trifft ein Strahl seine Linse erneut. */
const RAUS = 1e-4;

/** Die optischen Teile: sie lenken Licht um, statt es zu schlucken. */
export const OPTISCHE_ARTEN = new Set(["linse", "spiegel", "prisma", "gitter", "glasblock"]);
/** Teile, die Licht aussenden. */
export const LEUCHTENDE_ARTEN = new Set(["strahler", "lampe", "led"]);
export const istOptisch = (art: string) => OPTISCHE_ARTEN.has(art);
export const istLeuchte = (art: string) => LEUCHTENDE_ARTEN.has(art);

/** Ein Stück Strahlbahn, wie es gezeichnet wird. */
export interface Strahlstueck {
  von: Punkt;
  nach: Punkt;
  /** Leistung in Watt — daraus wird die Helligkeit. */
  leistung: number;
  /** Wellenlänge in nm, wenn der Strahl eine Farbe hat (sonst weiß). */
  lambda?: number;
}

/** Was ein Strahl einer Wellenlänge am Gitter erlebt: der Winkel der 1. Ordnung. */
export interface GitterDurchgang {
  lambda: number;
  /** Einfallswinkel in rad. */
  einfall: number;
  /** Winkel der ersten Ordnung gegen die Gitternormale in rad (nur wenn es sie gibt). */
  erste: number | null;
  /** Wie viele Ordnungen es für diese Wellenlänge gibt. */
  ordnungen: number;
}

/** Was ein Strahl einer Wellenlänge im Prisma erlebt hat. */
export interface PrismaDurchgang {
  lambda: number;
  /** Brechzahl bei dieser Wellenlänge. */
  n: number;
  /** Ablenkung des Strahls gegenüber der Einfallsrichtung in rad (positiv: gegen den Uhrzeigersinn). */
  delta: number;
  /** Einfallswinkel an der Eintrittsfläche in rad. */
  einfall: number;
  /** Wie oft das Licht im Glas total reflektiert wurde. */
  total: number;
  /** Wie weit der austretende Strahl neben der Verlängerung des einfallenden liegt, in m (Parallelverschiebung). */
  versatz: number;
}

export interface Lage {
  pos: Punkt;
  winkel: number;
}

const dreh = (p: Punkt, c: number, s: number): Punkt => ({ x: p.x * c - p.y * s, y: p.x * s + p.y * c });
const nachLokal = (p: Punkt, l: Lage): Punkt =>
  dreh({ x: p.x - l.pos.x, y: p.y - l.pos.y }, Math.cos(-l.winkel), Math.sin(-l.winkel));
const nachWelt = (p: Punkt, l: Lage): Punkt => {
  const d = dreh(p, Math.cos(l.winkel), Math.sin(l.winkel));
  return { x: d.x + l.pos.x, y: d.y + l.pos.y };
};

/**
 * Wo ein Strahl eine Gestalt trifft — im Koordinatensystem des Teils.
 *
 * Die Kapsel wird dabei wie ein Kasten gleicher Ausdehnung behandelt. Für die
 * Frage, ob eine Stange den Strahl abfängt, genügt das; ihre runden Enden
 * würden den Schattenrand um Millimeter verschieben.
 */
function trefferAufForm(f: Form, p: Punkt, d: Punkt): number | null {
  if (f.art === "kreis") {
    const mx = p.x - f.mitte.x, my = p.y - f.mitte.y;
    const b = 2 * (mx * d.x + my * d.y);
    const c = mx * mx + my * my - f.r * f.r;
    const unter = b * b - 4 * c;
    if (unter < 0) return null;
    const wurzel = Math.sqrt(unter);
    for (const t of [(-b - wurzel) / 2, (-b + wurzel) / 2]) if (t > RAUS) return t;
    return null;
  }

  const [b, h, mitte, winkel] = f.art === "kasten"
    ? [f.b, f.h, f.mitte, f.winkel ?? 0]
    : [Math.hypot(f.b.x - f.a.x, f.b.y - f.a.y) + 2 * f.r, 2 * f.r,
      { x: (f.a.x + f.b.x) / 2, y: (f.a.y + f.b.y) / 2 }, Math.atan2(f.b.y - f.a.y, f.b.x - f.a.x)];

  const c0 = Math.cos(-winkel), s0 = Math.sin(-winkel);
  const q = dreh({ x: p.x - mitte.x, y: p.y - mitte.y }, c0, s0);
  const r = dreh(d, c0, s0);

  let nah = -Infinity, fern = Infinity;
  for (const [o, richtung, halb] of [[q.x, r.x, b / 2], [q.y, r.y, h / 2]] as const) {
    if (Math.abs(richtung) < 1e-12) {
      if (Math.abs(o) > halb) return null;
      continue;
    }
    const t1 = (-halb - o) / richtung, t2 = (halb - o) / richtung;
    nah = Math.max(nah, Math.min(t1, t2));
    fern = Math.min(fern, Math.max(t1, t2));
  }
  if (nah > fern || fern < RAUS) return null;
  return nah > RAUS ? nah : fern;
}

/** Die Strecke, die eine Linse oder ein Spiegel einnimmt — in Teilkoordinaten. */
function flaeche(t: Teil): [Punkt, Punkt] {
  const halb = Math.max(0.01, (t.werte.durchmesser ?? 0.1) / 2);
  return [{ x: 0, y: -halb }, { x: 0, y: halb }];
}

/** Wo ein Strahl eine Strecke trifft: Abstand und Höhe auf ihr. */
function trefferAufStrecke(p: Punkt, d: Punkt, a: Punkt, b: Punkt): { t: number; hoehe: number } | null {
  const ex = b.x - a.x, ey = b.y - a.y;
  const nenner = d.x * ey - d.y * ex;
  if (Math.abs(nenner) < 1e-12) return null;
  const t = ((a.x - p.x) * ey - (a.y - p.y) * ex) / nenner;
  const u = ((a.x - p.x) * d.y - (a.y - p.y) * d.x) / nenner;
  if (t <= RAUS || u < 0 || u > 1) return null;
  const laenge = Math.hypot(ex, ey);
  return { t, hoehe: (u - 0.5) * laenge };
}

export class Optik {
  private bahnen: Strahlstueck[] = [];
  private aufnahme = new Map<string, number>();
  private prismen = new Map<string, Map<number, PrismaDurchgang>>();
  private gitter = new Map<string, Map<number, GitterDurchgang>>();

  constructor(private aufbau: Aufbau) {}

  /**
   * Verfolgt alle Strahlen neu.
   *
   * `leistung` sagt, wie viel Licht eine Leuchte gerade abgibt — beim Lämpchen
   * und beim Strahler ist das ihre elektrische Leistung. Ohne Strom ist es
   * dunkel, und das ist die zweite Brücke: Optik hängt am Stromkreis.
   */
  rechne(lage: (id: string) => Lage, leistung: (id: string) => number) {
    this.bahnen = [];
    this.aufnahme.clear();
    this.prismen.clear();
    this.gitter.clear();
    for (const quelle of this.aufbau.teile) {
      if (!istLeuchte(quelle.art)) continue;
      const p = leistung(quelle.id);
      if (p <= 1e-6) continue;
      for (const [start, richtung, anteil, lambda] of this.strahlenVon(quelle, lage(quelle.id), p)) {
        this.verfolge(start, richtung, anteil, lage, quelle.id, lambda);
      }
    }
  }

  /** Die Strahlen, mit denen eine Leuchte anfängt. */
  private strahlenVon(t: Teil, l: Lage, leistung: number): [Punkt, Punkt, number, number?][] {
    const aus: [Punkt, Punkt, number, number?][] = [];
    if (t.art === "lampe" || t.art === "led") {
      // Ein Lämpchen strahlt rundum; in der Ebene verteilt sich seine Leistung
      // auf den Umfang, nicht auf die Kugelfläche.
      const n = 16;
      for (let i = 0; i < n; i++) {
        const w = l.winkel + (i / n) * 2 * Math.PI;
        aus.push([l.pos, { x: Math.cos(w), y: Math.sin(w) }, leistung / n]);
      }
      return aus;
    }
    const n = Math.max(1, Math.round(t.werte.strahlen ?? 5));
    const breite = t.werte.breite ?? 0.06;
    const oeffnung = t.werte.oeffnung ?? 0;
    for (let i = 0; i < n; i++) {
      const anteil = n === 1 ? 0 : i / (n - 1) - 0.5;
      const start = nachWelt({ x: 0, y: anteil * breite }, l);
      const w = l.winkel + anteil * oeffnung;
      const richtungW = { x: Math.cos(w), y: Math.sin(w) };
      const licht = Math.round(t.werte.licht ?? 0);
      if (licht === 1) {
        // Weißes Licht in Farben zerlegt: jede Wellenlänge ein eigener Strahl mit gleichem Anteil.
        for (const nm of SPEKTRUM) aus.push([start, richtungW, leistung / n / SPEKTRUM.length, nm]);
      } else if (licht >= 2) {
        aus.push([start, richtungW, leistung / n, EINFARBIG[licht - 2] ?? MITTE_NM]);
      } else {
        aus.push([start, richtungW, leistung / n]);
      }
    }
    return aus;
  }

  private verfolge(start: Punkt, richtung: Punkt, leistung: number, lage: (id: string) => Lage, quelle: string, lambda?: number) {
    let p = start, d = richtung, zuletzt = quelle, zuletztKante = -1;
    let eintritt: { id: string; d0: Punkt; p0: Punkt; einfall: number; total: number } | null = null;

    for (let schritt = 0; schritt < UMWEGE; schritt++) {
      let bestes: { t: number; teil: Teil; hoehe: number; kante?: number } | null = null;

      for (const t of this.aufbau.teile) {
        if ((t.id === zuletzt && !istGlas(t.art)) || istLeuchte(t.art)) continue;
        const l = lage(t.id);
        const lp = nachLokal(p, l);
        const c = Math.cos(-l.winkel), s = Math.sin(-l.winkel);
        const ld = dreh(d, c, s);

        if (istGlas(t.art)) {
          // Die echten Flächen; die, durch die der Strahl gerade kam, zählt nicht.
          const ecken = glasEcken(t.art, t.werte);
          for (let k = 0; k < ecken.length; k++) {
            if (t.id === zuletzt && k === zuletztKante) continue;
            const treffer = trefferAufStrecke(lp, ld, ecken[k], ecken[(k + 1) % ecken.length]);
            if (treffer && (!bestes || treffer.t < bestes.t)) bestes = { t: treffer.t, teil: t, hoehe: 0, kante: k };
          }
          continue;
        }
        if (istOptisch(t.art)) {
          const [a, b] = flaeche(t);
          const treffer = trefferAufStrecke(lp, ld, a, b);
          if (treffer && (!bestes || treffer.t < bestes.t)) bestes = { t: treffer.t, teil: t, hoehe: treffer.hoehe };
          continue;
        }
        for (const f of teilTyp(t.art)?.formen(t) ?? []) {
          const tt = trefferAufForm(f, lp, ld);
          if (tt !== null && (!bestes || tt < bestes.t)) bestes = { t: tt, teil: t, hoehe: 0 };
        }
      }

      if (!bestes) {
        this.bahnen.push({ von: p, nach: { x: p.x + d.x * WEIT, y: p.y + d.y * WEIT }, leistung, lambda });
        return;
      }

      const ziel = { x: p.x + d.x * bestes.t, y: p.y + d.y * bestes.t };
      this.bahnen.push({ von: p, nach: ziel, leistung, lambda });

      const l = lage(bestes.teil.id);
      if (bestes.teil.art === "linse") {
        // Dünne Linse: die Ablenkung hängt nur von der Höhe über der Achse ab.
        const f = bestes.teil.werte.brennweite ?? 0.2;
        const ld = dreh(d, Math.cos(-l.winkel), Math.sin(-l.winkel));
        const vorwaerts = Math.sign(ld.x) || 1;
        const winkel = Math.atan2(ld.y * vorwaerts, ld.x * vorwaerts) - bestes.hoehe / (f || 1e-6);
        const neu = { x: Math.cos(winkel) * vorwaerts, y: Math.sin(winkel) * vorwaerts };
        d = dreh(neu, Math.cos(l.winkel), Math.sin(l.winkel));
      } else if (bestes.teil.art === "spiegel") {
        // Die Spiegelfläche liegt in der y-Achse des Teils, ihre Normale ist x.
        const n = dreh({ x: 1, y: 0 }, Math.cos(l.winkel), Math.sin(l.winkel));
        const skalar = 2 * (d.x * n.x + d.y * n.y);
        d = { x: d.x - skalar * n.x, y: d.y - skalar * n.y };
      } else if (bestes.teil.art === "gitter") {
        // Jede Ordnung ist ein eigener Strahl; der Einfallswinkel zählt gegen die Gitternormale (x des Teils).
        const ld = dreh(d, Math.cos(-l.winkel), Math.sin(-l.winkel));
        const vor = Math.sign(ld.x) || 1;
        const einfall = Math.atan2(ld.y * vor, Math.abs(ld.x));
        const nm = lambda ?? MITTE_NM;
        const striche = bestes.teil.werte.striche ?? 300;
        let erste: number | null = null, anzahl = 0;
        for (const { k, anteil } of ORDNUNGEN) {
          const th = gitterWinkel(einfall, k, nm, striche);
          if (th === null) continue;
          anzahl++;
          if (k === 1) erste = th;
          const lokal = { x: Math.cos(th) * vor, y: Math.sin(th) };
          const neu = dreh(lokal, Math.cos(l.winkel), Math.sin(l.winkel));
          this.verfolge(ziel, neu, leistung * anteil, lage, bestes.teil.id, lambda);
        }
        const liste = this.gitter.get(bestes.teil.id) ?? new Map<number, GitterDurchgang>();
        liste.set(nm, { lambda: nm, einfall, erste, ordnungen: anzahl });
        this.gitter.set(bestes.teil.id, liste);
        return;
      } else if (istGlas(bestes.teil.art)) {
        const ecken = glasEcken(bestes.teil.art, bestes.teil.werte);
        const k = bestes.kante ?? 0;
        const a = ecken[k], b = ecken[(k + 1) % ecken.length];
        const c = { x: ecken.reduce((s, e) => s + e.x, 0) / ecken.length, y: ecken.reduce((s, e) => s + e.y, 0) / ecken.length };
        // Normale der Fläche, nach außen: weg vom Schwerpunkt.
        let nx = b.y - a.y, ny = -(b.x - a.x);
        const laenge = Math.hypot(nx, ny) || 1;
        nx /= laenge; ny /= laenge;
        if (nx * ((a.x + b.x) / 2 - c.x) + ny * ((a.y + b.y) / 2 - c.y) < 0) { nx = -nx; ny = -ny; }
        const aussen = dreh({ x: nx, y: ny }, Math.cos(l.winkel), Math.sin(l.winkel));
        const hinein = d.x * aussen.x + d.y * aussen.y < 0;
        // Der Normalenvektor zeigt dem Strahl entgegen.
        const gegen = hinein ? aussen : { x: -aussen.x, y: -aussen.y };
        const nGlas = brechzahl(bestes.teil.werte.glas ?? 1, lambda ?? MITTE_NM);
        const gebrochen = bricht(d, gegen, hinein ? 1 / nGlas : nGlas);
        if (hinein) {
          eintritt = { id: bestes.teil.id, d0: d, p0: ziel, einfall: Math.acos(Math.min(1, -(d.x * gegen.x + d.y * gegen.y))), total: 0 };
        }
        if (gebrochen) {
          d = gebrochen;
          if (!hinein && eintritt && eintritt.id === bestes.teil.id) {
            const delta = Math.atan2(eintritt.d0.x * d.y - eintritt.d0.y * d.x, eintritt.d0.x * d.x + eintritt.d0.y * d.y);
            const liste = this.prismen.get(bestes.teil.id) ?? new Map<number, PrismaDurchgang>();
            liste.set(lambda ?? MITTE_NM, { lambda: lambda ?? MITTE_NM, n: nGlas, delta, einfall: eintritt.einfall, total: eintritt.total, versatz: Math.abs((ziel.x - eintritt.p0.x) * eintritt.d0.y - (ziel.y - eintritt.p0.y) * eintritt.d0.x) / (Math.hypot(eintritt.d0.x, eintritt.d0.y) || 1) });
            this.prismen.set(bestes.teil.id, liste);
            eintritt = null;
          }
        } else {
          // Totalreflexion: zurück ins Glas.
          if (eintritt) eintritt.total++;
          const skalar = 2 * (d.x * gegen.x + d.y * gegen.y);
          d = { x: d.x - skalar * gegen.x, y: d.y - skalar * gegen.y };
        }
        p = ziel;
        zuletzt = bestes.teil.id;
        zuletztKante = k;
        continue;
      } else {
        this.aufnahme.set(bestes.teil.id, (this.aufnahme.get(bestes.teil.id) ?? 0) + leistung);
        return;
      }
      p = ziel;
      zuletzt = bestes.teil.id;
      zuletztKante = -1;
    }
  }

  /** Was Strahlen am Gitter erlebt haben, je Wellenlänge — nach Wellenlänge sortiert. */
  gitterDaten(id: string): GitterDurchgang[] {
    return [...(this.gitter.get(id)?.values() ?? [])].sort((a, b) => a.lambda - b.lambda);
  }

  /** Was Strahlen im Prisma erlebt haben, je Wellenlänge — nach Wellenlänge sortiert. */
  prisma(id: string): PrismaDurchgang[] {
    return [...(this.prismen.get(id)?.values() ?? [])].sort((a, b) => a.lambda - b.lambda);
  }

  /** Alle Strahlstücke — zum Zeichnen. */
  strahlen(): Strahlstueck[] {
    return this.bahnen;
  }

  /** Wie viel Strahlungsleistung ein Teil gerade aufnimmt, in Watt. */
  aufgenommen(teil: string): number {
    return this.aufnahme.get(teil) ?? 0;
  }
}
