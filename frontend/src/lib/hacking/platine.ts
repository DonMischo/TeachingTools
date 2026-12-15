/**
 * Die Platine: ein Mainboard von oben. Leiterbahnen laufen nur waagerecht und senkrecht; an Kreuzungen
 * und an den Eingängen der Bauteile hält der Daten-Käfer an. Über den Bahnen liegt eine zweite Lage
 * mit Bussen (Speicherbus, DMI, PCIe, Stromschiene), die Bauteile direkt verbinden – Kreuzungen mit
 * den Bahnen der unteren Lage sind keine Abzweige. Jedes Bauteil ist ein Raum mit seinen Spielen
 * (raumNetz). Reine Geometrie und Wegsuche – gezeichnet wird in components/hacking/Platine.tsx und Raum.tsx.
 */
import type { SpielId } from "./spiele";

export const BREITE = 2400, HOEHE = 1600;
/** Spalten und Zeilen der Hauptbahnen */
export const XS = [200, 700, 1200, 1700, 2200];
export const YS = [200, 600, 1000, 1400];
export const ZELLE_B = 500, ZELLE_H = 400;

export type Richtung = "hoch" | "runter" | "links" | "rechts";
export type BauteilId = "vrm" | "kuehlung" | "ram" | "bios" | "tpm" | "lan" | "audio" | "cpu" | "chipsatz" | "ssd" | "gpu" | "pcie" | "netzteil";
export type PKnoten = { id: string; x: number; y: number; bauteil?: BauteilId; spiel?: SpielId; ausgang?: boolean; bus?: boolean };
export type PKante = { id: string; a: string; b: string; laenge: number; waagerecht: boolean; bus?: string };
export type Netz = { knoten: Map<string, PKnoten>; kanten: PKante[]; nachbarn: Map<string, string[]> };
/** Alter Name, bleibt für Aufrufer. */
export type Platine = Netz;

/** Welches Spiel in welchem Bauteil steckt (Reihenfolge = Reihenfolge im Raum). */
export const SPIEL_BAUTEIL: Record<SpielId, BauteilId> = {
  nadel: "vrm", quickhack: "vrm",
  rohre: "kuehlung", digipick: "kuehlung",
  abgleich: "ram", breach: "ram", segmente: "ram", bits: "ram",
  terminal: "bios", passwort: "bios",
  schloss: "tpm", chiffre: "tpm",
  datenstrom: "lan", phishing: "lan",
  anruf: "audio", frequenz: "audio",
  assembler: "cpu", schaltkreis: "cpu", gatter: "cpu",
  knoten: "chipsatz", glyphen: "chipsatz", wette: "chipsatz",
  konsole: "ssd", login: "ssd",
  ice: "gpu", labyrinth: "gpu",
  serverlauf: "pcie",
  strom: "netzteil",
};

/** Eingang eines Bauteils: Kante der Hauptbahn, Lage darauf (0..1), Zelle, in der das Bauteil liegt. */
export const EINGAENGE: Record<BauteilId, { kante: string; t: number; zelle: [number, number] }> = {
  vrm: { kante: "H0,0", t: 0.5, zelle: [0, 0] },
  kuehlung: { kante: "H1,0", t: 0.5, zelle: [1, 0] },
  ram: { kante: "H2,0", t: 0.5, zelle: [2, 0] },
  bios: { kante: "H3,0", t: 0.3, zelle: [3, 0] },
  tpm: { kante: "V4,0", t: 0.5, zelle: [3, 0] },
  lan: { kante: "V0,1", t: 0.3, zelle: [0, 1] },
  audio: { kante: "V0,1", t: 0.75, zelle: [0, 1] },
  cpu: { kante: "H1,1", t: 0.5, zelle: [1, 1] },
  chipsatz: { kante: "H2,2", t: 0.5, zelle: [2, 1] },
  ssd: { kante: "V4,1", t: 0.5, zelle: [3, 1] },
  gpu: { kante: "H1,3", t: 0.5, zelle: [1, 2] },
  pcie: { kante: "H2,3", t: 0.5, zelle: [2, 2] },
  netzteil: { kante: "H3,3", t: 0.5, zelle: [3, 2] },
};

