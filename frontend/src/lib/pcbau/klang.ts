/**
 * Andock-Klänge der PC-Werkstatt, alle gerechnet (Web Audio): Ein Teil fährt mit einem Servo-Surren ein, rastet
 * magnetisch ein und meldet sich mit ein paar Tönen, wie ein Modul im Raumschiff. Je Art von Teil klingt es anders.
 * Der Ton-Schalter gilt auch für die Piepcodes. Ein AudioContext entsteht erst beim ersten Klang nach einem Klick.
 */
import type { Klang } from "./raum/typen";

const KEY = "hp_pcbau_ton";
export function tonAn(): boolean { try { return localStorage.getItem(KEY) !== "aus"; } catch { return true; } }
export function setzeTon(an: boolean) {
  try { localStorage.setItem(KEY, an ? "an" : "aus"); } catch { /* gilt dann nur, bis die Seite neu lädt */ }
  if (werk) werk.aus.gain.value = an ? PEGEL : 0;
}

type Stimme = {
  /** Servo: Anfangs- und Endtonhöhe in Hz, Lautstärke */
  servo: [number, number, number];
  /** Einrasten: Tonhöhe des Schlags, Nachklang in s, Helligkeit des Klickens in Hz, wie viele Rasten */
  schlag: [number, number, number, number];
  /** Meldung danach: Tonfolge in Hz */
  meldung: number[];
};

/** Schwere Teile tief und lang, kleine hell und kurz; Strom summt, Daten zwitschern. */
export const STIMMEN: Record<Klang, Stimme> = {
  platine: { servo: [70, 150, .5], schlag: [52, .42, 1500, 4], meldung: [330, 440, 660] },
  chip: { servo: [420, 900, .22], schlag: [170, .12, 5200, 1], meldung: [880, 1319, 1760] },
  kuehler: { servo: [130, 60, .45], schlag: [74, .3, 2100, 2], meldung: [523, 392, 523] },
  riegel: { servo: [260, 520, .3], schlag: [128, .14, 3900, 2], meldung: [659, 988] },
  karte: { servo: [90, 230, .5], schlag: [60, .36, 2600, 2], meldung: [294, 440, 587, 880] },
  ssd: { servo: [620, 1250, .18], schlag: [210, .1, 6100, 1], meldung: [1175, 1568] },
  kasten: { servo: [110, 48, .5], schlag: [44, .5, 1200, 2], meldung: [220, 330] },
  strom: { servo: [160, 320, .25], schlag: [105, .2, 3200, 1], meldung: [392, 784] },
  daten: { servo: [700, 1500, .14], schlag: [190, .1, 5600, 1], meldung: [1319, 1047, 1568] },
};

const PEGEL = .55;
type Werk = { ctx: AudioContext; aus: GainNode; hall: ConvolverNode; rausch: AudioBuffer };
let werk: Werk | null = null;

function hole(): Werk | null {
  if (typeof window === "undefined" || !tonAn()) return null;
  if (!werk) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    try {
      const ctx = new AC(), aus = ctx.createGain(), grenze = ctx.createDynamicsCompressor(), hall = ctx.createConvolver(), feucht = ctx.createGain();
      aus.gain.value = PEGEL; aus.connect(grenze); grenze.connect(ctx.destination);
      const sr = ctx.sampleRate, n = Math.round(sr * .9), nach = ctx.createBuffer(2, n, sr), rausch = ctx.createBuffer(1, sr, sr);
      // Kurzer metallischer Raum: Rauschen, das schnell verklingt
      for (let k = 0; k < 2; k++) { const d = nach.getChannelData(k); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 5) * (1 + .5 * Math.sin(i / sr * 2 * Math.PI * 410)); }
      const r = rausch.getChannelData(0); for (let i = 0; i < sr; i++) r[i] = Math.random() * 2 - 1;
      hall.buffer = nach; feucht.gain.value = .3; hall.connect(feucht); feucht.connect(aus);
      werk = { ctx, aus, hall, rausch };
    } catch { return null; }
  }
  void werk.ctx.resume?.()?.catch?.(() => { /* bleibt still */ });
  return werk;
}

/** Hüllkurve: anschwellen, dann ausklingen; geht trocken und in den Hall */
function huelle(w: Werk, t: number, an: number, dauer: number, laut: number, hall = true): GainNode {
  const g = w.ctx.createGain();
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(laut, t + an); g.gain.exponentialRampToValueAtTime(.0001, t + dauer);
  g.connect(w.aus); if (hall) g.connect(w.hall);
  return g;
}
function ton(w: Werk, art: OscillatorType, von: number, bis: number, t: number, dauer: number, laut: number, an = .005) {
  const o = w.ctx.createOscillator(); o.type = art;
  o.frequency.setValueAtTime(von, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, bis), t + dauer);
  o.connect(huelle(w, t, an, dauer, laut)); o.start(t); o.stop(t + dauer + .02);
}
function rauschen(w: Werk, von: number, bis: number, guete: number, t: number, dauer: number, laut: number, an = .002) {
  const q = w.ctx.createBufferSource(), f = w.ctx.createBiquadFilter(); q.buffer = w.rausch; q.loop = true;
  f.type = "bandpass"; f.Q.value = guete; f.frequency.setValueAtTime(von, t); f.frequency.exponentialRampToValueAtTime(bis, t + dauer);
  q.connect(f); f.connect(huelle(w, t, an, dauer, laut)); q.start(t, Math.random() * .5); q.stop(t + dauer + .02);
}

