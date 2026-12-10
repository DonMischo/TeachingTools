/** Quickhacks (Vorbild Cyberpunk 2077): Rundenstrategie. Du hast pro Zug begrenzt RAM (Energie), die Gegner kündigen an, was sie als Nächstes tun.
 *  In einem Zug darfst du mehrere Hacks nutzen, solange der RAM reicht; dann beendest du den Zug, die Gegner sind dran und dein RAM füllt sich ein Stück auf. */
import { ganz, type Zufall } from "./zufall";

export type HackId = "kurzschluss" | "ueberhitzung" | "schock" | "blenden" | "reboot";
export type Ziel = "gegner" | "alle" | "selbst";
export type Hack = { id: HackId; name: string; icon: string; ram: number; ziel: Ziel; text: string; tipp: string };

export const HACKS: Hack[] = [
  { id: "kurzschluss", name: "Kurzschluss", icon: "⚡", ram: 1, ziel: "gegner", text: "2 Schaden auf einen Gegner", tipp: "Billig und zuverlässig. Ein Schild fängt den Schaden aber zuerst ab." },
  { id: "ueberhitzung", name: "Überhitzung", icon: "🔥", ram: 2, ziel: "gegner", text: "1 Schaden pro Zug, vier Züge lang – geht durch Schilde", tipp: "Perfekt gegen Gegner mit Schild. Wirkt jede Runde von allein." },
  { id: "schock", name: "Netzschock", icon: "🌩️", ram: 5, ziel: "alle", text: "1 Schaden auf ALLE Gegner", tipp: "Teuer: er frisst fast deinen ganzen RAM. Nur gut, wenn viele Gegner fast leer sind." },
  { id: "blenden", name: "Blenden", icon: "👁️", ram: 2, ziel: "gegner", text: "Der Gegner setzt seinen nächsten Zug aus", tipp: "Stoppt auch einen Angriff und unterbricht das Laden der Kanone." },
  { id: "reboot", name: "Reboot", icon: "🛠️", ram: 2, ziel: "selbst", text: "Du heilst 3 Lebenspunkte", tipp: "Wenn es eng wird: erst heilen, dann weiterhacken." },
];

export type Art = "drohne" | "wache" | "heiler" | "geschuetz";
export type Gegner = { art: Art; name: string; hp: number; max: number; schild: number; brennt: number; blind: number; ladung: number };
export type Zustand = { hp: number; ram: number; gegner: Gegner[]; zug: number; log: string[] };

export const START_HP = 12, MAX_RAM = 6, RAM_REGEN = 2, KANONE = 5, HEILUNG = 2;

export const ARTEN: Record<Art, { icon: string; titel: string; erklaerung: string }> = {
  drohne: { icon: "🤖", titel: "Drohne", erklaerung: "Greift jede Runde an (1 Schaden). Einfach, aber viele davon tun weh." },
  wache: { icon: "🛡️", titel: "Wachposten", erklaerung: "Hat ein Schild, das Treffer zuerst abfängt. Feuer (Überhitzung) geht durch das Schild." },
  heiler: { icon: "🩹", titel: "Heiler", erklaerung: "Heilt jede Runde einen verletzten Freund (+2). Schalte ihn früh aus!" },
  geschuetz: { icon: "💥", titel: "Kanone", erklaerung: "Lädt zwei Runden auf und feuert dann einen schweren Schuss (5 Schaden). Blenden unterbricht das Laden." },
};

const NAMEN: Record<Art, string[]> = {
  drohne: ["Drohne", "Spähdrohne", "Wachdrohne"], wache: ["Wachposten", "Türsteher", "Panzerbot"],
  heiler: ["Heilbot", "Reparatur-Bot"], geschuetz: ["Kanone", "Geschützturm"],
};

