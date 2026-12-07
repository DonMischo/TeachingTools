"use client";
/**
 * Ähnlichkeit und Maßstab in sechs Blättern:
 *   🔍 Streckung     zentrische Streckung mit ziehbarem Zentrum und Faktor k
 *   📐 Ähnlich       was ähnlich heißt, Ähnlichkeitssätze, Dreieck selbst bauen
 *   📏 Strahlensätze Figur zum Ziehen (V/X), Vorführen an Alltagsszenen, Üben
 *   🗺️ Maßstab       umrechnen, je Maßstab ein Beispielbild zum Nachmessen
 *   ✍️ Üben          Streckfaktor, fehlende Seite, Fläche, Karte, Plan, Maßstab
 *   🎯 Zoom-Treffer  Spiel: Zentrum und k finden
 */
import { useState, type ReactNode } from "react";
import { wahl, type Vorgabe } from "@/lib/vorgabe";
import Streckung from "./Streckung";
import Aehnlich from "./Aehnlich";
import Strahlensaetze from "./Strahlensaetze";
import Massstab from "./Massstab";
import Ueben from "./Ueben";
import ZoomTreffer from "./ZoomTreffer";
import { SimKopf } from "@/components/SimKopf";
import { MatheStandGeben } from "@/components/mathe/MatheStand";
import type { MausZugang } from "@/lib/api";

const BLAETTER = [
  { id: "streckung", icon: "🔍", label: "Zentrische Streckung" },
  { id: "aehnlich", icon: "📐", label: "Ähnliche Figuren" },
  { id: "strahlensaetze", icon: "📏", label: "Strahlensätze" },
  { id: "massstab", icon: "🗺️", label: "Maßstab" },
  { id: "ueben", icon: "✍️", label: "Üben" },
  { id: "spiel", icon: "🎯", label: "Zoom-Treffer" },
] as const;
type Blatt = (typeof BLAETTER)[number]["id"];

const INHALT: Record<Blatt, () => ReactNode> = {
  streckung: () => <Streckung />,
  aehnlich: () => <Aehnlich />,
  strahlensaetze: () => <Strahlensaetze />,
  massstab: () => <Massstab />,
  ueben: () => <Ueben />,
  spiel: () => <div className="card p-4"><ZoomTreffer /></div>,
};

export default function Aehnlichkeit({ action, vorgabe, zugang }: { action?: ReactNode; vorgabe?: Vorgabe; zugang?: MausZugang }) {
  const festerReiter = wahl(vorgabe, "reiter", BLAETTER.map(b => b.id));
  const [blatt, setBlatt] = useState<Blatt>(festerReiter ?? "streckung");
  const aktiv = BLAETTER.find(x => x.id === blatt);
  return (
    <MatheStandGeben slug="aehnlichkeit" aktuell={aktiv ? `${aktiv.icon} ${aktiv.label}` : null} zugang={zugang}>
    <div className="page">
      <SimKopf titel="🔍 Ähnlichkeit und Maßstab" action={action}>Zentrische Streckung zum Ziehen, ähnliche Dreiecke, Strahlensätze, Maßstab auf Karten und Plänen — mit Übungen und dem Spiel Zoom-Treffer.</SimKopf>
      {!festerReiter && <div className="inline-flex flex-wrap self-start rounded-xl border border-line p-1 bg-surface">
        {BLAETTER.map(b => (
          <button key={b.id} onClick={() => setBlatt(b.id)}
            className={`px-3 py-1.5 rounded-lg text-sm font-bold transition-colors ${blatt === b.id ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`}>
            {b.icon} {b.label}
          </button>
        ))}
      </div>}
      {INHALT[blatt]()}
    </div>
    </MatheStandGeben>
  );
}
