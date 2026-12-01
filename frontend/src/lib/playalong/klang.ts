/**
 * Play-Along: Klangerzeugung und Taktgeber (Web Audio, ohne Samples).
 *
 * Alles wird synthetisiert — Trommeln aus gefiltertem Rauschen und fallenden
 * Sinustönen, Boomwhacker als kurzer Rohrton, Akkorde als gezupfte Saiten.
 * So braucht das Werkzeug keine Audiodateien und keine Lizenzen.
 *
 * Der Taktgeber plant wie üblich vorausschauend: alle 25 ms werden die
 * Ereignisse der nächsten 150 ms auf die Audio-Uhr gelegt. Die Zeit kommt
 * von der gemeinsamen Server-Uhr; `getOutputTimestamp()` verbindet sie mit
 * dem, was gerade *aus dem Lautsprecher* kommt — so klingt der Schlag dann,
 * wenn die Note auf dem Beamer die Linie trifft. Für Funklautsprecher gibt es
 * zusätzlich einen Versatz von Hand.
 */
import type { Art, Stueck } from "./typen";
import { akkordToene, midiZuFreq, schlaegeGesamt, tonZuMidi } from "./typen";
import { indexiere, rasterImFenster, vorzaehlImFenster, wickle, type Index, type Transport } from "./zeit";

// ── Grooves ────────────────────────────────────────────────────────────────

export type Drum = "kick" | "snare" | "hat" | "hatOffen" | "rim" | "shaker" | "klick" | "klickBetont" | "tom";

export const GROOVES: { id: string; name: string; icon: string }[] = [
  { id: "aus", name: "Kein Groove", icon: "🔇" },
  { id: "klick", name: "Metronom", icon: "⏱️" },
  { id: "rock", name: "Rock", icon: "🎸" },
  { id: "pop", name: "Pop / Disco", icon: "🪩" },
  { id: "marsch", name: "Marsch", icon: "🥁" },
  { id: "walzer", name: "Walzer", icon: "💃" },
  { id: "reggae", name: "Reggae", icon: "🌴" },
  { id: "latin", name: "Latin", icon: "🪇" },
  { id: "hiphop", name: "Hip-Hop", icon: "🎤" },
];

/** Schläge eines Grooves an einer Stelle: `schlag` im Takt, `sub` 0–3 (Sechzehntel). */
export function grooveSchlaege(id: string | undefined, schlag: number, sub: number, zaehler: number): Drum[] {
  const d: Drum[] = [];
  const gerade = schlag % 2 === 0;
  switch (id) {
    case "klick":
      if (sub === 0) d.push(schlag === 0 ? "klickBetont" : "klick");
      break;
    case "rock":
      if (sub === 0 || sub === 2) d.push("hat");
      if (sub === 0 && gerade) d.push("kick");
      if (sub === 2 && schlag === 2) d.push("kick");
      if (sub === 0 && !gerade) d.push("snare");
      break;
    case "pop":
      if (sub === 0) d.push("kick");
      if (sub === 2) d.push("hatOffen");
      if (sub === 0 && !gerade) d.push("snare");
      if (sub === 1 || sub === 3) d.push("shaker");
      break;
    case "marsch":
      if (sub === 0 && gerade) d.push("kick");
      if (sub === 0 && !gerade) d.push("snare");
      if (schlag === zaehler - 1 && (sub === 2 || sub === 3)) d.push("snare");
      if (sub === 0) d.push("hat");
      break;
    case "walzer":
      if (sub === 0) d.push(schlag === 0 ? "kick" : "rim");
      if (sub === 0 && schlag > 0) d.push("hat");
      break;
    case "reggae":
      if (sub === 0 || sub === 2) d.push("hat");
      if (sub === 0 && schlag === Math.min(2, zaehler - 1)) d.push("kick", "rim");
      if (sub === 2) d.push("shaker");
      break;
    case "latin": {
      d.push("shaker");
      const sechzehntel = schlag * 4 + sub;
      if ([0, 6, 12].includes(sechzehntel % 16)) d.push("rim");
      if (sub === 0 && gerade) d.push("kick");
      if (sub === 2 && schlag % 2 === 1) d.push("tom");
      break;
    }
    case "hiphop":
      if (sub === 0 || sub === 2) d.push("hat");
      if ((schlag === 0 && sub === 0) || (schlag === 0 && sub === 3) || (schlag === 2 && sub === 2)) d.push("kick");
      if (sub === 0 && !gerade) d.push("snare");
      break;
  }
  return d;
}

// ── Klänge ─────────────────────────────────────────────────────────────────

type Ziel = AudioNode;

