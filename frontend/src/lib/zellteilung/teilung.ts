/**
 * Eine Zellteilung als Folge weniger Handgriffe. Bühne, Zeichnung, Tastenliste und der Zufall benutzen genau diese:
 * verdoppeln → aufreihen (Paare finden) → Enden tauschen → ziehen → abschnüren (→ ziehen → abschnüren).
 * Nichts wird heimlich berichtigt. Bis zum Abschnüren lässt sich umgreifen, danach zählt, was wo liegt.
 */
import { knoten, laenge, tausche, zahlJePaar, type Genom, type Strang, type Zufall } from "./chromosom";

export type Art = "mitose" | "meiose";
export type Schritt = "anfang" | "reihen" | "tauschen" | "ziehen" | "ziehen2" | "fertig";
export type Seite = -1 | 0 | 1;

/** Ein Chromatid. Nach dem Trennen heißt es Chromosom. */
export interface Faden { id: number; chrom: number; strang: Strang; zelle: number; /** −1 links/unten, 1 rechts/oben, 0 Mitte */ pol: Seite; /** beim Abschnüren liegen geblieben */ weg: boolean }
/** Ein Chromosom aus einem oder zwei Chromatiden */
export interface Chrom { id: number; paar: number; /** Schwesterchromatiden hängen noch zusammen */ verbunden: boolean; mitte: boolean; /** Seite, auf der es liegt, solange es nicht aufgereiht ist */ seite: -1 | 1 }
export interface Teilung {
  art: Art; schritt: Schritt; faeden: Faden[]; chroms: Chrom[];
  /** Hängt das homologe Paar noch zusammen? (nur Meiose) */ gepaart: boolean[];
  /** Tauschstelle je Paar */ tausch: (number | null)[];
  /** Bei Falterweibchen gibt es kein Crossing-over */ mitTausch: boolean;
}
export type Zug =
  | { art: "verdoppeln" }
  | { art: "reihe"; chrom: number }
  | { art: "weiter" }
  | { art: "tausche"; paar: number; k: number | null }
  | { art: "ziehe"; faden: number; seite: Seite; beide?: boolean }
  | { art: "schnuere" };

export function neu(art: Art, genom: Genom, mitTausch = true): Teilung {
  return {
    art, schritt: "anfang", mitTausch: art === "meiose" && mitTausch,
    faeden: genom.map((strang, i) => ({ id: 2 * i, chrom: i, strang, zelle: 0, pol: 0, weg: false })),
    chroms: genom.map((s, i) => ({ id: i, paar: s.paar, verbunden: false, mitte: false, seite: i % 2 ? 1 : -1 })),
    gepaart: [false, false, false], tausch: [null, null, null],
  };
}

/** Beide homologen Chromosomen eines Paars; bei mehr oder weniger als zweien gibt es kein Paar. */
export function partner(t: Teilung, paar: number): [Chrom, Chrom] | null {
  const c = t.chroms.filter(x => x.paar === paar);
  return c.length === 2 ? [c[0], c[1]] : null;
}
/** Die beiden inneren Chromatiden eines Paars: Zwischen ihnen wird getauscht. */
export const innere = (a: Chrom, b: Chrom) => [2 * a.id + 1, 2 * b.id] as const;

function mitStrang(t: Teilung, paar: number, k: number): Teilung {
  const [a, b] = innere(...partner(t, paar)!), fa = t.faeden.find(f => f.id === a)!, fb = t.faeden.find(f => f.id === b)!;
  const [x, y] = tausche(fa.strang, fb.strang, k);
  return { ...t, faeden: t.faeden.map(f => (f.id === a ? { ...f, strang: x } : f.id === b ? { ...f, strang: y } : f)) };
}

/** Kann in diesem Paar getauscht werden? Z und W sind verschieden lang und tauschen hier nicht. */
export function kannTauschen(t: Teilung, paar: number): boolean {
  const p = partner(t, paar); if (!t.mitTausch || !p || !t.gepaart[paar]) return false;
  const [a, b] = p.map(c => t.faeden.find(f => f.chrom === c.id)!.strang);
  return laenge(a) === laenge(b);
}

