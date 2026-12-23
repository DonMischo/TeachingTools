/** Teilchen in der Ziel-Palisadenzelle: durch die Wand, zu den Chloroplasten und Mitochondrien. */
import type { Chloroplast, Gewebe, Palisade } from "./gewebe";
import type { EreignisArt, Umwelt } from "./modell";
import { brutto } from "./modell";
import { Schwarm, ZELLE_PHASE, type Punkt, type Stufe } from "./teilchen";

type Ort = { x: number; y: number };
const V = 7;

export class ZellStufe implements Stufe {
  readonly schwarm = new Schwarm(45, { co2: 12, o2: 12, wasser: 9, zucker: 9, licht: 12, dampf: 5 }, 23);
  private readonly z: Palisade;
  private readonly chl: readonly Chloroplast[];
  private photonen = 0;

  /** `mito` liefert die Mitochondrien aus dem gezeichneten Zellbild. */
  constructor(g: Gewebe, private readonly blitz: (c: Chloroplast) => void, private readonly mito: () => readonly Ort[]) {
    this.z = g.palisaden.find((p) => p.id === g.chloroplasten[0].zelle)!;
    const z = this.z;
    this.chl = (g.jeZelle.get(z.id) ?? []).filter((c) => Math.abs(c.x - z.cx) > z.breite * 0.2 || c.y < z.oben + 6 || c.y > z.unten - 6);
  }

  leeren(): void {
    this.schwarm.leeren();
    this.photonen = 0;
  }

  private naechstes(o: Ort): Chloroplast {
    return this.chl.reduce((a, b) => (Math.hypot(b.x - o.x, b.y - o.y) < Math.hypot(a.x - o.x, a.y - o.y) ? b : a));
  }

  /** Weg durch die rechte (1) oder linke (-1) Wand: von innen nach außen und in der Fuge nach unten fort. */
  private durchWand(seite: 1 | -1, y: number): Punkt[] {
    const s = this.schwarm, wand = (h: number) => (seite > 0 ? this.z.rechts(h) : this.z.links(h));
    const fern = Math.min(this.z.unten - 6, y + s.zw(9, 16));
    return [
      { x: wand(y) - seite * 1.8, y, phase: ZELLE_PHASE },
      { x: wand(y) + seite * 0.9, y: y + 0.6, phase: ZELLE_PHASE, halt: 0.3 },
      { x: wand((y + fern) / 2) + seite * s.zw(0.8, 1.8), y: (y + fern) / 2 },
      { x: wand(fern) + seite * s.zw(1, 2.6), y: fern },
    ];
  }

  private unten(x: number): Punkt[] {
    const s = this.schwarm;
    return [{ x, y: this.z.unten - 1.6, phase: ZELLE_PHASE }, { x: x + s.zw(-1, 1), y: this.z.unten + 3, phase: ZELLE_PHASE }, { x: x + s.zw(-5, 5), y: this.z.unten + 13 }];
  }

  private co2Rein(): void {
    const s = this.schwarm;
    const vonUnten = s.rnd() < 0.3;
    const y = s.zw(this.z.oben + 4, this.z.unten - 8);
    const rechte = this.chl.filter((c) => c.x > this.z.cx);
    const c = vonUnten ? s.aus(this.chl.filter((k) => k.y > -22)) : s.aus(rechte);
    const aussen = vonUnten ? this.unten(s.zw(4, 12)) : this.durchWand(1, c.y + s.zw(-3, 3) || y);
    const weg = [{ x: c.x, y: c.y }, ...aussen].map((p): Punkt => ({ ...p, phase: ZELLE_PHASE })).reverse();
    s.neu("co2", weg, V, { fertig: () => this.blitz(c) });
  }

  private hinaus(art: "co2" | "o2", von: Ort, seite: 1 | -1): void {
    this.schwarm.neu(art, [von, ...this.durchWand(seite, von.y + this.schwarm.zw(-2, 2))], V);
  }