/** Magnetisches Einrasten: tiefer Schlag mit fallender Tonhöhe, verstimmtes Metall, heller Klick */
function rasten(w: Werk, s: Stimme, t: number, laut: number) {
  const [tief, nach, hell] = s.schlag;
  ton(w, "sine", tief * 2.6, tief, t, nach, .8 * laut, .002);
  for (const v of [5.4, 8.93, 13.34]) ton(w, "triangle", tief * v, tief * v * .985, t, nach * .7, .07 * laut, .001);
  rauschen(w, hell, hell * .6, 2.5, t, .035, .55 * laut, .001);
}

/** Einsetzen: Surren über `dauer` Sekunden, dann Einrasten und Meldung. Ohne Bewegung (Schaltplan) dauer = 0. */
export function andocken(art: Klang, dauer = 0) {
  const w = hole(); if (!w) return;
  const s = STIMMEN[art], t0 = w.ctx.currentTime + .02, t = t0 + dauer;
  if (dauer > .15) {
    // Servo: gefilterter Sägezahn mit leichtem Zittern
    const o = w.ctx.createOscillator(), f = w.ctx.createBiquadFilter(), z = w.ctx.createOscillator(), zg = w.ctx.createGain(), [a, b, laut] = s.servo;
    o.type = "sawtooth"; o.frequency.setValueAtTime(a, t0); o.frequency.exponentialRampToValueAtTime(b, t);
    f.type = "lowpass"; f.Q.value = 7; f.frequency.setValueAtTime(a * 3, t0); f.frequency.exponentialRampToValueAtTime(b * 5, t);
    z.frequency.value = 27; zg.gain.value = a * .04; z.connect(zg); zg.connect(o.frequency);
    const g = w.ctx.createGain(); g.gain.setValueAtTime(.0001, t0); g.gain.linearRampToValueAtTime(laut * .16, t0 + .08); g.gain.setValueAtTime(laut * .16, t - .07); g.gain.linearRampToValueAtTime(.0001, t);
    o.connect(f); f.connect(g); g.connect(w.aus); g.connect(w.hall); o.start(t0); z.start(t0); o.stop(t + .02); z.stop(t + .02);
    rauschen(w, 500, 2600, .8, t0, dauer, .05 * laut, dauer * .6);
  }
  for (let i = 0; i < s.schlag[3]; i++) rasten(w, s, t + i * .085, i ? .55 : 1);
  const nach = t + s.schlag[3] * .085 + .07;
  s.meldung.forEach((f, i) => { ton(w, "square", f, f * 1.01, nach + i * .065, .1, .035); ton(w, "sine", f, f, nach + i * .065, .2, .09); });
}

/** Abkoppeln: Klack, dann fährt das Surren nach unten */
export function abdocken(art: Klang) {
  const w = hole(); if (!w) return;
  const s = STIMMEN[art], t = w.ctx.currentTime + .02;
  rauschen(w, s.schlag[2], s.schlag[2] * .4, 2, t, .05, .4, .001);
  ton(w, "sine", s.schlag[0] * 1.5, s.schlag[0] * 3, t, .16, .4);
  ton(w, "sawtooth", s.servo[1], s.servo[0], t + .04, .28, .035, .05);
}

/** Greifen: ein Teil hebt aus der Kiste ab und schwebt */
export function greifen() {
  const w = hole(); if (!w) return;
  const t = w.ctx.currentTime + .01;
  ton(w, "sine", 300, 760, t, .2, .12, .04); rauschen(w, 900, 3400, 1.4, t, .22, .06, .08);
}

/** Hochfahren: Schalter, dann schwillt die Energie an und die Lüfter laufen los */
export function hochfahren() {
  const w = hole(); if (!w) return;
  const t = w.ctx.currentTime + .02;
  rasten(w, STIMMEN.karte, t, .8);
  ton(w, "sine", 46, 184, t + .1, 1.7, .4, .7); ton(w, "sawtooth", 58, 232, t + .1, 1.5, .035, .8);
  rauschen(w, 180, 900, .7, t + .15, 2.6, .16, 1.1);
  [262, 392, 523, 784].forEach((f, i) => ton(w, "sine", f, f, t + 1.15 + i * .09, .7, .1, .02));
}
