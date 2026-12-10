/**
 * Segment-Hack (Vorbild: D1ALogue, eigene Regeln und Zahlen).
 * Ein Brett aus Segmenten in Farben. Zwei Nachbarn tauschen; entsteht eine Reihe aus drei oder mehr
 * Segmenten gleicher Farbe und Stufe, verschmelzen sie zu einem Segment der nächsthöheren Stufe.
 * Vier in einer Reihe laden zusätzlich die Farbe auf; mit drei Ladungen färbst du ein Segment um.
 * Gefahren: Viren (breiten sich nach einigen Zügen aus, sterben mit dem Segment), Bomben
 * (sprengen nach einigen Zügen die Nachbarn weg), blockierte Felder (unbeweglich, nicht verschmelzbar)
 * und verschmolzene Felder (beweglich, aber nicht verschmelzbar). Der Akku begrenzt die Züge.
 */
import { ganz, mische, type Zufall } from "./zufall";

export const FARBEN = ["#19f0e6", "#ff3fa8", "#f7ec3b", "#46ff7a"] as const;
export const NAMEN = ["Cyan", "Magenta", "Gelb", "Grün"] as const;
export const MAX_STUFE = 5;
export const LADUNG_FUER_UMFAERBEN = 3;

export type Art = "seg" | "block" | "fused";
export type Zelle = { art: Art; farbe: number; stufe: number; virus: number; bombe: number };

export type Ziel =
  | { art: "punkte"; wert: number }
  | { art: "stufe"; stufe: number; anzahl: number }
  | { art: "viren"; wert: number }
  | { art: "ladung"; wert: number }
  | { art: "bomben"; wert: number };

export type Ebene = {
  name: string; text: string;
  w: number; h: number; farben: number;
  ziel: Ziel; zuege: number;
  bloecke: number; verschmolzen: number;
  viren: number; virenTakt: number; virenLimit: number;
  /** Bomben beim Start / Chance je neuem Segment / Züge bis zur Sprengung */
  bomben: number; bombenChance: number; bombenTakt: number;
};

const basis = { bloecke: 0, verschmolzen: 0, viren: 0, virenTakt: 4, virenLimit: 9, bomben: 0, bombenChance: 0, bombenTakt: 6 };

export const EBENEN: Ebene[] = [
  { ...basis, name: "Erster Anschluss", text: "Tausche Nachbarn, bis drei in einer Reihe stehen. Erreiche die Punkte, bevor der Akku leer ist.",
    w: 6, h: 6, farben: 3, ziel: { art: "punkte", wert: 600 }, zuege: 16 },
  { ...basis, name: "Aufrüsten", text: "Drei gleiche (Farbe und Stufe) verschmelzen zu einem höheren Segment. Baue zwei Segmente der Stufe 3.",
    w: 6, h: 6, farben: 4, ziel: { art: "stufe", stufe: 3, anzahl: 2 }, zuege: 26 },
  { ...basis, name: "Aufladen", text: "Vier in einer Reihe laden eine Farbe auf; drei Ladungen färben ein beliebiges Segment um. Sammle 5 Ladungen.",
    w: 6, h: 6, farben: 3, ziel: { art: "ladung", wert: 5 }, zuege: 24 },
  { ...basis, name: "Verriegelt", text: "Blockierte Felder (▨) bewegen sich nicht, verschmolzene (⛓) lassen sich schieben, aber nicht verschmelzen.",
    w: 7, h: 7, farben: 4, ziel: { art: "punkte", wert: 750 }, zuege: 24, bloecke: 6, verschmolzen: 4 },
  { ...basis, name: "Infektion", text: "Viren (☣) befallen nach einigen Zügen ihre Nachbarn. Verschmelze befallene Segmente, um sie zu löschen.",
    w: 7, h: 7, farben: 4, ziel: { art: "viren", wert: 4 }, zuege: 26, viren: 3, virenTakt: 4, virenLimit: 9 },
  { ...basis, name: "Zeitzünder", text: "Geladene Segmente (💣) sprengen ihre Nachbarn weg. Verschmelze sie rechtzeitig und entschärfe 3.",
    w: 7, h: 7, farben: 4, ziel: { art: "bomben", wert: 3 }, zuege: 26, bomben: 2, bombenChance: 0.05, bombenTakt: 6 },
  { ...basis, name: "Mischbetrieb", text: "Sperren, Viren und Bomben zusammen. Hole die Punkte.",
    w: 7, h: 7, farben: 4, ziel: { art: "punkte", wert: 850 }, zuege: 28, bloecke: 4, verschmolzen: 3, viren: 2, virenTakt: 5, virenLimit: 10, bomben: 1, bombenChance: 0.03, bombenTakt: 7 },
  { ...basis, name: "Kernschmelze", text: "Das große Brett: alles zugleich. Schmiede drei Segmente der Stufe 3.",
    w: 8, h: 8, farben: 4, ziel: { art: "stufe", stufe: 3, anzahl: 3 }, zuege: 40, bloecke: 6, verschmolzen: 4, viren: 3, virenTakt: 5, virenLimit: 12, bomben: 1, bombenChance: 0.03, bombenTakt: 7 },
];

