"use client";
/** Blatt »Atmen«: aufgeschnittener Brustkorb, der atmet, mit Seitenansicht und Ballonmodell. */
import { useEffect, useRef, useState } from "react";
import { Blatt, Chips, Schieber, Werte, zahl } from "@/components/anatomie/auge/bedienung";
import { useAngesehen } from "@/components/anatomie/Einstellungen";
import { Buehne, gemerkt, useTakt, wenigBewegung } from "@/components/anatomie/ohr/buehne";
import { TeilKarte } from "@/components/anatomie/TeilKarte";
import { useSimMelden } from "@/hooks/useSimStand";
import {
  ARTEN, bewegung, dauer, druck, handVolumen, jeMinute, lage, RESTLUFT, stroemung, volumen, WEISEN,
  type Art, type Stroemung, type Weise,
} from "@/lib/anatomie/lunge/atmen";
import { mitLuft, zeichneBrustkorb } from "@/lib/anatomie/lunge/bildBrustkorb";
import { zeichneBallons, zeichneSeite } from "@/lib/anatomie/lunge/bildModelle";
import type { TeilImBild } from "@/lib/anatomie/typen";

/** So viele Stellungen werden je Atemweise gezeichnet und gemerkt. */
const STUFEN = 14;
const stufe = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * STUFEN) / STUFEN;

export const brustbild = (v: number, weise: Weise) =>
  gemerkt(`atmen-${weise}-${stufe(v)}`, () => zeichneBrustkorb(bewegung(stufe(v), weise)));
const seitenbild = (v: number, weise: Weise) =>
  gemerkt(`atmen-seite-${weise}-${stufe(v)}`, () => zeichneSeite(bewegung(stufe(v), weise)));
const ballonbild = (v: number) => gemerkt(`atmen-ballon-${stufe(v)}`, () => zeichneBallons({ v: stufe(v) }));

/** Die Stellungen nacheinander im Voraus zeichnen, damit die Bewegung nicht ruckelt. */
function useVorzeichnen(weise: Weise) {
  useEffect(() => {
    let k = 0;
    let uhr = setTimeout(function weiter() {
      brustbild(k / STUFEN, weise);
      seitenbild(k / STUFEN, weise);
      ballonbild(k / STUFEN);
      if (++k <= STUFEN) uhr = setTimeout(weiter, 30);
    }, 200);
    return () => clearTimeout(uhr);
  }, [weise]);
}

const DRUCKTEXT: Record<Stroemung, string> = {
  ein: "innen niedriger → Luft strömt ein",
  aus: "innen höher → Luft strömt aus",
  still: "innen wie außen → die Luft steht",
};

const ENTSPRICHT = [
  ["Glasglocke", "Brustkorb"], ["Rohr", "Luftröhre und Hauptbronchien"], ["Luftballons", "Lungenflügel"], ["Gummihaut", "Zwerchfell"],
];

