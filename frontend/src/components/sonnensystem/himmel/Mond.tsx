"use client";
/**
 * Blatt »Mond«: Phasen, Stand am Himmel, Mondkarte, Vergleich mit der Erde und
 * eine Übung im abgedunkelten Klassenzimmer.
 *
 * Phasen und Himmelsblick hängen an derselben Uhr (`jd`): wer den Mond auf der
 * Bahn weiterzieht, dreht das Datum mit.
 */
import { useEffect, useRef, useState } from "react";
import { datumAusJd, julianischerTag } from "@/lib/sonnensystem/bahnen";
import {
  ERFURT, PHASEN, beleuchtet, naechstePhase, phase, phasenwinkel, zumWinkel, MONAT_SYNODISCH,
} from "@/lib/sonnensystem/himmel";
import { MOND_AUFGABEN, MOND_FRAGEN } from "@/lib/sonnensystem/himmelsaufgaben";
import { Knopfgruppe, Schalter } from "../Bedienung";
import { Himmelsblick } from "./Himmelsblick";
import { Mondbild } from "./Mondbild";
import { Mondkarte } from "./Mondkarte";
import { Aufgaben, Kasten, Messwert, Regler } from "./Teile";
import { Vergleich } from "./Vergleich";
import { Zimmer } from "./Zimmer";
import { ladeMondprotokoll } from "./mondprotokollPdf";
import { baueMondBuehne } from "./mondszene";
import { useBuehne } from "./useBuehne";

const TEILE = [
  { wert: "phasen", name: "Phasen" },
  { wert: "himmel", name: "Am Himmel" },
  { wert: "karte", name: "Mondkarte" },
  { wert: "vergleich", name: "Mond oder Erde?" },
  { wert: "zimmer", name: "Das Zimmer ist das All" },
] as const;
type Teil = (typeof TEILE)[number]["wert"];

export interface HimmelsProps {
  geloest: readonly string[];
  onGeloest: (id: string) => void;
}

const tagText = (jd: number) => datumAusJd(jd).toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "long", year: "numeric" });
const kurzText = (jd: number) => datumAusJd(jd).toLocaleDateString("de-DE", { day: "numeric", month: "short" });
/** Wert für <input type="date"> in Ortszeit. */
const feldText = (jd: number) => {
  const d = datumAusJd(jd), z = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
};
/** Wahre Ortszeit, zu der der Mond am höchsten steht: Neumond mittags, Vollmond um Mitternacht. */
const hochstand = (winkel: number) => Math.round(12 + winkel / 15) % 24;

export default function Mond({ geloest, onGeloest }: HimmelsProps) {
  const [teil, setTeil] = useState<Teil>("phasen");
  const [jd, setJd] = useState(() => julianischerTag(new Date()));
  return (
    <div className="h-full overflow-y-auto overscroll-contain p-3 text-slate-100 flex flex-col gap-3">
      <Knopfgruppe werte={[...TEILE]} aktiv={teil} onWahl={setTeil} />
      {teil === "phasen" && <Phasen jd={jd} onJd={setJd} geloest={geloest} onGeloest={onGeloest} />}
      {teil === "himmel" && (
        <>
          <Himmelsblick jd={jd} onJd={setJd} ort={ERFURT} />
          <Protokoll jd={jd} />
        </>
      )}
      {teil === "karte" && <Mondkarte geloest={geloest} onGeloest={onGeloest} />}
      {teil === "vergleich" && <Vergleich />}
      {teil === "zimmer" && <Zimmer />}
    </div>
  );
}