export const BAUTEILE: Record<BauteilId, { name: string; kurz: string; icon: string; farbe: string; info: string }> = {
  vrm: { name: "Spannungsregler (VRM)", kurz: "VRM", icon: "🔋", farbe: "#ffb62e", info: "Wandelt die Spannung des Netzteils in die kleine, ruhige Spannung um, die der Prozessor braucht. Spulen und Kondensatoren glätten den Strom – wie ein Stoßdämpfer für Strom." },
  kuehlung: { name: "Kühler und Lüfter", kurz: "KÜHLER", icon: "🌀", farbe: "#3fa9ff", info: "Rechnen erzeugt Wärme. Der Kühlkörper leitet sie ab, der Lüfter bläst sie weg – wird der Chip zu heiß, schaltet er sich herunter." },
  ram: { name: "Arbeitsspeicher (RAM)", kurz: "RAM", icon: "🧠", farbe: "#8aa4ff", info: "Das Kurzzeitgedächtnis: Programme und Daten, mit denen der Prozessor gerade arbeitet. Sehr schnell, aber ohne Strom ist alles weg. Jede Zelle speichert ein Bit." },
  bios: { name: "BIOS / UEFI-Chip", kurz: "BIOS", icon: "🖥️", farbe: "#46ff7a", info: "Das erste Programm beim Einschalten. Es prüft die Hardware und startet dann das Betriebssystem – der Chip behält seinen Inhalt auch ohne Strom. Auch ein Start-Passwort kann hier liegen." },
  tpm: { name: "Sicherheitschip (TPM)", kurz: "TPM", icon: "🔐", farbe: "#6ff6ff", info: "Bewahrt Schlüssel in einem abgeschotteten Chip auf und kann selbst verschlüsseln – damit sie auch bei einem gehackten System schwer zu stehlen sind." },
  lan: { name: "Netzwerkanschluss (LAN)", kurz: "LAN", icon: "🌐", farbe: "#ff9b3c", info: "Hier verlassen und erreichen Daten den Rechner: als Pakete über das Kabel – auch jede E-Mail. Die Leuchten zeigen, dass Daten fließen." },
  audio: { name: "Audio-Chip und Buchsen", kurz: "AUDIO", icon: "🎧", farbe: "#b583ff", info: "Wandeln Töne in Zahlen um und zurück. Ein Mikrofon liefert eine Welle, der Chip tastet sie ab – und über Telefon und Sprache lässt sich auch ein Mensch hacken." },
  cpu: { name: "Prozessor (CPU)", kurz: "CPU", icon: "🧮", farbe: "#19f0e6", info: "Das Rechenwerk: holt Befehle, rechnet und entscheidet – Milliarden Schritte pro Sekunde. In der ALU entstehen aus einfachen Schaltern (Logikgattern) alle Rechenergebnisse." },
  chipsatz: { name: "Chipsatz", kurz: "CHIPSATZ", icon: "🔀", farbe: "#ffb62e", info: "Der Verkehrsknoten: verbindet Prozessor, Speicher, Laufwerke und Anschlüsse über Busse und verteilt die Daten – ein Netz aus Knoten." },
  ssd: { name: "Massenspeicher (M.2-SSD)", kurz: "SSD", icon: "💾", farbe: "#7dff6a", info: "Das Langzeitgedächtnis: Dateien, Ordner und Datenbanken bleiben ohne Strom erhalten. Das Betriebssystem ordnet sie als Dateibaum." },
  gpu: { name: "Grafikkarte (GPU)", kurz: "GPU", icon: "🎮", farbe: "#ff3fa8", info: "Rechnet Tausende einfache Aufgaben gleichzeitig – ideal für Bilder und Spiele. Sie steckt im schnellsten PCIe-Steckplatz." },
  pcie: { name: "Steckplatz PCIe", kurz: "PCIe", icon: "🧩", farbe: "#39d0ff", info: "Schnelle Datenautobahn für Erweiterungskarten. Die Daten laufen über mehrere Spuren (Lanes) gleichzeitig: ×1, ×4 oder ×16." },
  netzteil: { name: "Stromanschluss (24 Pin)", kurz: "NETZTEIL", icon: "⚡", farbe: "#ffe14d", info: "Hier kommt der Strom vom Netzteil auf die Platine: 3,3 V, 5 V und 12 V. Von hier verteilt die Stromschiene ihn an alle Bauteile." },
};

