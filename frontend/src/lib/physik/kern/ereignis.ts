/**
 * Ereignisse an den Übergängen: der Stoß, der den Schalter umlegt; der Strom,
 * der die Lampe zum Leuchten bringt; das Licht, das etwas erwärmt.
 *
 * Die Rechenwerke (Mechanik, Strom, Optik, Wärme) wissen nichts voneinander;
 * sie teilen sich nur die Welt. Ein **Beobachter** schaut ihnen nach jedem Takt
 * über die Schulter und merkt sich Flanken: *wann* etwas anfängt (Strom fließt,
 * Licht fällt ein, ein Teil wird warm) und nicht, dass es noch immer so ist. Jedes
 * Ereignis trägt Werte und eine **Rechnung mit eingesetzten Zahlen** — das ist,
 * was hinter dem Pin im Bild steht.
 *
 * Reine Beobachtung: der Beobachter ändert die Welt nie, und derselbe Versuch
 * liefert dieselben Ereignisse in derselben Reihenfolge (die Welt ist
 * deterministisch), sodass man eine Kettenreaktion zurückspulen kann.
 */
import type { Punkt } from "../typen";
import type { Aufbau } from "./modell";
import { UMGEBUNG } from "./waerme";
import type { Welt } from "./welt";

export type EreignisArt =
  | "stoss" | "bruch" | "geloest" | "kontakt" | "strom" | "licht" | "waerme"
  | "magnet" | "induktion" | "schwingung" | "zerfall" | "ladung" | "druck";

export interface Wert { name: string; wert: number; einheit: string }

export interface Rechnung {
  /** Die Formel in Zeichen: `E = ½·m·v²`. */
  formel: string;
  /** Mit Zahlen: `½ · 0,20 kg · (3,1 m/s)²`. */
  eingesetzt: string;
  /** Das Ergebnis mit Einheit: `0,96 J`. */
  ergebnis: string;
}

export interface LaborEreignis {
  /** Laufende Nummer im Versuch, von 1. */
  nr: number;
  /** Sekunden seit Versuchsbeginn. */
  t: number;
  art: EreignisArt;
  /** Wo das Icon im Bild steht, in Weltkoordinaten. */
  ort: Punkt;
  /** Teil, von dem es ausgeht, und — wenn es eins gibt — das, worauf es wirkt. */
  von: string;
  nach?: string;
  titel: string;
  werte: Wert[];
  rechnung: Rechnung;
}

/** Schwellen. Der Wiedereinschaltwert liegt darunter, damit nichts flackert. */
export const SCHWELLE = {
  /** Stoß: ab dieser Annäherungsgeschwindigkeit in m/s. */
  stoss: 0.5,
  /** Gleiches Paar meldet frühestens nach dieser Zeit wieder, in s. */
  stossPause: 0.25,
  /** Strom: ab 1 mA, wieder scharf unter 0,5 mA. */
  strom: [1e-3, 5e-4] as const,
  /** Licht: ab 1 mW Strahlungsleistung. */
  licht: [1e-3, 5e-4] as const,
  /** Wärme: ab 2 K Übertemperatur, wieder scharf unter 1 K. */
  waerme: [2, 1] as const,
};

/** Zahl für Menschen: wenige gültige Stellen, Komma statt Punkt. */
export function zahl(x: number, stellen = 3): string {
  if (!isFinite(x)) return "–";
  if (x === 0) return "0";
  const v = Math.abs(x);
  const nachkomma = Math.max(0, stellen - 1 - Math.floor(Math.log10(v)));
  return x.toFixed(Math.min(nachkomma, 6)).replace(".", ",");
}

const NAMEN: Record<string, string> = {
  kugel: "Kugel", klotz: "Klotz", brett: "Brett", stange: "Stange", scheibe: "Scheibe", zahnrad: "Zahnrad",
  massestueck: "Massestück", batterie: "Batterie", widerstand: "Widerstand", lampe: "Lampe",
  schalter: "Schalter", motor: "Motor", strahler: "Strahler", linse: "Linse", spiegel: "Spiegel",
};

