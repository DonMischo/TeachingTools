"use client";
/**
 * Uhrzeit – die Uhr lesen und den Tag spüren, in drei Blättern:
 *   🕒 Uhr    Zeiger ziehen: analog, digital, gesprochen und Tageszeit gehören zusammen (24 h oder AM/PM)
 *   🌅 Tag    Tagesplan mit Symbolen nach dem Dayroutinator: Jetzt, Als Nächstes, Zeitscheibe, Ring auf der Uhr
 *   ✏️ Üben   Uhr lesen und stellen, Tageszeit und Tätigkeit zuordnen, AM/PM – in fünf Stufen
 * Gedacht auch für Lernende, die mit Zeit Schwierigkeiten haben: große Flächen, Bilder, Vorlesen, kein Zeitdruck.
 */
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { useLexiEreignis, useLexiOrt } from "@/components/begleiterin/useLexiOrt";
import { ereignisName } from "@/lib/lexi/rundgang";
import { SimKopf } from "@/components/SimKopf";
import { useModulSpeicher } from "@/hooks/useModulSpeicher";
import { SimMelden, useStandMelden, type Melden } from "@/hooks/useSimStand";
import { wahl, zahl, type Vorgabe } from "@/lib/vorgabe";
import { SPRECHWEISEN } from "@/lib/uhrzeit/zeit";
import { STAND_START, sauber, type Einst, type Stand } from "@/lib/uhrzeit/stand";
import type { Stufe } from "@/lib/uhrzeit/aufgaben";
import Erkunden from "./Erkunden";
import Tagesplan from "./Tagesplan";
import Ueben from "./Ueben";
import { Wahl } from "./teile";

export const BLAETTER = [
  { id: "uhr", icon: "🕒", label: "Uhr" },
  { id: "tag", icon: "🌅", label: "Tag" },
  { id: "ueben", icon: "✏️", label: "Üben" },
] as const;
type Blatt = (typeof BLAETTER)[number]["id"];

export default function Uhrzeit({ action, vorgabe }: { action?: ReactNode; vorgabe?: Vorgabe }) {
  // Station mit festem Blatt: ohne Reiterleiste, wie es der TaskCrawler verspricht.
  const fest = wahl(vorgabe, "reiter", BLAETTER.map(b => b.id));
  const festeAnzeige = wahl(vorgabe, "anzeige", ["24", "12"] as const);
  const s = zahl(vorgabe, "stufe");
  const festeStufe = s && s >= 1 && s <= 5 ? (Math.round(s) as Stufe) : undefined;

  const [blatt, setBlatt] = useState<Blatt>(fest ?? "uhr");
  const aktiv = fest ?? blatt;
  const [roh, setRoh] = useModulSpeicher<Stand>("uhrzeit", STAND_START);
  const stand = useMemo(() => sauber(roh), [roh]);
  const setStand = useCallback((f: (s: Stand) => Stand) => setRoh(alt => f(sauber(alt))), [setRoh]);
  const einst: Einst = festeAnzeige ? { ...stand.einst, anzeige: festeAnzeige } : stand.einst;
  const setzeEinst = (e: Partial<Einst>) => setStand(x => ({ ...x, einst: { ...x.einst, ...e } }));

  const b = BLAETTER.find(x => x.id === aktiv)!;
  // Lexis Rundgang (src/module/uhrzeit/lexi.json): welches Blatt, und was die Lernenden geschafft haben
  useLexiOrt(aktiv);
  const lexi = useLexiEreignis();
  const { melden: fuerSitzung } = useStandMelden("uhrzeit", `${b.icon} ${b.label}`);
  const melden = useMemo<Melden>(() => ({
    geloest: (id, ok, text) => { fuerSitzung.geloest(id, ok, text); if (ok) lexi(ereignisName("geloest", id)); },
    gespielt: fuerSitzung.gespielt,
    erkundet: (text, zaehler) => { fuerSitzung.erkundet(text, zaehler); if (zaehler) lexi(ereignisName("erkundet", zaehler)); },
  }), [fuerSitzung, lexi]);

  return (
    <SimMelden.Provider value={melden}>
      <div className="page">
        <SimKopf titel="🕒 Uhrzeit" action={action}>
          Analog und digital, mit 24 Stunden oder AM/PM: die Uhr lesen und stellen, den Tag planen und Zeit mit Bildern erleben.
        </SimKopf>

        {!fest && (
          <div className="inline-flex flex-wrap self-start rounded-xl border border-line p-1 bg-surface">
            {BLAETTER.map(x => (
              <button key={x.id} type="button" onClick={() => setBlatt(x.id)} aria-pressed={aktiv === x.id}
                className={`px-4 py-2 rounded-lg text-sm font-bold transition-colors ${aktiv === x.id ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`}>
                {x.icon} {x.label}
              </button>
            ))}
          </div>
        )}

        <details className="card px-3 py-2">
          <summary className="cursor-pointer text-sm font-bold">⚙ Anzeige und Hilfen</summary>
          <div className="flex flex-col gap-2 pt-2">
            {!festeAnzeige && (
              <Wahl titel="Zeit" wert={einst.anzeige} setze={anzeige => setzeEinst({ anzeige })}
                optionen={[{ id: "24", label: "24 Stunden (15:30)" }, { id: "12", label: "AM / PM (3:30 PM)" }]} />
            )}
            <Wahl titel="Sagen" wert={einst.weise} setze={weise => setzeEinst({ weise })}
              optionen={SPRECHWEISEN.map(w => ({ id: w.id, label: w.label, titel: w.beispiel }))} />
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Hilfen">
              <span className="text-xs text-muted mr-1">Hilfen</span>
              {([["farbig", "🎨 Zeiger in Farbe"], ["minutenzahlen", "🔢 Minutenzahlen"], ["zahlen24", "🕛 13 bis 24"]] as const).map(([k, name]) => (
                <button key={k} type="button" aria-pressed={einst.hilfen[k]} className={`chip ${einst.hilfen[k] ? "chip-on" : ""}`}
                  onClick={() => setzeEinst({ hilfen: { ...einst.hilfen, [k]: !einst.hilfen[k] } })}>{name}</button>
              ))}
            </div>
          </div>
        </details>

        {aktiv === "uhr" && <Erkunden einst={einst} setzeEinst={setzeEinst} />}
        {aktiv === "tag" && <Tagesplan einst={einst} stand={stand} setStand={setStand} />}
        {aktiv === "ueben" && <Ueben einst={einst} stufeVorgabe={festeStufe} />}
      </div>
    </SimMelden.Provider>
  );
}