function huelle(ctx: BaseAudioContext, ziel: Ziel, t: number, spitze: number, abkling: number, anschlag = 0.002) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, spitze), t + anschlag);
  g.gain.exponentialRampToValueAtTime(0.0001, t + anschlag + abkling);
  g.connect(ziel);
  return g;
}

export class Synth {
  private rauschen: AudioBuffer;
  constructor(readonly ctx: BaseAudioContext) {
    const n = ctx.sampleRate;
    this.rauschen = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = this.rauschen.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  }

  private noise(ziel: Ziel, t: number, dauer: number, typ: BiquadFilterType, freq: number, q = 1, laut = 1, anschlag = 0.001) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.rauschen;
    const f = this.ctx.createBiquadFilter();
    f.type = typ; f.frequency.value = freq; f.Q.value = q;
    src.connect(f);
    f.connect(huelle(this.ctx, ziel, t, laut, dauer, anschlag));
    src.start(t, Math.random() * 0.5, dauer + 0.05);
  }

  private ton(ziel: Ziel, t: number, typ: OscillatorType, von: number, bis: number, gleit: number, dauer: number, laut = 1, anschlag = 0.002) {
    const o = this.ctx.createOscillator();
    o.type = typ;
    o.frequency.setValueAtTime(von, t);
    if (bis !== von) o.frequency.exponentialRampToValueAtTime(bis, t + gleit);
    o.connect(huelle(this.ctx, ziel, t, laut, dauer, anschlag));
    o.start(t);
    o.stop(t + dauer + anschlag + 0.05);
  }

  drum(d: Drum, t: number, ziel: Ziel, laut = 1) {
    switch (d) {
      case "kick": this.ton(ziel, t, "sine", 150, 42, 0.12, 0.38, 0.95 * laut); break;
      case "tom": this.ton(ziel, t, "sine", 190, 110, 0.15, 0.3, 0.6 * laut); break;
      case "snare":
        this.noise(ziel, t, 0.17, "bandpass", 1900, 0.7, 0.7 * laut);
        this.ton(ziel, t, "triangle", 230, 160, 0.06, 0.09, 0.35 * laut); break;
      case "hat": this.noise(ziel, t, 0.04, "highpass", 7500, 1, 0.28 * laut); break;
      case "hatOffen": this.noise(ziel, t, 0.22, "highpass", 7000, 1, 0.22 * laut); break;
      case "rim": this.ton(ziel, t, "square", 1700, 1700, 0, 0.025, 0.18 * laut); break;
      case "shaker": this.noise(ziel, t, 0.06, "highpass", 5200, 1, 0.12 * laut, 0.012); break;
      case "klick": this.ton(ziel, t, "sine", 1100, 1100, 0, 0.03, 0.4 * laut); break;
      case "klickBetont": this.ton(ziel, t, "sine", 1650, 1650, 0, 0.04, 0.55 * laut); break;
    }
  }

  /** Ein Einsatz einer Stimme. `dauer` in Sekunden (für Akkorde und lange Töne). */
  note(art: Art, zeichen: string, t: number, dauer: number, ziel: Ziel, laut = 1) {
    switch (art) {
      case "koerper": return this.koerper(zeichen, t, ziel, laut);
      case "perkussion": return this.perkussion(zeichen, t, ziel, laut);
      case "becher": return this.becher(zeichen, t, ziel, laut);
      case "boomwhacker": {
        const midi = tonZuMidi(zeichen);
        if (midi != null) this.boom(midiZuFreq(midi), t, Math.max(0.3, Math.min(dauer, 1.5)), ziel, laut);
        return;
      }
      case "akkord": {
        const toene = akkordToene(zeichen);
        if (toene) toene.forEach((m, i) => this.zupf(midiZuFreq(m), t + i * 0.018, Math.max(0.5, dauer), ziel, laut * 0.5));
        return;
      }
      default: this.ton(ziel, t, "sine", 900, 600, 0.03, 0.08, 0.5 * laut);
    }
  }

  private koerper(z: string, t: number, ziel: Ziel, laut: number) {
    switch (z) {
      case "kl": // drei kurze Stöße wie viele Hände
        for (let i = 0; i < 3; i++) this.noise(ziel, t + i * 0.009, 0.02, "bandpass", 1150, 0.9, 0.7 * laut);
        this.noise(ziel, t + 0.027, 0.13, "bandpass", 1100, 0.8, 0.5 * laut); break;
      case "st":
        this.ton(ziel, t, "sine", 110, 38, 0.1, 0.3, 1 * laut);
        this.noise(ziel, t, 0.08, "lowpass", 400, 1, 0.6 * laut); break;
      case "pa": this.noise(ziel, t, 0.09, "lowpass", 1100, 1, 0.8 * laut);
        this.ton(ziel, t, "sine", 180, 120, 0.05, 0.08, 0.4 * laut); break;
      case "sn": this.noise(ziel, t, 0.025, "highpass", 3000, 1, 0.7 * laut);
        this.ton(ziel, t, "sine", 2600, 2200, 0.02, 0.03, 0.25 * laut); break;
      case "br": this.ton(ziel, t, "sine", 95, 70, 0.06, 0.14, 0.8 * laut);
        this.noise(ziel, t, 0.05, "lowpass", 600, 1, 0.3 * laut); break;
      case "ru": { // ein kurzes »Hey!« aus Sägezahn und zwei Formanten
        const o = this.ctx.createOscillator();
        o.type = "sawtooth";
        o.frequency.setValueAtTime(240, t);
        o.frequency.linearRampToValueAtTime(190, t + 0.22);
        const h = huelle(this.ctx, ziel, t, 0.35 * laut, 0.22, 0.02);
        for (const f of [750, 1300]) {
          const b = this.ctx.createBiquadFilter();
          b.type = "bandpass"; b.frequency.value = f; b.Q.value = 6;
          o.connect(b); b.connect(h);
        }
        o.start(t); o.stop(t + 0.3);
        break;
      }
      default: this.ton(ziel, t, "sine", 800, 600, 0.03, 0.06, 0.4 * laut);
    }
  }

  private perkussion(z: string, t: number, ziel: Ziel, laut: number) {
    switch (z) {
      case "tr": this.ton(ziel, t, "sine", 140, 75, 0.14, 0.4, 0.9 * laut);
        this.noise(ziel, t, 0.05, "lowpass", 900, 1, 0.4 * laut); break;
      case "ri": this.ton(ziel, t, "square", 1500, 1300, 0.02, 0.03, 0.22 * laut);
        this.noise(ziel, t, 0.03, "bandpass", 2500, 2, 0.3 * laut); break;
      case "sh": this.noise(ziel, t, 0.11, "highpass", 5000, 1, 0.35 * laut, 0.02); break;
      case "cl": this.ton(ziel, t, "sine", 2500, 2450, 0.02, 0.07, 0.6 * laut); break;
      case "gl":
        for (const f of [545, 815]) {
          const o = this.ctx.createOscillator(); o.type = "square"; o.frequency.value = f;
          const b = this.ctx.createBiquadFilter(); b.type = "bandpass"; b.frequency.value = f * 1.5; b.Q.value = 3;
          o.connect(b); b.connect(huelle(this.ctx, ziel, t, 0.25 * laut, 0.28));
          o.start(t); o.stop(t + 0.35);
        }
        break;
      case "tb": this.noise(ziel, t, 0.22, "highpass", 8000, 1, 0.4 * laut);
        this.noise(ziel, t, 0.06, "bandpass", 3500, 3, 0.3 * laut); break;
      case "be": this.noise(ziel, t, 1.3, "highpass", 5500, 0.7, 0.35 * laut, 0.003); break;
      default: this.ton(ziel, t, "sine", 700, 500, 0.03, 0.06, 0.4 * laut);
    }
  }

  private becher(z: string, t: number, ziel: Ziel, laut: number) {
    switch (z) {
      case "ti": this.ton(ziel, t, "sine", 210, 140, 0.05, 0.12, 0.8 * laut);
        this.noise(ziel, t, 0.06, "lowpass", 1200, 1, 0.5 * laut); break;
      case "kl": this.koerper("kl", t, ziel, laut); break;
      case "hb": this.noise(ziel, t, 0.08, "bandpass", 2400, 1.5, 0.35 * laut, 0.02); break;
      case "ab": this.noise(ziel, t, 0.05, "bandpass", 900, 4, 0.9 * laut);
        this.ton(ziel, t, "triangle", 620, 480, 0.04, 0.07, 0.4 * laut); break;
      case "bo": this.ton(ziel, t, "triangle", 420, 330, 0.05, 0.1, 0.5 * laut);
        this.noise(ziel, t, 0.04, "bandpass", 1500, 3, 0.4 * laut); break;
      default: this.koerper(z, t, ziel, laut);
    }
  }

  /** Boomwhacker: hohler Rohrton mit Plastik-Anschlag. */
  private boom(f: number, t: number, dauer: number, ziel: Ziel, laut: number) {
    this.ton(ziel, t, "sine", f, f, 0, dauer, 0.55 * laut, 0.004);
    this.ton(ziel, t, "triangle", f * 2, f * 2, 0, dauer * 0.35, 0.12 * laut, 0.004);
    this.noise(ziel, t, 0.04, "bandpass", f * 3, 4, 0.35 * laut);
  }

  /** Gezupfte Saite: Sägezahn durch schließendes Tiefpassfilter. */
  private zupf(f: number, t: number, dauer: number, ziel: Ziel, laut: number) {
    const o = this.ctx.createOscillator();
    o.type = "sawtooth"; o.frequency.value = f;
    const lp = this.ctx.createBiquadFilter();
    lp.type = "lowpass"; lp.Q.value = 2;
    lp.frequency.setValueAtTime(f * 8, t);
    lp.frequency.exponentialRampToValueAtTime(f * 1.2, t + Math.min(0.6, dauer));
    o.connect(lp);
    lp.connect(huelle(this.ctx, ziel, t, laut, dauer, 0.003));
    o.start(t); o.stop(t + dauer + 0.1);
  }
}