export class Beobachter {
  private nr = 0;
  private zuletzt = new Map<string, number>();
  /** Flankenzustand je Messgröße (`strom:lampe1`): schon ausgelöst? */
  private scharf = new Map<string, boolean>();
  private schalter = new Map<string, number>();

  constructor(private aufbau: Aufbau) {
    for (const t of aufbau.teile) if (t.art === "schalter") this.schalter.set(t.id, t.werte.geschlossen ?? 1);
  }

  private name(id: string | null | undefined): string {
    if (!id) return "Wand";
    const t = this.aufbau.teile.find(x => x.id === id);
    return t ? (NAMEN[t.art] ?? t.art) : id;
  }

  private ort(welt: Welt, id: string): Punkt {
    const z = welt.zustand(id);
    return z ? { x: z.x, y: z.y } : (this.aufbau.teile.find(x => x.id === id)?.pos ?? { x: 0, y: 0 });
  }

  /** Steigende Flanke mit Hysterese. */
  private flanke(schluessel: string, wert: number, [an, aus]: readonly [number, number]): boolean {
    const war = this.scharf.get(schluessel) ?? false;
    if (!war && wert >= an) { this.scharf.set(schluessel, true); return true; }
    if (war && wert < aus) this.scharf.set(schluessel, false);
    return false;
  }

