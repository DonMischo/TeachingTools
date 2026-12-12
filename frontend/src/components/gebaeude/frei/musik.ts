/**
 * Hintergrundmusik der freien Welten: je Baukasten-Welt eine nahtlose Schleife
 * (scripts/taskcrawler/musik/komponiere.py in REAPER gesetzt → /gebaeude/musik/<welt>.mp3).
 *
 * Web Audio statt <audio loop>: der Puffer läuft ohne Lücke im Kreis, Wechsel zwischen Abschnitten blenden über.
 * Browser lassen Ton erst nach einer Eingabe zu; bis dahin wartet die Musik und startet bei der ersten Taste bzw. dem ersten Tippen.
 * Ohne Web Audio (Tests, alte Geräte) tut alles nichts.
 */
import type { Stil } from "../szene";

/** Welt (Stil) → Schleife; Wald, Garten und Co. haben keine eigene Musik */
export const THEMA: Partial<Record<Stil, string>> = {
  antike: "antike", burg: "burg", hoehle: "hoehle", neon: "neon", pilze: "pilzwald", viktorianisch: "viktorianisch",
};

export const MUSIK_SCHLUESSEL = "hp_frei_musik";
const LAUTSTAERKE = 0.55;
const BLENDE = 1.6; // Sekunden
/** MP3-Encoder setzen etwa 1100 Abtastwerte Stille an den Anfang; die Schleife springt dahinter zurück */
const ANFANG = 0.026;

interface Spieler { welt: string; quelle: AudioBufferSourceNode; pegel: GainNode }

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let aktuell: Spieler | null = null;
let gewuenscht: string | null = null;
let stumm = false;
const puffer = new Map<string, Promise<AudioBuffer | null>>();
let wartet = false;

const gibtAudio = () => typeof window !== "undefined" && typeof window.AudioContext !== "undefined";

export function istStumm(): boolean {
  try { stumm = localStorage.getItem(MUSIK_SCHLUESSEL) === "aus"; } catch { /* ohne Speicher */ }
  return stumm;
}

function kontext(): AudioContext | null {
  if (!gibtAudio()) return null;
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = stumm ? 0 : LAUTSTAERKE;
    master.connect(ctx.destination);
  }
  return ctx;
}

function lade(welt: string): Promise<AudioBuffer | null> {
  let p = puffer.get(welt);
  if (!p) {
    p = (async () => {
      const c = kontext();
      if (!c) return null;
      try {
        const r = await fetch(`/gebaeude/musik/${welt}.mp3`);
        if (!r.ok) return null;
        return await c.decodeAudioData(await r.arrayBuffer());
      } catch { return null; }
    })();
    puffer.set(welt, p);
  }
  return p;
}

function beiEingabe() {
  if (wartet || typeof window === "undefined") return;
  wartet = true;
  const los = () => {
    window.removeEventListener("pointerdown", los, true);
    window.removeEventListener("keydown", los, true);
    wartet = false;
    void ctx?.resume().then(() => spieleThema(gewuenscht));
  };
  window.addEventListener("pointerdown", los, true);
  window.addEventListener("keydown", los, true);
}

/** Die Musik einer Welt spielen (null: leise ausblenden); dieselbe Welt noch einmal ändert nichts */
export async function spieleThema(welt: string | null): Promise<void> {
  gewuenscht = welt;
  const c = kontext();
  if (!c || !master) return;
  if (c.state === "suspended") { beiEingabe(); if (welt) void lade(welt); return; }
  if (aktuell?.welt === welt) return;
  const alt = aktuell;
  aktuell = null;
  if (alt) {
    const t = c.currentTime;
    alt.pegel.gain.cancelScheduledValues(t);
    alt.pegel.gain.setValueAtTime(alt.pegel.gain.value, t);
    alt.pegel.gain.linearRampToValueAtTime(0, t + BLENDE);
    alt.quelle.stop(t + BLENDE + 0.05);
  }
  if (!welt) return;
  const buf = await lade(welt);
  // inzwischen etwas anderes gewünscht?
  if (!buf || gewuenscht !== welt || aktuell) return;
  const quelle = c.createBufferSource(), pegel = c.createGain();
  quelle.buffer = buf;
  quelle.loop = true;
  quelle.loopStart = ANFANG;
  quelle.loopEnd = buf.duration;
  pegel.gain.setValueAtTime(0, c.currentTime);
  pegel.gain.linearRampToValueAtTime(1, c.currentTime + BLENDE);
  quelle.connect(pegel).connect(master);
  quelle.start(0, ANFANG);
  aktuell = { welt, quelle, pegel };
}

/** Musik an oder aus; auf dem Gerät gemerkt */
export function setzeStumm(an: boolean): void {
  stumm = an;
  try { localStorage.setItem(MUSIK_SCHLUESSEL, an ? "aus" : "an"); } catch { /* ohne Speicher */ }
  if (ctx && master) {
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.linearRampToValueAtTime(an ? 0 : LAUTSTAERKE, ctx.currentTime + 0.4);
  }
}

/** Beim Verlassen der Welt: ausblenden */
export function stoppeMusik(): void { void spieleThema(null); gewuenscht = null; }
