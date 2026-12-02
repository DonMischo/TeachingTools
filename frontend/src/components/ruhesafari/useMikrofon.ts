"use client";
/**
 * Mikrofon für die Ruhe-Safari: nur der Pegel wird im Browser gerechnet,
 * nichts wird aufgenommen, gespeichert oder verschickt.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { filterKette, Messer, type Bandfilter } from "@/lib/ruhesafari/laut";

export type MikroStatus = "aus" | "fragt" | "an" | "verweigert" | "unsicher" | "kein" | "fehler";

export const MIKRO_MELDUNG: Record<Exclude<MikroStatus, "aus" | "fragt" | "an">, string> = {
  verweigert: "Der Browser darf das Mikrofon nicht benutzen. Erlaube es über das Schloss- bzw. Kamera-Symbol in der Adresszeile und lade die Seite neu.",
  unsicher: "Das Mikrofon geht nur über eine sichere Verbindung (https) oder auf diesem Rechner selbst (localhost). Öffne TT über die https-Adresse.",
  kein: "Es wurde kein Mikrofon gefunden. Schließe eines an oder wähle ein anderes Gerät.",
  fehler: "Das Mikrofon ließ sich nicht starten. Ist es vielleicht in einem anderen Programm geöffnet?",
};

export interface Geraet { id: string; name: string }

export function useMikrofon(geraetId: string | null, filter: { band: Bandfilter; browser: boolean } = { band: "aus", browser: false }) {
  const filterRef = useRef(filter);
  filterRef.current = filter;
  const [status, setStatus] = useState<MikroStatus>("aus");
  const [geraete, setGeraete] = useState<Geraet[]>([]);
  const messer = useRef<Messer | null>(null);
  const strom = useRef<MediaStream | null>(null);
  const kontext = useRef<AudioContext | null>(null);

  const stoppen = useCallback(() => {
    strom.current?.getTracks().forEach(t => t.stop());
    strom.current = null;
    kontext.current?.close().catch(() => { /* schon zu */ });
    kontext.current = null;
    messer.current = null;
    setStatus("aus");
  }, []);

  const starten = useCallback(async (id: string | null = geraetId) => {
    if (typeof window === "undefined") return;
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) { setStatus("unsicher"); return; }
    stoppen();
    setStatus("fragt");
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        audio: {
          ...(id ? { deviceId: { exact: id } } : {}),
          // Rohpegel: Automatik würde leise Räume hochziehen und laute dämpfen.
          // Die Rauschunterdrückung des Browsers ist wählbar (dämpft gleichmäßiges Rauschen).
          echoCancellation: false, noiseSuppression: filterRef.current.browser, autoGainControl: false,
        },
      });
      const ctx = new AudioContext();
      const analysator = ctx.createAnalyser();
      analysator.fftSize = 2048;
      // Bandfilter vor dem Messen (Brummen / nur Sprachbereich)
      let knoten: AudioNode = ctx.createMediaStreamSource(s);
      for (const f of filterKette(filterRef.current.band)) {
        const bq = ctx.createBiquadFilter();
        bq.type = f.type;
        bq.frequency.value = f.frequency;
        knoten.connect(bq);
        knoten = bq;
      }
      knoten.connect(analysator);
      strom.current = s;
      kontext.current = ctx;
      messer.current = new Messer(analysator, 2000);
      setStatus("an");
      const liste = await navigator.mediaDevices.enumerateDevices();
      setGeraete(liste.filter(g => g.kind === "audioinput")
        .map((g, i) => ({ id: g.deviceId, name: g.label || `Mikrofon ${i + 1}` })));
    } catch (e) {
      const name = e instanceof DOMException ? e.name : "";
      if (name === "NotAllowedError" || name === "SecurityError") setStatus("verweigert");
      else if (name === "NotFoundError" || name === "OverconstrainedError") setStatus("kein");
      else setStatus("fehler");
    }
  }, [geraetId, stoppen]);

  useEffect(() => stoppen, [stoppen]);

  const messen = useCallback((jetzt: number) => messer.current?.messen(jetzt) ?? null, []);

  return { status, geraete, starten, stoppen, messen };
}
