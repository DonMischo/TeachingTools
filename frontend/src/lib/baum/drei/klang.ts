/** Geräusche aus dem Rechner, ohne Dateien: Wind im Laub, Vögel am Tag, Grillen in der Sommernacht, der Fall des Baums. */
export class Klang {
  private c: AudioContext | null = null; private aus!: GainNode; private wind!: GainNode; private filter!: BiquadFilterNode; private regen!: GainNode; private rausch!: AudioBuffer; private naechster = 0; private grille = 0;
  get an() { return !!this.c && this.c.state === "running" && this.aus.gain.value > .001; }
  schalte(an: boolean) {
    if (an && !this.c) {
      const c = this.c = new AudioContext(); this.aus = c.createGain(); this.aus.gain.value = 0; this.aus.connect(c.destination);
      this.rausch = c.createBuffer(1, c.sampleRate * 3, c.sampleRate); const d = this.rausch.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = b * .97 + (Math.random() * 2 - 1) * .2; d[i] = b; }
      const quelle = (f: number, art: BiquadFilterType, q: number): [GainNode, BiquadFilterNode] => { const s = c.createBufferSource(); s.buffer = this.rausch; s.loop = true; const x = c.createBiquadFilter(); x.type = art; x.frequency.value = f; x.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(x).connect(g).connect(this.aus); s.start(0, Math.random() * 2); return [g, x]; };
      [this.wind, this.filter] = quelle(500, "bandpass", .5); [this.regen] = quelle(3800, "highpass", .3);
    }
    if (!this.c) return;
    void this.c.resume(); this.aus.gain.setTargetAtTime(an ? .55 : 0, this.c.currentTime, .3);
  }
  /** wind 0…3, laub 0…1 (rauscht heller), regen 0…1, vogel 0…1, nacht 0…1 */
  schritt(wind: number, laub: number, regen: number, vogel: number, nacht: number) {
    const c = this.c; if (!c || c.state !== "running" || this.aus.gain.value < .002) return;
    const t = c.currentTime, boe = .6 + .4 * Math.sin(t * .37) * Math.sin(t * .83 + 1);
    this.wind.gain.setTargetAtTime(Math.min(.9, wind * .42 * boe), t, .5); this.filter.frequency.setTargetAtTime(260 + 1100 * laub * (.6 + .4 * boe) + wind * 90, t, .5); this.regen.gain.setTargetAtTime(regen * .5, t, .6);
    if (vogel > .1 && t > this.naechster) { this.naechster = t + .8 + Math.random() * 4 / vogel; this.ruf(t + .05); }
    if (nacht > .5 && t > this.grille) { this.grille = t + .9 + Math.random() * .8; for (let i = 0; i < 5; i++) this.ton(t + i * .055, 4300, 4300, .03, .025 * nacht, "square"); }
  }
  private ton(t: number, f0: number, f1: number, l: number, laut: number, art: OscillatorType = "sine") {
    const c = this.c!, o = c.createOscillator(), g = c.createGain(); o.type = art; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + l); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(laut, t + l * .25); g.gain.linearRampToValueAtTime(0, t + l); o.connect(g).connect(this.aus); o.start(t); o.stop(t + l + .02);
  }
  private ruf(t: number) {
    const art = Math.floor(Math.random() * 3), f = 2600 + Math.random() * 1800, laut = .05 + Math.random() * .06;
    if (art === 0) for (let i = 0; i < 3 + Math.random() * 5; i++) this.ton(t + i * .16, f * 1.15, f * .82, .11, laut);          // Meise: zi-da
    else if (art === 1) for (let i = 0; i < 9; i++) this.ton(t + i * .075, f * (1.3 - i * .05), f * (1.15 - i * .05), .06, laut * .8); // Buchfink: fallende Reihe
    else { this.ton(t, f * .7, f * .95, .2, laut); this.ton(t + .26, f, f * .62, .3, laut); }
  }
  /** Knacken und Aufschlag */
  fall(aufschlag: boolean) {
    const c = this.c; if (!c || c.state !== "running" || this.aus.gain.value < .002) return;
    const t = c.currentTime, stoss = (t0: number, f: number, l: number, laut: number) => { const s = c.createBufferSource(); s.buffer = this.rausch; const x = c.createBiquadFilter(); x.type = "lowpass"; x.frequency.value = f; const g = c.createGain(); g.gain.setValueAtTime(laut, t0); g.gain.exponentialRampToValueAtTime(.001, t0 + l); s.connect(x).connect(g).connect(this.aus); s.start(t0, Math.random()); s.stop(t0 + l); };
    if (aufschlag) { stoss(t, 160, 1.4, 5); stoss(t, 1500, .5, 1.6); } else for (let i = 0; i < 7; i++) stoss(t + i * .11 + Math.random() * .06, 2600, .05, 1.2 + i * .15);
  }
  entsorge() { void this.c?.close(); this.c = null; }
}
