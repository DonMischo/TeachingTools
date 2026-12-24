/** Bild der Synapse: Endknöpfchen, Spalt und nächste Zelle; darauf Bläschen, Botenstoff, Impuls und Leuchten. */
import { band, flaeche, klemme, licht, Maler, setze, straehnen, T, zellen, Z, zufall } from "../auge/formen";
import { tupfe, type Rampenname } from "../stil";
import type { PixelBild } from "../typen";
import { klecks, pixel, type Form } from "../verdauung/malen";
import { ANKUNFT, EMPFAENGER, PLAETZE, PUMPEN, SPALT, WEG, type Art, type Zustand } from "./synapse";

const rund = () => licht(T.nx * T.v * 0.95, T.ny * T.v * 0.95, Math.sqrt(klemme(1 - 0.9 * T.v * T.v)));
/** Unterkante des Endknöpfchens und Oberkante der nächsten Zelle */
const OBEN = SPALT.oben - 3, UNTEN = SPALT.unten + 4;

export function zeichneSynapse(): PixelBild {
  const m = new Maler(320, 240, 1, 0, 0);

  // Spalt: Flüssigkeit zwischen den Zellen
  m.male((x, y) => {
    if (x < 36 || x > 284 || y < OBEN - 2 || y > UNTEN + 2) return false;
    zellen(x, y, 7);
    return setze("fissura-synaptica", "liquor", 0.55 + (Z.d1 < 1 ? 0.2 : 0) - 0.1 * klemme((y - 150) / 20), 0);
  });

  // Axon von oben und Endknöpfchen: außen die Wand, innen das Zellplasma
  const axon = band([[178, -4, 19], [166, 24, 18], [160, 48, 26]]);
  const knopf = flaeche([[160, 36], [204, 46], [246, 68], [277, 100], [286, 126], [276, OBEN], [220, OBEN - 1], [160, OBEN], [100, OBEN - 1], [44, OBEN], [34, 126], [43, 100], [74, 68], [116, 46]]);
  m.male((x, y) => axon(x, y) && setze("axon", "nerv", Math.abs(T.v) > 0.8 ? 0.2 : 0.2 + 0.6 * rund() + 0.2 * straehnen(T.s, T.quer, 3, 18, 3), 2));
  m.male((x, y) => {
    if (!knopf(x, y)) return false;
    const seite = T.nx * -0.5 + T.ny * -0.6;
    if (T.rand < 4.5) return setze("bulbus-terminalis", "nerv", T.rand < 1.5 ? 0.3 : 0.62 + 0.3 * seite, 3);
    zellen(x, y, 6);
    const korn = Z.d1 < 1.2 && Z.h < 0.4 ? -0.16 : 0;
    return setze("bulbus-terminalis", "hirnstamm", 0.7 + 0.3 * seite * klemme(1 - T.rand / 22) - 0.18 * klemme(1 - T.rand / 14) + korn, 3);
  });

  // Mitochondrien mit gefalteter Innenwand
  for (const [x0, y0, x1, y1] of [[88, 78, 122, 64], [196, 64, 234, 78], [244, 100, 266, 122], [56, 122, 64, 101]]) {
    const b = band([[x0, y0, 7], [(x0 + x1) / 2, (y0 + y1) / 2, 9], [x1, y1, 7]]);
    m.male((x, y) => {
      if (!b(x, y)) return false;
      const falte = Math.abs(((T.s + 2.2 * Math.sin(T.quer / 2.2)) % 6) - 3) < 1.1 && Math.abs(T.v) < 0.62;
      return setze("mitochondrion", "leber", Math.abs(T.v) > 0.74 ? 0.25 + 0.6 * rund() : falte ? 0.92 : 0.45, 4);
    });
  }

  // Ruheplätze der Bläschen: antippbar, das Bläschen selbst wird darüber gezeichnet
  for (const [cx, cy] of PLAETZE) m.male((x, y) => (x - cx) ** 2 + (y - cy) ** 2 < 78 && setze("vesicula-synaptica", "hirnstamm", 0.7, 3));

  // Pumpen in der Wand des Endknöpfchens: zwei Säulen mit einem Kanal dazwischen
  for (const px of PUMPEN) for (const s of [-1, 1]) {
    const b = band([[px + s * 5, OBEN - 9, 3.4], [px + s * 4, OBEN + 1, 4]]);
    m.male((x, y) => b(x, y) && setze("transporter-neurotransmitter", "pfortader", 0.25 + 0.7 * rund(), 4));
  }

  // Nächste Zelle mit Empfängern
  const zelle = flaeche([[-10, UNTEN], [80, UNTEN - 1], [160, UNTEN], [240, UNTEN - 1], [330, UNTEN], [330, 250], [-10, 250]], false);
  m.male((x, y) => {
    if (!zelle(x, y)) return false;
    if (y < UNTEN + 6) return setze("dendritum", "druese", y < UNTEN + 2 ? 0.8 : Math.floor(x / 3) % 2 ? 0.45 : 0.3, 3);
    zellen(x, y, 6);
    return setze("dendritum", "druese", 0.62 - 0.4 * klemme((y - 180) / 70) + (Z.d1 < 1.2 && Z.h < 0.5 ? -0.15 : 0) + 0.18 * straehnen(x, y, 4, 24, 11), 2);
  });
  for (const [x0, y0] of [[76, 214], [252, 208]]) {
    const b = band([[x0 - 16, y0 + 3, 6], [x0, y0, 9], [x0 + 16, y0 + 2, 6]]);
    m.male((x, y) => b(x, y) && setze("mitochondrion", "leber", Math.abs(T.v) > 0.7 ? 0.3 + 0.5 * rund() : Math.floor(T.s / 3) % 2 ? 0.8 : 0.4, 3));
  }
  // Becher: unten rund, oben offen; genau ein Teilchen passt hinein
  for (const ex of EMPFAENGER) {
    const becher = band([[ex - 6, SPALT.unten - 4, 2.2], [ex - 5.5, SPALT.unten + 2, 2.6], [ex, SPALT.unten + 6, 3], [ex + 5.5, SPALT.unten + 2, 2.6], [ex + 6, SPALT.unten - 4, 2.2]]);
    const fuss = band([[ex, SPALT.unten + 5, 3.5], [ex, SPALT.unten + 14, 3]]);
    m.male((x, y) => fuss(x, y) && setze("receptor-synapticus", "lymphe", 0.15 + 0.6 * rund(), 4));
    m.male((x, y) => becher(x, y) && setze("receptor-synapticus", "lymphe", 0.25 + 0.7 * rund(), 4));
  }

  // Stützzellen schließen den Spalt an beiden Seiten
  for (const s of [-1, 1]) {
    const cx = 160 + s * 132;
    const b = band([[160 + s * 166, 118, 10], [cx + s * 14, 138, 13], [cx + s * 2, 157, 14], [cx + s * 10, 180, 11], [160 + s * 166, 196, 6]]);
    m.male((x, y) => {
      if (!b(x, y)) return false;
      zellen(x, y, 5);
      return setze("gliocytus", "lymphe", 0.04 + 0.4 * rund() + (Z.d1 < 1 ? -0.1 : 0.04) + 0.08 * zufall(x | 0, y | 0), 5);
    });
  }
  return m.fertig(["axon", "bulbus-terminalis"], ["vesicula-synaptica"]);
}

