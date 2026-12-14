/**
 * Was ein Fabelwesen gerade tut: ruhig dastehen, laufen bzw. fliegen, eilen (zweite Bewegung:
 * rennen oder fliegen), seine Spezialaktion zeigen oder ausruhen. Jede Tätigkeit spielt die
 * passende Zeile seines Bogens (0 ruhig, 1 bewegen, 2 Aktion, 3 ausruhen, 4 zweite Bewegung);
 * beim Laufen und Fliegen bewegt es sich wirklich ein Stück, bleibt aber in seinem Bereich
 * (ort.x) und in seinem Spielraum, den die Platzwahl in logik.ts freihält.
 *
 * Bewegungen dauern immer ganze Durchläufe ihrer Bildfolge (Art.takt): so endet ein Schritt
 * im letzten Bild der Folge, das wieder nah an der Ruhe liegt, und der Wechsel springt nicht.
 *
 * Der Ablauf hängt nur von der Sichtungsnummer ab und wird schrittweise fortgeschrieben,
 * damit jedes Bild nur den aktuellen Abschnitt rechnet.
 */
import type { Tier } from "./typen";

export type Tun = "ruhig" | "laufen" | "eilen" | "spezial" | "ausruhen";

/** Zeile im Bogen je Tätigkeit */
export const ZEILE: Record<Tun, number> = { ruhig: 0, laufen: 1, spezial: 2, ausruhen: 3, eilen: 4 };

/** Fliegt das Tier? (an seiner Ruheanimation erkennbar) */
export const fliegendesTier = (tier: Pick<Tier, "ruhe">) => tier.ruhe === "schweben" || tier.ruhe === "flattern";

/** Wie weit ein Wesen von seinem Platz aus herumläuft (Anteil der Bühnenbreite, je Seite) */
export const spielraum = (fliegt: boolean) => (fliegt ? 0.05 : 0.025);

/** Was der Bogen eines Wesens hergibt */
export interface Art {
  /** hat einen Ablauf »ausruhen« (ohne Angabe: ja) */
  ruht?: boolean;
  /** zweite Bewegung: rennen (weite Wege) oder fliegen (Ausflug in die Luft) */
  zweit?: "fliegen" | "rennen" | null;
  /** die normale Bewegung ist ein Flug: jeder Weg ein flacher Bogen durch die Luft */
  flug?: boolean;
  /** Dauer eines Durchlaufs der Bildfolge in ms: Bewegungen dauern ganze Durchläufe */
  takt?: { laufen: number; eilen: number };
}

export interface Stand {
  tun: Tun;
  /** ms seit Beginn der Tätigkeit (für die Bildfolge) */
  zeit: number;
  /** Dauer der Tätigkeit in ms (wer ausruht, steht rechtzeitig vor dem Ende wieder auf) */
  dauer?: number;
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
  /** Scheitelhöhe eines Flugs (Anteil der Bühnenhöhe), 0 = am Boden */
  hoch: number;
  /** Anflug: beginnt oben und landet (statt Bogen vom Boden zum Boden) */
  landen?: boolean;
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

/** Ab diesem Anteil des Spielraums gilt ein Weg als weit: wer rennen kann, rennt */
const WEIT = 0.55;

export class Wandel {
  private zufall: () => number;
  private jetztAb: Abschnitt;
  private rechts: boolean;
  private grenzen: [number, number];
  private tempo: number;
  /** frühester Beginn der nächsten Spezialaktion (Abklingzeit) */
  private spezialAb = 0;
  /** schwebt am Himmel */
  private fliegt: boolean;
  private groesse: number;

  /**
   * nr: Sichtungsnummer (Saat); x: Platz; spezialMs: Dauer einer Aktionsfolge (läuft einmal);
   * Fliegendes (nach tier.ruhe) hat mehr Spielraum, ist flotter und treibt auf und ab;
   * rechts: Blickrichtung am Anfang; art: was der Bogen hergibt
   */
  constructor(nr: number, tier: Pick<Tier, "ort" | "groesse" | "ruhe">, x: number, private spezialMs: number, rechts: boolean, private art: Art = {}) {
    this.zufall = zufallMit(nr * 2654435761);
    const fliegt = fliegendesTier(tier);
    this.fliegt = fliegt;
    this.groesse = tier.groesse;
    const w = spielraum(fliegt);
    this.grenzen = [Math.max(-w, tier.ort.x[0] - x), Math.min(w, tier.ort.x[1] - x)];
    // Bühnenbreiten je Sekunde: Große schreiten weiter aus, Fliegendes ist flotter
    this.tempo = (0.012 + 0.05 * tier.groesse) * (fliegt ? 1.6 : 1);
    this.rechts = rechts;
    // Ankommen: ein paar Schritte auf den Platz zu; wer vom Boden aus fliegen kann, landet
    const weg = Math.min(this.grenzen[1] - this.grenzen[0], 0.6 * w);
    const von = rechts ? Math.max(this.grenzen[0], -weg) : Math.min(this.grenzen[1], weg);
    const anflug = !fliegt && (art.zweit === "fliegen" || !!art.flug);
    const tun: Tun = anflug && art.zweit === "fliegen" ? "eilen" : "laufen";
    const dauer = this.ganz(tun, Math.max((Math.abs(von) / this.tempo) * 1000 || 600, anflug ? 1400 : 0));
    this.jetztAb = { tun, start: 0, dauer, x0: von, x1: 0, hoch: anflug ? this.flughoehe(0.5) : 0, landen: anflug };
  }

