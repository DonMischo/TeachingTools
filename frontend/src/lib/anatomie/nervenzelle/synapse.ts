/**
 * Die Synapse als Teilchenmodell, Maße in Bildpunkten des Bildes (320 × 240). Die Teilchen bewegen
 * sich zufällig im Spalt, nichts zieht sie. Gleicher Startwert, gleicher Ablauf.
 */
export type Stoff = "keiner" | "ahmt" | "besetzt" | "haelt";
export type Art = "bote" | "nach" | "block";

export const SPALT = { x0: 46, x1: 274, oben: 144, unten: 167 };
export const EMPFAENGER = Array.from({ length: 8 }, (_, i) => 62 + i * 28);
const EMPFAENGER_Y = 167;
export const PUMPEN = [58, 130, 190, 262];
/** Ruheplätze der Bläschen im Endknöpfchen; die unteren sechs können an die Wand. */
export const PLAETZE: [number, number][] = [
  [84, 116], [106, 122], [150, 120], [170, 115], [214, 122], [236, 116],
  [92, 96], [116, 91], [128, 111], [141, 92], [182, 95], [193, 112], [206, 91], [229, 98],
];
const JE_BLAESCHEN = 6;
export const BOTEN = PLAETZE.length * JE_BLAESCHEN;
/** So viele Empfänger müssen zugleich besetzt sein. */
export const NOETIG = 5;
/** Schritte, bis der Impuls unten ist, und bis ein Bläschen an der Wand ist. */
export const ANKUNFT = 12, WEG = 10;

export type Teilchen = {
  art: Art; x: number; y: number;
  /** Nummer des Empfängers, an dem es sitzt. */
  an: number | null;
  /** bis zu diesem Schritt bleibt es sitzen oder kann nicht andocken */
  bis: number;
  /** ab diesem Schritt kann eine Pumpe es holen */
  reif: number;
  /** Pumpe, zu der es gerade gleitet */
  holt?: number;
};
export type Blaeschen = { voll: number; los: number | null };
export type Zustand = {
  stoff: Stoff; saat: number; takt: number;
  /** Schritt, in dem der letzte Impuls geschickt wurde */
  impuls: number | null;
  blaeschen: Blaeschen[];
  teilchen: Teilchen[];
  /** zurückgeholt und noch nicht wieder verpackt */
  vorrat: number;
  freigesetzt: number; geholt: number;
  /** Schritt, seit dem die nächste Zelle zuletzt zu feuern begann */
  gefeuert: number | null;
};

/** Zufall mit Zustand (mulberry32). */
function wuerfel(saat: number) {
  let s = saat >>> 0;
  const zahl = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { zahl, stand: () => s };
}

export const besetzt = (s: Zustand) => s.teilchen.filter(t => t.an !== null && t.art !== "block").length;
export const feuert = (s: Zustand) => besetzt(s) >= NOETIG;

export function anfang(saat = 1, stoff: Stoff = "keiner"): Zustand {
  const w = wuerfel(saat);
  const frei = (art: Art): Teilchen => ({
    art, x: SPALT.x0 + w.zahl() * (SPALT.x1 - SPALT.x0), y: SPALT.oben + w.zahl() * (SPALT.unten - SPALT.oben), an: null, bis: 0, reif: 0,
  });
  const fremd: Teilchen[] = stoff === "ahmt" ? Array.from({ length: 12 }, () => frei("nach"))
    // Der fremde Stoff ist schon eine Weile da: Fünf Empfänger sind bereits belegt.
    : stoff === "besetzt" ? [0, 2, 3, 5, 6].map(an => ({ art: "block" as const, x: EMPFAENGER[an], y: EMPFAENGER_Y, an, bis: Infinity, reif: 0 }))
      : [];
  return {
    stoff, saat: w.stand(), takt: 0, impuls: null, teilchen: fremd, vorrat: 0, freigesetzt: 0, geholt: 0, gefeuert: null,
    blaeschen: PLAETZE.map(() => ({ voll: JE_BLAESCHEN, los: null })),
  };
}

export const schicke = (s: Zustand): Zustand => ({ ...s, impuls: s.takt });

