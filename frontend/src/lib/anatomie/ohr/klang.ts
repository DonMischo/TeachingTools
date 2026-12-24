"use client";
/**
 * Ton und Mikrofon der Ohr-Blätter (Web Audio). Ton erst nach einem Tippen, immer durch denselben
 * leisen Ausgang. Das Mikrofon wird nur auf dem Gerät ausgewertet, nichts wird gespeichert oder verschickt.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { hzAmOrt, staerke, type Ton } from "./hoeren";

/** Obergrenze des Ausgangs: Alles läuft durch diesen einen Regler. */
export const MAX_PEGEL = 0.12;
const WEICH = 0.03;   // s, Ein- und Ausblenden gegen Knacken

/** Anteil eines Tons (höchstens 0,5, zwei Töne also höchstens 1). Über 3 kHz leiser. */
export const tonPegel = (t: Ton) => 0.5 * (0.3 + 0.7 * staerke(t.db)) * (t.hz > 3000 ? 0.4 : 1);

type Note = { t: number; hz: number; bis?: number; dauer: number; pegel: number };
const vogel = (ab: number): Note[] => [0, 0.16, 0.32, 0.55].map((d, i) => ({ t: ab + d, hz: i % 2 ? 3600 : 2600, bis: i % 2 ? 2900 : 4600, dauer: 0.12, pegel: 0.2 }));
const glocke = (ab: number, grund: number): Note[] => [1, 2, 3, 4].map(k => ({ t: ab, hz: grund * k, dauer: 1.4 / k, pegel: 0.2 / k }));
const triangel = (ab: number): Note[] => [4186, 5600, 7900].map(hz => ({ t: ab, hz, dauer: 0.7, pegel: 0.09 }));
/** Vogelruf, Glocke und Triangel, etwa 4 Sekunden, Anteile zwischen 500 Hz und 8 kHz. */
export const STUECK: Note[] = [
  ...vogel(0), ...glocke(0.8, 523), ...triangel(1.3), ...glocke(1.9, 659), ...triangel(2.4), ...vogel(2.8), ...glocke(3.4, 784),
];

type Werk = {
  ctx: AudioContext; master: GainNode;
  toene: { osc: OscillatorNode; gain: GainNode }[];
  /** Laufendes Stück oder Klicks */
  rest: { bus: GainNode; quellen: OscillatorNode[] } | null;
};