export type Brett = {
  ebene: Ebene; z: Zelle[];
  ladung: number[]; punkte: number; zuege: number;
  /** Zähler für die Ziele */
  viren: number; bomben: number; geladen: number; gesprengt: number;
  ende: null | "sieg" | "infiziert" | "akku";
  meldung: string;
};

const leer = (): Zelle => ({ art: "seg", farbe: 0, stufe: 1, virus: 0, bombe: 0 });
const nachbarn4 = (i: number, w: number, h: number): number[] => {
  const x = i % w, y = Math.floor(i / w), n: number[] = [];
  if (x > 0) n.push(i - 1); if (x < w - 1) n.push(i + 1); if (y > 0) n.push(i - w); if (y < h - 1) n.push(i + w);
  return n;
};

/** Gleichfarbige Reihen aus mindestens drei beweglichen Segmenten; Überschneidungen werden zu einer Gruppe. */
export function treffer(z: Zelle[], w: number, h: number): { zellen: number[]; reihe: number }[] {
  const ok = (i: number, j: number) => z[i].art === "seg" && z[j].art === "seg" && z[i].farbe === z[j].farbe && z[i].stufe === z[j].stufe;
  const markiert = new Map<number, number>(); // Zelle → längste Reihe durch sie
  const reihe = (start: number, schritt: number, anzahl: number) => {
    let a = 0;
    while (a < anzahl) {
      let b = a;
      while (b + 1 < anzahl && ok(start + a * schritt, start + (b + 1) * schritt)) b++;
      const len = b - a + 1;
      if (len >= 3 && z[start + a * schritt].art === "seg") for (let k = a; k <= b; k++) markiert.set(start + k * schritt, Math.max(markiert.get(start + k * schritt) ?? 0, len));
      a = b + 1;
    }
  };
  for (let y = 0; y < h; y++) reihe(y * w, 1, w);
  for (let x = 0; x < w; x++) reihe(x, w, h);
  const gruppen: { zellen: number[]; reihe: number }[] = [];
  const gesehen = new Set<number>();
  for (const start of markiert.keys()) {
    if (gesehen.has(start)) continue;
    const g = { zellen: [] as number[], reihe: 0 };
    const st = [start]; gesehen.add(start);
    while (st.length) {
      const i = st.pop()!;
      g.zellen.push(i); g.reihe = Math.max(g.reihe, markiert.get(i)!);
      for (const j of nachbarn4(i, w, h)) if (markiert.has(j) && !gesehen.has(j) && z[j].farbe === z[i].farbe && z[j].stufe === z[i].stufe) { gesehen.add(j); st.push(j); }
    }
    gruppen.push(g);
  }
  return gruppen;
}

function neuesSegment(e: Ebene, r: Zufall): Zelle {
  return { art: "seg", farbe: ganz(r, e.farben), stufe: 1, virus: 0, bombe: r() < e.bombenChance ? e.bombenTakt : 0 };
}