function gegner(r: Zufall, art: Art, nr: number): Gegner {
  const hp = art === "drohne" ? 5 + ganz(r, 2) : art === "wache" ? 4 + ganz(r, 2) : art === "heiler" ? 4 : 7;
  const namen = NAMEN[art];
  return { art, name: `${namen[ganz(r, namen.length)]} ${nr}`, hp, max: hp, schild: art === "wache" ? 3 : 0, brennt: 0, blind: 0, ladung: art === "geschuetz" ? 2 : 0 };
}

/** Drei Gefechte, jedes bringt eine neue Gegnerart ins Spiel. */
export const GEFECHTE: { titel: string; text: string; arten: Art[] }[] = [
  { titel: "Wachraum", text: "Drohnen und ein Wachposten mit Schild.", arten: ["drohne", "drohne", "wache"] },
  { titel: "Reparaturhalle", text: "Ein Heiler hält die anderen am Leben.", arten: ["drohne", "heiler", "wache"] },
  { titel: "Kommandozentrale", text: "Eine Kanone lädt – schnell sein oder blenden!", arten: ["geschuetz", "heiler", "wache"] },
];

export function neu(r: Zufall, stufe: number): Zustand {
  const arten = GEFECHTE[Math.min(stufe, GEFECHTE.length - 1)].arten;
  return { hp: START_HP, ram: MAX_RAM, gegner: arten.map((a, i) => gegner(r, a, i + 1)), zug: 0, log: [] };
}

export const lebend = (z: Zustand) => z.gegner.filter(g => g.hp > 0);
export const besiegt = (z: Zustand) => lebend(z).length === 0;
export const verloren = (z: Zustand) => z.hp <= 0;
export const hackInfo = (id: HackId) => HACKS.find(h => h.id === id)!;
export const kannHack = (z: Zustand, id: HackId) => z.ram >= hackInfo(id).ram && !besiegt(z) && !verloren(z);

/** Schaden auf einen Gegner: erst das Schild, dann die Lebenspunkte (Feuer geht am Schild vorbei). */
function schade(g: Gegner, dmg: number, durchSchild = false) {
  let rest = dmg;
  if (!durchSchild && g.schild > 0) { const s = Math.min(g.schild, rest); g.schild -= s; rest -= s; }
  g.hp -= rest;
}

const kopie = (z: Zustand): Zustand => ({ ...z, gegner: z.gegner.map(g => ({ ...g })), log: [...z.log] });

/** Ein Hack. Kostet RAM, beendet den Zug aber NICHT – das tust du selbst mit `beende`. */
export function hacke(z: Zustand, id: HackId, ziel: number): Zustand {
  if (!kannHack(z, id)) return z;
  const h = hackInfo(id);
  const n = kopie(z);
  const g = n.gegner[ziel];
  if (h.ziel === "gegner" && (!g || g.hp <= 0)) return z;
  n.ram -= h.ram;
  if (id === "kurzschluss") { const vorher = g.hp + g.schild; schade(g, 2); n.log.push(`⚡ ${g.name}: −${vorher - g.hp - g.schild}${g.schild > 0 ? " (Schild hält)" : ""}`); }
  if (id === "ueberhitzung") { g.brennt = 4; n.log.push(`🔥 ${g.name} brennt (4 Züge)`); }
  if (id === "blenden") { g.blind = 1; if (g.art === "geschuetz") g.ladung = 2; n.log.push(`👁️ ${g.name} ist geblendet${g.art === "geschuetz" ? " – Laden unterbrochen" : ""}`); }
  if (id === "schock") { for (const q of n.gegner) if (q.hp > 0) schade(q, 1); n.log.push("🌩️ Alle Gegner −1"); }
  if (id === "reboot") { n.hp = Math.min(START_HP, n.hp + 3); n.log.push("🛠️ Du heilst +3"); }
  return n;
}

