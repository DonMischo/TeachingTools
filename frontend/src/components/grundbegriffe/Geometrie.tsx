"use client";
/**
 * Geometrie — Grundbegriffe für Klasse 5–7, acht Blätter:
 *   📐 Winkel          messen und zeichnen mit Winkelmesser/Geodreieck, Winkelarten, Bezeichnungen
 *   ∥  Lage            Punkt, Strecke, Strahl, Gerade; parallel, senkrecht, Abstand
 *   🛤️ Winkel an Geraden Neben-, Scheitel-, Stufen-, Wechselwinkel, farbig gekoppelt
 *   🦋 Symmetrie       Achsen- und Punktspiegelung auf Kästchenpapier, Achsen finden, Drehen
 *   🪞 Koordinaten     Spiegeln an x-/y-Achse, Parallelen und Ursprung mit Bildkoordinaten
 *   ✍️ Übungen / 🏡 Anwendungen  gewürfelt mit Skizze, beide mit Word-Export
 *   🎱 Winkel-Billard  Spiel: über die Bande ins Loch
 */
import { useState, type ReactNode } from "react";
import Aufgabenblatt from "@/components/bausteine/geometrie/Aufgabenblatt";
import { wahl, type Vorgabe } from "@/lib/vorgabe";
import { ANWENDUNG_ARTEN, UEBUNG_ARTEN, erzeugeAnwendung, erzeugeUebung } from "@/lib/geometrie-aufgaben";
import Winkel from "./Winkel";
import Lage from "./Lage";
import Winkelsaetze from "./Winkelsaetze";
import Symmetrie from "./Symmetrie";
import Koordinaten from "./Koordinaten";
import WinkelBillard from "./WinkelBillard";
import { SimKopf } from "@/components/SimKopf";
import { MatheStandGeben } from "@/components/mathe/MatheStand";
import type { MausZugang } from "@/lib/api";
import { useLexiOrt } from "@/components/begleiterin/useLexiOrt";

export const BLAETTER = [
  { id: "winkel", icon: "📐", label: "Winkel" },
  { id: "lage", icon: "∥", label: "Lagebeziehungen" },
  { id: "saetze", icon: "🛤️", label: "Winkel an Geraden" },
  { id: "symmetrie", icon: "🦋", label: "Symmetrie" },
  { id: "koordinaten", icon: "🪞", label: "Spiegeln im Koordinatensystem" },
  { id: "uebungen", icon: "✍️", label: "Übungen" },
  { id: "anwendungen", icon: "🏡", label: "Anwendungen" },
  { id: "spiel", icon: "🎱", label: "Winkel-Billard" },
] as const;
type Blatt = (typeof BLAETTER)[number]["id"];

const INHALT: Record<Blatt, () => ReactNode> = {
  winkel: () => <Winkel />,
  lage: () => <Lage />,
  saetze: () => <Winkelsaetze />,
  symmetrie: () => <Symmetrie />,
  koordinaten: () => <Koordinaten />,
  uebungen: () => <Aufgabenblatt arten={UEBUNG_ARTEN} erzeuge={a => erzeugeUebung(a)} titel="Geometrie – Übungen" datei="Geometrie-Uebungen.docx" bereich="uebungen" />,
  anwendungen: () => <Aufgabenblatt arten={ANWENDUNG_ARTEN} erzeuge={a => erzeugeAnwendung(a)} titel="Geometrie – Anwendungsaufgaben" datei="Geometrie-Anwendungen.docx" bereich="anwendungen" />,
  spiel: () => <WinkelBillard />,
};

/** `vorgabe` (TaskCrawler-Station): { reiter: "symmetrie" } öffnet nur dieses Blatt. */
export default function Geometrie({ action, vorgabe, zugang }: { action?: ReactNode; vorgabe?: Vorgabe; zugang?: MausZugang }) {
  const fest = wahl(vorgabe, "reiter", BLAETTER.map(b => b.id));
  const [blatt, setBlatt] = useState<Blatt>(fest ?? "winkel");
  useLexiOrt(blatt); // Lexis Rundgänge (src/module/geometrie/lexi.json)
  const aktiv = BLAETTER.find(x => x.id === blatt);
  return (
    <MatheStandGeben slug="geometrie" aktuell={aktiv ? `${aktiv.icon} ${aktiv.label}` : null} zugang={zugang}>
    <div className="page">
      <SimKopf titel="📏 Geometrie" action={action}>
        Grundbegriffe für Klasse 5–7: Winkel messen und zeichnen, Lage von Geraden, Winkel an Parallelen, Symmetrie auf
        Kästchenpapier und im Koordinatensystem — mit gewürfelten Übungen und Sachaufgaben (Word-Export) und dem Spiel Winkel-Billard.
      </SimKopf>

      {!fest && <div className="inline-flex flex-wrap self-start rounded-xl border border-line p-1 bg-surface">
        {BLAETTER.map(b => (
          <button key={b.id} onClick={() => setBlatt(b.id)}
            className={`px-3 py-1.5 rounded-lg text-sm font-bold transition-colors ${
              blatt === b.id ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"
            }`}>
            {b.icon} {b.label}
          </button>
        ))}
      </div>}

      {INHALT[blatt]()}
    </div>
    </MatheStandGeben>
  );
}