export function useKlang() {
  const werk = useRef<Werk | null>(null);
  const [an, setAn] = useState(false);

  const bereit = useCallback(() => {
    if (!werk.current) {
      const ctx = new AudioContext();
      const master = ctx.createGain();
      master.gain.value = MAX_PEGEL;
      master.connect(ctx.destination);
      werk.current = { ctx, master, toene: [], rest: null };
    }
    void werk.current.ctx.resume?.();
    return werk.current;
  }, []);

  const ende = (w: Werk, gain: GainNode, quellen: OscillatorNode[]) => {
    const t = w.ctx.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setTargetAtTime(0, t, WEICH / 3);
    for (const q of quellen) q.stop(t + WEICH * 3);
  };

  const restAus = (w: Werk) => {
    if (w.rest) ende(w, w.rest.bus, w.rest.quellen);
    w.rest = null;
  };

  /** Dauertöne setzen oder ändern; leer = still. */
  const toene = useCallback((liste: Ton[]) => {
    if (!liste.length) {
      const w = werk.current;
      if (w) { for (const v of w.toene) ende(w, v.gain, [v.osc]); w.toene = []; }
      setAn(false);
      return;
    }
    const w = bereit();
    restAus(w);
    const t = w.ctx.currentTime;
    for (const v of w.toene.splice(liste.length)) ende(w, v.gain, [v.osc]);
    liste.forEach((ton, i) => {
      let v = w.toene[i];
      if (!v) {
        const osc = w.ctx.createOscillator(), gain = w.ctx.createGain();
        osc.frequency.value = ton.hz;
        gain.gain.setValueAtTime(0, t);
        osc.connect(gain);
        gain.connect(w.master);
        osc.start(t);
        v = w.toene[i] = { osc, gain };
      }
      v.osc.frequency.setTargetAtTime(ton.hz, t, WEICH);
      v.gain.gain.setTargetAtTime(tonPegel(ton), t, WEICH);
    });
    setAn(true);
  // ende/restAus hängen an nichts
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bereit]);

  /** Neuer Ausgang für Einmaliges: erst alles andere abstellen. */
  const einmal = useCallback(() => {
    toene([]);
    const w = bereit();
    restAus(w);
    const bus = w.ctx.createGain();
    bus.connect(w.master);
    w.rest = { bus, quellen: [] };
    return { w, bus, quellen: w.rest.quellen, t: w.ctx.currentTime + 0.05 };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bereit, toene]);

  const spiele = (w: Werk, n: Note, t: number, ziel: AudioNode, quellen: OscillatorNode[]) => {
    const osc = w.ctx.createOscillator(), gain = w.ctx.createGain(), von = t + n.t;
    osc.frequency.setValueAtTime(n.hz, von);
    if (n.bis) osc.frequency.linearRampToValueAtTime(n.bis, von + n.dauer);
    gain.gain.setValueAtTime(0, von);
    gain.gain.linearRampToValueAtTime(n.pegel, von + 0.01);
    gain.gain.linearRampToValueAtTime(0, von + n.dauer);
    osc.connect(gain);
    gain.connect(ziel);
    osc.start(von);
    osc.stop(von + n.dauer + 0.05);
    quellen.push(osc);
  };

  /** Das Klangstück, auf Wunsch mit Lücke um eine Tonhöhe (drei Filter mit −40 dB). */
  const stueck = useCallback((luecke: number | null) => {
    const { w, bus, quellen, t } = einmal();
    let eingang: AudioNode = bus;
    if (luecke) {
      for (const f of [luecke / 1.3, luecke, luecke * 1.3]) {
        const q = w.ctx.createBiquadFilter();
        q.type = "peaking";
        q.frequency.value = f;
        q.Q.value = 2;
        q.gain.value = -40;
        q.connect(eingang);
        eingang = q;
      }
    }
    for (const n of STUECK) spiele(w, n, t, eingang, quellen);
  }, [einmal]);

  /** Drei Klicks; positiv: rechts um `dt` Sekunden früher, negativ: links früher. */
  const klicks = useCallback((dt: number) => {
    const { w, bus, quellen, t } = einmal();
    const zusammen = w.ctx.createChannelMerger(2);
    zusammen.connect(bus);
    const eingang = w.ctx.createGain();
    for (const [kanal, spaet] of [[0, Math.max(0, dt)], [1, Math.max(0, -dt)]]) {
      const warte = w.ctx.createDelay(0.01);
      warte.delayTime.value = spaet;
      eingang.connect(warte);
      warte.connect(zusammen, 0, kanal);
    }
    for (const n of [0, 0.35, 0.7]) spiele(w, { t: n, hz: 1200, dauer: 0.04, pegel: 0.8 }, t, eingang, quellen);
  }, [einmal]);

  const aus = useCallback(() => {
    toene([]);
    if (werk.current) restAus(werk.current);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toene]);

  useEffect(() => {
    const verdeckt = () => { if (document.hidden) aus(); };
    document.addEventListener("visibilitychange", verdeckt);
    return () => {
      document.removeEventListener("visibilitychange", verdeckt);
      aus();
      werk.current?.ctx.close().catch(() => { /* schon zu */ });
      werk.current = null;
    };
  }, [aus]);

  return useMemo(() => ({ an, toene, stueck, klicks, aus }), [an, toene, stueck, klicks, aus]);
}

// ── Stimme ──────────────────────────────────────────────────────────────────

type Spektrum = Uint8Array | Float32Array;

/** Auf 0 … 1: Bytes wie von getByteFrequencyData, Kommazahlen als dB wie von getFloatFrequencyData. */
function normiert(s: Spektrum): Float32Array {
  return s instanceof Uint8Array
    ? Float32Array.from(s, v => v / 255)
    : Float32Array.from(s, v => Math.max(0, Math.min(1, (v + 100) / 70)));
}

/** Grundrauschen: der mittlere Wert des Spektrums plus etwas Abstand. */
const boden = (w: Float32Array) => w.slice().sort()[w.length >> 1] + 0.08;

