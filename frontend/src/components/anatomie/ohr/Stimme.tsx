"use client";
/** Blatt »Deine Stimme«: Das Mikrofon zeigt, wo die eigene Stimme die ausgerollte Schnecke anregt. */
import { useRef, useState } from "react";
import { Blatt, Chips, Werte } from "@/components/anatomie/auge/bedienung";
import { ort } from "@/lib/anatomie/ohr/hoeren";
import { anregung, STIMME_MELDUNG, staerksteHz, useStimme } from "@/lib/anatomie/ohr/klang";
import { zeichneAusgerollt } from "./bilder";
import { Buehne, useTakt } from "./buehne";
import { hzText } from "./Tongenerator";

const N = 160, RATE = 48000;

/** Gebautes Beispiel-Spektrum: je Gipfel eine Glocke um eine Frequenz. */
function beispiel(gipfel: [hz: number, hoch: number, breit: number][]) {
  return Uint8Array.from({ length: 2048 }, (_, k) => {
    const hz = (k * RATE) / 4096;
    return Math.max(20, ...gipfel.map(([f, h, b]) => h * Math.exp(-(((hz - f) / b) ** 2))));
  });
}
const BEISPIELE = [
  ["summen", "Summen", beispiel([[130, 220, 20], [260, 190, 20], [390, 140, 20]])],
  ["pfeifen", "Pfeifen", beispiel([[1800, 230, 30]])],
  ["zischen", "»sss«", beispiel([[6500, 190, 2000]])],
] as const;

const AUFGABEN = [
  ["summe", "Summe tief", "Ein tiefes Summen bewegt die Schnecke weit hinten, nahe der Spitze. Oft siehst du mehrere Stellen: Die Stimme enthält auch Obertöne."],
  ["pfeife", "Pfeife", "Pfeifen ist fast ein einziger Ton. Es leuchtet eine schmale Stelle eher in der Mitte."],
  ["sss", "Sag ssss", "Zischlaute enthalten viele hohe Töne. Es leuchtet ein breiter Bereich nahe am Eingang."],
  ["uuu", "Sag uuu", "Ein U klingt dunkel. Es leuchtet vor allem der hintere Teil, zur Spitze hin."],
] as const;

const wo = (s: number) => (s < 0.33 ? "nahe am Eingang" : s < 0.66 ? "in der Mitte" : "nahe der Spitze");

export default function Stimme() {
  const stimme = useStimme();
  const [probe, setProbe] = useState<(typeof BEISPIELE)[number][0] | null>(null);
  const [aufgabe, setAufgabe] = useState<(typeof AUFGABEN)[number][0] | null>(null);
  const [zustand, setZustand] = useState(() => ({ huelle: new Float32Array(N), hz: null as number | null, uhr: 0 }));
  const glatt = useRef(new Float32Array(N));
  const laeuft = stimme.status === "an" || probe !== null;

  const ref = useTakt(dt => {
    const da = stimme.lesen()
      ?? (probe ? { spektrum: BEISPIELE.find(b => b[0] === probe)![2], abtastrate: RATE } : null);
    const neu = da ? anregung(da.spektrum, da.abtastrate, N) : new Float32Array(N);
    // Schnell hoch, langsam zurück: so flackert es nicht.
    const alt = glatt.current;
    glatt.current = alt.map((a, i) => a + (neu[i] - a) * (neu[i] > a ? 0.6 : 0.2));
    const hz = da ? staerksteHz(da.spektrum, da.abtastrate) : null;
    setZustand(z => ({ huelle: glatt.current, hz, uhr: z.uhr + dt }));
  });

  const welle = zustand.huelle.map((h, i) => h * Math.sin(2 * Math.PI * (zustand.uhr * 1.5 - (2.5 * i) / N)));
  const bild = zeichneAusgerollt({ welle, huelle: zustand.huelle });
  const meldung = STIMME_MELDUNG[stimme.status];
  const hz = laeuft ? zustand.hz : null;

  return (
    <Blatt bild={(
      <div ref={ref} className="space-y-3">
        <Buehne bild={bild} name="Ausgerollte Schnecke, angeregt von deiner Stimme" />
        <div className="flex justify-between text-xs text-muted"><span>Eingang: hohe Töne</span><span>Spitze: tiefe Töne</span></div>
        <Werte werte={[
          ["Stärkste Tonhöhe", hz ? hzText(hz) : "noch nichts"],
          ["Ort in der Schnecke", hz ? wo(ort(hz)) : "–"],
        ]} />
        <p className="text-xs text-muted">Vereinfachtes Modell. Die Bewegung ist stark übertrieben und verlangsamt.</p>
      </div>
    )}>
      <button type="button" className="btn-primary min-h-10" aria-pressed={stimme.status === "an"}
        onClick={() => { setProbe(null); if (stimme.status === "an" || stimme.status === "fragt") stimme.aus(); else void stimme.an(); }}>
        {stimme.status === "an" || stimme.status === "fragt" ? "Mikrofon aus" : "🎤 Mikrofon an"}
      </button>
      {meldung && <p role="status" className="text-sm font-bold text-warn">{meldung}</p>}
      <p className="text-sm text-info">🔒 Der Ton wird nur auf diesem Gerät ausgewertet, nicht gespeichert und nicht verschickt.</p>

      <p className="text-sm font-bold">Probiere aus</p>
      <Chips wahl={AUFGABEN.map(a => [a[0], a[1]] as const)} gewaehlt={aufgabe} setze={setAufgabe} />
      {aufgabe && <p className="text-sm">{AUFGABEN.find(a => a[0] === aufgabe)![2]}</p>}

      <p className="text-sm font-bold">Ohne Mikrofon: Beispiel ansehen</p>
      <Chips wahl={BEISPIELE.map(b => [b[0], b[1]] as const)} gewaehlt={probe}
        setze={b => { stimme.aus(); setProbe(alt => (alt === b ? null : b)); }} />
    </Blatt>
  );
}
