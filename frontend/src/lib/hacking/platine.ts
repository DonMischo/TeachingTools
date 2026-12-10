/**
 * Die Platine: ein Mainboard von oben. Leiterbahnen (Lanes) laufen nur waagerecht und senkrecht,
 * an Kreuzungen und an den Anschlüssen (Pads) der Spiele hält der Daten-Käfer an.
 * Reine Geometrie und Wegsuche – gezeichnet wird in components/hacking/Platine.tsx.
 */
import type { SpielId } from "./spiele";

export const BREITE = 2400, HOEHE = 1600;
/** Spalten und Zeilen der Hauptbahnen */
export const XS = [200, 700, 1200, 1700, 2200];
export const YS = [200, 600, 1000, 1400];
export const ZELLE_B = 500, ZELLE_H = 400;

export type Richtung = "hoch" | "runter" | "links" | "rechts";
export type PKnoten = { id: string; x: number; y: number; spiel?: SpielId };
export type PKante = { id: string; a: string; b: string; laenge: number; waagerecht: boolean };

export type BauteilId = "vrm" | "kuehlung" | "ram" | "bios" | "tpm" | "lan" | "audio" | "cpu" | "chipsatz" | "ssd" | "gpu";

/** Wo das Spiel am Mainboard sitzt: Kante der Hauptbahn, Lage darauf (0..1), Bauteil und die Zelle, in der das Bauteil liegt. */
export const PADS: Record<SpielId, { kante: string; t: number; bauteil: BauteilId; zelle: [number, number] }> = {
  nadel: { kante: "H0,0", t: 0.5, bauteil: "vrm", zelle: [0, 0] },
  quickhack: { kante: "V0,0", t: 0.5, bauteil: "vrm", zelle: [0, 0] },
  rohre: { kante: "H1,0", t: 0.5, bauteil: "kuehlung", zelle: [1, 0] },
  abgleich: { kante: "H2,0", t: 0.2, bauteil: "ram", zelle: [2, 0] },
  breach: { kante: "H2,0", t: 0.5, bauteil: "ram", zelle: [2, 0] },
  segmente: { kante: "H2,0", t: 0.8, bauteil: "ram", zelle: [2, 0] },
  terminal: { kante: "H3,0", t: 0.5, bauteil: "bios", zelle: [3, 0] },
  schloss: { kante: "V4,0", t: 0.5, bauteil: "tpm", zelle: [3, 0] },
  datenstrom: { kante: "V0,1", t: 0.3, bauteil: "lan", zelle: [0, 1] },
  anruf: { kante: "V0,1", t: 0.75, bauteil: "audio", zelle: [0, 1] },
  assembler: { kante: "H1,1", t: 0.5, bauteil: "cpu", zelle: [1, 1] },
  schaltkreis: { kante: "H1,2", t: 0.5, bauteil: "cpu", zelle: [1, 1] },
  knoten: { kante: "H2,2", t: 0.5, bauteil: "chipsatz", zelle: [2, 1] },
  ice: { kante: "H1,3", t: 0.5, bauteil: "gpu", zelle: [1, 2] },
  serverlauf: { kante: "H2,3", t: 0.5, bauteil: "gpu", zelle: [2, 2] },
  konsole: { kante: "V4,1", t: 0.5, bauteil: "ssd", zelle: [3, 1] },
};

export const BAUTEILE: Record<BauteilId, { name: string; info: string }> = {
  vrm: { name: "Spannungsregler (VRM)", info: "Wandelt die Spannung des Netzteils in die kleine, ruhige Spannung um, die der Prozessor braucht. Spulen und Kondensatoren glätten den Strom – wie ein Stoßdämpfer für Strom." },
  kuehlung: { name: "Kühler und Lüfter", info: "Rechnen erzeugt Wärme. Der Kühlkörper leitet sie ab, der Lüfter bläst sie weg – wird der Chip zu heiß, schaltet er sich herunter." },
  ram: { name: "Arbeitsspeicher (RAM)", info: "Das Kurzzeitgedächtnis: Programme und Daten, mit denen der Prozessor gerade arbeitet. Sehr schnell, aber ohne Strom ist alles weg." },
  bios: { name: "BIOS / UEFI-Chip", info: "Das erste Programm beim Einschalten. Es prüft die Hardware und startet dann das Betriebssystem – der Chip behält seinen Inhalt auch ohne Strom." },
  tpm: { name: "Sicherheitschip (TPM)", info: "Bewahrt Schlüssel und Passwörter in einem abgeschotteten Chip auf – damit sie auch bei einem gehackten System schwer zu stehlen sind." },
  lan: { name: "Netzwerkanschluss (LAN)", info: "Hier verlassen und erreichen Daten den Rechner: als Pakete über das Kabel. Die Leuchten zeigen, dass Daten fließen." },
  audio: { name: "Audio-Buchsen", info: "Wandeln Töne in Zahlen um und zurück. Ein Mikrofon liefert Spannung, der Chip macht daraus Daten – und über Telefon und Sprache lässt sich auch ein Mensch hacken." },
  cpu: { name: "Prozessor (CPU)", info: "Das Rechenwerk: holt Befehle, rechnet und entscheidet – Milliarden Schritte pro Sekunde. In der ALU entstehen aus einfachen Schaltern (Logikgattern) alle Rechenergebnisse." },
  chipsatz: { name: "Chipsatz", info: "Der Verkehrsknoten: verbindet Prozessor, Speicher, Laufwerke und Anschlüsse über Busse miteinander und verteilt die Daten." },
  ssd: { name: "Massenspeicher (M.2-SSD)", info: "Das Langzeitgedächtnis: Dateien und Ordner bleiben ohne Strom erhalten. Das Betriebssystem ordnet sie als Dateibaum." },
  gpu: { name: "Steckplatz PCIe (Grafikkarte)", info: "Schnelle Datenautobahn für Erweiterungskarten. Die Grafikkarte rechnet viele einfache Aufgaben gleichzeitig – ideal für Bilder und Spiele." },
};

