"use client";
/** Experiment »Blinder Fleck«: Kreuz ansehen, bis der Punkt daneben verschwindet. */
import { useEffect, useId, useRef, useState } from "react";
import { useSimMelden } from "@/hooks/useSimStand";
import { augenabstand } from "@/lib/anatomie/auge/blinderFleck";
import { Blatt, Chips, Schieber, zahl } from "./bedienung";

type Grund = "leer" | "streifen" | "wiese";
const HOEHE = 200;

export default function BlinderFleck() {
  const melden = useSimMelden();
  const [auge, setAuge] = useState<"rechts" | "links">("rechts");
  const [grund, setGrund] = useState<Grund>("leer");
  const [anteil, setAnteil] = useState(60);
  const [gefunden, setGefunden] = useState(false);
  const [breite, setBreite] = useState(320);
  const feld = useRef<HTMLDivElement>(null);
  const muster = useId();

  useEffect(() => {
    const el = feld.current;
    if (!el) return;
    const messe = () => { if (el.clientWidth) setBreite(el.clientWidth); };
    messe();
    const beobachter = new ResizeObserver(messe);
    beobachter.observe(el);
    return () => beobachter.disconnect();
  }, []);

  const abstandPx = Math.round(breite * anteil / 100);
  const cm = abstandPx * 2.54 / 96;                 // CSS-Pixel: 96 je Zoll, auf dem Bildschirm nur ungefähr
  const rechts = auge === "rechts";
  const kreuz = rechts ? breite * 0.12 : breite * 0.88;
  const punkt = rechts ? kreuz + abstandPx : kreuz - abstandPx;
  const y = HOEHE / 2;

  return (
    <Blatt bild={<>
      <div ref={feld} className="w-full overflow-hidden rounded-xl border border-line">
        <svg width="100%" height={HOEHE} role="img" aria-label="Testfeld mit Kreuz und Punkt" className="block select-none">
          <defs>
            <pattern id={`${muster}s`} width="16" height="16" patternUnits="userSpaceOnUse">
              <rect width="16" height="5" fill="#9aa3b8" />
            </pattern>
            <pattern id={`${muster}w`} width="24" height="24" patternUnits="userSpaceOnUse" shapeRendering="crispEdges">
              <rect width="24" height="24" fill="#b9dd8a" />
              <path d="M3 3h3v9H3zM6 6h3v6H6zM15 12h3v9h-3zM12 15h3v6h-3z" fill="#79b356" />
              <path d="M18 3h3v3h-3zM9 18h3v3H9z" fill="#e3f2b4" />
            </pattern>
          </defs>
          <rect width="100%" height={HOEHE} fill="#f6f5ef" />
          {grund !== "leer" && <rect width="100%" height={HOEHE} fill={`url(#${muster}${grund === "streifen" ? "s" : "w"})`} />}
          <path d={`M${kreuz - 10} ${y}h20M${kreuz} ${y - 10}v20`} stroke="#101010" strokeWidth="4" />
          <circle cx={punkt} cy={y} r="9" fill="#101010" />
        </svg>
      </div>
      <Chips wahl={[["leer", "leer"], ["streifen", "Streifen"], ["wiese", "Pixelwiese"]] as const} gewaehlt={grund} setze={setGrund} />
      <p className="text-sm text-muted">Mit Muster verschwindet der Punkt auch: Dein Gehirn füllt die Lücke mit dem, was ringsherum ist.</p>
    </>}>
      <Chips wahl={[["rechts", "rechtes Auge testen"], ["links", "linkes Auge testen"]] as const} gewaehlt={auge} setze={setAuge} />
      <ol className="list-decimal pl-5 text-sm space-y-1">
        <li>Halte das {rechts ? "linke" : "rechte"} Auge zu.</li>
        <li>Schau mit dem {rechts ? "rechten" : "linken"} Auge fest auf das Kreuz.</li>
        <li>Geh ganz nah an den Bildschirm und dann langsam zurück.</li>
        <li>Beobachte den Punkt aus dem Augenwinkel, ohne hinzuschauen.</li>
      </ol>
      <p className="text-sm">
        Er verschwindet bei <strong>ungefähr {Math.round(augenabstand(cm))} cm</strong> Abstand, also etwa {zahl(3.6)}-mal so weit,
        wie Kreuz und Punkt auseinanderliegen. Bildschirme sind verschieden, miss darum nicht zu genau.
      </p>
      <Schieber name="Abstand von Kreuz und Punkt" anzeige={`ungefähr ${zahl(cm)} cm`} wert={anteil} setze={setAnteil} min={15} max={75} />
      <p className="text-xs text-muted">Bleib bei deinem Abstand und verschiebe den Punkt: Wo taucht er wieder auf? So findest du die Ränder der Lücke.</p>
      <button type="button" className="btn-primary min-h-10"
        onClick={() => { setGefunden(true); melden.erkundet("Blinden Fleck gefunden", "fleck"); }}>Punkt ist weg!</button>
      {gefunden && <p className="text-sm font-bold text-ok">✓ Du hast deinen blinden Fleck gefunden.</p>}
      <p className="text-sm text-muted">
        Wo der Sehnerv das Auge verlässt, hat die Netzhaut keine lichtempfindlichen Zellen. Im Alltag merkst du das nicht:
        Das andere Auge sieht die Stelle, und das Gehirn ergänzt den Rest.
      </p>
    </Blatt>
  );
}