  private wasser(): void {
    const s = this.schwarm, c = s.aus(this.chl);
    const weg = this.unten(s.zw(5, 11)).reverse().map((p): Punkt => ({ ...p, phase: ZELLE_PHASE }));
    const mitte: Punkt = { x: this.z.cx + s.zw(-2.5, 2.5), y: s.zw(-30, -14), phase: ZELLE_PHASE };
    s.neu("wasser", s.rnd() < 0.4 ? [...weg, { ...mitte, halt: 0.8 }] : [...weg, mitte, { x: c.x, y: c.y, phase: ZELLE_PHASE }], V);
  }

  private zucker(rein: boolean): void {
    const s = this.schwarm, c = s.aus(this.chl);
    // im Plasma an der Wand entlang nach unten
    const wand = (y: number) => (c.x < this.z.cx ? this.z.links(y) + 2.2 : this.z.rechts(y) - 2.2);
    const weg: Punkt[] = [{ x: c.x, y: c.y }];
    for (let y = c.y + 4; y < this.z.unten - 6; y += 5) weg.push({ x: wand(y), y });
    weg.push(...this.unten(this.z.cx + s.zw(-2, 2)));
    const zelle = weg.map((p): Punkt => ({ ...p, phase: ZELLE_PHASE }));
    s.neu("zucker", rein ? zelle.reverse() : zelle, V);
  }

  private atmen(u: Umwelt): void {
    const s = this.schwarm, liste = this.mito();
    if (!liste.length) return;
    const m = s.aus(liste), c = this.naechstes(m);
    const seite = m.x < this.z.cx ? -1 : 1;
    s.neu("zucker", [{ x: c.x, y: c.y }, { x: m.x, y: m.y, phase: ZELLE_PHASE }], V * 0.6, { klein: true });
    const herein = this.durchWand(seite, m.y + s.zw(-3, 3)).slice(0, 4).reverse().map((p): Punkt => ({ ...p, phase: ZELLE_PHASE }));
    s.neu("o2", [...herein, { x: m.x, y: m.y, phase: ZELLE_PHASE }], V, {
      fertig: () => {
        if (brutto(u) > 0) s.neu("co2", [{ x: m.x, y: m.y }, { x: c.x, y: c.y, phase: ZELLE_PHASE }], V * 0.6, { fertig: () => this.blitz(c) });
        else this.hinaus("co2", m, seite);
      },
    });
  }

  ereignis(e: EreignisArt, u: Umwelt): void {
    const s = this.schwarm;
    const mitte = () => ({ x: this.z.cx + s.zw(-2, 2), y: s.zw(-32, -12) });
    switch (e) {
      case "co2Rein": this.co2Rein(); this.co2Rein(); break;
      case "co2Raus": this.hinaus("co2", mitte(), s.rnd() < 0.6 ? 1 : -1); break;
      case "o2Raus": {
        const links = this.chl.filter((c) => c.x < this.z.cx);
        for (let i = 0; i < 2; i++) this.hinaus("o2", s.aus(links), -1);
        break;
      }
      case "o2Rein": {
        const herein = this.durchWand(s.rnd() < 0.5 ? 1 : -1, s.zw(-36, -12)).reverse().map((p): Punkt => ({ ...p, phase: ZELLE_PHASE }));
        const liste = this.mito();
        s.neu("o2", [...herein, liste.length ? s.aus(liste) : mitte()], V);
        break;
      }
      case "wasserRein": this.wasser(); break;
      case "dampfRaus": s.neu("dampf", this.durchWand(1, s.zw(-40, -8)).slice(1), V * 0.7); break;
      case "veratmet": this.atmen(u); break;
      case "zuckerRaus": this.zucker(false); break;
      case "zuckerRein": this.zucker(true); break;
    }
  }

  schritt(dt: number, u: Umwelt): void {
    const s = this.schwarm;
    this.photonen = Math.min(2, this.photonen + (dt * 8 * u.licht) / 2000);
    while (this.photonen >= 1) {
      this.photonen--;
      const oben = [...this.chl].sort((a, b) => a.y - b.y);
      const c = oben[Math.floor(s.rnd() * (0.4 + 0.6 * s.rnd()) * oben.length)];
      const hoch = c.y + 62;
      s.neu("licht", [{ x: c.x - hoch * 0.44, y: -62 }, { x: c.x, y: c.y }], 28, { fertig: () => this.blitz(c) });
    }
    s.schritt(dt);
  }
}
