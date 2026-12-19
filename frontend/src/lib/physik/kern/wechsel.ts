/**
 * Effektivwerte: was bei Wechselstrom zählt.
 *
 * Eine Wechselspannung geht durch null; ihr Augenblickswert sagt wenig. Für den
 * Unterricht zählt der Effektivwert — die Gleichspannung, die dieselbe Leistung
 * im Widerstand machte: U_eff = √(Mittel von u²) = û/√2 beim Sinus. Er wird über
 * genau eine Periode der Quelle gemittelt, deshalb schwankt er nicht mit.
 *
 * Gleichzeitig ist das die Antwort auf zwei Fragen, die sonst Ärger machten:
 * Ereignisse (»Strom fließt«) dürfen nicht bei jedem Nulldurchgang neu feuern,
 * und ein Lämpchen leuchtet gleichmäßig, weil der Glühfaden den Takt mittelt.
 */
export interface Effektiv {
  /** Effektivwert der Spannung in V. */
  u: number;
  /** Effektivwert des Stroms in A. */
  i: number;
  /** Mittlere Wirkleistung in W (positiv: aufgenommen). */
  p: number;
}

interface Reihe {
  puffer: Float64Array;
  pos: number;
  anzahl: number;
  summe: [number, number, number];
}

export class Effektivwerte {
  private n = 0;
  private reihen = new Map<string, Reihe>();

  /** Wie viele Takte eine Periode hat. Ändert sich die Frequenz, fängt die Mittelung neu an. */
  fenster(n: number) {
    const k = Math.max(2, Math.round(n));
    if (k === this.n) return;
    this.n = k;
    this.reihen.clear();
  }

  buche(id: string, u: number, i: number, p: number) {
    if (!this.n) return;
    let r = this.reihen.get(id);
    if (!r) {
      r = { puffer: new Float64Array(this.n * 3), pos: 0, anzahl: 0, summe: [0, 0, 0] };
      this.reihen.set(id, r);
    }
    const neu = [u * u, i * i, p];
    const o = r.pos * 3;
    for (let k = 0; k < 3; k++) {
      r.summe[k] += neu[k] - (r.anzahl >= this.n ? r.puffer[o + k] : 0);
      r.puffer[o + k] = neu[k];
    }
    r.pos = (r.pos + 1) % this.n;
    r.anzahl = Math.min(this.n, r.anzahl + 1);
  }

  lies(id: string): Effektiv | undefined {
    const r = this.reihen.get(id);
    if (!r || !r.anzahl) return undefined;
    return {
      u: Math.sqrt(Math.max(0, r.summe[0] / r.anzahl)),
      i: Math.sqrt(Math.max(0, r.summe[1] / r.anzahl)),
      p: r.summe[2] / r.anzahl,
    };
  }

  /** Alles vergessen — beim Zurückspulen. */
  leere() {
    this.reihen.clear();
  }
}