/** Füllt die Felder `idx` neu, ohne dass dabei von selbst eine Reihe entsteht (sonst gäbe es Gratis-Kaskaden). */
function fuelle(z: Zelle[], idx: number[], e: Ebene, r: Zufall) {
  const { w, h } = e;
  idx.forEach(i => { z[i] = { ...z[i], art: "seg", farbe: -(i + 1), virus: 0, bombe: 0, stufe: 1 }; });
  for (const i of idx) {
    const n = neuesSegment(e, r);
    const x = i % w, y = Math.floor(i / w);
    const gleich = (a: number, b: number) => a >= 0 && a < w * h && b >= 0 && b < w * h && z[a].art === "seg" && z[b].art === "seg" && z[a].farbe === z[b].farbe;
    const farben = mische(r, Array.from({ length: e.farben }, (_, f) => f));
    let gewaehlt = farben[0];
    for (const f of farben) {
      z[i].farbe = f;
      const waag = (x >= 2 && gleich(i - 1, i) && gleich(i - 2, i)) || (x >= 1 && x < w - 1 && gleich(i - 1, i) && gleich(i + 1, i)) || (x < w - 2 && gleich(i + 1, i) && gleich(i + 2, i));
      const senk = (y >= 2 && gleich(i - w, i) && gleich(i - 2 * w, i)) || (y >= 1 && y < h - 1 && gleich(i - w, i) && gleich(i + w, i)) || (y < h - 2 && gleich(i + w, i) && gleich(i + 2 * w, i));
      if (!waag && !senk) { gewaehlt = f; break; }
    }
    z[i] = { ...n, farbe: gewaehlt };
  }
}

/** Löst alle Reihen auf (mit Kaskaden); `bevorzugt` sind die Felder, auf denen die Verschmelzung landen soll. */
function loese(b: Brett, r: Zufall, bevorzugt: number[] = []): Brett {
  const { w, h } = b.ebene;
  let z = b.z.map(c => ({ ...c }));
  let punkte = b.punkte, viren = b.viren, bomben = b.bomben, geladen = b.geladen;
  const ladung = [...b.ladung];
  let kaskade = 0;
  for (let runde = 0; runde < 14; runde++) {
    const gs = treffer(z, w, h);
    if (!gs.length) break;
    for (const g of gs) {
      const farbe = z[g.zellen[0]].farbe;
      const hoechste = z[g.zellen[0]].stufe;
      const summe = g.zellen.reduce((s, i) => s + z[i].stufe, 0);
      punkte += Math.floor((10 * summe + (g.reihe >= 4 ? 20 : 0)) * (1 + kaskade * 0.5));
      for (const i of g.zellen) { if (z[i].virus) viren++; if (z[i].bombe) { bomben++; punkte += 30; } }
      if (g.reihe >= 4 && ladung[farbe] < LADUNG_FUER_UMFAERBEN) { ladung[farbe]++; geladen++; }
      else if (g.reihe >= 4) geladen++;
      const ziel = bevorzugt.find(i => g.zellen.includes(i)) ?? g.zellen[0];
      const weg = g.zellen.filter(i => i !== ziel);
      z[ziel] = { art: "seg", farbe, stufe: Math.min(MAX_STUFE, hoechste + 1), virus: 0, bombe: 0 };
      fuelle(z, weg, b.ebene, r);
    }
    kaskade++;
    bevorzugt = [];
  }
  return { ...b, z, punkte, viren, bomben, geladen, ladung };
}

export const zielErreicht = (b: Brett): boolean => {
  const z = b.ebene.ziel;
  switch (z.art) {
    case "punkte": return b.punkte >= z.wert;
    case "stufe": return b.z.filter(c => c.art === "seg" && c.stufe >= z.stufe).length >= z.anzahl;
    case "viren": return b.viren >= z.wert;
    case "ladung": return b.geladen >= z.wert;
    case "bomben": return b.bomben >= z.wert;
  }
};

export function zielText(e: Ebene): string {
  const z = e.ziel;
  switch (z.art) {
    case "punkte": return `${z.wert} Punkte`;
    case "stufe": return `${z.anzahl}× Stufe ${z.stufe}`;
    case "viren": return `${z.wert} Viren löschen`;
    case "ladung": return `${z.wert}× aufladen (4er-Reihe)`;
    case "bomben": return `${z.wert} Bomben entschärfen`;
  }
}

