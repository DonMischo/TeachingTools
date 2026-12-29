/** Klang im Harmonie-Labor (Web Audio, gerechnet) und Absprache mit den Aufnahmen: Es klingt immer nur eine Sache. */
import { FARBEN, type Farbe, type Teilton } from "./harmonie";

export const STILL = "musik-still";
/** Alles andere zum Schweigen bringen, bevor etwas Neues klingt. */
export const stille = (von?: unknown) => window.dispatchEvent(new CustomEvent(STILL, { detail: von }));

let ctx: AudioContext | null = null, aus: GainNode | null = null;
function kontext(): [AudioContext, GainNode] {
  if (!ctx || !aus) {
    ctx = new AudioContext();
    aus = ctx.createGain();
    aus.gain.value = 0.5;
    const begrenzer = ctx.createDynamicsCompressor();
    aus.connect(begrenzer).connect(ctx.destination);
  }
  void ctx.resume();
  return [ctx, aus];
}

export type Dauerton = { setze: (hz: number[]) => void; /** Lautstärke jedes Teiltons */ mische: (a: number[]) => void; stopp: () => void };
/** Töne, die weiterklingen und sich stufenlos verschieben lassen. */
export function dauerton(hz: number[], farbe: Farbe | Teilton[]): Dauerton {
  const [c, ziel] = kontext(), g = c.createGain();
  g.gain.setValueAtTime(0, c.currentTime);
  g.gain.linearRampToValueAtTime(0.22, c.currentTime + 0.05);
  g.connect(ziel);
  const teile = typeof farbe === "string" ? FARBEN[farbe].teile : farbe, summe = teile.reduce((s, t) => s + t.a, 0) || 1, regler: GainNode[][] = [];
  const osz = hz.map((f, i) => teile.map(t => {
    const o = c.createOscillator(), v = c.createGain();
    o.frequency.value = f * t.f;
    v.gain.value = t.a / summe;
    (regler[i] ??= []).push(v);
    o.connect(v).connect(g);
    o.start();
    return o;
  }));
  return {
    setze: neu => neu.forEach((f, i) => osz[i]?.forEach((o, k) => o.frequency.setTargetAtTime(f * teile[k].f, c.currentTime, 0.015))),
    mische: a => { const s = a.reduce((x, y) => x + y, 0) || 1; regler.forEach(r => r.forEach((v, k) => v.gain.setTargetAtTime(a[k] / s, c.currentTime, 0.02))); },
    stopp: () => {
      g.gain.cancelScheduledValues(c.currentTime);
      g.gain.setTargetAtTime(0, c.currentTime, 0.03);
      osz.flat().forEach(o => o.stop(c.currentTime + 0.25));
    },
  };
}

/** Angeschlagene Klänge nacheinander: je Klang seine Töne (Hz) und die Dauer in Sekunden. Gibt »aufhören« zurück. */
export function folge(klaenge: { hz: number[]; s: number }[], farbe: Farbe = "saite"): () => void {
  const [c, ziel] = kontext(), g = c.createGain(), alle: OscillatorNode[] = [];
  g.connect(ziel);
  let t = c.currentTime + 0.03;
  const teile = FARBEN[farbe].teile, summe = teile.reduce((s, x) => s + x.a, 0), metall = farbe === "stab" || farbe === "bonang";
  for (const { hz, s } of klaenge) {
    for (const f of hz) teile.forEach((x, k) => {
      const o = c.createOscillator(), v = c.createGain();
      o.frequency.value = f * x.f;
      const laut = (0.5 * x.a) / summe / Math.sqrt(hz.length), aus2 = metall ? Math.max(s, 1.4) : s;
      v.gain.setValueAtTime(0, t);
      v.gain.linearRampToValueAtTime(laut, t + (metall ? 0.004 : 0.02));
      v.gain.exponentialRampToValueAtTime(laut * (metall ? 0.02 : 0.25), t + aus2 / (1 + k * 0.25));
      v.gain.linearRampToValueAtTime(0, t + aus2 + 0.08);
      o.connect(v).connect(g);
      o.start(t);
      o.stop(t + aus2 + 0.1);
      alle.push(o);
    });
    t += s;
  }
  return () => {
    g.gain.setTargetAtTime(0, c.currentTime, 0.03);
    alle.forEach(o => { try { o.stop(c.currentTime + 0.2); } catch { /* schon zu Ende */ } });
  };
}