/** Die Zeichen der Stoffe: Form und Farbe, nie nur die Farbe. */
const STOFF_ZEICHEN: Record<Art, [Form, Rampenname]> = { bote: ["kreis", "arterie"], nach: ["quadrat", "galle"], block: ["dreieck", "fett"] };

export function punktbild(art: Art): PixelBild {
  const bild = { breite: 11, hoehe: 11, ids: new Uint16Array(121), teile: [], farben: new Uint8ClampedArray(484) };
  klecks(bild, 5, 5, 4, STOFF_ZEICHEN[art][1], STOFF_ZEICHEN[art][0]);
  return bild;
}

/** Ein Bläschen: runde Hülle, darin so viele Punkte, wie noch Botenstoff darin ist. */
function blaeschen(b: PixelBild, cx: number, cy: number, voll: number, offen: boolean) {
  for (let dy = -9; dy <= 9; dy++) for (let dx = -9; dx <= 9; dx++) {
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d > 9 || (offen && dy > 4 && Math.abs(dx) < 5)) continue;
    const hell = -0.5 * dx - 0.6 * dy;
    const stufe = d > 8 ? 0 : d > 6.3 ? (hell > 2 ? 4 : 2) : hell > 3 ? 5 : 4;
    pixel(b, cx + dx, cy + dy, d > 6.3 ? "niere" : "haut", stufe);
  }
  const orte = [[-3, -2], [2, -3], [0, 1], [-3, 3], [3, 2], [0, -5]];
  for (let k = 0; k < voll; k++) for (const [ex, ey] of [[0, 0], [1, 0], [0, 1], [1, 1]]) pixel(b, cx + orte[k][0] + ex - 0.5, cy + orte[k][1] + ey - 0.5, "arterie", ex + ey ? 2 : 4);
}

