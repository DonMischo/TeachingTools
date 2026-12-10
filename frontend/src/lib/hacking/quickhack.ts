/** Quickhacks (Vorbild Cyberpunk 2077): Mit begrenztem RAM Gegner im Netz ausschalten, bevor sie dich treffen. */
import { ganz, type Zufall } from "./zufall";

export type HackId = "kurzschluss" | "ueberhitzung" | "schock" | "blenden";
export type Hack = { id: HackId; name: string; icon: string; ram: number; text: string };
export const HACKS: Hack[] = [
  { id: "kurzschluss", name: "Kurzschluss", icon: "⚡", ram: 2, text: "3 Schaden auf einen Gegner" },
  { id: "ueberhitzung", name: "Überhitzung", icon: "🔥", ram: 3, text: "2 Schaden pro Zug, drei Züge lang" },
  { id: "schock", name: "Netzschock", icon: "🌩️", ram: 4, text: "2 Schaden auf alle" },
  { id: "blenden", name: "Optik blenden", icon: "👁️", ram: 2, text: "Gegner setzt einen Zug aus" },
];

export type Gegner = { name: string; hp: number; max: number; angriff: number; brennt: number; blind: number };
export type Zustand = { hp: number; ram: number; gegner: Gegner[]; zug: number; log: string[] };

export const START_HP = 14, MAX_RAM = 8, RAM_REGEN = 3;

const NAMEN = ["Drohne", "Wachposten", "Kamera", "Geschütz", "Söldner", "Sicherheitsbot"];

export function neu(r: Zufall, stufe: number): Zustand {
  const n = 2 + Math.min(1, stufe);
  const gegner: Gegner[] = Array.from({ length: n }, (_, i) => {
    const hp = 4 + ganz(r, 3) + stufe;
    return { name: `${NAMEN[(ganz(r, 3) + i * 2) % NAMEN.length]} ${i + 1}`, hp, max: hp, angriff: 1, brennt: 0, blind: 0 };
  });
  return { hp: START_HP, ram: MAX_RAM, gegner, zug: 0, log: [] };
}

export const lebend = (z: Zustand) => z.gegner.filter(g => g.hp > 0);
export const besiegt = (z: Zustand) => lebend(z).length === 0;
export const verloren = (z: Zustand) => z.hp <= 0;

export function kannHack(z: Zustand, id: HackId): boolean {
  return z.ram >= HACKS.find(h => h.id === id)!.ram && !besiegt(z) && !verloren(z);
}

/** Ein Hack gegen Gegner `ziel`. Danach der Gegnerzug (brennen, angreifen), danach RAM-Zuwachs. */
export function hacke(z: Zustand, id: HackId, ziel: number): Zustand {
  if (!kannHack(z, id)) return z;
  const h = HACKS.find(q => q.id === id)!;
  const gegner = z.gegner.map(g => ({ ...g }));
  const log = [...z.log];
  const g = gegner[ziel];
  if (id !== "schock" && (!g || g.hp <= 0)) return z;
  if (id === "kurzschluss") { g.hp -= 3; log.push(`⚡ ${g.name}: −3`); }
  if (id === "ueberhitzung") { g.brennt = 3; log.push(`🔥 ${g.name} brennt`); }
  if (id === "blenden") { g.blind = 1; log.push(`👁️ ${g.name} ist geblendet`); }
  if (id === "schock") { for (const q of gegner) if (q.hp > 0) q.hp -= 2; log.push("🌩️ Alle −2"); }
  return gegnerzug({ hp: z.hp, ram: z.ram - h.ram, gegner, zug: z.zug + 1, log });
}

/** Zug beenden ohne Hack (RAM füllt sich auf). */
export function warte(z: Zustand): Zustand {
  if (besiegt(z) || verloren(z)) return z;
  return gegnerzug({ ...z, gegner: z.gegner.map(g => ({ ...g })), log: [...z.log, "… abwarten"], zug: z.zug + 1 });
}

function gegnerzug(z: Zustand): Zustand {
  let hp = z.hp;
  const log = [...z.log];
  const gegner = z.gegner;
  for (const g of gegner) {
    if (g.hp <= 0) continue;
    if (g.brennt > 0) { g.hp -= 2; g.brennt -= 1; log.push(`🔥 ${g.name}: −2`); if (g.hp <= 0) continue; }
    if (g.blind > 0) { g.blind -= 1; continue; }
    hp -= g.angriff;
  }
  const neu = { hp, ram: Math.min(MAX_RAM, z.ram + RAM_REGEN), gegner, zug: z.zug, log };
  return neu;
}

export const punkteFuer = (stufe: number, z: Zustand) => 150 + stufe * 60 + z.hp * 25 + Math.max(0, 8 - z.zug) * 20;

/** Einfacher Bot (für den Test): erst blenden/überhitzen, wenn es sich lohnt, sonst Kurzschluss. */
export function bot(z: Zustand): { id: HackId | null; ziel: number } {
  const ziele = z.gegner.map((g, i) => ({ g, i })).filter(q => q.g.hp > 0);
  if (kannHack(z, "schock") && ziele.length >= 3 && ziele.every(q => q.g.hp <= 4)) return { id: "schock", ziel: 0 };
  const stark = ziele.sort((a, b) => b.g.hp - a.g.hp)[0];
  const nichtBrennt = ziele.find(q => q.g.brennt === 0 && q.g.hp > 4);
  if (nichtBrennt && kannHack(z, "ueberhitzung") && z.ram >= 5) return { id: "ueberhitzung", ziel: nichtBrennt.i };
  if (kannHack(z, "kurzschluss")) return { id: "kurzschluss", ziel: stark.i };
  return { id: null, ziel: 0 };
}