/** Busse der oberen Lage: Linienzug (Ecken) und eine Zeile Erklärung. */
export const BUSSE: { id: string; name: string; info: string; farbe: string; punkte: [number, number][]; schild: [number, number] }[] = [
  { id: "speicher", name: "Speicherbus", info: "CPU ↔ RAM: der kürzeste, schnellste Weg zu den Daten.", farbe: "#8aa4ff", punkte: [[950, 600], [950, 420], [1450, 420], [1450, 200]], schild: [1200, 400] },
  { id: "dmi", name: "DMI", info: "CPU ↔ Chipsatz: über diese Leitung reden Prozessor und Verkehrsknoten.", farbe: "#ffb62e", punkte: [[950, 600], [950, 800], [1450, 800], [1450, 1000]], schild: [1200, 780] },
  { id: "pcie16", name: "PCIe ×16", info: "CPU ↔ Grafikkarte: 16 Spuren gleichzeitig.", farbe: "#ff3fa8", punkte: [[950, 800], [950, 1400]], schild: [968, 1180] },
  { id: "pcie4", name: "PCIe ×4", info: "Chipsatz ↔ SSD: vier Spuren zum Massenspeicher.", farbe: "#7dff6a", punkte: [[1450, 800], [2200, 800]], schild: [1950, 780] },
  { id: "netz", name: "Netzwerk-Anbindung", info: "LAN ↔ Prozessor-Bus: Pakete aus dem Kabel.", farbe: "#ff9b3c", punkte: [[200, 720], [950, 720]], schild: [450, 700] },
  { id: "strom", name: "Stromschiene", info: "Vom Netzteil im Kreis zu allen Bauteilen – jedes braucht Strom.", farbe: "#ffe14d", punkte: [[100, 100], [2300, 100], [2300, 1500], [100, 1500], [100, 100]], schild: [1200, 84] },
  { id: "s-vrm", name: "", info: "", farbe: "#ffe14d", punkte: [[450, 200], [450, 100]], schild: [0, 0] },
  { id: "s-kuehl", name: "", info: "", farbe: "#ffe14d", punkte: [[950, 200], [950, 100]], schild: [0, 0] },
  { id: "s-ram", name: "", info: "", farbe: "#ffe14d", punkte: [[1450, 200], [1450, 100]], schild: [0, 0] },
  { id: "s-bios", name: "", info: "", farbe: "#ffe14d", punkte: [[1850, 200], [1850, 100]], schild: [0, 0] },
  { id: "s-tpm", name: "", info: "", farbe: "#ffe14d", punkte: [[2200, 400], [2300, 400]], schild: [0, 0] },
  { id: "s-ssd", name: "", info: "", farbe: "#ffe14d", punkte: [[2200, 800], [2300, 800]], schild: [0, 0] },
  { id: "s-netz", name: "", info: "", farbe: "#ffe14d", punkte: [[1950, 1400], [1950, 1500]], schild: [0, 0] },
  { id: "s-pcie", name: "", info: "", farbe: "#ffe14d", punkte: [[1450, 1400], [1450, 1500]], schild: [0, 0] },
  { id: "s-gpu", name: "", info: "", farbe: "#ffe14d", punkte: [[950, 1400], [950, 1500]], schild: [0, 0] },
  { id: "s-lan", name: "", info: "", farbe: "#ffe14d", punkte: [[200, 720], [100, 720]], schild: [0, 0] },
  { id: "s-audio", name: "", info: "", farbe: "#ffe14d", punkte: [[200, 900], [100, 900]], schild: [0, 0] },
];
/** Zu welchem Bus gehört eine Kante (Stichleitungen zählen zur Stromschiene). */
export const busVon = (id: string) => (id.startsWith("s-") ? "strom" : id);

