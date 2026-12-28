/** Der Wurm auf dem Beamer: Der Server schickt etwa fünfmal je Sekunde Punkte, hier wird daraus weiche Bewegung. */
import type { WurmBild } from "./live";

export const GLIEDER = 16, ABSTAND = 0.24, SPUR = 60;
/** Sekunden, die die goldene Welle und der Schmerz laufen (beide langsam: nichts blitzt) */
export const GOLD_DAUER = 2.2, SCHMERZ_DAUER = 1.6;

const drehe = (von: number, nach: number, a: number) => von + (((nach - von + 540) % 360) - 180) * a;

export class Koerper {
  x: number; y: number; k: number;
  glieder: { x: number; y: number }[];
  lx: number; ly: number;
  /** 0 bis 1: Das Licht geht weich aus und am neuen Ort weich an */ kraft = 0;
  /** Sekunden seit dem Ereignis */ gold = 99; schmerz = 99; zug = 99;
  nebel = 0;
  /** Leuchtspur: x, y, Alter */ spur: { x: number; y: number; alter: number }[] = [];
  zeit = Math.random() * 100;
  private lichter: number; private stoesse: number;

  constructor(private ziel: WurmBild) {
    const w = (ziel.k * Math.PI) / 180;
    this.x = ziel.x; this.y = ziel.y; this.k = ziel.k; this.lx = ziel.lx; this.ly = ziel.ly;
    this.lichter = ziel.zeiten.length; this.stoesse = ziel.schmerz;
    this.glieder = Array.from({ length: GLIEDER }, (_, i) => ({ x: ziel.x - i * ABSTAND * Math.cos(w), y: ziel.y - i * ABSTAND * Math.sin(w) }));
  }

  setze(w: WurmBild) {
    if (w.x !== this.ziel.x || w.y !== this.ziel.y) this.zug = 0;
    if (w.zeiten.length > this.lichter) this.gold = 0;
    if (w.schmerz > this.stoesse) this.schmerz = 0;
    this.lichter = w.zeiten.length; this.stoesse = w.schmerz;
    this.ziel = w;
  }

  tick(dt: number) {
    const w = this.ziel, a = 1 - Math.exp(-dt * 5);
    this.zeit += dt; this.gold += dt; this.schmerz += dt; this.zug += dt;
    this.x += (w.x - this.x) * a; this.y += (w.y - this.y) * a; this.k = drehe(this.k, w.k, a);
    this.nebel += ((w.ueberlast ? 1 : 0) - this.nebel) * (1 - Math.exp(-dt * 1.6));
    if (this.lx !== w.lx || this.ly !== w.ly) {
      this.kraft = Math.max(0, this.kraft - dt * 1.4);
      if (this.kraft === 0) { this.lx = w.lx; this.ly = w.ly; }
    } else this.kraft = Math.min(1, this.kraft + dt * 0.9);

    const g = this.glieder;
    g[0] = { x: this.x, y: this.y };
    for (let i = 1; i < GLIEDER; i++) {
      const v = g[i - 1], p = g[i], d = Math.hypot(p.x - v.x, p.y - v.y) || 1e-6;
      if (d > ABSTAND) g[i] = { x: v.x + ((p.x - v.x) * ABSTAND) / d, y: v.y + ((p.y - v.y) * ABSTAND) / d };
    }
    for (const s of this.spur) s.alter += dt;
    const ende = g[GLIEDER - 1], letzte = this.spur[0];
    if (!letzte || Math.hypot(letzte.x - ende.x, letzte.y - ende.y) > 0.22) {
      this.spur.unshift({ ...ende, alter: 0 });
      if (this.spur.length > SPUR) this.spur.pop();
    }
  }
}
