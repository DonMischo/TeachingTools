/** Im Chloroplasten: Lichtfang an den Grana, Wasserspaltung, Zuckerbau, Stärke. */
import { BAUPLATZ, GRANA, STAERKE } from "./chloroplast";
import { ZIEL_CHLOROPLAST } from "./gewebe";
import type { EreignisArt, Umwelt } from "./modell";
import { brutto } from "./modell";
import { Schwarm, ZELLE_PHASE, type Punkt, type Stufe } from "./teilchen";

/** Körper-System (u, v) des Ziel-Chloroplasten in Welt-µm. */
export const imChloroplast = (u: number, v: number): Punkt => ({ x: ZIEL_CHLOROPLAST.x + u, y: ZIEL_CHLOROPLAST.y + v, phase: ZELLE_PHASE });
export const BAU = imChloroplast(BAUPLATZ.u, BAUPLATZ.v);
/** Stapel der vorderen Ebene. */
export const VORN = GRANA.map((g, i) => ({ g, i })).filter((x) => !x.g.hinten);
/** Hier treffen sich zwei Sauerstoffatome. */
const TREFF = imChloroplast(-2.05, -0.62);
const V = 1.3;

export class ChloroplastStufe implements Stufe {
  readonly schwarm = new Schwarm(45, { co2: 8, o2: 8, wasser: 7, licht: 12, zucker: 7, energie: 14, o: 7 }, 37);
  /** Zeit, bis zu der ein Granum oder der Bauplatz leuchtet. */
  readonly leuchtet = new Map<number, number>();
  bauBlitz = 0;
  uhr = 0;
  private photonen = 0;
  /** Fertige Zucker, die noch nicht wissen, wohin. */
  private fertig: number[] = [];
  private atom = false;
  private frisch = false;

  leeren(): void {
    this.schwarm.leeren();
    this.leuchtet.clear();
    this.fertig = [];
    this.photonen = this.uhr = this.bauBlitz = 0;
    this.atom = this.frisch = false;
  }

  private stapel(): { i: number; p: Punkt } {
    const { g, i } = this.schwarm.aus(VORN);
    return { i, p: imChloroplast(g.u, g.v) };
  }

  /** Wasser → Granum → ein halbes O₂ und Energie zum Bauplatz; dazu CO₂ von rechts. */
  private fixieren(): void {
    const s = this.schwarm, ziel = this.stapel();
    s.neu("wasser", [imChloroplast(-3.4, 1.5 + s.zw(-0.2, 0.2)), imChloroplast(-2.2, 0.9), ziel.p], V, {
      fertig: () => {
        this.leuchtet.set(ziel.i, this.uhr + 0.4);
        this.sauerstoff(ziel.p);
        for (let k = 0; k < 2; k++) {
          const hoch = s.zw(-0.5, -0.2);
          const mitte: Punkt = { x: (ziel.p.x + BAU.x) / 2 + s.zw(-0.2, 0.2), y: (ziel.p.y + BAU.y) / 2 + hoch, phase: ZELLE_PHASE };
          s.neu("energie", [ziel.p, mitte, BAU], V * 1.6, { warte: k * 0.18, fertig: () => { this.bauBlitz = this.uhr + 0.25; } });
        }
      },
    });
    const v = s.zw(-0.5, 0.4);
    s.neu("co2", [imChloroplast(3.5, v + s.zw(-0.4, 0.4)), imChloroplast(2.4, v), BAU], V, { warte: s.zw(0, 0.3), fertig: () => { this.bauBlitz = this.uhr + 0.3; } });
  }

  private sauerstoff(von: Punkt): void {
    const s = this.schwarm;
    const erstes = !this.atom;
    this.atom = erstes;
    s.neu("o", [von, { ...TREFF, halt: erstes ? 0.9 : 0 }], V, {
      fertig: erstes ? undefined : () => {
        s.neu("o2", [TREFF, imChloroplast(-2.6, -1.05), imChloroplast(-3.4, -1.6 + s.zw(-0.2, 0.3))], V);
      },
    });
  }

  private zuckerWeg(von: Punkt): void {
    const s = this.schwarm;
    s.neu("zucker", [von, imChloroplast(1.9, 0.95), imChloroplast(2.7, 1.3), imChloroplast(3.4, 1.7 + s.zw(-0.2, 0.2))], V);
  }

  private insKorn(): void {
    const s = this.schwarm, k = s.aus(STAERKE);
    s.neu("zucker", [BAU, imChloroplast(k.u, k.v)], V, { warte: 0.3, fertig: () => { this.bauBlitz = 0; } });
  }

  ereignis(e: EreignisArt, u: Umwelt): void {
    const s = this.schwarm;
    switch (e) {
      case "fixiert": this.fixieren(); break;
      case "zuckerFertig": this.fertig.push(this.uhr); this.bauBlitz = this.uhr + 0.8; break;
      case "staerkeAuf": if (this.fertig.length) { this.fertig.shift(); this.insKorn(); } break;
      case "zuckerRaus":
        if (this.fertig.length) { this.fertig.shift(); this.zuckerWeg(BAU); }
        else if (!this.frisch) this.zuckerWeg(BAU);
        this.frisch = false;
        break;
      case "staerkeAb": {
        const k = s.aus(STAERKE);
        this.zuckerWeg(imChloroplast(k.u, k.v));
        this.frisch = true;
        break;
      }
      case "co2Raus": {
        const v = s.zw(-0.6, 0.6);
        s.neu("co2", [imChloroplast(s.zw(0, 1), v), imChloroplast(2.6, v), imChloroplast(3.5, v + s.zw(-0.5, 0.5))], V);
        break;
      }
      case "o2Rein":
        if (brutto(u) <= 0) s.neu("o2", [imChloroplast(-3.4, -1.5), imChloroplast(-2.2, -0.9), imChloroplast(s.zw(-1.5, 0), s.zw(-0.5, 0.3))], V);
        break;
    }
  }

  schritt(dt: number, u: Umwelt): void {
    const s = this.schwarm;
    this.uhr += dt;
    this.photonen = Math.min(2, this.photonen + (dt * 7 * u.licht) / 2000);
    while (this.photonen >= 1) {
      this.photonen--;
      const ziel = this.stapel();
      const hoch = 1.75 + (ziel.p.y - ZIEL_CHLOROPLAST.y);
      s.neu("licht", [{ x: ziel.p.x - hoch * 0.44, y: ziel.p.y - hoch }, ziel.p], 2.4, { fertig: () => this.leuchtet.set(ziel.i, this.uhr + 0.5) });
    }
    // Wer länger wartet, wandert hinaus
    while (this.fertig.length && this.uhr - this.fertig[0] > 1.5) { this.fertig.shift(); this.zuckerWeg(BAU); }
    s.schritt(dt);
  }
}