const gitterKnoten = (i: number, j: number) => `n${i},${j}`;

export const START = gitterKnoten(2, 2);

const leeresNetz = (): Netz => ({ knoten: new Map(), kanten: [], nachbarn: new Map() });
function verbinde(n: Netz, a: string, b: string, bus?: string) {
  const p = n.knoten.get(a)!, q = n.knoten.get(b)!;
  n.kanten.push({ id: `${a}>${b}`, a, b, laenge: Math.abs(p.x - q.x) + Math.abs(p.y - q.y), waagerecht: p.y === q.y, ...(bus ? { bus } : {}) });
  n.nachbarn.set(a, [...(n.nachbarn.get(a) ?? []), b]);
  n.nachbarn.set(b, [...(n.nachbarn.get(b) ?? []), a]);
}

/** Legt die Busse auf das Netz: Ecken, Kreuzungen und Abzweige werden Knoten der oberen Lage. */
function legeBusse(n: Netz) {
  type Strecke = { bus: string; a: [number, number]; b: [number, number] };
  const strecken: Strecke[] = BUSSE.flatMap(b => b.punkte.slice(1).map((p, i) => ({ bus: busVon(b.id), a: b.punkte[i], b: p })));
  const auf = (s: Strecke, p: [number, number]) =>
    (s.a[0] === s.b[0] ? p[0] === s.a[0] && p[1] >= Math.min(s.a[1], s.b[1]) && p[1] <= Math.max(s.a[1], s.b[1])
      : p[1] === s.a[1] && p[0] >= Math.min(s.a[0], s.b[0]) && p[0] <= Math.max(s.a[0], s.b[0]));
  // Alle Punkte: Ecken plus Kreuzungen senkrecht/waagerecht
  const punkte: [number, number][] = strecken.flatMap(s => [s.a, s.b]);
  for (const s of strecken) for (const t of strecken) {
    if (s.a[0] === s.b[0] && t.a[1] === t.b[1]) {
      const p: [number, number] = [s.a[0], t.a[1]];
      if (auf(s, p) && auf(t, p)) punkte.push(p);
    }
  }
  const knotenAn = new Map<string, string>();
  for (const k of n.knoten.values()) knotenAn.set(`${k.x},${k.y}`, k.id);
  const idVon = (p: [number, number]) => {
    const schl = `${p[0]},${p[1]}`;
    let id = knotenAn.get(schl);
    if (!id) { id = `b${schl}`; n.knoten.set(id, { id, x: p[0], y: p[1], bus: true }); knotenAn.set(schl, id); }
    return id;
  };
  const gesehen = new Set<string>();
  for (const s of strecken) {
    const drauf = [...new Map(punkte.filter(p => auf(s, p)).map(p => [`${p[0]},${p[1]}`, p])).values()]
      .sort((p, q) => (p[0] - q[0]) || (p[1] - q[1]));
    for (let i = 1; i < drauf.length; i++) {
      const a = idVon(drauf[i - 1]), b = idVon(drauf[i]);
      const schl = [a, b].sort().join("|");
      if (gesehen.has(schl)) continue;
      gesehen.add(schl);
      verbinde(n, a, b, s.bus);
    }
  }
}