/** Spektrum (0 Hz bis zur halben Abtastrate) auf `n` Stellen der Schnecke, Eingang zuerst, 0 … 1. */
export function anregung(spektrum: Spektrum, abtastrate: number, n: number): Float32Array {
  const w = normiert(spektrum), grund = boden(w), df = abtastrate / 2 / w.length;
  const stelle = (i: number) => hzAmOrt(i / Math.max(1, n - 1)) / df;
  return Float32Array.from({ length: n }, (_, i) => {
    const von = Math.max(1, Math.floor(stelle(i + 0.5))), bis = Math.min(w.length - 1, Math.ceil(stelle(i - 0.5)));
    let hoch = 0;
    for (let k = von; k <= bis; k++) hoch = Math.max(hoch, w[k]);
    return Math.max(0, hoch - grund) / Math.max(0.05, 1 - grund);
  });
}

/** Stärkste Tonhöhe in Hz, null wenn es still ist. */
export function staerksteHz(spektrum: Spektrum, abtastrate: number): number | null {
  const w = normiert(spektrum), df = abtastrate / 2 / w.length;
  let k = 0;
  for (let i = Math.ceil(50 / df); i < w.length - 1 && i * df <= 20000; i++) if (!k || w[i] > w[k]) k = i;
  if (!k || w[k] < boden(w) + 0.15) return null;
  const nenner = w[k - 1] - 2 * w[k] + w[k + 1];
  return (k + (nenner ? (0.5 * (w[k - 1] - w[k + 1])) / nenner : 0)) * df;
}

export type StimmeStatus = "aus" | "fragt" | "an" | "verweigert" | "unsicher" | "kein" | "fehler";

export const STIMME_MELDUNG: Partial<Record<StimmeStatus, string>> = {
  fragt: "Der Browser fragt jetzt, ob er das Mikrofon benutzen darf.",
  verweigert: "Der Browser darf das Mikrofon nicht benutzen. Erlaube es über das Symbol in der Adresszeile und lade die Seite neu.",
  unsicher: "Das Mikrofon geht nur über eine sichere Verbindung (https). Öffne TT über die https-Adresse.",
  kein: "Es wurde kein Mikrofon gefunden.",
  fehler: "Das Mikrofon ließ sich nicht starten. Vielleicht benutzt es gerade ein anderes Programm.",
};

export function useStimme() {
  const [status, setStatus] = useState<StimmeStatus>("aus");
  const offen = useRef<{ strom: MediaStream; ctx: AudioContext; analyse: AnalyserNode; daten: Uint8Array<ArrayBuffer> } | null>(null);
  /** Zählt jedes An und Aus: eine späte Erlaubnis erkennt, dass sie niemand mehr will. */
  const lauf = useRef(0);

  const schliessen = useCallback(() => {
    lauf.current++;
    offen.current?.strom.getTracks().forEach(t => t.stop());
    offen.current?.ctx.close().catch(() => { /* schon zu */ });
    offen.current = null;
  }, []);
  const aus = useCallback(() => { schliessen(); setStatus("aus"); }, [schliessen]);

  const an = useCallback(async () => {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) { setStatus("unsicher"); return; }
    schliessen();
    const meiner = lauf.current;
    setStatus("fragt");
    try {
      const strom = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      if (meiner !== lauf.current) { strom.getTracks().forEach(t => t.stop()); return; }
      const ctx = new AudioContext();
      const analyse = ctx.createAnalyser();
      analyse.fftSize = 4096;
      analyse.smoothingTimeConstant = 0.6;
      // Nur zum Messen, nie zum Lautsprecher.
      ctx.createMediaStreamSource(strom).connect(analyse);
      offen.current = { strom, ctx, analyse, daten: new Uint8Array(analyse.frequencyBinCount) };
      setStatus("an");
    } catch (e) {
      if (meiner !== lauf.current) return;
      const name = (e as { name?: string })?.name ?? "";
      setStatus(name === "NotAllowedError" || name === "SecurityError" ? "verweigert" : name === "NotFoundError" ? "kein" : "fehler");
    }
  }, [schliessen]);

  const lesen = useCallback(() => {
    const o = offen.current;
    if (!o) return null;
    o.analyse.getByteFrequencyData(o.daten);
    return { spektrum: o.daten, abtastrate: o.ctx.sampleRate };
  }, []);

  useEffect(() => {
    const verdeckt = () => { if (document.hidden) aus(); };
    document.addEventListener("visibilitychange", verdeckt);
    return () => { document.removeEventListener("visibilitychange", verdeckt); schliessen(); };
  }, [aus, schliessen]);

  return { status, an, aus, lesen };
}