export function schritt(s: Zustand): Zustand {
  const w = wuerfel(s.saat), takt = s.takt + 1;
  let { vorrat, freigesetzt, geholt, gefeuert } = s;
  const vorher = feuert(s);
  const blaeschen = s.blaeschen.map(b => ({ ...b }));
  const teilchen = s.teilchen.map(t => ({ ...t }));

  // Ist der Impuls unten, machen sich drei oder vier volle Bläschen der unteren Reihe auf den Weg.
  if (s.impuls !== null && takt === s.impuls + ANKUNFT) {
    const bereit = (ab: number, bis: number) => blaeschen.slice(ab, bis).filter(b => b.voll === JE_BLAESCHEN && b.los === null);
    const nimm = (aus: Blaeschen[]) => { if (aus.length) aus[Math.floor(w.zahl() * aus.length)].los = takt; };
    // Eines links, eines in der Mitte, eines rechts, manchmal noch ein viertes.
    nimm(bereit(0, 2)); nimm(bereit(2, 4)); nimm(bereit(4, 6));
    if (w.zahl() < 0.5) nimm(bereit(0, 6));
  }
  blaeschen.forEach((b, i) => {
    if (b.los === null || takt < b.los + WEG) return;
    if (b.voll) {
      for (let k = 0; k < b.voll; k++) teilchen.push({ art: "bote", x: PLAETZE[i][0] + (w.zahl() - 0.5) * 12, y: SPALT.oben + w.zahl() * 9, an: null, bis: 0, reif: takt + 45 });
      freigesetzt += b.voll;
      b.voll = 0;
    // Offen an der Wand, dann zurück auf seinen Platz.
    } else if (takt >= b.los + 2 * WEG + 6) b.los = null;
  });

  const belegt = new Set(teilchen.map(t => t.an));
  const bleiben = teilchen.filter(t => {
    if (t.holt !== undefined) {
      // In ein paar Schritten in die Pumpe gleiten, erst dort ist es zurückgeholt.
      const dx = PUMPEN[t.holt] - t.x, dy = SPALT.oben - t.y, weit = Math.sqrt(dx * dx + dy * dy);
      if (weit < 5) { vorrat++; geholt++; return false; }
      t.x += (dx / weit) * 5; t.y += (dy / weit) * 5;
      return true;
    }
    if (t.an !== null) {
      if (takt < t.bis) return true;
      t.an = null; t.bis = takt + 8; t.y = SPALT.unten - 5; t.reif = Math.min(t.reif, takt);
    }
    // Zufallsschritt; an den Wänden wird zurückgeworfen.
    t.x += (w.zahl() - 0.5) * 11; t.y += (w.zahl() - 0.5) * 11;
    if (t.x < SPALT.x0) t.x = 2 * SPALT.x0 - t.x;
    if (t.x > SPALT.x1) t.x = 2 * SPALT.x1 - t.x;
    if (t.y < SPALT.oben) t.y = 2 * SPALT.oben - t.y;
    if (t.y > SPALT.unten) t.y = 2 * SPALT.unten - t.y;
    if (t.art === "bote" && takt >= t.reif) {
      // Gehemmte Pumpen holen nur noch selten etwas zurück.
      const weg = s.stoff === "haelt" ? w.zahl() < 0.004 : t.y < SPALT.oben + 12 && PUMPEN.some(p => Math.abs(p - t.x) < 20);
      if (weg) {
        t.holt = PUMPEN.reduce((best, p, i) => (Math.abs(p - t.x) < Math.abs(PUMPEN[best] - t.x) ? i : best), 0);
        return true;
      }
    }
    if (takt >= t.bis && t.y > SPALT.unten - 11) {
      const an = EMPFAENGER.findIndex((x, i) => !belegt.has(i) && Math.abs(x - t.x) < 15);
      if (an >= 0) {
        belegt.add(an);
        t.an = an; t.x = EMPFAENGER[an]; t.y = EMPFAENGER_Y;
        t.bis = t.art === "block" ? Infinity : takt + (t.art === "nach" ? 90 : 48) + Math.floor(w.zahl() * 20);
      }
    }
    return true;
  });

  // Aus dem Vorrat werden leere Bläschen wieder gefüllt, eines nach dem anderen.
  const leer = blaeschen.find(b => b.voll < JE_BLAESCHEN && b.los === null);
  if (leer && vorrat > 0 && takt % 2 === 0) { leer.voll++; vorrat--; }

  const neu = { ...s, takt, saat: w.stand(), blaeschen, teilchen: bleiben, vorrat, freigesetzt, geholt };
  if (!vorher && feuert(neu)) gefeuert = takt;
  return { ...neu, gefeuert };
}
