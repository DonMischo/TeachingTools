/**
 * Ein Herzschlag als reine Rechnung. Zeit in ms ab Beginn der Vorhofkontraktion.
 * Reihenfolge: Vorhöfe pumpen, Anspannung, Auswurf, Entspannung, Füllung.
 */
export const HF_MIN = 40, HF_MAX = 200;

export type Teilzeit = "vorhof" | "anspannung" | "auswurf" | "entspannung" | "fuellung";
export type Dauern = Record<Teilzeit, number> & { gesamt: number };

const klemme = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
/** Weicher Übergang 0 → 1. */
const sanft = (x: number) => { const u = klemme(x); return u * u * (3 - 2 * u); };

export function dauern(hf: number): Dauern {
  const gesamt = 60000 / hf, auswurf = 413 - 1.7 * hf;
  // Vorhof 100, Anspannung 50, Entspannung 80 ms. Wird es eng, kürzen sie anteilig,
  // damit für die Füllung mindestens ein Viertel der Zeit außerhalb des Auswurfs bleibt.
  const f = Math.min(1, ((gesamt - auswurf) * 0.75) / 230);
  const vorhof = 100 * f, anspannung = 50 * f, entspannung = 80 * f;
  return { gesamt, vorhof, anspannung, auswurf, entspannung, fuellung: gesamt - vorhof - anspannung - auswurf - entspannung };
}

/** Durchschnittswerte Erwachsener: 70 ml in Ruhe, bis 110 ml beim Sprint. */
export function kammer(hf: number) {
  const f = klemme((hf - 70) / 110);
  return { voll: 130 + 20 * f, leer: 60 - 20 * f, schlag: 70 + 40 * f };
}
export const literJeMinute = (hf: number) => (kammer(hf).schlag * hf) / 1000;

export type Zustand = {
  teilzeit: Teilzeit;
  /** 0 … 3: Vorhöfe pumpen, Segelklappen schließen, Kammern pumpen, Kammern füllen sich. */
  abschnitt: number;
  /** ml in der linken Kammer */
  volumen: number;
  /** Öffnung der Klappen 0 (zu) … 1 */
  segel: number; taschen: number;
  /** Zusammengezogen 0 … 1 */
  vorhof: number; kammer: number;
  /** Anteil der Schlagmenge, der in diesem Schlag schon eingeflossen / ausgeworfen ist. */
  ein: number; aus: number;
  druckKammer: number; druckAorta: number;
};

/** Beginn jeder Teilzeit in ms. */
export function beginn(d: Dauern): Record<Teilzeit, number> {
  const anspannung = d.vorhof, auswurf = anspannung + d.anspannung, entspannung = auswurf + d.auswurf;
  return { vorhof: 0, anspannung, auswurf, entspannung, fuellung: entspannung + d.entspannung };
}

/** Wann die Herztöne fallen: »Lub«, wenn die Segelklappen zuschlagen, »Dub« bei den Taschenklappen. */
export function toene(hf: number) {
  const b = beginn(dauern(hf));
  return { lub: b.anspannung, dub: b.entspannung };
}

/** Wo ein Abschnitt steht, wenn man ihn antippt (ms). */
export function abschnittZeit(nr: number, hf: number): number {
  const d = dauern(hf), b = beginn(d);
  return [b.vorhof + d.vorhof * 0.85, b.anspannung + d.anspannung * 0.5, b.auswurf + d.auswurf * 0.5, b.fuellung + d.fuellung * 0.35][nr];
}

/** Aorta: beim Auswurf von 80 auf 120 und zurück auf 100, danach sinkt sie bis 80. */
function aorta(t: number, d: Dauern): number {
  const b = beginn(d);
  if (t >= b.auswurf && t < b.entspannung) {
    const u = (t - b.auswurf) / d.auswurf;
    return u < 0.55 ? 80 + 40 * Math.sin((u / 0.55) * (Math.PI / 2)) : 120 - 20 * sanft((u - 0.55) / 0.45);
  }
  const seit = (t - b.entspannung + d.gesamt) % d.gesamt, u = seit / (d.gesamt - d.auswurf);
  // Kleiner Nachschlag beim Zuschlagen der Klappe.
  const delle = u < 0.2 ? 4 * Math.sin((u / 0.2) * Math.PI) : 0;
  return 100 - 20 * Math.sin(klemme(u) * (Math.PI / 2)) + delle;
}

