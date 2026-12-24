"use client";
/** Blatt »Herzschlag«: das aufgeschnittene Herz schlägt, mit Klappen, Druckkurve und Herztönen. */
import { useEffect, useRef, useState } from "react";
import { Blatt, Chips, Schieber, Werte, zahl } from "@/components/anatomie/auge/bedienung";
import { useAngesehen } from "@/components/anatomie/Einstellungen";
import { Buehne, useTakt, wenigBewegung } from "@/components/anatomie/ohr/buehne";
import { TeilKarte } from "@/components/anatomie/TeilKarte";
import { herzbild, mitTropfen, stellungen, stufen } from "@/lib/anatomie/herz/bilder";
import { vergissFormen } from "@/lib/anatomie/herz/bildHerz";
import { tropfen } from "@/lib/anatomie/herz/fluss";
import { zeichneKurve } from "@/lib/anatomie/herz/kurve";
import { ABSCHNITTE, abschnittZeit, dauern, faellt, HF_MAX, HF_MIN, kammer, literJeMinute, phase, toene } from "@/lib/anatomie/herz/schlag";
import { useHerzton } from "@/lib/anatomie/herz/ton";
import type { TeilImBild } from "@/lib/anatomie/typen";

const PULSE = [["55", "Im Schlaf 55"], ["70", "In Ruhe 70"], ["110", "Treppe 110"], ["180", "Sprint 180"]] as const;
const TEMPI = [["1", "1×"], ["0.25", "¼×"], ["0.125", "⅛×"]] as const;

/** Zeichnet die Stellungen des Herzens vorab eine nach der anderen, sonst ruckelt der erste Schlag. */
function useVorzeichnen(hf: number) {
  useEffect(() => {
    const liste = stellungen(hf);
    let uhr = setTimeout(function weiter() {
      herzbild(liste.shift()!);
      if (liste.length) uhr = setTimeout(weiter, 40);
      else vergissFormen();
    }, 200);
    return () => clearTimeout(uhr);
  }, [hf]);
}

