/**
 * Teilchen unter der Lupe: Ionen und Moleküle schwirren, ein Hydroxid-Ion sucht sich das nächste Proton, beide
 * werden Wasser. Ein Teilchen im Bild steht für eine feste Stoffmenge (`einheit`), deshalb stimmt immer, was
 * übrig bleibt. Wasser selbst ist nur angedeutet, sonst sähe man nichts anderes.
 */
import { rng } from "@/lib/bausteine/rng";
import { STOFFE, type StoffId } from "./stoffe";

export type Art = "h3o" | "oh" | "wasser" | "ion" | "molekuel";
export type Teil = {
  id: number; art: Art; text: string; ladung: number;
  /** Stufe der Säure: wie viele Protonen sie schon abgegeben hat */
  stufe: number; stoff?: StoffId;
  x: number; y: number; vx: number; vy: number;
  /** Partner, auf den es zusteuert */
  ziel: number | null;
  /** Restzeit in s, danach verschwindet es (frisches Wasser) */
  rest: number;
};
export type Blitz = { x: number; y: number; alter: number };

const RADIUS: Record<Art, number> = { h3o: 0.03, oh: 0.027, wasser: 0.024, ion: 0.032, molekuel: 0.04 };
export const radius = (t: Pick<Teil, "art">) => RADIUS[t.art];

export class Teilchenwelt {
  teile: Teil[] = [];
  blitze: Blitz[] = [];
  /** so oft ist seit dem Füllen H⁺ + OH⁻ → H₂O (oder eine Protonenübertragung) passiert */
  reaktionen = 0;
  private nr = 1;
  private zufall: () => number;
  private pause = 0;
  /** So viele OH⁻ bleiben neben schwachen Säuren und Basen bestehen (aus dem pH, `gleicheAn`) */
  private sollOH = 0;

  /** Breite 1, Höhe `hoehe` */
  constructor(readonly hoehe = 0.8, saat = 1) { this.zufall = rng(saat); }

  zaehle(f: (t: Teil) => boolean) { return this.teile.reduce((n, t) => n + (f(t) ? 1 : 0), 0); }
  h3o() { return this.zaehle(t => t.art === "h3o"); }
  oh() { return this.zaehle(t => t.art === "oh"); }

  private neu(art: Art, text: string, ladung: number, x: number, y: number, mehr: Partial<Teil> = {}): Teil {
    const w = this.zufall() * Math.PI * 2;
    const t: Teil = { id: this.nr++, art, text, ladung, stufe: 0, x, y, vx: Math.cos(w) * 0.1, vy: Math.sin(w) * 0.1, ziel: null, rest: Infinity, ...mehr };
    this.teile.push(t);
    return t;
  }
  private ort(): [number, number] { return [0.05 + this.zufall() * 0.9, (0.06 + this.zufall() * 0.88) * this.hoehe]; }

  leeren() { this.teile = []; this.blitze = []; this.reaktionen = 0; }

  /**
   * Eine Einheit eines Stoffs dazugeben: starke Säuren und Hydroxide zerfallen gleich in Ionen, schwache bleiben
   * Moleküle. Ohne `von` überall verteilt, sonst an dieser Stelle (Tropfen von oben).
   */
  gib(stoff: StoffId, von?: [number, number]) {
    const s = STOFFE[stoff];
    const bei = (): [number, number] => von
      ? [von[0] + (this.zufall() - 0.5) * 0.12, von[1] + this.zufall() * 0.05]
      : this.ort();
    if (s.kation) this.neu("ion", s.kation.formel, s.kation.ladung, ...bei());
    for (let i = 0; i < (s.oh ?? 0); i++) this.neu("oh", "OH⁻", -1, ...bei());
    if (!s.pks) return;
    if (s.art === "saeure" && s.stark) {
      const n = s.pks.length;
      this.neu("ion", s.stufen![n], s.start - n, ...bei(), { stoff, stufe: n });
      for (let i = 0; i < n; i++) this.neu("h3o", "H₃O⁺", 1, ...bei());
    } else {
      // NH₃ liegt als Base ohne sein zusätzliches Proton vor, Hydrogencarbonat auf der mittleren Stufe
      const stufe = s.art === "base" ? 1 : 0;
      this.neu("molekuel", s.stufen![stufe], s.start - stufe, ...bei(), { stoff, stufe });
    }
  }

  private frei(t: Teil) { return !this.teile.some(o => o.ziel === t.id); }
  private naechster(von: Teil, f: (t: Teil) => boolean): Teil | null {
    let best: Teil | null = null, d = Infinity;
    for (const t of this.teile) {
      if (t === von || t.ziel !== null || !f(t)) continue;
      const e = (t.x - von.x) ** 2 + (t.y - von.y) ** 2;
      if (e < d && this.frei(t)) { best = t; d = e; }
    }
    return best;
  }
  private kannGeben = (t: Teil) => t.art === "molekuel" && !!t.stoff && t.stufe < STOFFE[t.stoff].pks!.length;
  private kannNehmen = (t: Teil) => t.art === "molekuel" && !!t.stoff && t.stufe > 0;

  private stufe(t: Teil, um: 1 | -1) {
    const s = STOFFE[t.stoff!];
    t.stufe += um; t.ladung -= um; t.text = s.stufen![t.stufe];
  }

