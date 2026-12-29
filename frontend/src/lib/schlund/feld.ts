/**
 * Was gerade zu sehen ist: nimmt die Nachrichten (vom Server oder vom Spiel allein, beide gleich gebaut) und spielt sie
 * mit kurzem Verzug ab. So laufen die Löcher weich, obwohl nur 15 Lagen je Sekunde kommen.
 */
import { TAKT, type Ereignis, type Lage } from "./welt";

export type Phase = "frei" | "runde" | "ende";
/** Name, größte Masse, verschluckte Löcher, Bot, Kennung */
export type Rang = [string, number, number, boolean, number];
export type Nachricht = {
  typ: "l"; t: number; h: Lage[]; w: number; ph: Phase; rest: number; e?: Ereignis[]; rang?: Rang[]; leute?: number;
  voll?: [number, number, number, number][]; wer?: Record<string, [string, boolean]>; ich?: number | null; nova?: [number, number, number] | null;
};
export type Sichtbar = { id: number; x: number; y: number; vx: number; vy: number; m: number; schutz: boolean; jet: boolean };
const VERZUG = .11;

export class Feld {
  sterne = new Map<number, [number, number, number]>(); /** Sterne wurden dazu- oder weggenommen */ geaendert = true;
  namen = new Map<number, [string, boolean]>(); ich: number | null = null; weit = 100; nova: [number, number] | null = null;
  phase: Phase = "frei"; rest = 0; rang: Rang[] = []; leute = 0;
  /** eigene Masse jetzt und die größte dieser Runde; Kennung des Lochs, das einen verschluckt hat */
  masse = 0; hoch = 0; frass: number | null = null; beute = 0;
  sichtbar: Sichtbar[] = [];
  /** für Bild und Ton: was seit dem letzten Bild geschah */
  ereignisse: (Ereignis | ["weg", number, number, number, number])[] = [];
  private wartend: Nachricht[] = []; private jetzt: Nachricht | null = null; private uhr = 0; private neueste = 0;

  nimm(n: Nachricht) {
    if (n.voll) { this.wartend = [n]; this.neueste = n.t * TAKT; this.uhr = this.neueste - VERZUG; this.wende(n); return; }
    if (!this.jetzt) return; // ohne den vollen Stand ist mit Änderungen nichts anzufangen
    this.wartend.push(n); this.neueste = n.t * TAKT;
  }

  private wende(n: Nachricht) {
    if (n.voll) {
      this.sterne = new Map(n.voll.map(([i, x, y, a]) => [i, [x, y, a]])); this.geaendert = true; this.ich = n.ich ?? null; this.nova = n.nova ? [n.nova[0], n.nova[1]] : null;
      this.hoch = 0; this.beute = 0; this.frass = null; this.ereignisse = [];
    }
    if (n.wer) this.namen = new Map(Object.entries(n.wer).map(([i, w]) => [Number(i), w]));
    for (const e of n.e ?? []) {
      if (e[0] === "+") { this.sterne.set(e[1], [e[2], e[3], e[4]]); this.geaendert = true; }
      else if (e[0] === "-") { const s = this.sterne.get(e[1]); if (s) { this.sterne.delete(e[1]); this.geaendert = true; this.ereignisse.push(["weg", e[2], ...s]); } continue; }
      else if (e[0] === "wer") { this.namen = new Map(Object.entries(e[1]).map(([i, w]) => [Number(i), w])); continue; }
      else if (e[0] === "w") this.nova = [e[1], e[2]];
      else if (e[0] === "n") this.nova = null;
      else if (e[0] === "f") { if (e[2] === this.ich) this.frass = e[1]; if (e[1] === this.ich) this.beute++; }
      else if (e[0] === "r" && e[1] === this.ich) this.frass = null;
      this.ereignisse.push(e);
    }
    if (this.ereignisse.length > 400) this.ereignisse.splice(0, this.ereignisse.length - 400); // war der Tab verdeckt, zählt nur das Letzte
    this.jetzt = n; this.phase = n.ph; this.rest = n.rest; this.weit = n.w; if (n.rang) this.rang = n.rang; if (n.leute !== undefined) this.leute = n.leute;
    const q = n.h.find(h => h[0] === this.ich); this.masse = q?.[3] ?? 0; this.hoch = Math.max(this.hoch, this.masse);
  }

  /** Die Uhr weiterstellen und die Lagen dazwischen ausrechnen */
  rechne(dt: number) {
    if (!this.jetzt) return;
    const ziel = this.neueste - VERZUG; this.uhr += dt; this.uhr += (ziel - this.uhr) * Math.min(1, dt * 2);
    if (Math.abs(ziel - this.uhr) > .6) this.uhr = ziel;
    while (this.wartend.length && this.wartend[0].t * TAKT <= this.uhr) { const n = this.wartend.shift()!; if (n !== this.jetzt) this.wende(n); }
    const a = this.jetzt, b = this.wartend[0] === a ? this.wartend[1] : this.wartend[0], von = a.t * TAKT;
    const k = b ? Math.max(0, Math.min(1, (this.uhr - von) / Math.max(TAKT, b.t * TAKT - von))) : 0, dann = new Map(b?.h.map(h => [h[0], h]));
    this.sichtbar = a.h.map(([id, x, y, m, f]) => {
      const n = dann.get(id), dx = n ? n[1] - x : 0, dy = n ? n[2] - y : 0, zeit = b ? Math.max(TAKT, b.t * TAKT - von) : 1;
      if (!n || Math.abs(dx) + Math.abs(dy) > 25) return { id, x, y, vx: 0, vy: 0, m, schutz: (f & 1) > 0, jet: (f & 2) > 0 };
      return { id, x: x + dx * k, y: y + dy * k, vx: dx / zeit, vy: dy / zeit, m: m + (n[3] - m) * k, schutz: (f & 1) > 0, jet: (f & 2) > 0 };
    });
  }
  holeEreignisse() { const e = this.ereignisse; this.ereignisse = []; return e; }
}