export function ziehe(t: Teilung, id: number, seite: Seite, beide = false): Teilung {
  const f = t.faeden.find(x => x.id === id); if (!f || f.weg) return t;
  const c = t.chroms.find(x => x.id === f.chrom)!;
  if (t.schritt === "ziehen" && t.art === "meiose") {
    // Erste Reifeteilung: Ganze Chromosomen wandern, der Partner geht auf die andere Seite
    const p = partner(t, c.paar), haengt = !!p && t.gepaart[c.paar], q = haengt ? p!.find(x => x.id !== c.id)! : null;
    if (haengt && !seite && !beide) return t;
    const faeden = t.faeden.map(x => (x.chrom === c.id ? { ...x, pol: seite } : q && x.chrom === q.id ? { ...x, pol: (beide ? seite : -seite) as Seite } : x));
    return { ...t, faeden, gepaart: haengt && !beide ? t.gepaart.map((g, i) => (i === c.paar ? false : g)) : t.gepaart };
  }
  if (t.schritt !== "ziehen" && t.schritt !== "ziehen2") return t;
  if (c.verbunden && !seite && !beide) return t;
  const faeden = t.faeden.map(x => (x.id === id ? { ...x, pol: seite } : c.verbunden && x.chrom === c.id ? { ...x, pol: (beide ? seite : -seite) as Seite } : x));
  return { ...t, faeden, chroms: c.verbunden && !beide ? t.chroms.map(x => (x.id === c.id ? { ...x, verbunden: false } : x)) : t.chroms };
}

export function zug(t: Teilung, z: Zug): Teilung {
  switch (z.art) {
    case "verdoppeln":
      if (t.schritt !== "anfang") return t;
      return { ...t, schritt: "reihen", faeden: t.faeden.flatMap(f => [f, { ...f, id: f.id + 1 }]), chroms: t.chroms.map(c => ({ ...c, verbunden: true })) };
    case "reihe": {
      if (t.schritt !== "reihen") return t;
      const chroms = t.chroms.map(c => (c.id === z.chrom ? { ...c, mitte: true } : c)), u = { ...t, chroms };
      return t.art === "mitose" ? u : { ...u, gepaart: t.gepaart.map((_, p) => !!partner(u, p)?.every(c => c.mitte)) };
    }
    case "weiter": {
      if (t.schritt === "tauschen") return { ...t, schritt: "ziehen" };
      if (t.schritt !== "reihen") return t;
      // Was nicht in der Mitte liegt, bleibt ganz auf seiner Seite
      const seite = new Map(t.chroms.filter(c => !c.mitte).map(c => [c.id, c.seite]));
      return { ...t, schritt: t.mitTausch && t.gepaart.some(Boolean) ? "tauschen" : "ziehen", faeden: t.faeden.map(f => ({ ...f, pol: seite.get(f.chrom) ?? 0 })) };
    }
    case "tausche": {
      if (t.schritt !== "tauschen" || !kannTauschen(t, z.paar)) return t;
      const alt = t.tausch[z.paar]; let u = alt === null ? t : mitStrang(t, z.paar, alt);
      const n = laenge(t.faeden.find(f => f.strang.paar === z.paar)!.strang), k = z.k !== null && z.k >= 1 && z.k < n && z.k !== alt ? z.k : null;
      if (k !== null) u = mitStrang(u, z.paar, k);
      return { ...u, tausch: t.tausch.map((x, p) => (p === z.paar ? k : x)) };
    }
    case "ziehe": return ziehe(t, z.faden, z.seite, z.beide);
    case "schnuere": {
      if (t.schritt !== "ziehen" && t.schritt !== "ziehen2") return t;
      const zwei = t.schritt === "ziehen2", weiter = t.art === "meiose" && !zwei;
      return {
        ...t, schritt: weiter ? "ziehen2" : "fertig",
        faeden: t.faeden.map(f => (f.weg || !f.pol ? { ...f, weg: true } : { ...f, zelle: (zwei ? 2 * f.zelle : 0) + (f.pol > 0 ? 1 : 0), pol: weiter ? 0 : f.pol })),
      };
    }
  }
}

