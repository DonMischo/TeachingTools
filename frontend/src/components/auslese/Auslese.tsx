"use client";
/**
 * »Tarnung«: Die Lernenden jagen Falter und sind damit selbst die Auslese. Der Verlauf steckt in
 * lib/auslese/spiel.ts; hier wird gezeigt und an die Sitzung gemeldet (ohne Fangzahlen, siehe sitzung.ts).
 */
import { useEffect, useReducer, useRef, useState, type ReactNode } from "react";
import { SimKopf } from "@/components/SimKopf";
import { useStandMelden } from "@/hooks/useSimStand";
import {
  aktuelleRunde, eingetroffen, generationenZahl, jagdNr, neuesSpiel, spielzug, type Aktion, type Spiel,
} from "@/lib/auslese/spiel";
import { hash } from "@/lib/bausteine/rng";
import { Aufloesung } from "@/components/auslese/Aufloesung";
import { Jagd } from "@/components/auslese/Jagd";
import { Pause } from "@/components/auslese/Pause";
import { Schluss } from "@/components/auslese/Schluss";
import { maleVor } from "@/components/auslese/sprites";
import { useRinde } from "@/components/auslese/useRinde";
import { Vorhersage, VorhersageGleich, WARUM, WIE } from "@/components/auslese/Vorhersage";

const zug = (s: Spiel | null, a: Aktion): Spiel | null =>
  a.art === "neu" ? neuesSpiel(a.seed) : s && spielzug(s, a);

const zufallsSeed = () => Math.floor(Math.random() * 1e9);

function standort(s: Spiel | null) {
  if (!s || s.phase === "vorhersage" || s.phase === "vorhersageGleich") return "Vorhersage";
  if (s.phase === "aufloesung") return "Auflösung";
  if (s.phase === "schluss") return "Schluss";
  return `${s.gleich ? "Alle gleich: " : ""}Jagd ${jagdNr(s)} von ${generationenZahl(s)}`;
}

export default function Auslese({ action }: { action?: ReactNode }) {
  const [s, schicke] = useReducer(zug, null);
  const [hoch, setHoch] = useState(false);
  // Erst nach dem Einhängen: Der Server rendert die Seite mit und kennt weder Zufall noch Breite
  useEffect(() => {
    const fest = new URLSearchParams(window.location.search).get("seed");
    setHoch(window.innerWidth < 640);
    schicke({ art: "neu", seed: fest ? Number(fest) : zufallsSeed() });
  }, []);
  const rinde = useRinde(s?.seed ?? null, hoch);
  const naechste = s ? aktuelleRunde(s).gejagt.at(-1)! : null;
  useEffect(() => (rinde && naechste ? maleVor(naechste, rinde.einheit) : undefined), [rinde, naechste]);
  const { melden } = useStandMelden("auslese", standort(s));

  // Beim Phasenwechsel an den Anfang; die Jagd rückt sich selbst ins Bild
  const anfang = useRef<HTMLDivElement>(null);
  const vorher = useRef<string | null>(null);
  const phase = s?.phase ?? null;
  useEffect(() => {
    if (vorher.current && vorher.current !== phase && phase !== "jagd") {
      anfang.current?.scrollIntoView?.({ block: "start" });
    }
    vorher.current = phase;
  }, [phase]);

  // Gemeldet wird im Klick, nicht im Effekt: sonst zählte StrictMode doppelt
  const tue = (a: Aktion) => {
    if (!s) return;
    const danach = spielzug(s, a);
    if (a.art === "festlegen") melden.erkundet(`Vorhersage: »${WIE[a.wie]}«, weil »${WARUM[a.warum]}«`);
    if (a.art === "weiter" && danach.phase === "aufloesung") {
      melden.erkundet(`Runde 1 gespielt, Vorhersage eingetroffen: ${eingetroffen(danach) === danach.wie ? "ja" : "nein"}`, "runde1");
    }
    if (a.art === "weiter" && danach.phase === "schluss") melden.erkundet("Runde 2 gespielt (alle gleich)", "runde2");
    schicke(a);
  };

  const teil = () => {
    if (!s) return null;
    const { gejagt } = aktuelleRunde(s);
    switch (s.phase) {
      case "vorhersage":
        return <Vorhersage key={s.seed} pop={gejagt[0]} onFestlegen={(wie, warum) => tue({ art: "festlegen", wie, warum })} />;
      case "jagd":
        return rinde
          ? <Jagd key={`${s.seed}-${s.gleich}-${jagdNr(s)}`} rinde={rinde} pop={gejagt[gejagt.length - 1]}
              titel={`Jagd ${jagdNr(s)} von ${generationenZahl(s)}`}
              seed={hash([s.seed, s.gleich ? 2 : 1, jagdNr(s)])} onEnde={funde => tue({ art: "gejagt", funde })} />
          : <p className="card p-4 sm:p-6 text-muted">Die Rinde wächst noch …</p>;
      case "pause":
        return <Pause key={jagdNr(s)} s={s} onWeiter={() => tue({ art: "weiter" })} />;
      case "aufloesung":
        return <Aufloesung s={s} rinde={rinde} onZweite={() => tue({ art: "zweiteRunde" })} />;
      case "vorhersageGleich":
        return <VorhersageGleich pop={s.runde2.gejagt[0]} onFestlegen={tipp => tue({ art: "festlegenGleich", tipp })} />;
      case "schluss":
        return <Schluss s={s} rinde={rinde} onNochmal={() => tue({ art: "neu", seed: zufallsSeed() })} />;
    }
  };

  return (
    <div className="page">
      <SimKopf titel="🦋 Tarnung – ihr seid die Auslese" action={action}>
        Du bist eine Meise auf Futtersuche. Tippe die Falter an, bevor du weiterfliegst.
      </SimKopf>
      <div ref={anfang} className="flex flex-col gap-4 scroll-mt-20">{teil()}</div>
    </div>
  );
}
