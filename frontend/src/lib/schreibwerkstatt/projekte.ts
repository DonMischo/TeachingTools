/**
 * »Meine Dokumente«: die Dateiverwaltung der Schreibwerkstatt, wie die Projekte im Pixel-Studio. Die Dokumente
 * liegen je Person im Browser (localStorage) und zwar als genau der Text, der auch in der .md-Datei steht.
 * Was auf die Platte oder den USB-Stick soll, speichert man zusätzlich als Datei (Datei → Speichern unter).
 * Ein voller Browser-Speicher wird gemeldet (Rückgabe false), nie verschluckt.
 */
import { personSchluessel } from "@/lib/person";
import { alsDatei, ausDatei, titelVon, type Dokument } from "./datei";
import { gliederung } from "./gliederung";
import { zaehleBilder } from "./bilder";

export type ProjektKurz = {
  id: string; name: string; geaendert: string; zeichen: number; kapitel: number; bilder: number; vorschau: string;
};

const INDEX = "hp_schreibwerkstatt_projekte";
const dokKey = (id: string) => personSchluessel(`hp_schreibwerkstatt_p_${id}`);
const ALT = "hp_schreibwerkstatt_konzept";

const schluessel = () => personSchluessel(INDEX);

export const projektName = (d: Dokument) => titelVon(d) || "Ohne Titel";

/** Die ersten Wörter des Textes ohne Markdown-Zeichen und Bilder, für die Karte. */
export const vorschauText = (text: string) =>
  text.replace(/!\[[^\]]*\]\([^)]*\)/g, " ").replace(/^#{1,3}\s+/gm, "").replace(/[>*_~|`]/g, " ").replace(/^\s*[-\d.]+\s/gm, " ").replace(/\s+/g, " ").trim().slice(0, 140);

export function kurz(id: string, d: Dokument, zeit = new Date()): ProjektKurz {
  return {
    id, name: projektName(d), geaendert: zeit.toISOString(), zeichen: d.text.length,
    kapitel: gliederung(d.text).filter(p => p.ebene === 1).length, bilder: zaehleBilder(d.text), vorschau: vorschauText(d.text),
  };
}

function lesenIndex(): ProjektKurz[] {
  try {
    const x: unknown = JSON.parse(localStorage.getItem(schluessel()) ?? "null");
    return Array.isArray(x) ? (x as ProjektKurz[]).filter(p => p && typeof p.id === "string") : [];
  } catch { return []; }
}
const schreibenIndex = (l: ProjektKurz[]) => {
  try { localStorage.setItem(schluessel(), JSON.stringify(l)); return true; } catch { return false; }
};

/** Neueste zuerst. */
export const liste = (): ProjektKurz[] => lesenIndex().sort((a, b) => b.geaendert.localeCompare(a.geaendert));

export function lade(id: string): Dokument | null {
  try {
    const t = localStorage.getItem(dokKey(id));
    return t == null ? null : ausDatei(t);
  } catch { return null; }
}

/** Legt an oder überschreibt. false: der Browser-Speicher ist voll (oder gesperrt). */
export function speichere(id: string, d: Dokument, zeit = new Date()): boolean {
  try {
    localStorage.setItem(dokKey(id), alsDatei(d));
  } catch { return false; }
  const rest = lesenIndex().filter(p => p.id !== id);
  return schreibenIndex([...rest, kurz(id, d, zeit)]);
}

export const neueId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function neu(d: Dokument): string | null {
  const id = neueId();
  return speichere(id, d) ? id : null;
}

export function loesche(id: string) {
  try { localStorage.removeItem(dokKey(id)); } catch { /* nichts zu tun */ }
  schreibenIndex(lesenIndex().filter(p => p.id !== id));
}

export function umbenennen(id: string, name: string): boolean {
  const d = lade(id);
  return d ? speichere(id, { ...d, titel: name.trim() }) : false;
}

export function dupliziere(id: string): string | null {
  const d = lade(id);
  return d ? neu({ ...d, titel: `${projektName(d)} (Kopie)` }) : null;
}

/** Der frühere einzelne Entwurf wird, falls vorhanden, das erste Dokument (einmalig). */
export function uebernimmAlt(): string | null {
  if (lesenIndex().length) return null;
  try {
    const roh = localStorage.getItem(personSchluessel(ALT));
    if (!roh) return null;
    const alt = JSON.parse(roh) as Partial<Dokument>;
    if (!alt || typeof alt.text !== "string" || !alt.text.trim()) return null;
    const d = ausDatei(alsDatei({ titel: alt.titel ?? "", inhaltsverzeichnis: !!alt.inhaltsverzeichnis, stile: alt.stile as Dokument["stile"], text: alt.text }));
    const id = neu({ ...d, titel: d.titel || "Mein Spielkonzept" });
    if (id) localStorage.removeItem(personSchluessel(ALT));
    return id;
  } catch { return null; }
}

/** »vor 5 Min.« für die Karte. */
export function vor(iso: string, jetzt = new Date()): string {
  const s = Math.max(0, Math.round((jetzt.getTime() - new Date(iso).getTime()) / 1000));
  if (s < 45) return "gerade eben";
  if (s < 3600) return `vor ${Math.max(1, Math.round(s / 60))} Min.`;
  if (s < 86400) return `vor ${Math.round(s / 3600)} Std.`;
  if (s < 86400 * 7) return `vor ${Math.round(s / 86400)} Tagen`;
  return new Date(iso).toLocaleDateString("de-DE");
}