  /** Schwache Säuren und Basen: ein Proton lösen oder zurücknehmen, bis die Zahl zum pH passt. */
  gleicheAn(sollH3O: number, sollOH: number) {
    this.sollOH = sollOH;
    if (this.pause > 0 || this.teile.some(t => t.ziel !== null)) return;
    const h = this.h3o(), o = this.oh();
    const tu = () => { this.pause = 0.5; };
    if (h < sollH3O && !o) {
      const m = this.teile.find(this.kannGeben);
      if (m) { this.stufe(m, 1); this.neu("h3o", "H₃O⁺", 1, m.x + 0.05, m.y); tu(); }
    } else if (h > sollH3O) {
      const t = this.teile.find(x => x.art === "h3o")!, m = this.naechster(t, this.kannNehmen);
      if (m) { t.ziel = m.id; tu(); }
    }
    if (o < sollOH && !h) {
      const m = this.teile.find(this.kannNehmen);
      if (m) { this.stufe(m, -1); this.neu("oh", "OH⁻", -1, m.x + 0.05, m.y); tu(); }
    }
  }

  /** `feld`: Spannung zwischen den Seiten; positive Ionen wandern dann nach rechts, negative nach links. */
  schritt(dt: number, feld = 0) {
    this.pause = Math.max(0, this.pause - dt);
    const { teile } = this;
    let ueber = this.oh() - this.sollOH - this.zaehle(t => t.art === "oh" && t.ziel !== null);
    for (const t of teile) if (t.ziel === null) {
      if (t.art === "oh") {
        const z = this.naechster(t, x => x.art === "h3o") ?? (ueber > 0 ? this.naechster(t, this.kannGeben) : null);
        if (z) { t.ziel = z.id; ueber--; }
      } else if (t.art === "h3o" && !this.teile.some(x => x.art === "oh")) {
        // Zugegebene Säure trifft auf Ammoniak; Säurereste schwacher Säuren regelt `gleicheAn`
        const z = this.naechster(t, x => x.stoff === "nh3" && x.stufe === 1);
        if (z) t.ziel = z.id;
      }
    }
    const nachId = new Map(teile.map(t => [t.id, t]));
    for (const t of teile) {
      const jagt = t.ziel === null ? undefined : nachId.get(t.ziel);
      if (!jagt) t.ziel = null;
      if (jagt) {
        const dx = jagt.x - t.x, dy = jagt.y - t.y, d = Math.hypot(dx, dy) || 1e-6, v = 0.55;
        t.vx += ((dx / d) * v - t.vx) * Math.min(1, 6 * dt);
        t.vy += ((dy / d) * v - t.vy) * Math.min(1, 6 * dt);
      } else {
        const stoss = 1.1 * Math.sqrt(dt);
        t.vx += (this.zufall() - 0.5) * stoss - t.vx * 1.4 * dt + feld * t.ladung * 0.5 * dt;
        t.vy += (this.zufall() - 0.5) * stoss - t.vy * 1.4 * dt;
      }
      t.x += t.vx * dt; t.y += t.vy * dt;
      const r = radius(t);
      if (t.x < r) { t.x = r; t.vx = Math.abs(t.vx); }
      if (t.x > 1 - r) { t.x = 1 - r; t.vx = -Math.abs(t.vx); }
      if (t.y < r) { t.y = r; t.vy = Math.abs(t.vy); }
      if (t.y > this.hoehe - r) { t.y = this.hoehe - r; t.vy = -Math.abs(t.vy); }
      if (t.rest !== Infinity) t.rest -= dt;
    }
    this.auseinander();
    for (const t of [...teile]) {
      const z = t.ziel === null ? null : nachId.get(t.ziel);
      if (z && Math.hypot(z.x - t.x, z.y - t.y) < (radius(t) + radius(z)) * 1.05) this.treffen(t, z);
    }
    for (const b of this.blitze) b.alter += dt;
    this.blitze = this.blitze.filter(b => b.alter < 0.7);
    this.teile = this.teile.filter(t => t.rest > 0);
  }

  private treffen(t: Teil, z: Teil) {
    t.ziel = null;
    this.reaktionen++;
    this.blitze.push({ x: (t.x + z.x) / 2, y: (t.y + z.y) / 2, alter: 0 });
    const wasser = (x: Teil) => { x.art = "wasser"; x.text = "H₂O"; x.ladung = 0; x.rest = 2.2 + this.zufall(); };
    // Ein Hydroxid-Ion holt sich ein Proton, ein Oxonium-Ion gibt eins ab
    if (z.art === "molekuel") this.stufe(z, t.art === "oh" ? 1 : -1);
    else wasser(z);
    wasser(t);
  }

  /** Teilchen nicht übereinander zeichnen: sanft auseinanderschieben, außer Partner, die sich suchen. */
  private auseinander() {
    const { teile } = this;
    for (let i = 0; i < teile.length; i++) for (let j = i + 1; j < teile.length; j++) {
      const a = teile[i], b = teile[j];
      if (a.ziel === b.id || b.ziel === a.id) continue;
      const min = (radius(a) + radius(b)) * 0.95, dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2), schub = (min - d) * 0.25;
      a.x -= (dx / d) * schub; a.y -= (dy / d) * schub; b.x += (dx / d) * schub; b.y += (dy / d) * schub;
    }
  }
}