/** Was der Gegner in der nächsten Gegnerphase tun wird (für die Anzeige über ihm). */
export function absicht(g: Gegner, z: Zustand): { icon: string; text: string; gefahr: boolean } {
  if (g.blind > 0) return { icon: "💤", text: "geblendet – setzt aus", gefahr: false };
  if (g.art === "drohne" || g.art === "wache") return { icon: "⚔️", text: "greift an (1 Schaden)", gefahr: true };
  if (g.art === "heiler") {
    const ziel = heilziel(g, z);
    return ziel ? { icon: "💚", text: `heilt ${ziel.name} (+${HEILUNG})`, gefahr: false } : { icon: "⚔️", text: "greift an (1 Schaden)", gefahr: true };
  }
  return g.ladung <= 1 ? { icon: "💥", text: `FEUERT jetzt: ${KANONE} Schaden!`, gefahr: true } : { icon: "🔋", text: `lädt (feuert in ${g.ladung} Runden)`, gefahr: false };
}

function heilziel(g: Gegner, z: Zustand): Gegner | null {
  const kand = z.gegner.filter(q => q !== g && q.hp > 0 && q.hp < q.max);
  return kand.sort((a, b) => a.hp / a.max - b.hp / b.max)[0] ?? null;
}

/** Zug beenden: Feuer brennt, Gegner handeln wie angekündigt, dein RAM füllt sich um 2 auf. */
export function beende(z: Zustand): Zustand {
  if (besiegt(z) || verloren(z)) return z;
  const n = kopie(z);
  for (const g of n.gegner) {
    if (g.hp <= 0) continue;
    if (g.brennt > 0) { g.hp -= 1; g.brennt -= 1; n.log.push(`🔥 ${g.name}: −1`); if (g.hp <= 0) { n.log.push(`✖ ${g.name} ist aus`); continue; } }
  }
  for (const g of n.gegner) {
    if (g.hp <= 0) continue;
    if (g.blind > 0) { g.blind -= 1; continue; }
    if (g.art === "geschuetz") {
      g.ladung -= 1;
      if (g.ladung <= 0) { n.hp -= KANONE; g.ladung = 2; n.log.push(`💥 ${g.name} feuert: −${KANONE}`); }
      continue;
    }
    if (g.art === "heiler") {
      const ziel = heilziel(g, n);
      if (ziel) { ziel.hp = Math.min(ziel.max, ziel.hp + HEILUNG); n.log.push(`💚 ${g.name} heilt ${ziel.name}`); continue; }
    }
    n.hp -= 1; n.log.push(`⚔️ ${g.name} greift an: −1`);
  }
  n.ram = Math.min(MAX_RAM, n.ram + RAM_REGEN);
  n.zug += 1;
  return n;
}

export const punkteFuer = (stufe: number, z: Zustand) => 150 + stufe * 60 + z.hp * 25 + Math.max(0, 10 - z.zug) * 20;

/** Ein Bot mit Plan (für den Test): erst bedrohliche Kanone blenden, Heiler zuerst, Schilde mit Feuer, sonst Kurzschluss. */
export function bot(z: Zustand): { id: HackId; ziel: number } | null {
  const idx = (f: (g: Gegner) => boolean) => z.gegner.findIndex(g => g.hp > 0 && f(g));
  const kanone = idx(g => g.art === "geschuetz" && g.ladung <= 1 && g.blind === 0);
  if (kanone >= 0 && kannHack(z, "blenden")) return { id: "blenden", ziel: kanone };
  if (z.hp <= 5 && kannHack(z, "reboot")) return { id: "reboot", ziel: 0 };
  const heiler = idx(g => g.art === "heiler");
  if (heiler >= 0 && kannHack(z, "kurzschluss")) return { id: "kurzschluss", ziel: heiler };
  const schild = idx(g => g.schild > 0 && g.brennt === 0);
  if (schild >= 0 && kannHack(z, "ueberhitzung")) return { id: "ueberhitzung", ziel: schild };
  const schwach = z.gegner.map((g, i) => ({ g, i })).filter(q => q.g.hp > 0).sort((a, b) => a.g.hp - b.g.hp)[0];
  if (schwach && kannHack(z, "kurzschluss")) return { id: "kurzschluss", ziel: schwach.i };
  return null;
}