export type Platine = {
  knoten: Map<string, PKnoten>;
  kanten: PKante[];
  nachbarn: Map<string, string[]>;
};

const gitterKnoten = (i: number, j: number) => `n${i},${j}`;

export const START = gitterKnoten(2, 2);

export function baue(): Platine {
  const knoten = new Map<string, PKnoten>();
  for (let j = 0; j < YS.length; j++) for (let i = 0; i < XS.length; i++) knoten.set(gitterKnoten(i, j), { id: gitterKnoten(i, j), x: XS[i], y: YS[j] });
  // Hauptbahnen als Strecken zwischen Gitterknoten, auf denen Pads liegen dürfen
  type Strecke = { id: string; a: string; b: string };
  const strecken: Strecke[] = [];
  for (let j = 0; j < YS.length; j++) for (let i = 0; i < XS.length - 1; i++) strecken.push({ id: `H${i},${j}`, a: gitterKnoten(i, j), b: gitterKnoten(i + 1, j) });
  for (let j = 0; j < YS.length - 1; j++) for (let i = 0; i < XS.length; i++) strecken.push({ id: `V${i},${j}`, a: gitterKnoten(i, j), b: gitterKnoten(i, j + 1) });

  const kanten: PKante[] = [];
  const nachbarn = new Map<string, string[]>();
  const verbinde = (a: string, b: string) => {
    const p = knoten.get(a)!, q = knoten.get(b)!;
    kanten.push({ id: `${a}>${b}`, a, b, laenge: Math.abs(p.x - q.x) + Math.abs(p.y - q.y), waagerecht: p.y === q.y });
    nachbarn.set(a, [...(nachbarn.get(a) ?? []), b]);
    nachbarn.set(b, [...(nachbarn.get(b) ?? []), a]);
  };
  for (const s of strecken) {
    const pads = (Object.entries(PADS) as [SpielId, (typeof PADS)[SpielId]][]).filter(([, p]) => p.kante === s.id).sort((x, y) => x[1].t - y[1].t);
    const a = knoten.get(s.a)!, b = knoten.get(s.b)!;
    let vorher = s.a;
    for (const [id, p] of pads) {
      knoten.set(id, { id, x: Math.round(a.x + (b.x - a.x) * p.t), y: Math.round(a.y + (b.y - a.y) * p.t), spiel: id });
      verbinde(vorher, id);
      vorher = id;
    }
    verbinde(vorher, s.b);
  }
  return { knoten, kanten, nachbarn };
}

export const richtungVon = (p: PKnoten, q: PKnoten): Richtung => (q.x > p.x ? "rechts" : q.x < p.x ? "links" : q.y > p.y ? "runter" : "hoch");

/** Der Nachbar, der von `id` aus in Richtung `r` liegt (oder null). */
export function nachbarIn(pl: Platine, id: string, r: Richtung): string | null {
  const p = pl.knoten.get(id)!;
  return (pl.nachbarn.get(id) ?? []).find(n => richtungVon(p, pl.knoten.get(n)!) === r) ?? null;
}

/** Kürzester Weg (Breitensuche nach Streckenlänge per Dijkstra): Knotenliste ohne den Start. */
export function weg(pl: Platine, von: string, nach: string): string[] {
  if (von === nach) return [];
  const dist = new Map<string, number>([[von, 0]]);
  const vor = new Map<string, string>();
  const offen = new Set<string>([von]);
  while (offen.size) {
    let k = "";
    let best = Infinity;
    for (const o of offen) { const d = dist.get(o)!; if (d < best) { best = d; k = o; } }
    offen.delete(k);
    if (k === nach) break;
    const p = pl.knoten.get(k)!;
    for (const n of pl.nachbarn.get(k) ?? []) {
      const q = pl.knoten.get(n)!;
      const d = best + Math.abs(p.x - q.x) + Math.abs(p.y - q.y);
      if (d < (dist.get(n) ?? Infinity)) { dist.set(n, d); vor.set(n, k); offen.add(n); }
    }
  }
  if (!vor.has(nach)) return [];
  const pfad: string[] = [];
  for (let k: string | undefined = nach; k && k !== von; k = vor.get(k)) pfad.unshift(k);
  return pfad;
}

export const weglaenge = (pl: Platine, von: string, pfad: string[]) => {
  let l = 0, p = pl.knoten.get(von)!;
  for (const id of pfad) { const q = pl.knoten.get(id)!; l += Math.abs(p.x - q.x) + Math.abs(p.y - q.y); p = q; }
  return l;
};

/** Kamerafenster so wählen, dass `mitte` im Bild liegt, am Rand mit etwas Luft über die Platine hinaus. */
export function kamera(mitte: { x: number; y: number }, vb: number, vh: number, luft = 120) {
  const klemme = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  return { x: klemme(mitte.x - vb / 2, -luft, BREITE - vb + luft), y: klemme(mitte.y - vh / 2, -luft, HOEHE - vh + luft) };
}