  /** Einmal nach jedem `welt.schritt()` aufrufen. Gibt die neuen Ereignisse zurück. */
  beobachte(welt: Welt): LaborEreignis[] {
    const neu: LaborEreignis[] = [];
    const t = welt.t;
    const mach = (e: Omit<LaborEreignis, "nr" | "t">) => neu.push({ nr: ++this.nr, t, ...e });

    // Mechanik: was die Welt selbst meldet, mit Rechnung versehen.
    for (const e of welt.holeEreignisse()) {
      if (e.art === "stoss") {
        if (e.tempo < SCHWELLE.stoss) continue;
        const paar = [e.a, e.b].sort().join("|");
        if (t - (this.zuletzt.get(paar) ?? -Infinity) < SCHWELLE.stossPause) continue;
        this.zuletzt.set(paar, t);
        const ma = welt.masse(e.a), mb = welt.masse(e.b);
        // Gegen die Wand (Masse 0 = kein Teil) zählt nur die bewegte Masse.
        const m = ma > 0 && mb > 0 ? (ma * mb) / (ma + mb) : Math.max(ma, mb);
        const ek = 0.5 * m * e.tempo ** 2;
        mach({
          art: "stoss", ort: e.ort, von: e.a, nach: e.b,
          titel: `${this.name(e.a)} trifft ${this.name(e.b)}`,
          werte: [
            { name: "Aufprallgeschwindigkeit", wert: e.tempo, einheit: "m/s" },
            { name: "wirksame Masse", wert: m, einheit: "kg" },
            { name: "Bewegungsenergie", wert: ek, einheit: "J" },
          ],
          rechnung: {
            formel: "E = ½·m·v²",
            eingesetzt: `½ · ${zahl(m)} kg · (${zahl(e.tempo)} m/s)²`,
            ergebnis: `${zahl(ek)} J`,
          },
        });
      } else if (e.art === "bruch") {
        mach({
          art: "bruch", ort: e.ort, von: e.verbinder,
          titel: "Verbindung reißt",
          werte: [{ name: "Kraft", wert: e.kraft, einheit: "N" }],
          rechnung: { formel: "F ≥ F_Bruch", eingesetzt: `${zahl(e.kraft)} N ≥ Bruchkraft`, ergebnis: "reißt" },
        });
      } else {
        mach({
          art: "geloest", ort: e.ort, von: e.verbinder,
          titel: "Verbindung löst sich",
          werte: [],
          rechnung: { formel: "Auslöser", eingesetzt: "Zeit, Kraft oder Drehwinkel erreicht", ergebnis: "gelöst" },
        });
      }
    }

    // Schalter: jede Stellungsänderung ist ein Kontakt.
    for (const [id, vorher] of this.schalter) {
      const jetzt = welt.teilWert(id, "geschlossen") ?? 1;
      if (jetzt === vorher) continue;
      this.schalter.set(id, jetzt);
      mach({
        art: "kontakt", ort: this.ort(welt, id), von: id,
        titel: jetzt ? "Schalter schließt" : "Schalter öffnet",
        werte: [{ name: "Stellung", wert: jetzt, einheit: "" }],
        rechnung: jetzt
          ? { formel: "R_Schalter ≈ 0", eingesetzt: "Kontakt geschlossen", ergebnis: "Strom kann fließen" }
          : { formel: "R_Schalter → ∞", eingesetzt: "Kontakt offen", ergebnis: "Stromkreis unterbrochen" },
      });
    }

    for (const teil of this.aufbau.teile) {
      // Strom: ein Bauteil, durch das zu fließen beginnt.
      if (teil.art !== "schalter") {
        const m = welt.stromMessung(teil.id);
        if (this.flanke(`strom:${teil.id}`, Math.abs(m.strom), SCHWELLE.strom)) {
          const p = m.spannung * m.strom;
          mach({
            art: "strom", ort: this.ort(welt, teil.id), von: teil.id,
            titel: `Strom fließt durch ${this.name(teil.id)}`,
            werte: [
              { name: "Spannung", wert: Math.abs(m.spannung), einheit: "V" },
              { name: "Stromstärke", wert: Math.abs(m.strom), einheit: "A" },
              { name: "Leistung", wert: Math.abs(p), einheit: "W" },
            ],
            rechnung: {
              formel: "P = U·I",
              eingesetzt: `${zahl(Math.abs(m.spannung))} V · ${zahl(Math.abs(m.strom))} A`,
              ergebnis: `${zahl(Math.abs(p))} W`,
            },
          });
        }
      }

      // Licht: ein Teil, auf das Strahlung fällt.
      const strahlung = welt.strahlung(teil.id);
      if (strahlung > 0 && this.flanke(`licht:${teil.id}`, strahlung, SCHWELLE.licht)) {
        mach({
          art: "licht", ort: this.ort(welt, teil.id), von: teil.id,
          titel: `Licht trifft ${this.name(teil.id)}`,
          werte: [{ name: "Strahlungsleistung", wert: strahlung, einheit: "W" }],
          rechnung: {
            formel: "P_Licht = η · P_el",
            eingesetzt: `aufgenommene Leistung des Strahls`,
            ergebnis: `${zahl(strahlung)} W`,
          },
        });
      }

      // Wärme: ein Teil, das merklich über die Umgebung steigt.
      const dT = welt.uebertemperatur(teil.id);
      if (this.flanke(`waerme:${teil.id}`, dT, SCHWELLE.waerme)) {
        const q = welt.waermemenge(teil.id);
        const c = dT > 0 ? q / dT : 0;
        mach({
          art: "waerme", ort: this.ort(welt, teil.id), von: teil.id,
          titel: `${this.name(teil.id)} wird warm`,
          werte: [
            { name: "Temperatur", wert: UMGEBUNG + dT - 273.15, einheit: "°C" },
            { name: "Erwärmung", wert: dT, einheit: "K" },
            { name: "Wärme", wert: q, einheit: "J" },
          ],
          rechnung: {
            formel: "Q = C·ΔT",
            eingesetzt: `${zahl(c)} J/K · ${zahl(dT)} K`,
            ergebnis: `${zahl(q)} J`,
          },
        });
      }
    }
    return neu;
  }
}