function Phasen({ jd, onJd, geloest, onGeloest }: HimmelsProps & { jd: number; onJd: (f: (jd: number) => number) => void }) {
  const [laeuft, setLaeuft] = useState(false);
  const [echt, setEcht] = useState(false);
  const [bilder, setBilder] = useState(false);
  const [sued, setSued] = useState(false);
  const winkel = phasenwinkel(jd), p = phase(winkel);

  const { ref, fehlt } = useBuehne(baueMondBuehne, {
    winkel, echt, bilder,
    onWinkel: (w: number) => { setLaeuft(false); onJd(t => zumWinkel(t, w)); },
  });

  // Ein Monat dauert zwanzig Sekunden.
  const letzte = useRef(0);
  useEffect(() => {
    if (!laeuft) return;
    let id = 0;
    letzte.current = performance.now();
    const schritt = (jetzt: number) => {
      id = requestAnimationFrame(schritt);
      const dt = Math.min((jetzt - letzte.current) / 1000, 0.1);
      letzte.current = jetzt;
      onJd(t => t + (dt * MONAT_SYNODISCH) / 20);
    };
    id = requestAnimationFrame(schritt);
    return () => cancelAnimationFrame(id);
  }, [laeuft, onJd]);

  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_320px] items-start">
      <div className="flex flex-col gap-3 min-w-0">
        <div ref={ref} className="relative h-80 sm:h-[min(54dvh,540px)] sm:min-h-72 rounded-2xl overflow-hidden border border-white/10 bg-black" role="img"
          aria-label={`Erde in der Mitte, das Sonnenlicht kommt von rechts, der Mond steht bei ${Math.round(winkel)} Grad: ${p.name}`}>
          {fehlt && <KeinWebgl />}
          <p className="absolute left-2 top-2 z-10 text-[11px] text-slate-300 pointer-events-none max-w-[60%]">
            Zieh den Mond um die Erde. {echt ? "So weit ist er wirklich weg." : "Größen und Abstand sind hier nicht maßstäblich."}
          </p>
          <div className="absolute left-2 bottom-2 z-10 flex flex-wrap gap-1">
            <Schalter an={bilder} onClick={() => setBilder(x => !x)}>Bilder am Ring</Schalter>
            <Schalter an={echt} onClick={() => setEcht(x => !x)}>Abstand echt</Schalter>
          </div>
        </div>
        <Kasten>
          <div className="grid gap-3 sm:grid-cols-[auto_minmax(0,1fr)] items-center">
            <div className="flex flex-wrap items-center gap-1.5">
              <button onClick={() => setLaeuft(x => !x)} className="px-3 py-1.5 rounded-lg text-sm font-black bg-sky-400 text-slate-950 hover:bg-sky-300">
                {laeuft ? "⏸ Anhalten" : "▶ Einen Monat ansehen"}
              </button>
              <input
                type="date" aria-label="Datum" value={feldText(jd)} max="2099-12-31" min="1900-01-01"
                onChange={e => { const d = new Date(`${e.target.value}T21:00`); if (!Number.isNaN(d.getTime())) onJd(() => julianischerTag(d)); }}
                className="rounded-lg bg-white/10 border border-white/15 px-2 py-1 text-sm text-slate-100 [color-scheme:dark]"
              />
              <Schalter an={false} onClick={() => onJd(() => julianischerTag(new Date()))}>Heute</Schalter>
            </div>
            <Regler
              name="Stand auf der Bahn" kennung="mond-bahn" min={0} max={359} wert={Math.round(winkel) % 360}
              anzeige={`${Math.round(winkel) % 360}°`} onWert={w => { setLaeuft(false); onJd(t => zumWinkel(t, w)); }}
            />
          </div>
        </Kasten>
        <Termine jd={jd} onJd={onJd} />
      </div>

      <div className="flex flex-col gap-3 min-w-0">
        <Kasten titel="So siehst du ihn von der Erde">
          <Mondbild winkel={winkel} mitFoto drehung={sued ? 180 : 0} className="w-full max-w-56 mx-auto" titel={p.name} />
          <p className="text-center text-lg font-black mt-1" role="status">{p.name}</p>
          <p className="text-center text-xs text-slate-400">{tagText(jd)}</p>
          <div className="grid grid-cols-2 gap-2 mt-2">
            <Messwert name="beleuchtet" wert={`${Math.round(beleuchtet(winkel) * 100)} %`} />
            <Messwert name="am höchsten" wert={`≈ ${hochstand(winkel)} Uhr`} />
          </div>
          <div className="mt-2 flex justify-center">
            <Schalter an={sued} onClick={() => setSued(x => !x)} titel="In Australien steht man von uns aus gesehen auf dem Kopf">Von der Südhalbkugel aus</Schalter>
          </div>
          <p className="text-xs text-slate-300 mt-2">
            Auf der Bühne umfasst der <b className="text-sky-300">blaue Ring</b> die Hälfte des Mondes, die zu uns zeigt. Hell ist immer die Hälfte zur Sonne.
          </p>
        </Kasten>
        <Aufgaben stellen={MOND_AUFGABEN} fragen={MOND_FRAGEN} zustand={{ winkel }} geloest={geloest} onGeloest={onGeloest} />
      </div>
    </div>
  );
}

/** Die nächsten vier Hauptphasen als Sprungziele. */
function Termine({ jd, onJd }: { jd: number; onJd: (f: (jd: number) => number) => void }) {
  // Tagesgenau reicht: sonst rechnete der Kalender beim Abspielen in jedem Bild neu.
  const ab = Math.floor(jd);
  const liste = [0, 2, 4, 6].map(i => ({ p: PHASEN[i], jd: naechstePhase(ab, PHASEN[i].winkel) })).sort((a, b) => a.jd - b.jd);
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
      {liste.map(t => (
        <button key={t.p.id} onClick={() => onJd(() => t.jd)} className="flex items-center gap-2 rounded-xl border border-white/10 bg-slate-950/60 px-2 py-1.5 text-left hover:bg-white/10">
          <Mondbild winkel={t.p.winkel} className="w-9 h-9 shrink-0" titel={t.p.name} />
          <span className="min-w-0">
            <span className="block text-xs font-bold text-slate-200 truncate">{t.p.name.replace("zunehmender ", "zun. ").replace("abnehmender ", "abn. ")}</span>
            <span className="block text-[11px] text-slate-400">{kurzText(t.jd)}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

function Protokoll({ jd }: { jd: number }) {
  return (
    <Kasten titel="Selbst beobachten: das Mondprotokoll">
      <p className="text-sm text-slate-300">
        Beobachte vier Wochen lang jeden zweiten Abend von derselben Stelle aus. Trag Uhrzeit, Richtung und Höhe ein und male den hellen Teil.
        Der Vergleichsbogen enthält die berechneten Werte: erst danach austeilen.
      </p>
      <div className="flex flex-wrap gap-2 mt-2">
        <button onClick={() => ladeMondprotokoll(datumAusJd(jd), "bogen")} className="px-3 py-1.5 rounded-lg text-sm font-black bg-sky-400 text-slate-950 hover:bg-sky-300">📄 Beobachtungsbogen (PDF)</button>
        <button onClick={() => ladeMondprotokoll(datumAusJd(jd), "vergleich")} className="px-3 py-1.5 rounded-lg text-sm font-bold bg-white/10 hover:bg-white/20">🔎 Vergleichsbogen (PDF)</button>
        <span className="text-xs text-slate-400 self-center">ab {tagText(jd)}</span>
      </div>
    </Kasten>
  );
}

export function KeinWebgl() {
  return (
    <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-slate-300">
      Dieser Browser kann kein WebGL, deshalb fehlt die 3D-Bühne. Regler, Bilder und Aufgaben gehen trotzdem.
    </p>
  );
}
