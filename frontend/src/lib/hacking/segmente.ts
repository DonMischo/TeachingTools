/**
 * Segment-Hack (Vorbild: D1ALogue, eigene Regeln und Zahlen).
 * Ein Rad aus Ringen (Schichten, 0 = innen am Kern) und Sektoren (Indizes, rundherum). Zwei beliebige
 * Segmente tauschen den Platz; entsteht eine Reihe aus drei oder mehr Segmenten gleicher Farbe und Stufe
 * (im Ring, auch über die Naht, oder von innen nach außen), verschmelzen sie auf dem Feld, auf dem der Zug
 * endet, zum Segment der nächsthöheren Stufe. Lücken füllen Segmente, die von außen zum Kern hin fallen.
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

export type Art = "seg" | "block" | "fused" | "leer";
/** `id` bleibt beim Tauschen und Fallen am Segment haften (für die Bewegung auf dem Bildschirm). */
export type Zelle = { art: Art; farbe: number; stufe: number; virus: number; bombe: number; id?: number };
let zaehler = 0;
export const neueId = (): number => ++zaehler;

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
  { ...basis, name: "Erster Anschluss", text: "Zieh ein Segment übers Rad, überquerte Felder rücken nach (Rechtsklick bricht ab). Jeder Zug kostet Akku. Drei gleiche in einer Reihe (im Ring oder von innen nach außen) verschmelzen. Erreiche die Punkte, bevor der Akku leer ist.",
    w: 6, h: 4, farben: 3, ziel: { art: "punkte", wert: 450 }, zuege: 14 },
  { ...basis, name: "Aufrüsten", text: "Drei gleiche (Farbe und Stufe) verschmelzen zu einem höheren Segment. Baue zwei Segmente der Stufe 3.",
    w: 6, h: 4, farben: 4, ziel: { art: "stufe", stufe: 3, anzahl: 2 }, zuege: 22 },
  { ...basis, name: "Aufladen", text: "Vier in einer Reihe laden eine Farbe auf; drei Ladungen färben ein beliebiges Segment um. Sammle 4 Ladungen.",
    w: 6, h: 4, farben: 3, ziel: { art: "ladung", wert: 4 }, zuege: 22 },
  { ...basis, name: "Verriegelt", text: "Blockierte Felder (▨) bewegen sich nicht, verschmolzene (⛓) lassen sich tauschen, aber nicht verschmelzen.",
    w: 7, h: 4, farben: 4, ziel: { art: "punkte", wert: 600 }, zuege: 20, bloecke: 4, verschmolzen: 3 },
  { ...basis, name: "Infektion", text: "Viren (☣) befallen nach einigen Zügen ihre Nachbarn. Verschmelze befallene Segmente, um sie zu löschen.",
    w: 7, h: 4, farben: 4, ziel: { art: "viren", wert: 4 }, zuege: 22, viren: 3, virenTakt: 4, virenLimit: 10 },
  { ...basis, name: "Zeitzünder", text: "Geladene Segmente (💣) sprengen ihre Nachbarn weg. Verschmelze sie rechtzeitig und entschärfe 3.",
    w: 7, h: 4, farben: 4, ziel: { art: "bomben", wert: 3 }, zuege: 24, bomben: 2, bombenChance: 0.05, bombenTakt: 6 },
  { ...basis, name: "Mischbetrieb", text: "Sperren, Viren und Bomben zusammen. Hole die Punkte.",
    w: 8, h: 5, farben: 4, ziel: { art: "punkte", wert: 700 }, zuege: 24, bloecke: 4, verschmolzen: 3, viren: 2, virenTakt: 5, virenLimit: 12, bomben: 1, bombenChance: 0.03, bombenTakt: 7 },
  { ...basis, name: "Kernschmelze", text: "Das große Rad: alles zugleich. Schmiede drei Segmente der Stufe 3.",
    w: 8, h: 6, farben: 4, ziel: { art: "stufe", stufe: 3, anzahl: 3 }, zuege: 34, bloecke: 5, verschmolzen: 4, viren: 3, virenTakt: 5, virenLimit: 14, bomben: 1, bombenChance: 0.03, bombenTakt: 7 },
];

export type Brett = {
  ebene: Ebene; z: Zelle[];
  ladung: number[]; punkte: number; zuege: number;
  /** Zähler für die Ziele */
  viren: number; bomben: number; geladen: number; gesprengt: number;
  ende: null | "sieg" | "infiziert" | "akku";
  meldung: string;
};

const leer = (): Zelle => ({ art: "seg", farbe: 0, stufe: 1, virus: 0, bombe: 0, id: neueId() });
const hohl = (): Zelle => ({ art: "leer", farbe: 0, stufe: 1, virus: 0, bombe: 0 });
/** Nachbarn im Rad: im Ring rundherum (x wickelt um), nach innen und außen (y). */
const nachbarn4 = (i: number, w: number, h: number): number[] => {
  const x = i % w, y = Math.floor(i / w), n: number[] = [];
  n.push(y * w + (x + w - 1) % w);
  if (w > 2) n.push(y * w + (x + 1) % w);
  if (y > 0) n.push(i - w); if (y < h - 1) n.push(i + w);
  return n;
};

