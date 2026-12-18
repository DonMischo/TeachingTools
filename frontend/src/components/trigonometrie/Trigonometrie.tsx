"use client";
/**
 * Trigonometrie — sieben Blätter:
 *   ⭕ Einheitskreis   sin, cos, tan, cot, sec, csc am Kreis und als Graph
 *   〰️ Funktionsgraphen  a · g(b(x − c)) + d für sin … csc, dazu »Welle treffen«
 *   📐 Rechtwinklig    Gegenkathete, Ankathete, Hypotenuse
 *   🔺 Dreiecke        Rechner: Gegebenes eintippen, Ergebnis mit Rechenweg
 *   ✍️ Aufgaben        Dreiecks-Aufgaben nach Fall mit Tipps
 *   🧭 Anwendungen     Sachaufgaben mit Bild
 *   🚨 Küstenwache     Spiel: anpeilen, rechnen, retten
 *   🕰️ Pendel          ideales Fadenpendel, φ(t) als Kosinuskurve
 */
import { useState, type ReactNode } from "react";
import { wahl, type Vorgabe } from "@/lib/vorgabe";
import Einheitskreis from "./Einheitskreis";
import Sinusfunktion from "./Sinusfunktion";
import Rechtwinklig from "./Rechtwinklig";
import Dreiecke from "./Dreiecke";
import Aufgaben from "./Aufgaben";
import Anwendungen from "./Anwendungen";
import Kuestenwache from "./Kuestenwache";
import Pendel from "./Pendel";
import { SimKopf } from "@/components/SimKopf";
import { MatheStandGeben } from "@/components/mathe/MatheStand";
import type { MausZugang } from "@/lib/api";
import { useLexiOrt } from "@/components/begleiterin/useLexiOrt";

export const BLAETTER = [
  { id: "kreis", icon: "⭕", label: "Einheitskreis" },
  { id: "welle", icon: "〰️", label: "Funktionsgraphen" },
  { id: "recht", icon: "📐", label: "Rechtwinklig" },
  { id: "dreieck", icon: "🔺", label: "Dreiecksrechner" },
  { id: "aufgaben", icon: "✍️", label: "Aufgaben" },
  { id: "anwendung", icon: "🧭", label: "Anwendungen" },
  { id: "pendel", icon: "🕰️", label: "Ideales Pendel" },
  { id: "spiel", icon: "🚨", label: "Küstenwache" },
] as const;
type Blatt = (typeof BLAETTER)[number]["id"];

const INHALT: Record<Blatt, () => ReactNode> = {
  kreis: () => <Einheitskreis />,
  welle: () => <Sinusfunktion />,
  recht: () => <Rechtwinklig />,
  dreieck: () => <Dreiecke />,
  aufgaben: () => <Aufgaben />,
  anwendung: () => <Anwendungen />,
  pendel: () => <Pendel />,
  spiel: () => <Kuestenwache />,
};

export default function Trigonometrie({ action, vorgabe, zugang }: { action?: ReactNode; vorgabe?: Vorgabe; zugang?: MausZugang }) {
  // Station mit festem Reiter: ohne Reiterleiste, wie es der TaskCrawler verspricht.
  const festerReiter = wahl(vorgabe, "reiter", BLAETTER.map(b => b.id));
  const [blatt, setBlatt] = useState<Blatt>(festerReiter ?? "kreis");
  useLexiOrt(blatt); // Lexis Rundgänge (src/module/trigonometrie/lexi.json)
  const aktiv = BLAETTER.find(x => x.id === blatt);
  return (
    <MatheStandGeben slug="trigonometrie" aktuell={aktiv ? `${aktiv.icon} ${aktiv.label}` : null} zugang={zugang}>
    <div className="page">
      <SimKopf titel="🔺 Trigonometrie" action={action}>
        sin, cos und tan am Einheitskreis und als Funktion, im rechtwinkligen und im allgemeinen Dreieck — mit Aufgaben,
        Tipps, Fällen mit zwei Lösungen, Sachaufgaben zum Triangulieren und Wegeplanen, dem idealen Pendel als Kosinuskurve und dem Spiel Küstenwache.
      </SimKopf>

      {!festerReiter && <div className="inline-flex flex-wrap self-start rounded-xl border border-line p-1 bg-surface">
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
