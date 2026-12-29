/** Das Spiel ohne Sitzung: rechnet die Arena im Browser und schickt dieselben Nachrichten wie der Server. */
import type { Feld, Phase, Rang } from "./feld";
import { TAKT, Welt } from "./welt";

export class Allein {
  private welt!: Welt; private rest = 0; private phase: Phase = "frei"; private ich: number | null = null; private uebrig = 0; private wer = "";
  constructor(private feld: Feld, private saat: () => number = () => Math.floor(Math.random() * 2 ** 31)) { this.neu(false, 0); }

  /** mit = selbst mitspielen; sonst spielen nur die Computer-Löcher, als Vorschau */
  neu(mit: boolean, dauer: number) {
    this.welt = new Welt(this.saat()); this.ich = mit ? this.welt.dazu("Du").id : null; this.welt.botsAuf(8);
    this.phase = mit ? "runde" : "frei"; this.rest = dauer; this.uebrig = 0; this.welt.neu = []; this.wer = this.namen();
    this.feld.nimm({ ...this.kopf(), voll: [...this.welt.sterne].map(([i, s]) => [i, ...s]), wer: JSON.parse(this.wer), ich: this.ich, nova: null, rang: this.rang() });
  }
  steuere(x: number, y: number, jet: boolean) { const q = this.ich !== null && this.welt.loecher.get(this.ich); if (q) { q.zx = x; q.zy = y; q.jet = jet; } }
  rechne(dt: number) {
    if (this.phase === "ende") return;
    this.uebrig = Math.min(.5, this.uebrig + dt);
    while (this.uebrig >= TAKT && this.phase as Phase !== "ende") {
      this.uebrig -= TAKT; this.welt.schritt(); const e = this.welt.neu; this.welt.neu = [];
      if (this.phase === "runde" && (this.rest -= TAKT) <= 0) { this.phase = "ende"; this.rest = 0; }
      this.feld.nimm({ ...this.kopf(), e, ...(this.welt.takt % 15 === 0 || this.phase === "ende" ? { rang: this.rang() } : {}) });
    }
  }
  private namen() { return JSON.stringify(Object.fromEntries([...this.welt.loecher.values()].map(q => [q.id, [q.name, q.bot]]))); }
  private kopf() { return { typ: "l" as const, t: this.welt.takt, h: this.welt.lage(), w: this.welt.weit, ph: this.phase, rest: Math.ceil(this.rest) }; }
  private rang(): Rang[] { return [...this.welt.loecher.values()].sort((a, b) => b.hoch - a.hoch).map(q => [q.name, Math.round(q.hoch), q.beute, q.bot, q.id]); }
}