/** Gleichfarbige Reihen aus mindestens drei beweglichen Segmenten; Überschneidungen werden zu einer Gruppe. */
export function treffer(z: Zelle[], w: number, h: number): { zellen: number[]; reihe: number }[] {
  const ok = (i: number, j: number) => z[i].art === "seg" && z[j].art === "seg" && z[i].farbe === z[j].farbe && z[i].stufe === z[j].stufe;
  const markiert = new Map<number, number>(); // Zelle → längste Reihe durch sie
  const lauf = (ids: number[], kreis: boolean) => {
    const n = ids.length;
    let start = 0;
    if (kreis) {
      let f = -1;
      for (let k = 0; k < n; k++) if (!ok(ids[(k + n - 1) % n], ids[k])) { f = k; break; }
      if (f < 0) { if (n >= 3 && z[ids[0]].art === "seg") for (const i of ids) markiert.set(i, Math.max(markiert.get(i) ?? 0, n)); return; }
      start = f;
    }
    let a = 0;
    while (a < n) {
      let b = a;
      while (b + 1 < n && ok(ids[(start + b) % n], ids[(start + b + 1) % n])) b++;
      const len = b - a + 1;
      if (len >= 3 && z[ids[(start + a) % n]].art === "seg") for (let k = a; k <= b; k++) { const i = ids[(start + k) % n]; markiert.set(i, Math.max(markiert.get(i) ?? 0, len)); }
      a = b + 1;
    }
  };
  for (let y = 0; y < h; y++) lauf(Array.from({ length: w }, (_, x) => y * w + x), true);
  for (let x = 0; x < w; x++) lauf(Array.from({ length: h }, (_, y) => y * w + x), false);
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
  return { art: "seg", farbe: ganz(r, e.farben), stufe: 1, virus: 0, bombe: r() < e.bombenChance ? e.bombenTakt : 0, id: neueId() };
}

/** Segmente fallen nach innen zum Kern, bis sie auf ein Segment oder einen Block treffen. */
export function senke(z: Zelle[], w: number, h: number) {
  for (let x = 0; x < w; x++) for (let y = 1; y < h; y++) {
    const i = y * w + x;
    if (z[i].art === "leer" || z[i].art === "block") continue;
    let k = y;
    while (k > 0 && z[(k - 1) * w + x].art === "leer") k--;
    if (k !== y) { z[k * w + x] = z[i]; z[i] = hohl(); }
  }
}

/** Neue Segmente fallen von außen nach; Lücken unter einem Block füllen sich an Ort und Stelle. */
function auffuellen(z: Zelle[], e: Ebene, r: Zufall) {
  const { w, h } = e;
  for (let n = 0; n <= h; n++) {
    senke(z, w, h);
    for (let x = 0; x < w; x++) { const i = (h - 1) * w + x; if (z[i].art === "leer") z[i] = neuesSegment(e, r); }
  }
  for (let i = 0; i < w * h; i++) if (z[i].art === "leer") z[i] = neuesSegment(e, r);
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
      z[ziel] = { art: "seg", farbe, stufe: Math.min(MAX_STUFE, hoechste + 1), virus: 0, bombe: 0, id: neueId() };
      for (const i of weg) z[i] = hohl();
    }
    senke(z, w, h);
    auffuellen(z, b.ebene, r);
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

const beweglich = (c: Zelle) => c.art === "seg" || c.art === "fused";

/** Alle gültigen Tausche: zwei beliebige bewegliche Felder, die danach eine Reihe ergeben. */
export function tausche(z: Zelle[], w: number, h: number): [number, number][] {
  const aus: [number, number][] = [];
  for (let i = 0; i < w * h; i++) {
    if (!beweglich(z[i])) continue;
    for (let j = i + 1; j < w * h; j++) {
      if (!beweglich(z[j]) || (z[i].art === "fused" && z[j].art === "fused")) continue;
      if (z[i].art === "seg" && z[j].art === "seg" && z[i].farbe === z[j].farbe && z[i].stufe === z[j].stufe) continue;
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
      const nx = (x + dx + w) % w, ny = y + dy;
      if (ny < 0 || ny >= h) continue;
      const j = ny * w + nx;
      if (z[j].art === "block") continue;
      weg.push(j); strafe += 10; gesprengt++;
    }
    meldung = "💥 Eine Bombe ist hochgegangen.";
  }
  for (const i of new Set(weg)) z[i] = hohl();
  senke(z, w, h);
  auffuellen(z, { ...b.ebene, bombenChance: 0 }, r);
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

/** Wie viele Felder ein Zug höchstens durchläuft. */
export const MAX_PFAD = 8;

/** Der gezogene Weg als Vorschau: das Segment am Anfang wandert Feld für Feld, jedes überquerte Feld rückt ein Stück zurück. */
export function vorschau(z: Zelle[], pfad: number[]): Zelle[] {
  const k = [...z];
  for (let n = 1; n < pfad.length; n++) [k[pfad[n - 1]], k[pfad[n]]] = [k[pfad[n]], k[pfad[n - 1]]];
  return k;
}

/** Ein Zug entlang eines Weges. Er kostet immer einen Akku, auch ohne neue Reihe. */
export function zug(b: Brett, pfad: number[], r: Zufall): Brett {
  if (b.ende || pfad.length < 2 || pfad.length > MAX_PFAD) return b;
  const { w, h } = b.ebene;
  if (new Set(pfad).size !== pfad.length || pfad.some(i => i < 0 || i >= w * h || !beweglich(b.z[i]))) return b;
  const z = vorschau(b.z, pfad);
  const reihe = treffer(z, w, h).length > 0;
  let n = loese({ ...b, z, meldung: reihe ? "" : "Keine Reihe – der Zug hat trotzdem Akku gekostet.", zuege: b.zuege + 1 }, r, [...pfad].reverse());
  n = pruefeEnde(n);
  if (n.ende) return n;
  n = loese(takt(n, r), r);
  n = pruefeEnde(n);
  if (!n.ende && !hatZug(n.z, w, h)) n = mischen(n, r);
  return n;
}

/** Tauscht zwei beliebige Segmente (ein Weg aus zwei Feldern). */
export const tausch = (b: Brett, a: number, c: number, r: Zufall): Brett => zug(b, [a, c], r);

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