export const zellenZahl = (t: Teilung) => (t.schritt === "fertig" ? (t.art === "mitose" ? 2 : 4) : t.schritt === "ziehen2" ? 2 : 1);
export const zelle = (t: Teilung, i: number): Strang[] => t.faeden.filter(f => f.zelle === i && !f.weg).map(f => f.strang);
export const zellen = (t: Teilung): Strang[][] => Array.from({ length: zellenZahl(t) }, (_, i) => zelle(t, i));

/** Chromosomen, die in diesem Schritt noch nicht an ihrem Platz sind */
export function offen(t: Teilung): number {
  if (t.schritt === "reihen") return t.chroms.filter(c => !c.mitte).length;
  if (t.schritt === "ziehen" || t.schritt === "ziehen2") return new Set(t.faeden.filter(f => !f.weg && !f.pol).map(f => f.chrom)).size;
  return 0;
}

export type Befund = {
  /** Hat jede Zelle genau den Satz, den sie haben soll? */ stimmt: boolean;
  /** Abweichung je Zelle und Paar: +1 zu viel, −1 fehlt */ zellen: number[][];
  /** liegen gebliebene Chromatiden */ verloren: number;
  /** Mitose: Die Zahl stimmt, aber eine Zelle hat zweimal dasselbe statt beide Partner */ verwechselt: boolean;
};
export function befund(t: Teilung): Befund {
  const vorher = zahlJePaar(t.chroms.map(c => t.faeden.find(f => f.chrom === c.id)!.strang));
  const ab = zellen(t).map(z => zahlJePaar(z).map((n, p) => n - (t.art === "mitose" ? vorher[p] : 1)));
  const verloren = t.faeden.filter(f => f.weg).length, zahl = ab.every(z => z.every(d => !d)) && !verloren;
  const verwechselt = t.art === "mitose" && zahl && [0, 1].some(i => new Set(t.faeden.filter(f => f.zelle === i).map(f => f.chrom)).size < t.chroms.length);
  return { stimmt: zahl && !verwechselt, zellen: ab, verloren, verwechselt };
}

export interface Fehlgriff { /** in welcher Teilung bleibt etwas zusammen */ teilung: 1 | 2; chrom: number }
/** Dieselbe Teilung mit gewürfelten Handgriffen: Seite je Paar, eine Tauschstelle je Paar. `fehler` lässt ein Chromosom zusammen. */
export function wuerfle(art: Art, genom: Genom, mitTausch: boolean, z: Zufall, fehler?: Fehlgriff): Teilung {
  let t = zug(neu(art, genom, mitTausch), { art: "verdoppeln" });
  for (const c of t.chroms) t = zug(t, { art: "reihe", chrom: c.id });
  t = zug(t, { art: "weiter" });
  if (t.schritt === "tauschen") {
    for (const p of [0, 1, 2]) if (kannTauschen(t, p)) t = zug(t, { art: "tausche", paar: p, k: 1 + Math.floor(z() * (laenge(t.faeden.find(f => f.strang.paar === p)!.strang) - 1)) });
    t = zug(t, { art: "weiter" });
  }
  const runde = (nr: 1 | 2) => {
    // Das fehlerhafte zuerst: Zöge der Partner, wäre das Paar schon getrennt
    for (const c of [...t.chroms].sort((a, b) => +(b.id === fehler?.chrom) - +(a.id === fehler?.chrom))) {
      const f = t.faeden.filter(x => x.chrom === c.id && !x.weg); if (!f.length || f.every(x => x.pol)) continue;
      t = zug(t, { art: "ziehe", faden: f[0].id, seite: z() < .5 ? -1 : 1, beide: fehler?.teilung === nr && fehler.chrom === c.id });
    }
    t = zug(t, { art: "schnuere" });
  };
  runde(1); if (art === "meiose") runde(2);
  return t;
}

/** Stelle, an der ein Strang seinen Knoten hat (Mitte des Stücks) */
export const knotenOrt = (s: Strang) => knoten(s) + .5;