// ── Taktgeber ──────────────────────────────────────────────────────────────

export interface Mischung {
  /** 0–1 */
  gesamt: number;
  groove: number;
  /** Stimmen hörbar mitspielen (zum Einüben) */
  stimmen: number;
  /** stumm geschaltete Stimmen (Index) */
  stumm: ReadonlySet<number>;
  audio: number;
  klick: number;
}

export const STANDARD_MISCHUNG: Mischung = { gesamt: 0.9, groove: 0.7, stimmen: 0.6, stumm: new Set(), audio: 0.9, klick: 0.7 };

const VORAUS_MS = 160;
const TAKT_MS = 25;

/**
 * Spielt Stück + Groove + eigene Audiodatei nach dem Transport ab. Die Zeit
 * kommt von außen: `versatz()` = Server − performance.now() (zeit.ts).
 */
export class Taktgeber {
  readonly ctx: AudioContext;
  private synth: Synth;
  private master: GainNode;
  private busGroove: GainNode;
  private busStimmen: GainNode;
  private busAudio: GainNode;
  private busKlick: GainNode;
  private timer: ReturnType<typeof setInterval> | null = null;
  private stueck: Stueck | null = null;
  private idx: Index = new Map();
  private tr: Transport = { laeuft: false };
  private geplantBis = 0;
  private quellen: AudioBufferSourceNode[] = [];
  private audioBisU = 0;
  private mischung: Mischung = STANDARD_MISCHUNG;
  /** Bluetooth & Co.: so viele ms früher abspielen */
  handVersatz = 0;
  audioPuffer: AudioBuffer | null = null;
  /** Wird bei jedem geplanten Rasterpunkt mit der Server-Zeit gerufen (für Lichteffekte). */
  onSchlag?: (t: number) => void;