export function phase(zeit: number, hf: number): Zustand {
  const d = dauern(hf), b = beginn(d), k = kammer(hf);
  const t = ((zeit % d.gesamt) + d.gesamt) % d.gesamt;
  const teilzeit: Teilzeit = t < b.anspannung ? "vorhof" : t < b.auswurf ? "anspannung" : t < b.entspannung ? "auswurf"
    : t < b.fuellung ? "entspannung" : "fuellung";
  const u = (t - b[teilzeit]) / d[teilzeit];
  // Füllung: erst schnell, dann langsam; die letzten 20 % bringen die Vorhöfe.
  const ein = teilzeit === "vorhof" ? 0.8 + 0.2 * sanft(u) : teilzeit === "fuellung" ? 0.8 * (1 - (1 - u) ** 2) : teilzeit === "anspannung" || teilzeit === "auswurf" || teilzeit === "entspannung" ? 1 : 0;
  const aus = teilzeit === "auswurf" ? sanft(u) : teilzeit === "entspannung" ? 1 : 0;
  const volumen = teilzeit === "vorhof" || teilzeit === "fuellung" ? k.leer + ein * k.schlag : k.voll - aus * k.schlag;
  const rampe = Math.min(30, d.vorhof * 0.3, d.fuellung * 0.5, d.auswurf * 0.3);
  const segel = teilzeit === "fuellung" ? sanft((t - b.fuellung) / rampe) : teilzeit === "vorhof" ? sanft((b.anspannung - t) / rampe) : 0;
  const taschen = teilzeit === "auswurf" ? Math.min(sanft((t - b.auswurf) / rampe), sanft((b.entspannung - t) / rampe)) : 0;
  const nachVorhof = (t - b.anspannung) / (d.anspannung + d.auswurf * 0.4);
  const vorhof = teilzeit === "vorhof" ? sanft(u) : nachVorhof >= 0 && nachVorhof < 1 ? 1 - sanft(nachVorhof) : 0;
  const druckAorta = aorta(t, d);
  const druckKammer = teilzeit === "vorhof" ? 7 + 5 * Math.sin(u * Math.PI / 2)
    : teilzeit === "anspannung" ? 12 + (aorta(b.auswurf, d) - 12) * sanft(u)
    : teilzeit === "auswurf" ? druckAorta + 3 * Math.sin(u * Math.PI)
    : teilzeit === "entspannung" ? 5 + (aorta(b.entspannung - 0.001, d) - 5) * (1 - sanft(u))
    : 5 + 2 * u;
  return {
    teilzeit, abschnitt: { vorhof: 0, anspannung: 1, auswurf: 2, entspannung: 3, fuellung: 3 }[teilzeit],
    volumen, segel, taschen, vorhof, kammer: (k.voll - volumen) / k.schlag, ein, aus, druckKammer, druckAorta,
  };
}

/** Liegt ein Zeitpunkt des Schlags im Fenster [von, von + weit)? Läuft über das Schlagende hinweg. */
export const faellt = (ereignis: number, von: number, weit: number, gesamt: number) =>
  weit > 0 && ((ereignis - von) % gesamt + gesamt) % gesamt < weit;

export const ABSCHNITTE = [
  { kurz: "Vorhöfe pumpen", text: "Beide Vorhöfe ziehen sich zusammen. Sie drücken noch einmal Blut in die Kammern." },
  { kurz: "Segelklappen schließen", text: "Die Kammern spannen sich an und die Segelklappen schlagen zu. Noch sind alle Klappen zu, deshalb fließt kein Blut." },
  { kurz: "Kammern pumpen", text: "Der Druck drückt die Taschenklappen auf. Rechts fließt das Blut in die Lunge, links in den Körper." },
  { kurz: "Kammern füllen sich", text: "Die Kammern erschlaffen und die Taschenklappen schließen. Dann öffnen sich die Segelklappen und Blut strömt nach." },
] as const;
