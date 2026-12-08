/**
 * Was ein Fabelwesen gerade tut: ruhig dastehen, laufen bzw. fliegen, seine Spezialaktion
 * zeigen oder ausruhen. Jede Tätigkeit spielt die passende Zeile seines Bogens
 * (0 ruhig, 1 bewegen, 2 Aktion, 3 ausruhen); beim Laufen und Fliegen bewegt es sich
 * wirklich ein Stück, bleibt aber in seinem Bereich (ort.x) und in seinem Spielraum,
 * den die Platzwahl in logik.ts freihält.
 *
 * Der Ablauf hängt nur von der Sichtungsnummer ab und wird schrittweise fortgeschrieben,
 * damit jedes Bild nur den aktuellen Abschnitt rechnet.
 */
import type { Tier } from "./typen";

export type Tun = "ruhig" | "laufen" | "spezial" | "ausruhen";

/** Zeile im Bogen je Tätigkeit */
export const ZEILE: Record<Tun, number> = { ruhig: 0, laufen: 1, spezial: 2, ausruhen: 3 };

/** Fliegt das Tier? (an seiner Ruheanimation erkennbar) */
export const fliegendesTier = (tier: Pick<Tier, "ruhe">) => tier.ruhe === "schweben" || tier.ruhe === "flattern";

/** Wie weit ein Wesen von seinem Platz aus herumläuft (Anteil der Bühnenbreite, je Seite) */
export const spielraum = (fliegt: boolean) => (fliegt ? 0.05 : 0.025);

export interface Stand {
  tun: Tun;
  /** ms seit Beginn der Tätigkeit (für die Bildfolge) */
  zeit: number;
  /** Versatz zum Platz, Anteil der Bühnenbreite bzw. -höhe */
  dx: number;
  dy: number;
  /** schaut nach rechts */
  rechts: boolean;
}

interface Abschnitt {
  tun: Tun;
  start: number;
  dauer: number;
  x0: number;
  x1: number;
}

/** kleiner Zufall mit Saat (mulberry32) */
function zufallMit(saat: number) {
  let a = saat >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Abklingzeit der Spezialaktion: so lange (von–bis, ms) kommt sie nach einem Mal nicht wieder */
export const ABKLINGEN_MS: [number, number] = [12000, 25000];

export class Wandel {
  private zufall: () => number;
  private jetztAb: Abschnitt;
  private rechts: boolean;
  private grenzen: [number, number];
  private tempo: number;
  /** frühester Beginn der nächsten Spezialaktion (Abklingzeit) */
  private spezialAb = 0;

  /**
   * nr: Sichtungsnummer (Saat); x: Platz; spezialMs: Dauer einer Aktionsfolge (läuft einmal);
   * Fliegendes (nach tier.ruhe) hat mehr Spielraum, ist flotter und treibt auf und ab;
   * rechts: Blickrichtung am Anfang
   */
  private fliegt: boolean;

  constructor(nr: number, tier: Pick<Tier, "ort" | "groesse" | "ruhe">, x: number, private spezialMs: number, rechts: boolean) {
    this.zufall = zufallMit(nr * 2654435761);
    const fliegt = fliegendesTier(tier);
    this.fliegt = fliegt;
    const w = spielraum(fliegt);
    this.grenzen = [Math.max(-w, tier.ort.x[0] - x), Math.min(w, tier.ort.x[1] - x)];
    // Bühnenbreiten je Sekunde: Große schreiten weiter aus, Fliegendes ist flotter
    this.tempo = (0.012 + 0.05 * tier.groesse) * (fliegt ? 1.6 : 1);
    this.rechts = rechts;
    // Ankommen: ein paar Schritte auf den Platz zu
    const weg = Math.min(this.grenzen[1] - this.grenzen[0], 0.6 * w);
    const von = rechts ? Math.max(this.grenzen[0], -weg) : Math.min(this.grenzen[1], weg);
    this.jetztAb = { tun: "laufen", start: 0, dauer: (Math.abs(von) / this.tempo) * 1000 || 600, x0: von, x1: 0 };
  }

  private naechster(a: Abschnitt): Abschnitt {
    const z = this.zufall;
    const start = a.start + a.dauer;
    const x = a.x1;
    const w = z();
    // nach dem Ausruhen erst einmal wach dastehen
    let tun: Tun = a.tun === "ausruhen" ? "ruhig" : w < 0.4 ? "ruhig" : w < 0.72 ? "laufen" : w < 0.86 ? "spezial" : "ausruhen";
    // die Spezialaktion braucht nach jedem Mal eine Weile, bis sie wieder dran ist
    if (tun === "spezial" && start < this.spezialAb) tun = "ruhig";
    if (tun === "laufen") {
      const [lo, hi] = this.grenzen;
      const ziel = lo + z() * (hi - lo);
      if (Math.abs(ziel - x) < 0.004) return { tun: "ruhig", start, dauer: 2000, x0: x, x1: x };
      return { tun, start, dauer: (Math.abs(ziel - x) / this.tempo) * 1000, x0: x, x1: ziel };
    }
    // Spezialaktion einmal, danach kurz stehen; dann zählt die Abklingzeit
    const dauer = tun === "ruhig" ? 2500 + z() * 3500 : tun === "spezial" ? this.spezialMs + 1500 + z() * 1500 : 4000 + z() * 5000;
    if (tun === "spezial") this.spezialAb = start + dauer + ABKLINGEN_MS[0] + z() * (ABKLINGEN_MS[1] - ABKLINGEN_MS[0]);
    return { tun, start, dauer, x0: x, x1: x };
  }

  /** Stand nach alterMs (nur vorwärts; ein Sprung zurück beginnt den Abschnitt nicht neu) */
  stand(alterMs: number): Stand {
    let a = this.jetztAb;
    while (alterMs >= a.start + a.dauer) {
      a = this.naechster(a);
      if (a.x1 !== a.x0) this.rechts = a.x1 > a.x0;
    }
    this.jetztAb = a;
    if (a.tun === "laufen" && a.x1 !== a.x0) this.rechts = a.x1 > a.x0;
    const zeit = Math.max(0, alterMs - a.start);
    const t = a.dauer > 0 ? Math.min(1, zeit / a.dauer) : 1;
    const dx = a.x0 + (a.x1 - a.x0) * t;
    // Fliegendes treibt sanft auf und ab
    const dy = this.fliegt ? Math.sin(alterMs / 1700 + this.grenzen[0] * 50) * 0.012 : 0;
    return { tun: a.tun, zeit, dx, dy, rechts: this.rechts };
  }
}
