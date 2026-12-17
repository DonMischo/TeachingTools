"use client";
/**
 * Digitale Bilder — MBI-Lernbereich »Bilder bearbeiten« (Kl. 5/6) und »Technik der Medienproduktion«
 * (Kl. 7/8) in einer Sim. Werkzeug-Slug bleibt »bildformate« (Sitzungen, Verfügbarkeit, TaskCrawler).
 *
 * `vorgabe.reiter` (TaskCrawler-Station) legt ein Blatt fest und blendet die Reiter aus. Erlaubt sind
 * die Blatt-Kennungen sowie die alten Werte P1|P2|P3 (früher »Bildformate«) und modelle|hexdez|spiel
 * (früher »Farbmodelle«).
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { wahl, type Vorgabe } from "@/lib/vorgabe";
import { SimKopf } from "@/components/SimKopf";
import { BinaerrechnerKnopf } from "@/components/bausteine/Binaerrechner";
import { SimMelden, useStandMelden, type Melden } from "@/hooks/useSimStand";
import Netpbm, { type Magic } from "./Netpbm";
import Farben, { type FarbTeil } from "./Farben";
import Aufloesung from "./Aufloesung";
import Codieren, { type EmpfangenesBild } from "./Codieren";
import { useSimZugang } from "@/contexts/SimSitzungContext";
import { Eingang, useGeheimpost } from "@/components/stellenwert/spiele/Geheimpost";
import Formate from "./Formate";
import Bearbeiten from "./Bearbeiten";
import Bildfunk from "./Bildfunk";
import Merkblatt from "./Merkblatt";
import { ErfolgeBlatt, ErfolgsMelder, useBilderErfolg } from "./Erfolge";
import { loest, sieht } from "@/lib/bilder/erfolge";
import { useGemerkt, usePerson } from "@/hooks/useGemerkt";
import { useLexiEreignis, useLexiOrt } from "@/components/begleiterin/useLexiOrt";
import { ereignisName } from "@/lib/lexi/rundgang";

export const BLAETTER = [
  { id: "aufloesung", icon: "📐", label: "Auflösung & Farbtiefe", lp: "Kl. 5/6 · Auflösung, Farbtiefe und Speicherbedarf" },
  { id: "farben", icon: "🎨", label: "Farben", lp: "Kl. 5/6 · Aufbau des RGB-Farbmodells" },
  { id: "pixel", icon: "🔲", label: "Pixel & Bits", lp: "Kl. 5/6 · Information und Daten an Rastergrafiken, Binärsystem" },
  { id: "codieren", icon: "🔢", label: "Codieren", lp: "Kl. 5/6 · Bilder nach Codierungsvorschrift in Bitfolgen überführen und umgekehrt" },
  { id: "formate", icon: "💾", label: "Formate & Packen", lp: "Kl. 5/6 · Dateitypen an der Endung erkennen · Kl. 7/8 · Dateiformate, Codierung, Datenkompression" },
  { id: "bearbeiten", icon: "🛠️", label: "Bearbeiten", lp: "Kl. 5/6 · Werkzeuge zur Bearbeitung von Rastergrafiken; manipulierte Bilder erkennen (DB)" },
  { id: "bildfunk", icon: "🛰️", label: "Bildfunk", lp: "Spiel: alles zusammen — Auflösung, Farbtiefe, Packen, Übertragung" },
  { id: "merkblatt", icon: "📋", label: "Merkblatt", lp: "Zusammenfassung zum Ausdrucken" },
  { id: "erfolge", icon: "🏆", label: "Erfolge", lp: "" },
] as const;
export type Blatt = (typeof BLAETTER)[number]["id"];

const ALT_PIXEL = ["P1", "P2", "P3"] as const;
const ALT_FARBE = ["modelle", "hexdez", "spiel"] as const;

type Props = { action?: ReactNode; vorgabe?: Vorgabe; start?: Blatt };

export default function DigitaleBilder(props: Props) {
  // Erfolge, Sterne und offene Arbeit liegen je Konto/Gast im Browser; neu laden, sobald die Person feststeht
  const person = usePerson(useSimZugang()?.token);
  return <ErfolgsMelder key={person}><Sim {...props} /></ErfolgsMelder>;
}

function Sim({ action, vorgabe, start }: Props) {
  const fest = wahl(vorgabe, "reiter", [...BLAETTER.map(b => b.id), ...ALT_PIXEL, ...ALT_FARBE]);
  const festesBlatt: Blatt | null = !fest ? null
    : (ALT_PIXEL as readonly string[]).includes(fest) ? "pixel"
    : (ALT_FARBE as readonly string[]).includes(fest) ? "farben" : fest as Blatt;
  const [gemerkt, setBlatt] = useGemerkt<string>("hp_bilder_blatt", start ?? "aufloesung");
  const blatt: Blatt = festesBlatt ?? (BLAETTER.some(b => b.id === gemerkt) ? gemerkt as Blatt : "aufloesung");
  // Weiterleitungen (/simulationen/farbmodelle → ?blatt=farben) und Lesezeichen auf ein Blatt
  useEffect(() => {
    if (festesBlatt || start) return;
    const b = new URLSearchParams(window.location.search).get("blatt");
    if (b && BLAETTER.some(x => x.id === b)) setBlatt(b as Blatt);
  }, [festesBlatt, start]);
  const info = BLAETTER.find(b => b.id === blatt)!;
  // Lexis Rundgang (src/module/bildformate/lexi.json): welches Blatt, und was die Lernenden geschafft haben
  useLexiOrt(blatt);
  const lexi = useLexiEreignis();
  const { melden: fuerSitzung } = useStandMelden("bildformate", info.label);
  // Jede Meldung geht an die Sitzung und zugleich in die Erfolge (lib/bilder/erfolge.ts)
  const merken = useBilderErfolg();
  const melden = useMemo<Melden>(() => ({
    geloest: (id, ok, text) => { fuerSitzung.geloest(id, ok, text); merken(s => loest(s, id, ok, text)); if (ok) lexi(ereignisName("geloest", id)); },
    gespielt: (id, punkte, text) => { fuerSitzung.gespielt(id, punkte, text); merken(); },
    erkundet: (text, zaehler) => {
      fuerSitzung.erkundet(text, zaehler);
      merken(zaehler === "zoom" || zaehler === "geheim" ? s => sieht(s, zaehler, text) : undefined);
      if (zaehler) lexi(ereignisName("erkundet", zaehler));
    },
  }), [fuerSitzung, merken, lexi]);
  // auch das Blatt, mit dem die Sim startet, zählt als angesehen (die Erfolge selbst nicht)
  useEffect(() => { if (blatt !== "erfolge") merken(s => sieht(s, "blatt", blatt)); }, [blatt, merken]);
  // Geheimpost fürs Geheimbild: anwesend ist, wer die Sim offen hat — egal welches Blatt
  const geheimpost = useGeheimpost(useSimZugang(), "bildformate");
  const post = geheimpost.code ? geheimpost : undefined;
  const [empfangen, setEmpfangen] = useState<EmpfangenesBild | null>(null);
  const wechseln = (b: Blatt) => {
    setBlatt(b);
    melden.erkundet(`Blatt »${BLAETTER.find(x => x.id === b)!.label}« geöffnet`, "blatt");
  };

  return (
    <SimMelden.Provider value={melden}>
      <div className="page">
        <SimKopf titel="🖼️ Digitale Bilder" action={<><BinaerrechnerKnopf />{action}</>}>
          Aus Pixeln, Bits und Farben wird ein Bild — und aus dem Bild eine Datei. Hier siehst du, warum ein Bild als PNG
          winzig und als JPG riesig sein kann (und umgekehrt), und funkst mit der Sonde Pixi Bilder vom Mond.
        </SimKopf>

        {!festesBlatt && <div className="inline-flex flex-wrap self-start rounded-xl border border-line p-1 bg-surface">
          {BLAETTER.map(b => (
            <button key={b.id} onClick={() => wechseln(b.id)}
              className={`px-3 py-1.5 rounded-lg text-sm font-bold transition-colors ${
                blatt === b.id ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"
              }`}>
              {b.icon} {b.label}
            </button>
          ))}
        </div>}
        {!festesBlatt && info.lp && <p className="text-xs text-muted -mt-2">📚 Lehrplan MBI: {info.lp}</p>}

        {post && <Eingang post={post} was={() => "ein Geheimbild"}
          oeffnen={p => { if (p.inhalt) { setEmpfangen({ id: p.id, code: p.inhalt, von: p.von_name }); setBlatt("codieren"); } }} />}

        {blatt === "pixel" && <Netpbm festesFormat={(ALT_PIXEL as readonly string[]).includes(fest ?? "") ? fest as Magic : null} />}
        {blatt === "farben" && <Farben festerTeil={(ALT_FARBE as readonly string[]).includes(fest ?? "") ? fest as FarbTeil : null} />}
        {blatt === "aufloesung" && <Aufloesung />}
        {blatt === "codieren" && <Codieren post={post} empfangen={empfangen} />}
        {blatt === "formate" && <Formate />}
        {blatt === "bearbeiten" && <Bearbeiten />}
        {blatt === "bildfunk" && <Bildfunk />}
        {blatt === "merkblatt" && <Merkblatt geheZu={wechseln} />}
        {blatt === "erfolge" && <ErfolgeBlatt />}
      </div>
    </SimMelden.Provider>
  );
}