export default function Herzschlag() {
  const angesehen = useAngesehen();
  const klang = useHerzton();
  const [hf, setHf] = useState(70);
  const [tempo, setTempo] = useState<(typeof TEMPI)[number][0]>("0.25");
  const [laeuft, setLaeuft] = useState(() => !wenigBewegung());
  const [lauf, setLauf] = useState(() => ({ zeit: abschnittZeit(3, 70), nr: 0, uhr: 0 }));
  const [hoeren, setHoeren] = useState(false);
  const [gewaehlt, setGewaehlt] = useState<TeilImBild | null>(null);
  const stand = useRef(lauf);
  useVorzeichnen(hf);

  const setze = (neu: typeof lauf) => { stand.current = neu; setLauf(neu); };

  const ref = useTakt(dt => {
    const alt = stand.current, weit = dt * 1000 * Number(tempo), d = dauern(hf).gesamt;
    if (hoeren) {
      const t = toene(hf);
      if (faellt(t.lub, alt.zeit, weit, d)) klang.spiele("lub");
      if (faellt(t.dub, alt.zeit, weit, d)) klang.spiele("dub");
    }
    const zeit = alt.zeit + weit;
    setze({ zeit: zeit % d, nr: alt.nr + Math.floor(zeit / d), uhr: alt.uhr + dt * Math.max(0.35, Number(tempo) * 2) });
  }, laeuft);

  const puls = (neu: number) => {
    // Die Stelle im Schlag bleibt, nur die Dauer ändert sich.
    setze({ ...stand.current, zeit: (stand.current.zeit / dauern(hf).gesamt) * dauern(neu).gesamt });
    setHf(neu);
  };
  const springe = (nr: number) => {
    setLaeuft(false);
    setze({ ...stand.current, zeit: abschnittZeit((nr + 4) % 4, hf) });
  };
  const toneUm = () => {
    if (hoeren) { klang.schliesse(); setHoeren(false); return; }
    klang.bereit();
    if (wenigBewegung() || !laeuft) {
      // Das Bild steht: drei Schläge im eingestellten Takt vorspielen.
      const t = toene(hf), d = dauern(hf).gesamt;
      for (let k = 0; k < 3; k++) { klang.spiele("lub", (k * d + t.lub) / 1000); klang.spiele("dub", (k * d + t.dub) / 1000); }
      return;
    }
    setHoeren(true);
  };
  const waehle = (t: TeilImBild | null) => {
    setGewaehlt(t);
    if (t) angesehen(t.teil);
  };

  const z = phase(lauf.zeit, hf);
  const bild = mitTropfen(herzbild(stufen(z)), tropfen(lauf.zeit, hf, lauf.nr, lauf.uhr));
  const a = ABSCHNITTE[z.abschnitt];
  const wort = (offen: number) => (offen > 0 ? "offen" : "zu");

  return (
    <div ref={ref}>
      <Blatt bild={<>
        <Buehne bild={bild} maxStufe={2} name={`Aufgeschnittenes Herz von vorn: ${a.kurz}`} onTipp={waehle} />
        {gewaehlt ? <TeilKarte gewaehlt={gewaehlt} /> : <p className="text-sm text-muted">Tippe ein Teil im Bild an.</p>}
        <p role="status" aria-live="off" className="text-sm font-bold">
          Klappen: Segelklappen {wort(z.segel)}, Taschenklappen {wort(z.taschen)}
        </p>
        <Buehne bild={zeichneKurve(lauf.zeit, hf)} maxStufe={2}
          name={`Druck in linker Kammer und Aorta in mmHg, jetzt ${Math.round(z.druckKammer)} und ${Math.round(z.druckAorta)}`} />
        <p className="text-xs text-muted">
          Druck in mmHg über zwei Herzschläge. Rot: linke Kammer ({Math.round(z.druckKammer)}). Hell: Aorta ({Math.round(z.druckAorta)}).
          Linke Kammer jetzt: {Math.round(z.volumen)} ml.
        </p>
        <p className="text-xs text-muted">
          Blau heißt hier: wenig Sauerstoff. In Wirklichkeit ist Blut immer rot, mit wenig Sauerstoff nur dunkler.
          Die rechte Körperseite liegt im Bild links.
        </p>
      </>}>
        <Chips wahl={PULSE} gewaehlt={String(hf) as (typeof PULSE)[number][0]} setze={w => puls(Number(w))} />
        <Schieber name="Schläge je Minute" anzeige={String(hf)} wert={hf} setze={puls} min={HF_MIN} max={HF_MAX} />

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted">Zeitlupe</span>
          <Chips wahl={TEMPI} gewaehlt={tempo} setze={setTempo} />
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-secondary min-h-10 min-w-10" aria-label="Ein Schritt zurück" onClick={() => springe(z.abschnitt - 1)}>⏮</button>
          <button type="button" className="btn-primary min-h-10" onClick={() => setLaeuft(!laeuft)}>{laeuft ? "⏸ Pause" : "▶ Weiter"}</button>
          <button type="button" className="btn-secondary min-h-10 min-w-10" aria-label="Ein Schritt weiter" onClick={() => springe(z.abschnitt + 1)}>⏭</button>
        </div>

        <div role="group" aria-label="Abschnitte" className="flex flex-wrap gap-2">
          {ABSCHNITTE.map((s, n) => (
            <button key={s.kurz} type="button" aria-pressed={n === z.abschnitt} onClick={() => springe(n)}
              className={`chip min-h-10 ${n === z.abschnitt ? "chip-on" : ""}`}>{n + 1} {s.kurz}</button>
          ))}
        </div>
        <section aria-label="Abschnitt" className="card p-3">
          <h3 className="font-black">{a.kurz}</h3>
          <p className="text-sm">{a.text}</p>
        </section>

        <button type="button" aria-pressed={hoeren} className="btn-secondary min-h-10" onClick={toneUm}>
          {hoeren ? "🔇 Herztöne aus" : "🔊 Herztöne anhören"}
        </button>
        <p className="text-sm text-muted">Was du hörst, sind die Klappen: »Lub«, wenn die Segelklappen zuschlagen, »Dub« bei den Taschenklappen.</p>

        <Werte werte={[["Je Schlag", `${Math.round(kammer(hf).schlag)} ml`], ["Je Minute", `${zahl(literJeMinute(hf))} Liter`]]} />
        <p className="text-sm">In einer Minute pumpt dieses Herz etwa <strong>{zahl(literJeMinute(hf))} Liter</strong>. Das sind Durchschnittswerte Erwachsener, jede Hälfte pumpt diese Menge.</p>
      </Blatt>
    </div>
  );
}