  /** Dauer auf ganze Durchläufe der Bildfolge runden (mindestens einer) */
  private ganz(tun: Tun, ms: number) {
    const takt = tun === "eilen" ? this.art.takt?.eilen : this.art.takt?.laufen;
    return takt ? Math.max(1, Math.round(ms / takt)) * takt : ms;
  }

  /** Scheitelhöhe eines Flugs vom Boden aus: Große steigen höher */
  private flughoehe(z: number) {
    return 0.05 + 0.35 * this.groesse + 0.05 * z;
  }

  private naechster(a: Abschnitt): Abschnitt {
    const z = this.zufall;
    const start = a.start + a.dauer;
    const x = a.x1;
    const w = z();
    const steh = (dauer: number): Abschnitt => ({ tun: "ruhig", start, dauer, x0: x, x1: x, hoch: 0 });
    // nach dem Ausruhen erst einmal wach dastehen
    let tun: Tun = a.tun === "ausruhen" ? "ruhig" : w < 0.4 ? "ruhig" : w < 0.72 ? "laufen" : w < 0.86 ? "spezial" : "ausruhen";
    // die Spezialaktion braucht nach jedem Mal eine Weile, bis sie wieder dran ist
    if (tun === "spezial" && start < this.spezialAb) tun = "ruhig";
    if (tun === "ausruhen" && this.art.ruht === false) tun = "ruhig";
    if (tun === "laufen") {
      const [lo, hi] = this.grenzen;
      const ziel = lo + z() * (hi - lo);
      const weit = Math.abs(ziel - x);
      const wurf = z();
      // Ausflug: wer am Boden steht und fliegen kann, hebt ab und zu ab, auch fast auf der Stelle
      if (this.art.zweit === "fliegen" && !this.fliegt && wurf < 0.35) {
        const dauer = this.ganz("eilen", Math.max(2200, (weit / this.tempo) * 1000));
        return { tun: "eilen", start, dauer, x0: x, x1: ziel, hoch: this.flughoehe(z()) };
      }
      if (weit < 0.004) return steh(2000);
      // weite Wege: rennen, wer rennen kann; Schwebende mit zweitem Flug legen sich ins Zeug
      const eilig = weit > WEIT * (hi - lo) && (this.art.zweit === "rennen" || (this.art.zweit === "fliegen" && this.fliegt));
      const art: Tun = eilig ? "eilen" : "laufen";
      const hoch = this.art.flug && !this.fliegt ? 0.03 + 1.2 * weit : 0;
      const dauer = this.ganz(art, Math.max((weit / (this.tempo * (eilig ? 1.8 : 1))) * 1000, hoch ? 1200 : 0));
      return { tun: art, start, dauer, x0: x, x1: ziel, hoch };
    }
    // Spezialaktion einmal, danach kurz stehen; dann zählt die Abklingzeit
    const dauer = tun === "ruhig" ? 2500 + z() * 3500 : tun === "spezial" ? this.spezialMs + 1500 + z() * 1500 : 5000 + z() * 5000;
    if (tun === "spezial") this.spezialAb = start + dauer + ABKLINGEN_MS[0] + z() * (ABKLINGEN_MS[1] - ABKLINGEN_MS[0]);
    return { tun, start, dauer, x0: x, x1: x, hoch: 0 };
  }

  /** Stand nach alterMs (nur vorwärts; ein Sprung zurück beginnt den Abschnitt nicht neu) */
  stand(alterMs: number): Stand {
    let a = this.jetztAb;
    while (alterMs >= a.start + a.dauer) {
      a = this.naechster(a);
      if (a.x1 !== a.x0) this.rechts = a.x1 > a.x0;
    }
    this.jetztAb = a;
    if ((a.tun === "laufen" || a.tun === "eilen") && a.x1 !== a.x0) this.rechts = a.x1 > a.x0;
    const zeit = Math.max(0, alterMs - a.start);
    const t = a.dauer > 0 ? Math.min(1, zeit / a.dauer) : 1;
    const dx = a.x0 + (a.x1 - a.x0) * t;
    // Fliegendes treibt sanft auf und ab; ein Flug vom Boden aus ist ein Bogen (oder die Landung daraus)
    let dy = this.fliegt ? Math.sin(alterMs / 1700 + this.grenzen[0] * 50) * 0.012 : 0;
    if (a.hoch) dy -= a.hoch * (a.landen ? Math.cos((t * Math.PI) / 2) : Math.sin(t * Math.PI));
    return { tun: a.tun, zeit, dauer: a.dauer, dx, dy, rechts: this.rechts };
  }
}
