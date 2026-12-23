/** Zwischen zwei Jagden. Bewusst ohne Hinweis, wer Nachwuchs bekommt. */
import { useEffect, useRef } from "react";
import { aktuelleRunde, generationenZahl, jagdNr, type Spiel } from "@/lib/auslese/spiel";
import { SPIEL } from "@/lib/auslese/werte";
import { Kurve, type Reihe } from "./Kurve";

/** Fangkurve(n): in Runde 2 liegt Runde 1 zum Vergleich darunter. */
export function Fangkurve({ s }: { s: Spiel }) {
  const reihen: Reihe[] = s.gleich
    ? [
      { name: "Runde 1", werte: s.runde1.fang, farbe: "muted", gestrichelt: true },
      { name: "Alle gleich", werte: s.runde2.fang, farbe: "accent" },
    ]
    : [{ name: "Deine Fangkurve", werte: s.runde1.fang, farbe: "accent" }];
  return <Kurve reihen={reihen} xAnzahl={SPIEL.generationen} xVon={1} xTitel="Jagd" yTitel="erwischt" />;
}

export function Pause({ s, onWeiter }: { s: Spiel; onWeiter: () => void }) {
  const knopf = useRef<HTMLButtonElement>(null);
  useEffect(() => knopf.current?.focus({ preventScroll: true }), []);
  const nr = jagdNr(s), von = generationenZahl(s);
  const gesamt = SPIEL.falter * SPIEL.blicke;
  const letzte = nr >= von;
  return (
    <section className="card p-4 sm:p-6 flex flex-col gap-4">
      <h2 className="text-lg font-black">Jagd {nr} von {von} ist vorbei</h2>
      <p className="tabular-nums">Erwischt: {Math.round(aktuelleRunde(s).fang[nr - 1] * gesamt)} von {gesamt}.</p>
      <div className="flex flex-col gap-1">
        <h3 className="font-bold">Deine Fangkurve</h3>
        <Fangkurve s={s} />
      </div>
      <p className="max-w-2xl">
        {!letzte ? "Die Falter bekommen Nachwuchs. Gleich sitzt die nächste Generation auf der Rinde."
          : s.gleich ? "Das war die letzte Jagd."
          : "Das war die letzte Jagd. Jetzt siehst du, was aus den Faltern geworden ist."}
      </p>
      <button ref={knopf} type="button" className="btn-primary self-start min-h-11" onClick={onWeiter}>
        {letzte ? "Zur Auflösung" : `Weiter zu Jagd ${nr + 1}`}
      </button>
    </section>
  );
}
