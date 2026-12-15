/**
 * Musik und kleine Klänge des Bestiariums. Alles ist aus, bis jemand den Musik-Knopf drückt
 * (Browser spielen ohnehin erst nach einem Klick, und im Klassenraum soll es nicht aus 25 Geräten tönen).
 * Musik: Chiptune-Themen aus scripts/bestiarium/musik/themen.py (MP3 in public/bestiarium/musik/), leise und in
 * Schleife, mit weichem Wechsel. Je Gegend ein Tag- und ein Nacht-Stück, dazu Verlies, Duell und Hüter-Duell.
 * Klänge: wenige Töne aus dem Web-Audio-Oszillator, keine Dateien.
 */
import { regionVon, STADT } from "./welt";

/** Name des Stücks = Dateiname in public/bestiarium/musik/<name>.mp3 */
export type Stueck = string;

/** Gegend je Region: Tag- und Nacht-Stück heißen <gegend>_tag und <gegend>_nacht */
const GEGEND: Record<string, string> = {
  [STADT]: "aldermark", village: "village", village_japan: "village", village_africa: "village", village_oceania: "village", village_southeast_asia: "village", village_steppe: "village", village_americas: "village", village_china: "village", village_india: "village", village_middle_east: "village", forest: "forest", mythic_forest: "mythic_forest",
  dark_forest: "dark_forest", castle: "castle", graveyard: "graveyard", waters: "waters", moor: "moor", mountains: "mountains", desert: "mountains", sea: "waters", rainforest: "forest", ice: "mountains", sky: "mythic_forest",
};

/** Welches Stück gehört zu einem Ort? Höhlen sind Verliese (keine Tageszeit); draußen Tag oder Nacht. */
export function stueckFuer(ort: string, nacht = false): Stueck {
  const region = regionVon(ort);
  if (region === "caves" || region === "underworld") return "verlies";
  return `${GEGEND[region] ?? "village"}_${nacht ? "nacht" : "tag"}`;
}

const LAUT = 0.32;
let spieler: HTMLAudioElement | null = null;
let aktuell: Stueck | null = null;
let blende = 0;

function blenden(a: HTMLAudioElement, ziel: number, danach?: () => void) {
  window.clearInterval(blende);
  blende = window.setInterval(() => {
    const d = ziel - a.volume;
    if (Math.abs(d) < 0.03) { a.volume = ziel; window.clearInterval(blende); danach?.(); return; }
    a.volume = Math.max(0, Math.min(1, a.volume + Math.sign(d) * 0.03));
  }, 40);
}

/** Spielt das Stück in Schleife (null = Stille). Mehrfacher Aufruf mit demselben Stück ändert nichts. */
export function musik(stueck: Stueck | null) {
  if (typeof window === "undefined" || typeof Audio === "undefined") return;
  if (stueck === aktuell) return;
  aktuell = stueck;
  const alt = spieler;
  const starte = () => {
    alt?.pause();
    if (!stueck || aktuell !== stueck) { if (!aktuell) spieler = null; return; }
    const neu = new Audio(`/bestiarium/musik/${stueck}.mp3`);
    neu.loop = true;
    neu.volume = 0;
    spieler = neu;
    neu.play().then(() => blenden(neu, LAUT)).catch(() => { /* ohne Klick noch stumm */ });
  };
  if (alt && !alt.paused) blenden(alt, 0, starte); else starte();
}

let ctx: AudioContext | null = null;
/** Kurze Tonfolge: [Frequenz in Hz, Beginn in s, Dauer in s] */
function toene(folge: [number, number, number][], laut = 0.12, form: OscillatorType = "triangle") {
  if (typeof window === "undefined" || !("AudioContext" in window)) return;
  ctx ??= new AudioContext();
  const t0 = ctx.currentTime + 0.01;
  for (const [hz, ab, dauer] of folge) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = form;
    o.frequency.value = hz;
    g.gain.setValueAtTime(0, t0 + ab);
    g.gain.linearRampToValueAtTime(laut, t0 + ab + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + ab + dauer);
    o.connect(g).connect(ctx.destination);
    o.start(t0 + ab);
    o.stop(t0 + ab + dauer + 0.05);
  }
}

/** Gleitender Ton (»bew«): die Tonhöhe fährt exponentiell von `von` nach `bis` */
function gleiter(von: number, bis: number, ab: number, dauer: number, laut: number, form: OscillatorType = "sine") {
  if (typeof window === "undefined" || !("AudioContext" in window)) return;
  ctx ??= new AudioContext();
  const t0 = ctx.currentTime + 0.01 + ab;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = form;
  o.frequency.setValueAtTime(von, t0);
  o.frequency.exponentialRampToValueAtTime(bis, t0 + dauer);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(laut, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0008, t0 + dauer);
  o.connect(g).connect(ctx.destination);
  o.start(t0);
  o.stop(t0 + dauer + 0.05);
}

/** Wischen (»swoosh«): Rauschen durch einen Bandpass, dessen Mitte von `von` nach `bis` wandert */
function wischen(von: number, bis: number, ab: number, dauer: number, laut: number) {
  if (typeof window === "undefined" || !("AudioContext" in window)) return;
  ctx ??= new AudioContext();
  const t0 = ctx.currentTime + 0.01 + ab;
  const n = Math.floor(ctx.sampleRate * dauer);
  const puffer = ctx.createBuffer(1, n, ctx.sampleRate);
  const daten = puffer.getChannelData(0);
  for (let i = 0; i < n; i++) daten[i] = Math.random() * 2 - 1;
  const quelle = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), g = ctx.createGain();
  quelle.buffer = puffer;
  filter.type = "bandpass";
  filter.Q.value = 1.2;
  filter.frequency.setValueAtTime(von, t0);
  filter.frequency.exponentialRampToValueAtTime(bis, t0 + dauer);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(laut, t0 + dauer * 0.35);
  g.gain.exponentialRampToValueAtTime(0.0008, t0 + dauer);
  quelle.connect(filter).connect(g).connect(ctx.destination);
  quelle.start(t0);
  quelle.stop(t0 + dauer + 0.02);
}

export type Klang = "tuer" | "stein" | "weg" | "fund" | "karte" | "pling";
export function klang(art: Klang) {
  switch (art) {
    case "pling": toene([[1319, 0, 0.7], [1976, 0.05, 0.6], [2637, 0.12, 0.9]], 0.07, "sine"); break;
    case "tuer": toene([[196, 0, 0.16], [147, 0.09, 0.22]], 0.1, "sine"); break;
    case "weg": toene([[294, 0, 0.14], [392, 0.1, 0.2]], 0.08); break;
    // Portal (Teleportstein): zwei »bew« fallen herab, darunter ein Wischen; knapp drei Viertel Sekunden
    case "stein":
      gleiter(1300, 320, 0, 0.26, 0.16);
      gleiter(1400, 380, 0.24, 0.26, 0.16);
      wischen(300, 2600, 0, 0.75, 0.12);
      break;
    // Fund (Gegenstand aufnehmen): deutlich hörbar und etwas länger
    case "fund": toene([[659, 0, 0.16], [880, 0.08, 0.34]], 0.2); break;
    case "karte": toene([[523, 0, 0.18], [659, 0.14, 0.18], [784, 0.28, 0.2], [1047, 0.42, 0.5]], 0.09); break;
  }
}
