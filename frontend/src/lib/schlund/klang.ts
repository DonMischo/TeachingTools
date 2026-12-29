/** Klänge von »SCHLUND«, alle gerechnet: Häppchen, Verschmelzung, Supernova, Jet. Im All wäre es still. */
const KEY = "hp_schlund_ton";
export const tonAn = () => { try { return localStorage.getItem(KEY) !== "aus"; } catch { return true; } };

export class Klang {
  private ctx: AudioContext | null = null; private aus!: GainNode; private rausch!: AudioBuffer; private jetLaut: GainNode | null = null; private letzter = 0; private an = tonAn();
  /** Erst nach einem Klick oder Tastendruck: vorher verbietet der Browser Ton. */
  wecke() {
    if (this.ctx) { void this.ctx.resume(); return; }
    if (typeof AudioContext === "undefined") return;
    const c = this.ctx = new AudioContext(), bremse = c.createDynamicsCompressor(); this.aus = c.createGain(); this.aus.gain.value = this.an ? .5 : 0; this.aus.connect(bremse).connect(c.destination);
    this.rausch = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.rausch.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const q = c.createBufferSource(), f = c.createBiquadFilter(); q.buffer = this.rausch; q.loop = true; f.type = "bandpass"; f.frequency.value = 420; f.Q.value = .7; this.jetLaut = c.createGain(); this.jetLaut.gain.value = 0; q.connect(f).connect(this.jetLaut).connect(this.aus); q.start();
    for (const hz of [41, 41.4, 61.7]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = hz; g.gain.value = .07; o.connect(g).connect(this.aus); o.start(); }
  }
  schalte(an: boolean) { this.an = an; try { localStorage.setItem(KEY, an ? "an" : "aus"); } catch { /* gilt nur bis zum Neuladen */ } if (this.ctx) this.aus.gain.setTargetAtTime(an ? .5 : 0, this.ctx.currentTime, .05); }
  private ton(von: number, bis: number, dauer: number, laut: number, art: OscillatorType = "sine", spaeter = 0) {
    if (!this.ctx || !this.an) return; const c = this.ctx, t = c.currentTime + spaeter, o = c.createOscillator(), g = c.createGain(); o.type = art;
    o.frequency.setValueAtTime(von, t); o.frequency.exponentialRampToValueAtTime(bis, t + dauer); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(laut, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dauer);
    o.connect(g).connect(this.aus); o.start(t); o.stop(t + dauer + .02);
  }
  private stoss(hz: number, dauer: number, laut: number) {
    if (!this.ctx || !this.an) return; const c = this.ctx, t = c.currentTime, q = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); q.buffer = this.rausch; f.type = "lowpass"; f.frequency.setValueAtTime(hz, t); f.frequency.exponentialRampToValueAtTime(50, t + dauer);
    g.gain.setValueAtTime(laut, t); g.gain.exponentialRampToValueAtTime(.0001, t + dauer); q.connect(f).connect(g).connect(this.aus); q.loop = true; q.start(t); q.stop(t + dauer);
  }
  happen(art: number) { const t = this.ctx?.currentTime ?? 0; if (t - this.letzter < .045) return; this.letzter = t; const hz = [520, 392, 262, 784, 660][art]; this.ton(hz * 1.5, hz * .75, .16, art === 4 ? .05 : .13, "triangle"); if (art > 1 && art < 4) this.ton(hz * 3, hz * 1.5, .3, .08); }
  /** Ein »Chirp« wie aus den Gravitationswellen-Messungen: Der Ton steigt an und bricht ab. */
  verschmelzung(nah: number) { this.ton(48, 420, .55, .42 * nah, "sawtooth"); this.ton(96, 840, .55, .14 * nah); setTimeout(() => this.stoss(500, .8, .5 * nah), 520); }
  nova(nah: number) { this.stoss(1800, 2.2, .75 * nah); this.ton(120, 28, 1.4, .5 * nah); }
  zurueck() { [262, 392, 523].forEach((hz, i) => this.ton(hz, hz, .3, .12, "triangle", i * .09)); }
  jet(an: boolean) { if (this.ctx && this.jetLaut) this.jetLaut.gain.setTargetAtTime(an ? .22 : 0, this.ctx.currentTime, .08); }
  weg() { void this.ctx?.close(); this.ctx = null; }
}