export function baue(): Netz {
  const n = leeresNetz();
  for (let j = 0; j < YS.length; j++) for (let i = 0; i < XS.length; i++) n.knoten.set(gitterKnoten(i, j), { id: gitterKnoten(i, j), x: XS[i], y: YS[j] });
  // Hauptbahnen als Strecken zwischen Gitterknoten, auf denen Eingänge liegen dürfen
  type Strecke = { id: string; a: string; b: string };
  const strecken: Strecke[] = [];
  for (let j = 0; j < YS.length; j++) for (let i = 0; i < XS.length - 1; i++) strecken.push({ id: `H${i},${j}`, a: gitterKnoten(i, j), b: gitterKnoten(i + 1, j) });
  for (let j = 0; j < YS.length - 1; j++) for (let i = 0; i < XS.length; i++) strecken.push({ id: `V${i},${j}`, a: gitterKnoten(i, j), b: gitterKnoten(i, j + 1) });

  for (const s of strecken) {
    const pads = (Object.entries(EINGAENGE) as [BauteilId, (typeof EINGAENGE)[BauteilId]][]).filter(([, p]) => p.kante === s.id).sort((x, y) => x[1].t - y[1].t);
    const a = n.knoten.get(s.a)!, b = n.knoten.get(s.b)!;
    let vorher = s.a;
    for (const [id, p] of pads) {
      n.knoten.set(id, { id, x: Math.round(a.x + (b.x - a.x) * p.t), y: Math.round(a.y + (b.y - a.y) * p.t), bauteil: id });
      verbinde(n, vorher, id);
      vorher = id;
    }
    verbinde(n, vorher, s.b);
  }
  legeBusse(n);
  return n;
}

// ---------------------------------------------------------------- Räume

export const RAUM_B = 1200, RAUM_H = 680;
export const RAUS = "raus";
export const spieleIn = (b: BauteilId) => (Object.keys(SPIEL_BAUTEIL) as SpielId[]).filter(s => SPIEL_BAUTEIL[s] === b);

/**
 * Netz im Inneren eines Bauteils: Ausgang links, eine Hauptbahn nach rechts, davon Stichbahnen
 * abwechselnd nach oben und unten zu den Spielen.
 */
export function raumNetz(b: BauteilId): Netz {
  const n = leeresNetz();
  const spiele = spieleIn(b);
  const Y = RAUM_H / 2;
  n.knoten.set(RAUS, { id: RAUS, x: 110, y: Y, ausgang: true });
  let vorher = RAUS;
  const schritt = (RAUM_B - 260) / Math.max(1, spiele.length);
  spiele.forEach((s, i) => {
    const x = Math.round(260 + schritt * (i + 0.5));
    const j = `j${i}`;
    n.knoten.set(j, { id: j, x, y: Y });
    verbinde(n, vorher, j);
    vorher = j;
    const oben = spiele.length === 1 || i % 2 === 0;
    n.knoten.set(s, { id: s, x, y: oben ? 150 : RAUM_H - 150, spiel: s });
    verbinde(n, j, s);
  });
  return n;
}

// ---------------------------------------------------------------- Wege

export const richtungVon = (p: PKnoten, q: PKnoten): Richtung => (q.x > p.x ? "rechts" : q.x < p.x ? "links" : q.y > p.y ? "runter" : "hoch");

/** Der Nachbar, der von `id` aus in Richtung `r` liegt (oder null). */
export function nachbarIn(pl: Netz, id: string, r: Richtung): string | null {
  const p = pl.knoten.get(id)!;
  return (pl.nachbarn.get(id) ?? []).find(n => richtungVon(p, pl.knoten.get(n)!) === r) ?? null;
}

/** Kürzester Weg (Dijkstra nach Streckenlänge): Knotenliste ohne den Start. */
export function weg(pl: Netz, von: string, nach: string): string[] {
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

export const weglaenge = (pl: Netz, von: string, pfad: string[]) => {
  let l = 0, p = pl.knoten.get(von)!;
  for (const id of pfad) { const q = pl.knoten.get(id)!; l += Math.abs(p.x - q.x) + Math.abs(p.y - q.y); p = q; }
  return l;
};

/** Kamerafenster so wählen, dass `mitte` im Bild liegt, am Rand mit etwas Luft über die Fläche hinaus. */
export function kamera(mitte: { x: number; y: number }, vb: number, vh: number, luft = 120, breite = BREITE, hoehe = HOEHE) {
  const klemme = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  return { x: klemme(mitte.x - vb / 2, -luft, breite - vb + luft), y: klemme(mitte.y - vh / 2, -luft, hoehe - vh + luft) };
}
