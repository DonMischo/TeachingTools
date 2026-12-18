"use client";
/**
 * Baumleben — vom Samen bis zum Humus: Lebenslauf eines Baumes (prozedurales Wachstum,
 * Wasser- und Nährstoffbilanz, Bewohner, Jahresringe), Stoffströme im Baum, Fotosynthese
 * für die Oberstufe, 30 Bäume bestimmen und das Spiel »Sei ein Baum«.
 * Die Simulation selbst steckt in lib/baum und arbeitet direkt am DOM.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { SimKopf } from "@/components/SimKopf";
import { useSimStand } from "@/hooks/useSimStand";
import { BAUM_REITER, baumEreignis, leererBaumStand, type BaumEreignis } from "@/lib/baum/sitzung";
import { useLexiOrt } from "@/components/begleiterin/useLexiOrt";

export default function Baumleben({ action }: { action?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  // Sitzungsstand: die DOM-Module melden über BL.melde (Reiter, Quiz, Spielende)
  const [reiter, setReiter] = useState<string>("leben");
  useLexiOrt(reiter); // Lexis Rundgänge (src/module/baum/lexi.json)
  const titel = BAUM_REITER.find(r => r[0] === reiter)?.[1] ?? reiter;
  const { aendern } = useSimStand("baum", leererBaumStand, `🌳 ${titel}`);
  const meldeRef = useRef<(e: BaumEreignis) => void>(() => {});
  useEffect(() => {
    meldeRef.current = (e: BaumEreignis) => {
      if (e.art === "reiter") setReiter(e.id);
      aendern(s => baumEreignis(s, e));
    };
  }, [aendern]);
  useEffect(() => {
    let aus = () => {};
    let lebt = true;
    import("@/lib/baum").then(m => {
      if (!lebt || !ref.current) return;
      m.BL.melde = (e: BaumEreignis) => meldeRef.current(e);
      aus = m.mountBaumleben(ref.current);
    });
    return () => { lebt = false; aus(); import("@/lib/baum").then(m => { m.BL.melde = undefined; }); };
  }, []);
  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6 max-w-seite mx-auto w-full">
      <SimKopf titel="🌳 Baumleben" action={action}>Vom Samen bis zum Humus: wie ein Baum wächst, trinkt, Zucker baut, wer in ihm lebt — und wie man 30 Bäume erkennt.</SimKopf>
      <div ref={ref} className="baumleben" />
    </div>
  );
}