  constructor(private versatz: () => number) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AC({ latencyHint: "interactive" });
    this.synth = new Synth(this.ctx);
    this.master = this.ctx.createGain();
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    this.master.connect(comp); comp.connect(this.ctx.destination);
    const bus = () => { const g = this.ctx.createGain(); g.connect(this.master); return g; };
    this.busGroove = bus(); this.busStimmen = bus(); this.busAudio = bus(); this.busKlick = bus();
    this.mische(STANDARD_MISCHUNG);
  }

  async wecken() {
    if (this.ctx.state !== "running") await this.ctx.resume().catch(() => {});
  }

  mische(m: Mischung) {
    this.mischung = m;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(m.gesamt, t, 0.02);
    this.busGroove.gain.setTargetAtTime(m.groove, t, 0.02);
    this.busStimmen.gain.setTargetAtTime(m.stimmen, t, 0.02);
    this.busAudio.gain.setTargetAtTime(m.audio, t, 0.02);
    this.busKlick.gain.setTargetAtTime(m.klick, t, 0.02);
  }

  /** Einen Einsatz sofort hören (Editor, Antippen). */
  vorhoeren(art: Art, zeichen: string, dauer = 0.4) {
    void this.wecken();
    this.synth.note(art, zeichen, this.ctx.currentTime + 0.01, dauer, this.busStimmen);
  }

  setze(stueck: Stueck | null, tr: Transport) {
    const neuesStueck = stueck !== this.stueck;
    const neuerTransport = JSON.stringify(tr) !== JSON.stringify(this.tr);
    this.stueck = stueck;
    if (neuesStueck) this.idx = stueck ? indexiere(stueck) : new Map();
    // Nur ein neuer Transport plant von vorn; ein geänderter Groove gilt ab
    // dem nächsten noch nicht geplanten Schritt (sonst klänge er doppelt).
    if (neuerTransport) {
      this.tr = tr;
      this.geplantBis = 0;
      this.stoppeAudio();
    }
    if (tr.laeuft && stueck) {
      void this.wecken();
      if (!this.timer) this.timer = setInterval(() => this.tick(), TAKT_MS);
      this.tick();
    } else if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  /** Server-ms → Zeit der Audio-Uhr, zu der es *hörbar* sein soll. */
  private audioZeit(serverMs: number): number {
    const perf = serverMs - this.versatz() - this.handVersatz;
    const ts = this.ctx.getOutputTimestamp?.();
    if (ts && ts.contextTime && ts.performanceTime) return ts.contextTime + (perf - ts.performanceTime) / 1000;
    const lat = (this.ctx as AudioContext & { outputLatency?: number }).outputLatency ?? this.ctx.baseLatency ?? 0;
    return this.ctx.currentTime + (perf - performance.now()) / 1000 - lat;
  }

  private tick() {
    const s = this.stueck, tr = this.tr;
    if (!s || !tr.laeuft) return;
    const jetzt = performance.now() + this.versatz();
    const tA = Math.max(this.geplantBis, jetzt - 10), tB = jetzt + VORAUS_MS;
    if (tB <= tA) return;
    const ende = schlaegeGesamt(s);
    const frueh = this.ctx.currentTime;

    for (const v of vorzaehlImFenster(tr, tA, tB)) {
      const at = this.audioZeit(v.t);
      if (at >= frueh) this.synth.drum(v.nr === 1 ? "klickBetont" : "klick", at, this.busKlick);
    }
    // Stimmen
    for (const r of rasterImFenster(tr, s.raster, tA, tB, ende)) {
      const at = this.audioZeit(r.t);
      if (at < frueh) continue;
      const treffer = this.idx.get(Math.round(r.pos * s.raster));
      if (!treffer) continue;
      for (const { stimme, note } of treffer) {
        if (this.mischung.stumm.has(stimme)) continue;
        const st = s.stimmen[stimme];
        this.synth.note(st.art, note[1], at, (note[2] / s.raster) * 60 / (tr.tempo ?? s.tempo), this.busStimmen);
      }
    }
    // Groove im Sechzehntel-Raster
    if (s.groove && s.groove !== "aus") {
      for (const r of rasterImFenster(tr, 4, tA, tB, ende)) {
        const at = this.audioZeit(r.t);
        if (at < frueh) continue;
        const p = Math.round(r.pos * 4);
        const schlag = Math.floor(p / 4) % s.zaehler, sub = p % 4;
        for (const d of grooveSchlaege(s.groove, schlag, sub, s.zaehler)) this.synth.drum(d, at, this.busGroove);
        if (sub === 0) this.onSchlag?.(r.t);
      }
    }
    this.planeAudio(jetzt, tB);
    this.geplantBis = tB;
  }

  /** Eigene Audiodatei: je Durchlauf (Schleife) ein Abschnitt. */
  private planeAudio(jetzt: number, tB: number) {
    const s = this.stueck, tr = this.tr, buf = this.audioPuffer;
    if (!s || !buf || !tr.laeuft || tr.start == null || !tr.tempo) return;
    const msJe = 60000 / tr.tempo;
    const uB = (tB - tr.start) / msJe;
    let u = Math.max(this.audioBisU, 0, (jetzt - tr.start) / msJe);
    let runden = 0;
    while (u < uB && runden++ < 4) {
      const pos = wickle(tr, u);
      const bisPos = tr.schleife && pos < tr.schleife[1] ? tr.schleife[1] : schlaegeGesamt(s);
      const laengeU = bisPos - pos;
      if (laengeU <= 0.001) break;
      const versatz = (s.audio?.versatz ?? 0) + pos * 60 / s.tempo;
      if (versatz >= buf.duration) break;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = tr.tempo / s.tempo;
      src.connect(this.busAudio);
      const at = this.audioZeit(tr.start + u * msJe);
      const spaet = Math.max(0, this.ctx.currentTime - at);
      src.start(at + spaet, versatz + spaet * src.playbackRate.value, Math.max(0.01, laengeU * 60 / s.tempo - spaet * src.playbackRate.value));
      this.quellen = [...this.quellen.slice(-3), src];
      u += laengeU;
      this.audioBisU = u;
      if (!tr.schleife) break;
    }
  }

  private stoppeAudio() {
    for (const q of this.quellen) {
      try { q.stop(); } catch { /* schon zu Ende */ }
    }
    this.quellen = [];
    this.audioBisU = 0;
  }

  zu() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.stoppeAudio();
    void this.ctx.close().catch(() => {});
  }
}
