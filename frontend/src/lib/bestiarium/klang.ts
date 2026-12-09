/**
 * Musik und kleine Klänge des Bestiariums. Alles ist aus, bis jemand den Musik-Knopf drückt
 * (Browser spielen ohnehin erst nach einem Klick, und im Klassenraum soll es nicht aus 25 Geräten tönen).
 * Musik: drei Stücke aus REAPER (scripts/bestiarium/musik/komponiere.py), leise und in Schleife, mit weichem Wechsel.
 * Klänge: wenige Töne aus dem Web-Audio-Oszillator, keine Dateien.
 */
import { regionVon, STADT } from "./welt";

export type Stueck = "aldermark" | "wiesen" | "nachtwege";

/** Welches Stück gehört zu einem Ort? Stadt und ihre Häuser: Aldermark; Finsterwald, Friedhof, Moor und Höhlen: Nachtwege; sonst Wiesen. */
export function stueckFuer(ort: string): Stueck {
  const region = regionVon(ort);
  if (region === STADT) return "aldermark";
  if (["dark_forest", "graveyard", "moor", "caves"].includes(region)) return "nachtwege";
  return "wiesen";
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
    const neu = new Audio(`/bestiarium/musik/${stueck}.ogg`);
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

export type Klang = "tuer" | "stein" | "weg" | "fund" | "karte";
export function klang(art: Klang) {
  switch (art) {
    case "tuer": toene([[196, 0, 0.16], [147, 0.09, 0.22]], 0.1, "sine"); break;
    case "weg": toene([[294, 0, 0.14], [392, 0.1, 0.2]], 0.08); break;
    case "stein": toene([[587, 0, 0.5], [740, 0.1, 0.5], [880, 0.2, 0.6], [1175, 0.32, 0.9]], 0.07, "sine"); break;
    case "fund": toene([[659, 0, 0.12], [880, 0.08, 0.2]], 0.08); break;
    case "karte": toene([[523, 0, 0.18], [659, 0.14, 0.18], [784, 0.28, 0.2], [1047, 0.42, 0.5]], 0.09); break;
  }
}