export function fortschritt(b: Brett): [number, number] {
  const z = b.ebene.ziel;
  switch (z.art) {
    case "punkte": return [b.punkte, z.wert];
    case "stufe": return [Math.min(z.anzahl, b.z.filter(c => c.art === "seg" && c.stufe >= z.stufe).length), z.anzahl];
    case "viren": return [b.viren, z.wert];
    case "ladung": return [b.geladen, z.wert];
    case "bomben": return [b.bomben, z.wert];
  }
}

export const virenAnzahl = (b: Brett) => b.z.filter(c => c.virus > 0).length;

/** Gibt es noch einen gültigen Tausch? */
export function hatZug(z: Zelle[], w: number, h: number): boolean {
  return tausche(z, w, h).length > 0;
}

/** Alle gültigen Tausche (Paare von Feldern). */
export function tausche(z: Zelle[], w: number, h: number): [number, number][] {
  const aus: [number, number][] = [];
  for (let i = 0; i < w * h; i++) {
    for (const j of [i + 1 < w * h && i % w < w - 1 ? i + 1 : -1, i + w < w * h ? i + w : -1]) {
      if (j < 0 || z[i].art === "block" || z[j].art === "block") continue;
      const k = z.map(c => c); [k[i], k[j]] = [k[j], k[i]];
      if (treffer(k, w, h).length) aus.push([i, j]);
    }
  }
  return aus;
}

export function neu(r: Zufall, e: Ebene): Brett {
  for (let versuch = 0; versuch < 200; versuch++) {
    const { w, h } = e;
    const z: Zelle[] = Array.from({ length: w * h }, leer);
    for (let i = 0; i < w * h; i++) {
      let f = ganz(r, e.farben);
      for (let n = 0; n < 8; n++) {
        const l = i % w >= 2 && z[i - 1].farbe === f && z[i - 2].farbe === f;
        const o = i >= 2 * w && z[i - w].farbe === f && z[i - 2 * w].farbe === f;
        if (!l && !o) break;
        f = ganz(r, e.farben);
      }
      z[i] = { ...leer(), farbe: f };
    }
    const plaetze = mische(r, Array.from({ length: w * h }, (_, i) => i));
    let p = 0;
    for (let n = 0; n < e.bloecke; n++) z[plaetze[p++]].art = "block";
    for (let n = 0; n < e.verschmolzen; n++) z[plaetze[p++]].art = "fused";
    for (let n = 0; n < e.viren; n++) z[plaetze[p++]].virus = e.virenTakt;
    for (let n = 0; n < e.bomben; n++) z[plaetze[p++]].bombe = e.bombenTakt;
    if (treffer(z, w, h).length || !hatZug(z, w, h)) continue;
    return { ebene: e, z, ladung: FARBEN.map(() => 0), punkte: 0, zuege: 0, viren: 0, bomben: 0, geladen: 0, gesprengt: 0, ende: null, meldung: "" };
  }
  throw new Error("Kein Brett gefunden");
}

/** Nach einem Zug: Viren und Bomben zählen herunter, Ausbreitung und Sprengung. */
function takt(b: Brett, r: Zufall): Brett {
  const { w, h, virenTakt } = b.ebene;
  const z = b.z.map(c => ({ ...c }));
  let meldung = b.meldung;
  const befall: number[] = [];
  z.forEach((c, i) => {
    if (c.virus > 0) {
      c.virus--;
      if (c.virus === 0) {
        c.virus = virenTakt;
        const frei = nachbarn4(i, w, h).filter(j => z[j].art === "seg" && z[j].virus === 0);
        for (const j of mische(r, frei).slice(0, 2)) befall.push(j);
        if (frei.length) meldung = "☣ Ein Virus breitet sich aus.";
      }
    }
  });
  for (const j of befall) if (z[j].virus === 0) z[j].virus = virenTakt;
  let strafe = 0, gesprengt = b.gesprengt;
  const hochgehen: number[] = [];
  const weg: number[] = [];
  z.forEach((c, i) => { if (c.bombe > 0) { c.bombe--; if (c.bombe === 0) hochgehen.push(i); } });
  for (const i of hochgehen) {
    const x = i % w, y = Math.floor(i / w);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const j = ny * w + nx;
      if (z[j].art === "block") continue;
      weg.push(j); strafe += 10; gesprengt++;
    }
    meldung = "💥 Eine Bombe ist hochgegangen.";
  }
  fuelle(z, [...new Set(weg)], { ...b.ebene, bombenChance: 0 }, r);
  return { ...b, z, punkte: Math.max(0, b.punkte - strafe), gesprengt, meldung };
}