/** Bildpunkte eines Teils aufhellen; `staerke` je Stelle 0 … 1. */
function leuchte(b: PixelBild, teile: string[], staerke: (x: number, y: number) => number) {
  const an = b.teile.map(t => teile.includes(t.teil));
  for (let i = 0; i < b.ids.length; i++) {
    if (!b.ids[i] || !an[b.ids[i] - 1]) continue;
    const p = staerke(i % 320, Math.floor(i / 320));
    if (p <= 0) continue;
    const k = i * 4, f = b.farben;
    f[k] += (255 - f[k]) * p; f[k + 1] += (238 - f[k + 1]) * p; f[k + 2] += (90 - f[k + 2]) * p * 0.85;
  }
}

export function mitSynapse(stand: PixelBild, s: Zustand): PixelBild {
  const bild = { ...stand, farben: stand.farben.slice() };

  // Der Impuls läuft das Axon hinab und über die Wand des Endknöpfchens.
  const seit = s.impuls === null ? Infinity : s.takt - s.impuls;
  if (seit <= ANKUNFT + 3) {
    const vorn = (seit / ANKUNFT) * OBEN;
    leuchte(bild, ["axon", "bulbus-terminalis", "vesicula-synaptica"], (_, y) => klemme(1.4 - Math.abs(y - vorn) / 14) * 0.9);
  }
  // Die nächste Zelle feuert: Das Leuchten läuft nach unten weg.
  if (s.gefeuert !== null && s.takt - s.gefeuert < 24) {
    const vorn = UNTEN + (s.takt - s.gefeuert) * 3.6;
    leuchte(bild, ["dendritum"], (_, y) => klemme(1.3 - Math.abs(y - vorn) / 15) * 0.95);
  }

  s.blaeschen.forEach((v, i) => {
    let [x, y] = PLAETZE[i];
    let offen = false;
    if (v.los !== null) {
      const t = s.takt - v.los, p = klemme(t < WEG + 6 ? t / WEG : 1 - (t - WEG - 6) / WEG), ziel = SPALT.oben - 11;
      offen = t >= WEG && t < WEG + 6;
      y += (ziel - y) * p;
    }
    blaeschen(bild, Math.round(x), Math.round(y), v.voll, offen);
    // Offen verschmilzt es mit der Wand: ein Durchlass zum Spalt.
    if (offen) for (let dx = -4; dx <= 4; dx++) for (let dy = 8; dy <= 15; dy++) tupfe(bild.farben, (Math.round(y) + dy) * 320 + Math.round(x) + dx, "liquor", 3);
  });

  // Gehemmte Pumpen: ein Pfropfen mit Kreuz verschließt den Kanal.
  if (s.stoff === "haelt") for (const px of PUMPEN) {
    klecks(bild, px, SPALT.oben - 1, 6, "mark");
    for (let d = -3; d <= 3; d++) { pixel(bild, px + d, SPALT.oben - 1 + d, "arterie", 1); pixel(bild, px + d, SPALT.oben - 1 - d, "arterie", 1); }
  }
  for (const t of s.teilchen) klecks(bild, t.x, t.y, t.art === "bote" ? 3.2 : 3.8, STOFF_ZEICHEN[t.art][1], STOFF_ZEICHEN[t.art][0]);
  return bild;
}