export default function Atmen() {
  const melden = useSimMelden();
  const angesehen = useAngesehen();
  const [art, setArt] = useState<Art>("ruhe");
  const [weise, setWeise] = useState<Weise>("beide");
  const [zeit, setZeit] = useState(0);
  const [pause, setPause] = useState(() => wenigBewegung());
  /** Eigene Stellung des Reglers; null: Es atmet von selbst. */
  const [hand, setHand] = useState<{ v: number; richtung: number } | null>(null);
  const [gewaehlt, setGewaehlt] = useState<TeilImBild | null>(null);
  const ruhe = useRef<ReturnType<typeof setTimeout>>(undefined);
  const gemeldet = useRef(false);
  useVorzeichnen(weise);
  useEffect(() => () => clearTimeout(ruhe.current), []);

  const ref = useTakt(dt => setZeit(t => t + dt), !pause && !hand);

  const v = hand ? hand.v : lage(zeit, art);
  const liter = hand ? handVolumen(hand.v, weise) : volumen(zeit, art, weise);
  const hPa = hand ? -hand.richtung : druck(zeit, art, weise);
  const richtung = stroemung(hPa);
  const { z, r } = bewegung(stufe(v), weise);
  const bild = mitLuft(brustbild(v, weise), liter, z, r);

  const regler = (prozent: number) => {
    const neu = prozent / 100;
    setHand({ v: neu, richtung: Math.sign(neu - v) });
    clearTimeout(ruhe.current);
    // Hält die Hand still, gleicht sich der Druck aus.
    ruhe.current = setTimeout(() => setHand(h => h && { ...h, richtung: 0 }), 600);
    if (gemeldet.current) return;
    gemeldet.current = true;
    melden.erkundet("Mit dem Zwerchfell selbst geatmet", "atmen-hand");
  };
  const schritt = (n: number) => { setHand(null); setPause(true); setZeit(t => t + (n * dauer(art)) / 10); };
  const laufen = () => {
    if (pause || hand) { setHand(null); setPause(false); } else setPause(true);
  };
  const waehle = (t: TeilImBild | null) => {
    setGewaehlt(t);
    if (t) angesehen(t.teil);
  };

  return (
    <div ref={ref} className="flex flex-col gap-4">
      <Blatt bild={<>
        <div className="flex gap-2 items-stretch">
          <div className="flex-1 min-w-0">
            <Buehne bild={bild} name="Aufgeschnittener Brustkorb von vorn: Lunge, Zwerchfell und Rippen" onTipp={waehle} />
          </div>
          <div className="w-11 flex flex-col items-center gap-1 text-xs">
            <span className="text-muted">Luft</span>
            <div role="meter" aria-label="Luft in der Lunge" aria-valuemin={0} aria-valuemax={6} aria-valuenow={Math.round(liter * 10) / 10}
              aria-valuetext={`${zahl(liter)} Liter`} className="relative flex-1 min-h-32 w-5 rounded-full border border-line bg-surface overflow-hidden">
              <div className="absolute inset-x-0 bottom-0 bg-accent" style={{ height: `${(liter / 6) * 100}%` }} />
              <div className="absolute inset-x-0 bottom-0 bg-info" style={{ height: `${(RESTLUFT / 6) * 100}%` }} />
            </div>
            <strong>{zahl(liter)} l</strong>
          </div>
        </div>
        <p className="text-xs text-muted">Die rechte Körperseite liegt links im Bild. Der untere Teil der Säule ist die Restluft: Etwa {zahl(RESTLUFT)} Liter bleiben immer in der Lunge. Die Bewegung ist etwas verstärkt.</p>
      </>}>
        <Chips wahl={(Object.keys(ARTEN) as Art[]).map(a => [a, ARTEN[a].name] as const)} gewaehlt={art}
          setze={a => { setArt(a); setHand(null); setZeit(0); }} />
        <Chips wahl={(Object.keys(WEISEN) as Weise[]).map(w => [w, WEISEN[w].name] as const)} gewaehlt={weise} setze={setWeise} />
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-primary min-h-10" onClick={laufen}>{pause || hand ? "▶ Von selbst atmen" : "⏸ Anhalten"}</button>
          <button type="button" className="btn-secondary min-h-10 min-w-10" aria-label="Ein Schritt zurück" onClick={() => schritt(-1)}>⏮</button>
          <button type="button" className="btn-secondary min-h-10 min-w-10" aria-label="Ein Schritt weiter" onClick={() => schritt(1)}>⏭</button>
        </div>
        <Schieber name="Selbst atmen" anzeige={hand ? `${Math.round(v * 100)} % eingeatmet` : "von selbst"}
          wert={Math.round(v * 100)} setze={regler} min={0} max={100} />
        <p role="status" aria-live="off" className="text-sm font-bold">{DRUCKTEXT[richtung]}</p>
        <Werte werte={[
          ["Druck gegenüber außen", hand ? (richtung === "still" ? "0 hPa" : richtung === "ein" ? "etwas niedriger" : "etwas höher") : `${hPa > 0.05 ? "+" : hPa < -0.05 ? "−" : ""}${zahl(Math.abs(hPa))} hPa`],
          ["Atemzüge je Minute", String(ARTEN[art].zuege)],
          ["Luft je Atemzug", `${zahl(ARTEN[art].liter * WEISEN[weise].anteil)} l`],
          ["Atemvolumen je Minute", `${zahl(jeMinute(art, weise))} l`],
        ]} />
        <p className="text-sm">Die Lunge hat selbst keine Muskeln, sie wird gedehnt. Senkt sich das Zwerchfell und heben sich die Rippen, wird der Brustraum größer. Die Lunge muss mit und saugt Luft ein.</p>
        <p className="text-xs text-muted">Durchschnittswerte Erwachsener. Wie viel Zwerchfell und Rippen allein schaffen, ist grob geschätzt.</p>
      </Blatt>

      {gewaehlt && <TeilKarte gewaehlt={gewaehlt} />}

      <div className="grid gap-4 md:grid-cols-2 items-start">
        <section aria-label="Von der Seite" className="card p-3 flex flex-col gap-2">
          <h3 className="font-black">Von der Seite (vorn ist rechts)</h3>
          <Buehne bild={seitenbild(v, weise)} name="Brustkorb von der Seite" onTipp={waehle} maxStufe={2} />
          <p className="text-sm">Beim Einatmen heben sich die Rippen und das Brustbein nach vorn und oben. Die Zwischenrippenmuskeln ziehen sie hoch.</p>
        </section>

        <section aria-label="Modell mit Luftballons" className="card p-3 flex flex-col gap-2">
          <h3 className="font-black">Modell mit Luftballons</h3>
          <Buehne bild={ballonbild(v)} name="Modell: Glasglocke mit zwei Luftballons und einer Gummihaut" onTipp={waehle} maxStufe={2} />
          <Schieber name="Gummihaut ziehen" anzeige={hand ? `${Math.round(v * 100)} %` : "von selbst"}
            wert={Math.round(v * 100)} setze={regler} min={0} max={100} />
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 text-sm">
            {ENTSPRICHT.map(([m, k]) => (
              <div key={m} className="contents"><dt className="font-bold">{m}</dt><dd>{k}</dd></div>
            ))}
          </dl>
          <p className="text-sm">Was dem Modell fehlt: die Rippenbewegung. Die Glasglocke ist starr, dein Brustkorb wird beim Einatmen auch weiter.</p>
        </section>
      </div>
    </div>
  );
}
