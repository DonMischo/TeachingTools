/**
 * Die Kugeln im Gebirge: Hangabtrieb, Reibung und zufällige Stöße der Wärme (Langevin). Wie schnell die Reaktion läuft,
 * steht nirgends: Es kommt aus der Bewegung heraus und wird im Test an Arrhenius und Boltzmann gemessen.
 */
import { Landschaft, X, Z, type Reaktion } from "./landschaft";

const REIBUNG = 1.4, DT = .03;
/** Ab hier gilt eine Kugel als drüben bzw. zurück; der Abstand verhindert, dass Zittern auf dem Pass zählt */
export const DRUEBEN = 1.1;

export interface Waerme {
  /** bleibt die frei werdende Wärme bei den Kugeln? */ bleibt: boolean;
  /** Wärmekapazität je Kugel */ kapazitaet: number;
  /** Anteil des Unterschieds zur Umgebung, der je Sekunde verloren geht */ verlust: number;
}
export interface Vorgabe { reaktion: Reaktion; anzahl: number; temperatur: number; katalysator?: boolean; waerme?: Waerme; /** Kugeln je Klumpen, 1 = Pulver */ korn?: number; seed?: number }

export const MAX = 600;

function wuerfel(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export class Schar {
  readonly land: Landschaft;
  readonly x = new Float64Array(MAX); readonly z = new Float64Array(MAX); readonly vx = new Float64Array(MAX); readonly vz = new Float64Array(MAX);
  /** auf welcher Seite die Kugel zuletzt angekommen ist */
  readonly seite = new Uint8Array(MAX);
  /** 1 = steckt noch im Klumpen und kann nicht reagieren */
  readonly fest = new Uint8Array(MAX);
  /** Sekunden seit dem letzten Übergang, fürs Aufleuchten */
  readonly frisch = new Float32Array(MAX).fill(99);
  n = 0; zeit = 0;
  /** Temperatur in Stufen (Wärmeenergie k·T) */ T: number; umgebung: number;
  hin = 0; her = 0; ueberKat = 0;
  waerme: Waerme | null; katalysator: boolean;
  private zufall: () => number; private rest: number | null = null; private g = new Float64Array(2); private korn: number; private ueberhang = 0;

  constructor(v: Vorgabe) {
    this.land = new Landschaft(v.reaktion); this.T = this.umgebung = v.temperatur; this.katalysator = !!v.katalysator; this.land.auf = v.katalysator ? 1 : 0;
    this.waerme = v.waerme ?? null; this.korn = v.korn ?? 1; this.zufall = wuerfel(v.seed ?? 1); this.setzeAnzahl(v.anzahl);
  }
  private normal(): number {
    if (this.rest !== null) { const r = this.rest; this.rest = null; return r; }
    const a = Math.sqrt(-2 * Math.log(1 - this.zufall())), b = 2 * Math.PI * this.zufall(); this.rest = a * Math.sin(b); return a * Math.cos(b);
  }
  /** Kugeln dazu (immer ins linke Tal) oder weg */
  setzeAnzahl(n: number) {
    n = Math.max(0, Math.min(MAX, Math.round(n)));
    for (let i = this.n; i < n; i++) {
      this.x[i] = -2.35 + this.zufall() * .7; this.z[i] = (this.zufall() * 2 - 1) * 1.6; const s = Math.sqrt(this.T); this.vx[i] = this.normal() * s; this.vz[i] = this.normal() * s;
      this.seite[i] = 0; this.frisch[i] = 99; this.fest[i] = 0;
    }
    if (this.korn > 1) for (let i = this.n; i < n; i++) if (!this.aussen(i, n)) this.fest[i] = 1;
    this.n = n; if (this.korn > 1) this.klumpen();
  }
  /** In einem Klumpen aus k Kugeln liegt außen etwa der Anteil einer Kugelschale */
  private aussen(i: number, n: number) { const k = Math.min(this.korn, n), schale = Math.ceil(Math.min(k, 3 * Math.cbrt(k * k) - 3 * Math.cbrt(k) + 1)); return i % k < schale; }
  /** Feste Kugeln als dichte Klumpen im linken Tal */
  private klumpen() {
    const k = this.korn, zahl = Math.max(1, Math.ceil(this.n / k));
    for (let i = 0; i < this.n; i++) if (this.fest[i]) {
      const c = Math.floor(i / k), r = .055 * Math.sqrt(i % k), w = (i % k) * 2.39996;
      this.x[i] = -2 + Math.cos(w) * r; this.z[i] = (zahl === 1 ? 0 : -1.3 + 2.6 * c / (zahl - 1)) + Math.sin(w) * r; this.vx[i] = this.vz[i] = 0;
    }
  }
  get drueben() { let s = 0; for (let i = 0; i < this.n; i++) s += this.seite[i]; return s; }

  /** eine Zeitspanne in Modellsekunden weiterrechnen */
  rechne(dt: number) { this.ueberhang += dt; while (this.ueberhang >= DT) { this.ueberhang -= DT; this.schritt(); } }

  private schritt() {
    const { x, z, vx, vz, g, land } = this, a = Math.exp(-REIBUNG * DT), T = Math.max(.02, this.T), s = Math.sqrt(T * (1 - a * a)); let bilanz = 0;
    this.zeit += DT;
    // Der Pass des Katalysators öffnet und schließt sich in gut einer Sekunde
    const ziel = this.katalysator ? 1 : 0; land.auf += Math.max(-DT * .8, Math.min(DT * .8, ziel - land.auf));
    for (let i = 0; i < this.n; i++) {
      this.frisch[i] += DT; if (this.fest[i]) continue;
      // BAOAB: halber Stoß, halber Weg, Wärme, halber Weg, halber Stoß. Trifft die Verteilung auch bei großem Schritt.
      land.gefaelle(x[i], z[i], g); vx[i] -= g[0] * DT / 2; vz[i] -= g[1] * DT / 2;
      x[i] += vx[i] * DT / 2; z[i] += vz[i] * DT / 2; vx[i] = vx[i] * a + s * this.normal(); vz[i] = vz[i] * a + s * this.normal(); x[i] += vx[i] * DT / 2; z[i] += vz[i] * DT / 2;
      x[i] = Math.max(-X, Math.min(X, x[i])); z[i] = Math.max(-Z, Math.min(Z, z[i]));
      land.gefaelle(x[i], z[i], g); vx[i] -= g[0] * DT / 2; vz[i] -= g[1] * DT / 2;
      if (!this.seite[i] && x[i] > DRUEBEN) { this.seite[i] = 1; this.hin++; this.frisch[i] = 0; bilanz++; if (z[i] < 0) this.ueberKat++; if (this.korn > 1) this.loese(i); }
      else if (this.seite[i] && x[i] < -DRUEBEN) { this.seite[i] = 0; this.her++; this.frisch[i] = 0; bilanz--; }
    }
    const w = this.waerme;
    if (w?.bleibt && this.n) { this.T += -land.art.dH * bilanz / (w.kapazitaet * this.n) - (this.T - this.umgebung) * w.verlust * DT; this.T = Math.max(.1, Math.min(4, this.T)); }
    else this.T = this.umgebung;
  }
  /** Reagiert eine Kugel von außen, liegt im selben Klumpen die nächste frei */
  private loese(i: number) { const k = this.korn, c = Math.floor(i / k) * k; for (let j = Math.min(this.n, c + k) - 1; j >= c; j--) if (this.fest[j]) { this.fest[j] = 0; return; } }

  /** kurz und kräftig erwärmen: das Streichholz */
  erwaerme(um: number) { this.T = Math.min(3.4, this.T + um); }
  /** Energie einer Kugel über dem linken Talboden: Lage und Schwung in Laufrichtung */
  energie(i: number) { return this.land.hoehe(this.x[i], this.z[i]) + (this.vx[i] ** 2 + this.vz[i] ** 2) / 2; }
}