function pruefeEnde(b: Brett): Brett {
  if (zielErreicht(b)) return { ...b, ende: "sieg" };
  if (virenAnzahl(b) >= b.ebene.virenLimit) return { ...b, ende: "infiziert" };
  if (b.zuege >= b.ebene.zuege) return { ...b, ende: "akku" };
  return b;
}

/** Mischt die Farben der beweglichen Segmente, bis wieder ein Zug möglich ist. */
function mischen(b: Brett, r: Zufall): Brett {
  const { w, h } = b.ebene;
  for (let n = 0; n < 100; n++) {
    const idx = b.z.flatMap((c, i) => (c.art === "seg" ? [i] : []));
    const farben = mische(r, idx.map(i => b.z[i].farbe));
    const z = b.z.map(c => ({ ...c }));
    idx.forEach((i, k) => { z[i].farbe = farben[k]; });
    if (!treffer(z, w, h).length && hatZug(z, w, h)) return { ...b, z, meldung: "🔀 Kein Zug mehr – die Farben wurden neu gemischt." };
  }
  return b;
}

/** Tauscht zwei Nachbarn. Ohne neue Reihe passiert nichts (kein Akku verbraucht). */
export function tausch(b: Brett, a: number, c: number, r: Zufall): Brett {
  if (b.ende) return b;
  const { w, h } = b.ebene;
  const nah = nachbarn4(a, w, h).includes(c);
  if (!nah || b.z[a].art === "block" || b.z[c].art === "block") return b;
  const z = [...b.z]; [z[a], z[c]] = [z[c], z[a]];
  if (!treffer(z, w, h).length) return { ...b, meldung: "Das ergibt keine Reihe." };
  let n = loese({ ...b, z, meldung: "", zuege: b.zuege + 1 }, r, [c, a]);
  n = pruefeEnde(n);
  if (n.ende) return n;
  n = loese(takt(n, r), r);
  n = pruefeEnde(n);
  if (!n.ende && !hatZug(n.z, w, h)) n = mischen(n, r);
  return n;
}

/** Drei Ladungen einer Farbe machen ein Segment zu dieser Farbe. Kostet keinen Zug. */
export function umfaerben(b: Brett, i: number, farbe: number, r: Zufall): Brett {
  const c = b.z[i];
  if (b.ende || c.art !== "seg" || c.farbe === farbe || b.ladung[farbe] < LADUNG_FUER_UMFAERBEN) return b;
  const z = [...b.z]; z[i] = { ...c, farbe };
  const ladung = [...b.ladung]; ladung[farbe] -= LADUNG_FUER_UMFAERBEN;
  let n = loese({ ...b, z, ladung, meldung: "" }, r, [i]);
  n = pruefeEnde(n);
  if (!n.ende && !hatZug(n.z, b.ebene.w, b.ebene.h)) n = mischen(n, r);
  return n;
}

export const punkteEbene = (b: Brett): number => (b.ende === "sieg" ? 150 + (b.ebene.zuege - b.zuege) * 20 + Math.min(200, Math.floor(b.punkte / 4)) : 0);

/** Ein einfacher Rechner für Tests und Abstimmung: wählt den Zug mit dem höchsten Sofortgewinn. */
export function bestZug(b: Brett, r: Zufall): [number, number] | null {
  const { w, h } = b.ebene;
  const moegl = tausche(b.z, w, h);
  if (!moegl.length) return null;
  let best = moegl[0], bw = -1e9;
  for (const [a, c] of mische(r, moegl)) {
    const n = tausch(b, a, c, () => 0.5);
    const wert = n.punkte - b.punkte + (n.viren - b.viren) * 60 + (n.bomben - b.bomben) * 80 + (n.geladen - b.geladen) * 40 + (n.ende === "sieg" ? 1000 : 0)
      + n.z.reduce((s, x) => s + (x.art === "seg" ? x.stufe * x.stufe : 0), 0) - b.z.reduce((s, x) => s + (x.art === "seg" ? x.stufe * x.stufe : 0), 0);
    if (wert > bw) { bw = wert; best = [a, c]; }
  }
  return best;
}

