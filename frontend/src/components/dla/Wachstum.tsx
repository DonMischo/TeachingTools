"use client";
/**
 * Fraktales Wachstum — diffusionsbegrenzte Aggregation (DLA) in 2D und 3D.
 * Vorbild: dlaf von Michael Fogleman (github.com/fogleman/dlaf, MIT).
 *
 * Reiter:
 *   Fläche    — 2D bis 250 000 Teilchen, Äste oder Punkte, Dimension live
 *   Raum      — 3D bis 500 000 Teilchen als drehbare Punktwolke
 *   So geht's — Zeitlupe eines einzelnen Wanderers und Erklärung
 */
import { useCallback, useState, type ReactNode } from "react";
import { wahl, type Vorgabe } from "@/lib/vorgabe";
import type { Farbkarte } from "@/lib/dla/kern";
import Flaeche from "./Flaeche";
import Raum from "./Raum";
import Erklaerung from "./Erklaerung";
import { SimKopf } from "@/components/SimKopf";
import { useSimStand } from "@/hooks/useSimStand";
import { haufenFertig, leererDlaStand, type FertigerHaufen } from "@/lib/dla/sitzung";
import { useLexiOrt } from "@/components/begleiterin/useLexiOrt";

export const REITER = [
  { id: "flaeche", icon: "🌿", label: "Fläche (2D)" },
  { id: "raum", icon: "🪸", label: "Raum (3D)" },
  { id: "erklaerung", icon: "📘", label: "So geht's" },
] as const;
type Reiter = (typeof REITER)[number]["id"];

const chip = (an: boolean) =>
  `px-3 py-1.5 rounded-lg text-sm font-bold transition-colors ${an ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`;

/** `vorgabe` (TaskCrawler-Station): { reiter: "flaeche" | "raum" | "erklaerung" } */
export default function Wachstum({ action, vorgabe }: { action?: ReactNode; vorgabe?: Vorgabe }) {
  const fest = wahl(vorgabe, "reiter", REITER.map(r => r.id));
  const [reiter, setReiter] = useState<Reiter>(fest ?? "flaeche");
  // Ein Verlauf für Fläche und Raum
  const [karte, setKarte] = useState<Farbkarte>("ozean");
  // Sitzungsstand: welche Haufen gewachsen sind (nur mit Sitzung gemeldet)
  const aktiv = REITER.find(r => r.id === reiter)!;
  const { aendern } = useSimStand("dla", leererDlaStand, `${aktiv.icon} ${aktiv.label}`);
  const onFertig = useCallback((h: FertigerHaufen) => aendern(s => haufenFertig(s, h)), [aendern]);
  useLexiOrt(reiter); // Lexis Rundgänge (src/module/dla/lexi.json)
  return (
    <div className="flex flex-col gap-5 p-4 sm:p-6 max-w-seite mx-auto w-full">
      <SimKopf titel="🪸 Fraktales Wachstum" action={action}>
        Tausende Teilchen, eine Regel: zufällig wandern, dann haften. Daraus wachsen Äste wie bei Korallen, Eisblumen und Blitzen.
      </SimKopf>
      {!fest && (
        <div className="inline-flex flex-wrap self-start rounded-xl border border-line p-1 bg-surface">
          {REITER.map(r => <button key={r.id} onClick={() => setReiter(r.id)} className={chip(reiter === r.id)}>{r.icon} {r.label}</button>)}
        </div>
      )}
      {reiter === "flaeche" && <Flaeche karte={karte} setKarte={setKarte} onFertig={onFertig} />}
      {reiter === "raum" && <Raum karte={karte} setKarte={setKarte} onFertig={onFertig} />}
      {reiter === "erklaerung" && <Erklaerung />}
    </div>
  );
}
